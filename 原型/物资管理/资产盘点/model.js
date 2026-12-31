(() => {
  'use strict';

  const M = FixedAssetsModel;
  const storageKey = 'erp-asset-inventory-v1';
  const results = Object.freeze({matched: '账实一致', mismatch: '信息不符', missing: '未找到'});
  const conditions = Object.freeze({good: '良好', damaged: '损坏', lost: '遗失'});
  const lineStatuses = Object.freeze(['待复核', '已超期', '已通过', '已跳过复核', '复盘待提交', '待提交', '未开始']);
  const taskStatuses = Object.freeze(['未开始', '进行中', '已结束']);
  const notificationChannels = Object.freeze({email: '邮箱', wecom: '企微消息', app: '博商管理 APP 消息'});
  const defaultNotificationChannels = Object.freeze(['app']);
  const photoKinds = result => result === 'missing' ? ['scene'] : ['overall', 'label'];

  function owner(asset) {
    if (asset.userId) return M.person(asset.userId);
    const {name, team} = M.assignment(asset);
    const matches = M.people.filter(person => person.name === name?.trim() && (!team?.trim() || person.team === team.trim()));
    return matches.length === 1 ? matches[0] : undefined;
  }

  function scopeAssets(assets) {
    const candidates = [];
    for (const asset of assets) {
      if (asset.deleted) continue;
      const holder = owner(asset);
      const assignment = M.assignment(asset);
      const currentTeam = assignment.team?.trim() || holder?.team || '';
      candidates.push({id: asset.id, number: asset.number, name: asset.name, spec: asset.spec, quantity: asset.quantity,
        unit: asset.unit, property: M.assetProperty(asset), team: currentTeam, userName: holder?.name || assignment.name, holder});
    }
    return candidates;
  }

  const chinaDateTimeInput = date => new Date(date.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 16);
  const chinaDateInput = date => chinaDateTimeInput(date).slice(0, 10);
  const earliestNotificationTime = (now = new Date()) => chinaDateTimeInput(new Date(now.getTime() + 60 * 1000));

  function defaultNotificationTime(start, now = new Date()) {
    if (!start) return '';
    const morning = start + 'T09:00';
    const earliest = earliestNotificationTime(now);
    return morning < earliest ? earliest : morning;
  }
  const nextDay = date => new Date(date.getTime() + 24 * 60 * 60 * 1000);

  function chinaDay(value) {
    if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(value + 'T00:00:00+08:00');
    return Number.isFinite(date.getTime()) && chinaDateInput(date) === value ? date : null;
  }

  function windowStatus(task, now = Date.now()) {
    if (task.startsAt && now < Date.parse(task.startsAt)) return '未开始';
    if (task.endsAt && now >= Date.parse(task.endsAt)) return '已结束';
    return '盘点中';
  }

  const hasIndependentWindow = notice => Boolean(notice?.startsAt && notice?.endsAt);

  function noticeWindow(task, notice) {
    const window = hasIndependentWindow(notice) ? notice : task;
    if (window.startDate && window.endDate || !window.startsAt || !window.endsAt) return window;
    const {start, end} = dates(window);
    return {startsAt: chinaDay(start).toISOString(), endsAt: nextDay(chinaDay(end)).toISOString(),
      startDate: start, endDate: end};
  }

  function notificationAt(task, notice) {
    const created = notice?.sentAt || task.sentAt || '';
    const planned = notice?.notifyAt || (!(notice?.round > 1) && task.notifyAt) || noticeWindow(task, notice).startsAt;
    return planned && (!created || Date.parse(planned) > Date.parse(created)) ? planned : created;
  }

  function deliveryChannels(task, notice) {
    return notice?.channels || task.channels || defaultNotificationChannels;
  }

  function notificationBoundaries(task, notice) {
    if (task.stoppedAt) return {};
    const {startsAt, endsAt} = noticeWindow(task, notice);
    const notifyAt = notificationAt(task, notice);
    const retryAt = notice.deliveryFailures && notifyAt ? new Date(Date.parse(notifyAt) + 60_000).toISOString() : '';
    return {startsAt, endsAt, notifyAt, retryAt};
  }

  function notificationDelivery(task, notice, now = Date.now()) {
    const scheduled = notificationAt(task, notice);
    const scheduledAt = scheduled ? Date.parse(scheduled) : -Infinity;
    const cutoff = Date.parse(noticeWindow(task, notice).endsAt) || Infinity;
    const clock = statusTime(task, now);
    return deliveryChannels(task, notice).map(channel => {
      // Demo delivery outcomes can simulate a transient or repeated provider failure.
      const failures = notice.deliveryFailures?.[channel] || 0;
      const slots = failures ? [scheduledAt, scheduledAt + 60_000, ...(notice.deliveryRetries || []).map(Date.parse)] : [scheduledAt];
      const attempts = slots
        .filter(time => time <= clock && time < cutoff && (!task.stoppedAt || time < Date.parse(task.stoppedAt)));
      return {channel, sent: attempts.length > failures, failed: attempts.length > 0 && attempts.length <= failures};
    });
  }

  function notificationReady(task, notice, now = Date.now()) {
    return notificationDelivery(task, notice, now).some(channel => channel.sent);
  }

  function canRetryNotification(task, notice, now = Date.now()) {
    if (task.stoppedAt || windowStatus(noticeWindow(task, notice), now) === '已结束') return false;
    const {retryAt} = notificationBoundaries(task, notice);
    if (!retryAt || Date.parse(retryAt) > now) return false;
    return notificationDelivery(task, notice, now).every(channel => channel.failed);
  }

  function retryNotifications(tasks, taskId, now = new Date()) {
    return tasks.map(task => task.id !== taskId ? task : {...task, recipients: task.recipients.map(notice =>
      canRetryNotification(task, notice, now.getTime()) ? {...notice,
        deliveryRetries: [...(notice.deliveryRetries || []), now.toISOString()]} : notice)});
  }

  function notificationOpened(task, notice) {
    if (!notice.openedAt) return false;
    const delivery = notificationAt(task, notice);
    return !delivery || Date.parse(notice.openedAt) >= Date.parse(delivery);
  }

  function refreshAtBoundary(windows, refresh) {
    const now = Date.now();
    const boundaries = windows.flatMap(window => [window.startsAt, window.endsAt, window.notifyAt, window.retryAt])
      .map(Date.parse).filter(time => time > now);
    if (boundaries.length) return setTimeout(refresh, Math.min(Math.min(...boundaries) - now, 2147483647));
  }

  function validWindow({start, end}, now) {
    const startsAt = chinaDay(start);
    const lastDay = chinaDay(end);
    if (!startsAt || !lastDay) throw new Error('请填写有效的盘点开始日期和结束日期');
    if (lastDay < startsAt) throw new Error('结束日期不能早于开始日期');
    const endsAt = nextDay(lastDay);
    if (endsAt <= now) throw new Error('结束日期不能早于今天');
    return {startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), startDate: start, endDate: end};
  }

  function notificationSettings(values, window, now) {
    const value = String(values.notifyTime ?? defaultNotificationTime(window.startDate, now));
    const notifyAt = new Date(value + ':00+08:00');
    if (!chinaDay(value.slice(0, 10)) || !/T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) ||
      !Number.isFinite(notifyAt.getTime()) || chinaDateTimeInput(notifyAt) !== value) {
      throw new Error('请填写有效的发送通知时间');
    }
    if (notifyAt <= now) throw new Error('发送通知时间须晚于当前时间');
    if (notifyAt >= new Date(window.endsAt)) throw new Error('发送通知时间须在本轮截止前');
    const channels = [...new Set(values.channels ?? defaultNotificationChannels)];
    if (!channels.length || channels.some(channel => !Object.hasOwn(notificationChannels, channel))) {
      throw new Error('请至少选择一种有效的发送方式');
    }
    return {notifyAt: notifyAt.toISOString(), channels};
  }

  function createTask(assets, values, selection, now = new Date()) {
    const title = values.title.trim();
    if (!title || title.length > 80) throw new Error('请输入盘点名称，最多 80 字');
    const window = validWindow(values, now);
    const notification = notificationSettings(values, window, now);
    if (!selection.size) throw new Error('请至少勾选一项资产');
    const assigned = scopeAssets(assets).filter(asset => selection.has(asset.id) && asset.holder &&
      selection.get(asset.id) === asset.holder.id);
    if (assigned.length !== selection.size) throw new Error('部分所选资产已删除或使用人有变更，请重新核对勾选项');
    const recipients = new Map();
    for (const {holder, ...asset} of assigned) {
      if (!recipients.has(holder.id)) recipients.set(holder.id, {id: crypto.randomUUID(), userId: holder.id,
        name: holder.name, assets: [], openedAt: '', submittedAt: ''});
      recipients.get(holder.id).assets.push(asset);
    }
    return {id: crypto.randomUUID(), title, ...window, ...notification, sentAt: now.toISOString(),
      recipients: [...recipients.values()]};
  }

  function canEditPlan(task, now = Date.now()) {
    return !task.stoppedAt && windowStatus(noticeWindow(task), now) === '未开始' &&
      task.recipients.every(notice => !notice.assets.some(asset => submissionTime({notice, asset})) &&
        !(notice.round > 1) && !notificationReady(task, notice, now));
  }

  function editPlan(tasks, taskId, revision, assets, values, selection, now = new Date()) {
    const task = tasks.find(item => item.id === taskId);
    if (!task || !canEditPlan(task, now.getTime())) throw new Error('盘点已开始或通知已发送，无法修改计划');
    if ((task.planRevision || 0) !== revision) throw new Error('计划已被修改，请返回任务详情后重新打开');
    const {title, startsAt, endsAt, startDate, endDate, recipients, notifyAt, channels} = createTask(assets, values, selection, now);
    if (startDate < chinaDateInput(now)) throw new Error('开始日期不能早于今天');
    const previousIds = new Map(task.recipients.map(notice => [notice.userId, notice.id]));
    const revised = {...task, title, startsAt, endsAt, startDate, endDate, notifyAt, channels, planRevision: revision + 1,
      recipients: recipients.map(notice => ({...notice, id: previousIds.get(notice.userId) || notice.id, sentAt: now.toISOString()}))};
    return tasks.map(item => item === task ? revised : item);
  }

  function canExtendRound(task, notice, now = Date.now()) {
    if (task.stoppedAt) return false;
    const window = noticeWindow(task, notice);
    if ((notice && !(notice.round > 1)) || !window.startsAt || !window.endsAt || windowStatus(window, now) !== '盘点中') return false;
    return currentLines(task).some(line => (notice ? line.notice === notice : !hasIndependentWindow(line.notice)) &&
      ['待提交', '待复核', '复盘待提交'].includes(lineStatus(task, line, now)));
  }

  function extendRound(tasks, taskId, noticeId, end, now = new Date()) {
    const task = tasks.find(item => item.id === taskId);
    const notice = noticeId && task?.recipients.find(item => item.id === noticeId);
    if (!task || noticeId && !notice || !canExtendRound(task, notice, now.getTime())) {
      throw new Error('本轮尚未开始、已截止或已完成，无法延长截止日期');
    }
    const {start, end: currentEnd} = dates(noticeWindow(task, notice));
    const window = validWindow({start, end}, now);
    if (end <= currentEnd) throw new Error('新结束日期须晚于当前结束日期');
    const revised = notice ? {...task, recipients: task.recipients.map(item => item === notice ? {...item, ...window} : item)} :
      {...task, ...window};
    return tasks.map(item => item === task ? revised : item);
  }

  function read() {
    const tasks = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (!Array.isArray(tasks)) throw new Error('盘点数据无法读取');
    return tasks;
  }

  function deletePlan(tasks, taskId) {
    const task = tasks.find(item => item.id === taskId);
    if (!task || progress(task).status !== '未开始') throw new Error('只有未开始的盘点计划可以删除');
    return tasks.filter(item => item !== task);
  }

  function stopPlan(tasks, taskId, now = new Date()) {
    const task = tasks.find(item => item.id === taskId);
    if (!task || progress(task, now.getTime()).status !== '进行中') throw new Error('只有进行中的盘点计划可以中止');
    return tasks.map(item => item === task ? {...task, stoppedAt: now.toISOString()} : item);
  }

  function change(update) {
    const save = async () => {
      const tasks = read();
      const next = await update(tasks);
      if (next !== tasks) localStorage.setItem(storageKey, JSON.stringify(next));
      return next;
    };
    return navigator.locks ? navigator.locks.request(storageKey, save) : Promise.resolve().then(save);
  }

  function currentLines(task) {
    const lines = new Map();
    for (const notice of task.recipients) for (const asset of notice.assets) lines.set(asset.id, {notice, asset});
    return [...lines.values()];
  }

  function statusTime(task, now) {
    return task.stoppedAt ? Math.min(now, Date.parse(task.stoppedAt)) : now;
  }

  // Older notices stored one submission timestamp for the whole asset list.
  const submissionTime = ({asset, notice}) => asset.submittedAt ?? notice.submittedAt ?? '';

  function reviewRecord(task, {asset, notice}, now = Date.now()) {
    if (asset.review) return asset.review;
    const {endsAt} = noticeWindow(task, notice);
    if (!submissionTime({asset, notice}) || windowStatus({endsAt}, statusTime(task, now)) !== '已结束') return null;
    return {decision: 'skipped', reason: '本轮盘点截止时尚未复核，系统自动跳过。', by: '系统', at: endsAt};
  }

  function lineStatus(task, {asset, notice}, now = Date.now()) {
    const review = reviewRecord(task, {asset, notice}, now);
    if (review?.decision === 'approved') return '已通过';
    if (review?.decision === 'returned') return task.stoppedAt ? '已中止' : '复盘待提交';
    if (review?.decision === 'skipped') return '已跳过复核';
    if (submissionTime({asset, notice})) return task.stoppedAt ? '已中止' : '待复核';
    const status = windowStatus(noticeWindow(task, notice), statusTime(task, now));
    if (status === '已结束') return '已超期';
    if (task.stoppedAt) return '已中止';
    if (notice.round > 1) return '复盘待提交';
    return status === '未开始' ? status : '待提交';
  }

  function progress(task, now = Date.now()) {
    const lines = currentLines(task);
    const statuses = lines.map(line => lineStatus(task, line, now));
    const done = lines.filter(submissionTime).length;
    const passed = statuses.filter(value => value === '已通过').length;
    const skipped = statuses.filter(value => value === '已跳过复核').length;
    const issues = lines.filter(line => submissionTime(line) && line.asset.result !== 'matched').length;
    const people = new Set(lines.map(({notice}) => notice.userId));
    const pending = new Set(lines.filter(line => !submissionTime(line)).map(({notice}) => notice.userId));
    const inProgress = lines.some((line, index) => ['待提交', '待复核'].includes(statuses[index]) ||
      statuses[index] === '复盘待提交' && !line.asset.review);
    const status = task.stoppedAt ? '已结束' : inProgress ? '进行中' : statuses.includes('未开始') ? '未开始' : '已结束';
    return {done, count: lines.length, passed, skipped, issues, submitted: people.size - pending.size, people: people.size, status,
      awaitingReview: statuses.filter(value => value === '待复核').length,
      overdue: statuses.filter(value => value === '已超期').length};
  }

  function reviewProgress(task) {
    let submitted = 0;
    let reviewed = 0;
    for (const notice of task.recipients) {
      const assets = notice.assets.filter(asset => submissionTime({notice, asset}));
      submitted += assets.length;
      reviewed += assets.filter(({review}) => review?.decision === 'approved' || review?.decision === 'returned').length;
    }
    return {submitted, reviewed};
  }

  function noticeFor(tasks, noticeId, userId) {
    for (const task of tasks) {
      const notice = task.recipients.find(person => person.id === noticeId && person.userId === userId);
      if (notice) return {task, notice};
    }
    return null;
  }

  function updateNotice(tasks, {task, notice}, changes) {
    const updated = {...notice, ...changes};
    return tasks.map(row => row === task ? {...row, recipients: task.recipients.map(person => person === notice ? updated : person)} : row);
  }

  function openNotice(tasks, noticeId, userId) {
    const item = noticeFor(tasks, noticeId, userId);
    return item && !item.task.stoppedAt && !notificationOpened(item.task, item.notice) && notificationReady(item.task, item.notice) ?
      updateNotice(tasks, item, {openedAt: new Date().toISOString()}) : tasks;
  }

  function validateAnswer(asset, answer) {
    const prefix = asset.number + ' · ';
    if (!answer || !Object.hasOwn(results, answer.result)) throw new Error(prefix + '请选择盘点结果');
    const {assetCondition, labelCondition} = answer;
    if (!Object.hasOwn(conditions, assetCondition)) throw new Error(prefix + '请选择资产状态');
    if (!Object.hasOwn(conditions, labelCondition)) throw new Error(prefix + '请选择标签状态');
    const remark = String(answer.remark || '').trim();
    if (remark.length > 200) throw new Error(prefix + '盘点备注最多 200 字');
    const location = String(answer.location || '').trim();
    const quantity = answer.result === 'missing' ? '0' : String(answer.quantity || '').trim();
    if (!location || location.length > 100) throw new Error(prefix + '请填写实际存放地点或查找地点，最多 100 字');
    if (!/^\d{1,9}$/.test(quantity) || answer.result !== 'missing' && Number(quantity) < 1) throw new Error(prefix + '请填写有效的实盘数量');
    if (answer.result === 'matched' && Number(quantity) !== Number(asset.quantity)) throw new Error(prefix + '实盘数量与台账不一致，请选择「信息不符」');
    if (answer.result !== 'matched' && !remark) throw new Error(prefix + '请填写差异说明');
    const photos = (answer.photos || []).filter(photo => photoKinds(answer.result).includes(photo.kind));
    if (photos.some(photo => !/^[\da-f-]{36}$/i.test(photo.id))) throw new Error(prefix + '有照片无法读取，请重新添加');
    return {result: answer.result, assetCondition, labelCondition, remark, location, countedQuantity: quantity, photos};
  }

  function submit(tasks, noticeId, userId, answers) {
    const item = noticeFor(tasks, noticeId, userId);
    if (!item) throw new Error('当前账号无权提交此盘点');
    if (item.task.stoppedAt) throw new Error('盘点已中止，无法提交');
    const {task, notice} = item;
    if (!notice.assets.some(asset => answers.has(asset.id))) throw new Error('找不到要提交的盘点资产');
    const pending = notice.assets.filter(asset => answers.has(asset.id) && !submissionTime({notice, asset}));
    if (!pending.length) return tasks;
    const now = Date.now();
    const status = windowStatus(noticeWindow(item.task, item.notice), now);
    if (status !== '盘点中') throw new Error('盘点' + status + '，当前无法提交');
    const date = new Date(now).toISOString();
    const latest = new Map(currentLines(task).map(line => [line.asset.id, line.notice.id]));
    const submitted = new Map(pending.map(asset => {
      if (latest.get(asset.id) !== notice.id) throw new Error('该资产的盘点轮次已更新，请重新打开');
      return [asset.id, {...asset, ...validateAnswer(asset, answers.get(asset.id)), submittedAt: date}];
    }));
    const assets = notice.assets.map(asset => submitted.get(asset.id) || asset);
    return updateNotice(tasks, item, {assets, openedAt: notice.openedAt || date});
  }

  function review(tasks, taskId, noticeId, assetId, decision, reason) {
    const task = tasks.find(item => item.id === taskId);
    if (task?.stoppedAt) throw new Error('盘点已中止，无法复核');
    const line = task && currentLines(task).find(item => item.asset.id === assetId && item.notice.id === noticeId);
    if (!line || !submissionTime(line) || line.asset.review) throw new Error('这条盘点记录已更新，请重新打开');
    const now = Date.now();
    if (lineStatus(task, line, now) === '已跳过复核') throw new Error('本轮盘点已截止，系统已跳过复核');
    if (!['approved', 'returned'].includes(decision)) throw new Error('请选择复核结果');
    reason = String(reason || '').trim();
    if (reason.length > 200 || (decision === 'returned' || line.asset.result !== 'matched') && !reason) {
      throw new Error(decision === 'returned' ? '请填写退回原因，最多 200 字' : '请填写异常处理说明，最多 200 字');
    }
    const review = {decision, reason, by: '资产管理员', at: new Date(now).toISOString()};
    return updateNotice(tasks, {task, notice: line.notice}, {assets: line.notice.assets.map(asset =>
      asset === line.asset ? {...asset, review} : asset)});
  }

  function appendReissue(tasks, task, line, settings, now) {
    const {id, number, name, spec, quantity, unit, property, team, userName} = line.asset;
    const {userId, name: recipient} = line.notice;
    const notice = {id: crypto.randomUUID(), userId, name: recipient, ...settings, round: (line.notice.round || 1) + 1,
      sentAt: now.toISOString(), reason: line.asset.review.reason, previous: line.notice.id,
      assets: [{id, number, name, spec, quantity, unit, property, team, userName}], openedAt: '', submittedAt: ''};
    return tasks.map(item => item === task ? {...task, recipients: [...task.recipients, notice]} : item);
  }

  function returnAndReissue(tasks, taskId, noticeId, assetId, reason) {
    const returned = review(tasks, taskId, noticeId, assetId, 'returned', reason);
    const task = returned.find(item => item.id === taskId);
    const line = currentLines(task).find(item => item.asset.id === assetId);
    const now = new Date(line.asset.review.at);
    const window = hasIndependentWindow(line.notice) ? noticeWindow(task, line.notice) : {};
    const scheduled = notificationAt(task, line.notice);
    const settings = {...window, notifyAt: Date.parse(scheduled) > now.getTime() ? scheduled : now.toISOString(),
      channels: deliveryChannels(task, line.notice)};
    return appendReissue(returned, task, line, settings, now);
  }

  const moment = value => value ? new Intl.DateTimeFormat('zh-CN', {timeZone: 'Asia/Shanghai', dateStyle: 'medium', timeStyle: 'short'}).format(new Date(value)) : '—';
  const dates = window => ({
    start: window.startDate || (window.startsAt ? chinaDateInput(new Date(window.startsAt)) : '—'),
    end: window.endDate || (window.endsAt ? chinaDateInput(new Date(window.endsAt)) : '—')
  });
  function period(window) {
    if (!window.startsAt || !window.endsAt) return '—';
    const {start, end} = dates(window);
    return start === end ? start : start + ' 至 ' + end;
  }
  const link = noticeId => 'mobile.html?notice=' + encodeURIComponent(noticeId);
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char =>
    ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]);

  window.AssetInventory = {storageKey, results, conditions, scopeAssets, createTask, read, change, progress, reviewProgress, chinaDateInput, windowStatus, refreshAtBoundary,
    noticeWindow, notificationAt, notificationDelivery, notificationReady, canRetryNotification, retryNotifications,
    notificationOpened, notificationBoundaries, notificationChannels, deliveryChannels,
    defaultNotificationTime, earliestNotificationTime, chinaDateTimeInput, currentLines, lineStatus, lineStatuses, taskStatuses,
    noticeFor, openNotice, submissionTime, submit, validateAnswer, review, reviewRecord,
    returnAndReissue, canEditPlan, editPlan, canExtendRound, extendRound, deletePlan, stopPlan,
    photoKinds, moment, dates, period, link, escape: escapeHtml};
})();
