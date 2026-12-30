(() => {
  'use strict';

  const M = FixedAssetsModel;
  const I = AssetInventory;
  const E = InventoryEvidence;
  const {escape: e, moment} = I;
  const root = document.getElementById('inventory-h5');
  const sourceSheet = document.getElementById('photo-source');
  const examples = document.getElementById('photo-examples');
  const loginInfo = document.getElementById('login-info');
  const showPhoto = E.viewer();
  const refreshGallery = E.mountGallery(root, showPhoto);
  const sessionKey = 'erp-inventory-demo-user';
  const demoPhones = new Map(M.people.map((person, index) => ['1990000' + String(index + 1).padStart(4, '0'), person]));
  const demoCode = '246810';
  const drafts = new Map();
  const listScroll = new Map();
  const priority = ['复盘待提交', '待提交', '已超期', '未开始', '待复核', '已通过', '已跳过复核', '已中止'];
  const colors = {'已通过': 'green', '复盘待提交': 'amber', '已超期': 'amber', '待提交': 'amber', '待复核': 'blue', '已中止': 'amber'};
  let employee = M.person(sessionStorage.getItem(sessionKey)) || null;
  let loginMode = 'sms';
  let codeForPhone = '';
  let page;
  let editing;
  let selectedSlot;
  let boundaryTimer;
  let saving = false;

  const badge = (status, count = '') => '<span class="badge ' + (colors[status] || '') + '" data-line-status="' + e(status) + '">' +
    e(status) + (count ? ' ' + count : '') + '</span>';
  const round = notice => '第 ' + (notice.round || 1) + ' 轮';
  const assetLink = (noticeId, assetId) => I.link(noticeId) + '&asset=' + encodeURIComponent(assetId);
  const draftKey = (notice, asset) => notice.id + '/' + asset.id;
  const canAnswer = (task, notice) => !task.stoppedAt && !notice.submittedAt && I.windowStatus(I.noticeWindow(task, notice)) === '盘点中';
  const conditionNames = ['assetCondition', 'labelCondition'];

  function header(title, back) {
    return '<header class="h5-header' + (back ? ' h5-navbar' : ' h5-inbox-header') + '"><div class="h5-heading">' +
      (back ? '<a data-route data-back href="' + e(back.href) + '" aria-label="‹ ' + e(back.label) + '" class="h5-back">' +
        '<span aria-hidden="true"></span>返回</a>' : '') + '<h1 tabindex="-1">' + e(title) + '</h1>' +
      (employee ? '<button class="link" type="button" id="logout">切换账号</button>' : '') + '</div>' +
      (!back && employee ? '<p class="h5-account">' + e(employee.name + ' · ' + employee.id) + '</p>' : '') + '</header>';
  }

  function login() {
    const sms = loginMode === 'sms';
    const title = sms ? '验证码登录' : loginMode === 'wecom' ? '企微登录' : '账号登录';
    const fields = sms ? '<div class="login-field"><span class="login-prefix">+86</span>' +
      '<input name="phone" type="tel" inputmode="numeric" autocomplete="off" maxlength="11" aria-label="手机号" placeholder="请输入手机号" required></div>' +
      '<div class="login-field"><input name="code" inputmode="numeric" autocomplete="off" maxlength="6" aria-label="验证码" placeholder="请输入验证码" required>' +
      '<button type="button" class="link" data-send-code>获取验证码</button></div>' +
      '<div class="login-demo"><button class="link" type="button" data-demo-phone>使用演示手机号</button><p role="status"></p></div>' :
      '<label class="login-account">员工账号<select name="employee" required><option value="">请选择演示账号</option>' +
      M.people.map(person => '<option value="' + e(person.id) + '">' + e(person.name + '（' + person.id + '）') + '</option>').join('') + '</select></label>';
    return '<section class="h5-login" aria-labelledby="login-title">' +
      '<img class="login-brand" src="bosum-logo.png" alt="博商管理科学研究院" width="453" height="140">' +
      '<h1 id="login-title" tabindex="-1">' + title + '</h1><form id="demo-login">' + fields + errorField() +
      '<div class="login-actions"><button class="primary login-submit" type="submit">' + (sms ? '登录' : '登录并继续') + '</button>' +
      '<button class="link login-switch" type="button" data-login-mode="' + (sms ? 'account' : 'sms') + '">' +
      (sms ? '账号登录' : '验证码登录') + '</button></div></form>' +
      '<p class="login-policy">查看<button type="button" class="link" data-login-info="terms">《用户协议》</button>和' +
      '<button type="button" class="link" data-login-info="privacy">《隐私政策》</button></p>' +
      (loginMode === 'wecom' ? '' : '<div class="login-other"><p>其他登录方式</p><button type="button" class="login-wecom" ' +
        'data-login-mode="wecom" aria-label="企微登录"><img src="wecom-icon.png" alt="" width="81" height="71"></button></div>') + '</section>';
  }

  function useDemoPhone(form) {
    const noticeId = new URLSearchParams(location.hash ? location.hash.slice(1) : location.search).get('notice');
    const recipient = I.read().flatMap(task => task.recipients).find(notice => notice.id === noticeId);
    const [phone, person] = [...demoPhones].find(([, person]) => person.id === (recipient?.userId || 'B00000')) || [...demoPhones][0];
    if (form.elements.phone.value !== phone) form.elements.code.value = '';
    form.elements.phone.value = phone;
    form.querySelector('[role="alert"]').hidden = true;
    form.querySelector('[role="status"]').textContent = '演示账号 · ' + person.name;
  }

  function requestCode(form) {
    const phone = form.elements.phone.value.trim();
    if (!demoPhones.has(phone)) {
      showError(form, '请输入演示手机号，或点击「使用演示手机号」。');
      return;
    }
    codeForPhone = phone;
    form.querySelector('[role="alert"]').hidden = true;
    form.querySelector('[role="status"]').textContent = '演示验证码 ' + demoCode;
    form.elements.code.focus();
  }

  function latestLines(task, notice) {
    const records = task.stoppedAt ? {...task, recipients: task.recipients.filter(item => item.submittedAt)} : task;
    const latest = new Map(I.currentLines(records).filter(line => line.notice.userId === employee.id).map(line => [line.asset.id, line]));
    return notice.assets.map(asset => latest.get(asset.id)).filter(Boolean)
      .map(line => ({...line, status: I.lineStatus(task, line)}));
  }

  function statusSummary(lines) {
    const counts = new Map();
    for (const line of lines) counts.set(line.status, (counts.get(line.status) || 0) + 1);
    return '<div class="h5-status-summary">' + priority.filter(status => counts.has(status)).map(status => badge(status, counts.get(status))).join('') + '</div>';
  }

  function planStatusLabel(status) {
    return '<span class="h5-plan-status" data-plan-status="' + e(status) + '">' + e(status) + '</span>';
  }

  function inventoryDates(task, notice) {
    const window = I.noticeWindow(task, notice);
    const {start, end} = I.dates(window);
    if (start === '—') return end === '—' ? '未设置' : '截至 ' + end;
    if (end === '—') return start + ' 起';
    return start === end ? start : start + ' 至 ' + end;
  }

  function inbox(tasks) {
    const notices = tasks.flatMap(task => {
      const recipients = [...task.recipients].reverse().filter(person => person.userId === employee.id && I.notificationReady(task, person));
      if (!recipients.length) return [];
      const planStatus = I.progress(task).status;
      return recipients.flatMap(notice => {
        const lines = latestLines(task, notice);
        if (task.stoppedAt && (!notice.submittedAt || !lines.length)) return [];
        const item = {task, notice, lines, planStatus};
        const extensions = task.stoppedAt ? [] : notice.extensionNotices || [];
        return [...extensions.map(extension => ({...item, extension, sentAt: extension.sentAt})),
          {...item, sentAt: I.notificationAt(task, notice)}];
      });
    }).sort((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt));
    return header('盘点消息') + '<section class="h5-body h5-inbox" aria-label="个人盘点消息">' + (notices.length ? notices.map(({task, notice, lines, planStatus, extension}) => {
      return '<article class="message"><a class="h5-message-link" data-route href="' + I.link(notice.id) + '">' +
        '<span class="h5-list-icon notice-icon" aria-hidden="true"></span>' +
        '<div class="h5-message-main"><strong>' +
        e(task.title) + (extension ? ' · 盘点延期' : '') + '</strong>' + statusSummary(lines) +
        '<div class="muted h5-message-details">' + planStatusLabel(planStatus) + '<span>' + round(notice) +
        (notice.round > 1 ? '复盘' : '盘点') + ' · ' + lines.length + ' 项资产</span>' +
        '<span class="h5-message-date">盘点时间 <span>' + e(inventoryDates(task, notice)) + '</span></span>' +
        (extension ? '<span class="h5-extension-note">结束日期延至 ' + e(extension.endDate) + '</span>' : '') + '</div></div></a></article>';
    }).join('') : '<p class="empty h5-inbox-empty"><span class="h5-list-icon notice-icon" aria-hidden="true"></span>当前账号暂无盘点通知</p>') + '</section>';
  }

  function reasonFor(task, {asset, notice}) {
    if (asset.review?.decision === 'returned') return {label: '退回原因', text: asset.review.reason};
    if (!notice.reason) return null;
    const previous = task.recipients.find(item => item.id === notice.previous)?.assets.find(item => item.id === asset.id);
    return {label: previous?.review?.decision === 'returned' ? '退回原因' : '复盘原因', text: notice.reason};
  }

  function answer(draft) {
    return draft && {...draft, photos: draft.photos.map(({id, kind}) => ({id, kind}))};
  }

  function draftComplete(notice, asset) {
    try { I.validateAnswer(asset, answer(drafts.get(draftKey(notice, asset)))); return true; }
    catch { return false; }
  }

  function listPage() {
    const {task, notice, lines} = page;
    const editable = notice.assets.length > 1 && canAnswer(task, notice);
    const ready = editable ? notice.assets.filter(asset => draftComplete(notice, asset)).length : 0;
    return header('个人资产盘点', {href: 'mobile.html', label: '盘点消息'}) + '<div class="h5-body h5-plan-page">' +
      '<section class="h5-task h5-plan"><header><p class="h5-plan-round">' + round(notice) + (notice.round > 1 ? '复盘' : '盘点') + '</p>' +
      planStatusLabel(I.progress(task).status) + '</header><h2>' + e(task.title) + '</h2>' +
      '<p class="h5-round-time"><span class="h5-calendar-icon" aria-hidden="true"></span><span>盘点时间 ' +
      e(inventoryDates(task, notice)) + '</span></p>' +
      statusSummary(lines) + '</section>' +
      '<section class="h5-assets" aria-labelledby="asset-list-title"><div class="h5-list-heading"><h2 id="asset-list-title">资产清单</h2>' +
      '<span class="muted">共 ' + lines.length + ' 项</span></div>' + assetRows() + '</section>' +
      (editable ? '<form id="batch-response">' + errorField() + '<footer class="h5-submit"><span>材料齐全 <b>' + ready + ' / ' + notice.assets.length +
        '</b></span><button type="submit" class="primary"' + (ready !== notice.assets.length ? ' disabled' : '') +
        '>提交盘点结果</button></footer></form>' : '') + '</div>';
  }

  function assetRows() {
    const items = [...page.lines].sort((a, b) => priority.indexOf(a.status) - priority.indexOf(b.status));
    const rows = items.map(line => {
      const {asset, notice, status} = line;
      const draft = drafts.get(draftKey(notice, asset));
      const progress = canAnswer(page.task, notice) && draft?.result ? draftComplete(notice, asset) ? '材料齐全' : '填写中' : '';
      const reason = reasonFor(page.task, line);
      return '<li class="h5-asset-row"><a data-route data-asset-row href="' + e(assetLink(page.notice.id, asset.id)) + '">' +
        '<span class="h5-list-icon asset-icon" aria-hidden="true"></span><div class="h5-asset-row-content">' +
        '<div class="h5-row-main"><strong>' + e(asset.name) + '</strong>' + badge(status) + '</div>' +
        '<div class="h5-row-meta muted"><span class="h5-row-code">' + e(asset.number) + '</span><span>' + round(notice) + '</span>' +
        (asset.result ? '<span>' + e(I.results[asset.result]) + '</span>' : '') +
        (progress ? '<span class="h5-draft-state">' + progress + '</span>' : '') + '</div>' +
        (reason?.text ? '<p class="h5-row-reason"><strong>' + reason.label + '</strong> ' + e(reason.text) + '</p>' : '') +
        '</div></a></li>';
    }).join('');
    return rows ? '<ul class="h5-asset-list">' + rows + '</ul>' : '<p class="empty">暂无盘点资产</p>';
  }

  function reasonCard(reason) {
    return reason?.text ? '<section class="h5-review-reason"><h2>' + reason.label + '</h2><p>' + e(reason.text) + '</p></section>' : '';
  }

  function submissionRecord(task, line) {
    const {notice, asset} = line;
    const review = I.reviewRecord(task, line);
    const result = I.results[asset.result];
    const resultIcon = {matched: '✓', mismatch: '!', missing: '?'}[asset.result];
    const count = asset.countedQuantity == null ? '—' : [String(asset.countedQuantity), asset.unit].filter(Boolean).join(' ');
    const fields = [
      ['资产状态', I.conditions[asset.assetCondition] || '未记录'], ['标签状态', I.conditions[asset.labelCondition] || '未记录'],
      [asset.result === 'missing' ? '查找地点' : '实盘地点', asset.location || '—'], ['实盘数量', count]
    ];
    const photos = E.gallery(asset.photos, asset.result);
    return '<div class="h5-record">' + (result || notice.submittedAt ? '<div class="h5-record-heading">' +
      (result ? '<p class="h5-record-result" data-result="' + e(asset.result) + '"><span aria-hidden="true">' +
        resultIcon + '</span><strong>' + e(result) + '</strong></p>' : '') +
      (notice.submittedAt ? '<p class="h5-record-time">已提交 · <time datetime="' + e(notice.submittedAt) + '">' +
        e(moment(notice.submittedAt)) + '</time></p>' : '') + '</div>' : '') +
      (notice.submittedAt ? '<dl class="h5-record-fields">' + fields.map(([label, value]) =>
        '<div><dt>' + e(label) + '</dt><dd>' + e(value) + '</dd></div>').join('') + '</dl>' : '') +
      (asset.remark ? '<p class="remark h5-record-note"><strong>备注：</strong>' + e(asset.remark) + '</p>' : '') +
      (photos ? '<section class="h5-record-photos"><h3>盘点照片</h3>' + photos + '</section>' : '') +
      (review?.reason ? '<p class="record-note h5-record-note"><strong>' +
        (review.decision === 'returned' ? '退回原因' : '复核意见') + '</strong> ' + e(review.reason) + '</p>' : '') + '</div>';
  }

  function detailPage() {
    const {task, notice: entry, line} = page;
    const {asset, notice, status} = line;
    const editable = canAnswer(task, notice);
    const windowStatus = I.windowStatus(I.noticeWindow(task, notice));
    const previous = task.recipients.slice(0, task.recipients.indexOf(notice)).reverse().filter(item => item.userId === employee.id).flatMap(item =>
      item.assets.filter(record => record.id === asset.id).map(record => ({notice: item, asset: record})));
    return header('资产盘点详情', {href: I.link(entry.id), label: '返回资产清单'}) + '<div class="h5-body h5-detail-page">' +
      '<section class="h5-task h5-asset-detail"><header><p>' + e(task.title) + '</p>' + badge(status) + '</header>' +
      '<h2>' + e(asset.name) + '</h2><div class="h5-asset-summary"><span class="asset-number">' + e(asset.number) +
      '</span><span>台账数量 <strong data-ledger-quantity>' + e([asset.quantity, asset.unit].filter(Boolean).join(' ') || '—') +
      '</strong></span><span>' + round(notice) + '</span></div><p class="h5-round-time"><span class="h5-calendar-icon" aria-hidden="true"></span>' +
      '<span>盘点时间 <span data-round-time>' + e(inventoryDates(task, notice)) + '</span></span></p></section>' +
      reasonCard(reasonFor(task, line)) +
      (editable ? editor(notice.assets.length === 1) : notice.submittedAt ? '<section class="asset-entry h5-record-section"><h2>本轮盘点结果</h2>' +
        submissionRecord(task, line) + '</section>' : '<p class="muted h5-detail-message">' +
        ({'未开始': '本轮尚未开始，到开始日期后可提交。', '已结束': '本轮已截止，未提交盘点结果。'}[windowStatus] || '') + '</p>') +
      (previous.length ? '<section class="h5-history"><h2>历史盘点记录</h2>' + previous.map(item =>
        '<details class="history"><summary>' + round(item.notice) + ' · ' +
        (item.asset.review?.decision === 'returned' ? '已退回' : I.lineStatus(task, item)) + '</summary>' +
        submissionRecord(task, item) + '</details>').join('') + '</section>' : '') + '</div>';
  }

  function errorField() {
    return '<p class="form-error" role="alert" tabindex="-1" hidden></p>';
  }

  function radioGroup(name, title, options, startDisabled = false) {
    return '<fieldset class="answer"' + (startDisabled ? ' data-condition disabled' : '') + '><legend>' + title + '</legend><div class="choices">' +
      Object.entries(options).map(([value, label]) => '<label><input type="radio" name="' + name + '" value="' + value +
        '" required><span>' + label + '</span></label>').join('') +
      '</div></fieldset>';
  }

  function editor(single) {
    return '<form id="asset-response"><div class="asset-entry">' + radioGroup('result', '盘点结果', I.results) +
      '<div class="evidence-fields" hidden>' + radioGroup('assetCondition', '资产状态', I.conditions, true) +
      radioGroup('labelCondition', '标签状态', I.conditions, true) +
      '<label data-location-label><span>实盘地点</span><input name="location" maxlength="100" placeholder="楼层或工位" disabled required></label>' +
      '<label data-count-field>实盘数量<input type="number" inputmode="numeric" name="quantity" min="1" max="999999999" step="1" placeholder="填写数量" disabled required></label>' +
      '<label class="h5-remark"><span data-remark-label>盘点备注</span><textarea name="remark" rows="1" maxlength="200" placeholder="补充现场情况" disabled></textarea></label>' +
      '<div class="photo-choices"><div class="photo-heading"><h3>盘点照片</h3>' +
      '<button type="button" class="link" data-photo-examples>查看示例</button></div>' +
      '<div class="photo-slots">' + Object.entries(E.kinds).map(([kind, label]) => '<div class="photo-slot" data-slot="' + kind +
        '" hidden><h4>' + label + '</h4><div class="photo-row"><button type="button" class="photo-tile photo-add" data-add-photo aria-label="添加' + label +
        '"><span aria-hidden="true">+</span></button></div><p role="status" data-photo-status></p></div>').join('') +
      '</div></div></div></div>' + errorField() + '<footer class="h5-submit"><button type="submit" class="primary" disabled>' +
      (single ? '提交盘点结果' : '完成本项') + '</button></footer></form>';
  }

  function updateFields(form, result) {
    const evidence = form.querySelector('.evidence-fields');
    evidence.hidden = !result;
    for (const group of evidence.querySelectorAll('[data-condition]')) group.disabled = !result;
    form.querySelector('[type="submit"]').disabled = !result;
    const missing = result === 'missing';
    form.elements.location.disabled = form.elements.remark.disabled = !result;
    form.elements.quantity.disabled = !result || missing;
    form.elements.remark.required = result !== 'matched';
    evidence.querySelector('[data-count-field]').hidden = missing;
    evidence.querySelector('[data-location-label] span').textContent = missing ? '查找地点' : '实盘地点';
    form.elements.location.placeholder = missing ? '原存放位置或实际查找地点' : '楼层或工位';
    evidence.querySelector('[data-remark-label]').textContent = result === 'matched' ? '盘点备注（选填）' : '差异说明（必填）';
    const kinds = result ? I.photoKinds(result) : [];
    for (const slot of evidence.querySelectorAll('[data-slot]')) {
      slot.hidden = !kinds.includes(slot.dataset.slot);
      if (!slot.hidden) paintPhotos(slot);
    }
  }

  function photoStatus(slot, message, announceOnly = false) {
    const state = slot.querySelector('[data-photo-status]');
    state.classList.toggle('photo-announcement', announceOnly);
    state.textContent = message;
  }

  function paintPhotos(slot) {
    const kind = slot.dataset.slot;
    const label = E.labelFor(kind, editing.result);
    const add = slot.querySelector('[data-add-photo]');
    const images = editing.photos.filter(photo => photo.kind === kind);
    slot.querySelector('h4').textContent = label;
    add.setAttribute('aria-label', '添加' + label);
    for (const tile of slot.querySelectorAll('.photo-slot-tile')) {
      URL.revokeObjectURL(tile.querySelector('img').src);
      tile.remove();
    }
    for (const [index, photo] of images.entries()) {
      const title = label + (images.length > 1 ? ' ' + (index + 1) : '');
      add.insertAdjacentHTML('beforebegin', '<div class="photo-slot-tile" data-draft-photo="' + e(photo.id) + '">' +
        '<button type="button" class="photo-tile photo-thumb" data-preview-draft aria-label="预览' + e(title) +
        '"><img alt="" src="' + e(URL.createObjectURL(photo.file)) + '"></button>' +
        '<button type="button" class="photo-remove" data-remove-photo aria-label="移除' + e(title) +
        '"><span aria-hidden="true">×</span></button></div>');
    }
  }

  function mountEditor(form, line) {
    const key = draftKey(line.notice, line.asset);
    editing = drafts.get(key) || {result: '', assetCondition: '', labelCondition: '', location: '', quantity: '', remark: '', photos: []};
    drafts.set(key, editing);
    for (const name of ['result', ...conditionNames, 'location', 'quantity', 'remark']) form.elements[name].value = editing[name];
    updateFields(form, editing.result);
  }

  function render() {
    clearTimeout(boundaryTimer);
    if (sourceSheet.open) sourceSheet.close();
    if (examples.open) examples.close();
    selectedSlot = null;
    editing = null;
    for (const image of root.querySelectorAll('[data-preview-draft] img[src]')) URL.revokeObjectURL(image.src);
    page = null;
    try {
      root.classList.toggle('is-login', !employee);
      if (!employee) { root.innerHTML = login(); return; }
      const params = new URLSearchParams(location.hash ? location.hash.slice(1) : location.search);
      const noticeId = params.get('notice');
      const tasks = I.read();
      const personalTasks = tasks.filter(task => task.recipients.some(notice => notice.userId === employee.id));
      boundaryTimer = I.refreshAtBoundary(personalTasks.flatMap(task =>
        task.recipients.map(notice => I.notificationBoundaries(task, notice))), refresh);
      if (!noticeId) { root.innerHTML = inbox(tasks); return; }
      const match = I.noticeFor(tasks, noticeId, employee.id);
      const lines = match && latestLines(match.task, match.notice);
      const assetId = params.get('asset');
      const line = assetId && lines?.find(item => item.asset.id === assetId);
      const cancelled = match?.task.stoppedAt && (!match.notice.submittedAt || !lines.length || (assetId && !line));
      if (!match || cancelled || assetId && !line) {
        root.innerHTML = header('个人资产盘点', {href: 'mobile.html', label: '盘点消息'}) +
          '<div class="h5-body"><p class="empty" role="status">' +
          (cancelled ? '本次盘点已中止。' : '链接无效，或当前账号未收到这条盘点通知。') + '</p></div>';
        return;
      }
      page = {...match, lines, line};
      root.innerHTML = line ? detailPage() : listPage();
      const form = root.querySelector('#asset-response');
      if (form) mountEditor(form, line);
      const openedNotice = match.notice;
      const employeeId = employee.id;
      if (!match.task.stoppedAt && !I.notificationOpened(match.task, openedNotice) && I.notificationReady(match.task, openedNotice)) {
        I.change(current => I.openNotice(current, openedNotice.id, employeeId)).catch(() => {});
      }
    } catch (error) {
      root.innerHTML = header('个人资产盘点', {href: 'mobile.html', label: '盘点消息'}) + '<p class="h5-body form-error" role="alert">' + e(error.message) + '</p>';
    } finally { refreshGallery(); }
  }

  function refresh() {
    if (saving || !employee) return;
    if (editing && page?.line) {
      const updated = I.noticeFor(I.read(), page.notice.id, employee.id);
      const line = updated && latestLines(updated.task, updated.notice).find(item => item.asset.id === page.line.asset.id);
      if (line?.notice.id === page.line.notice.id && canAnswer(updated.task, line.notice)) {
        page = {...page, ...updated, line};
        root.querySelector('[data-round-time]').textContent = inventoryDates(updated.task, line.notice);
        clearTimeout(boundaryTimer);
        boundaryTimer = I.refreshAtBoundary([I.noticeWindow(updated.task, line.notice)], refresh);
        return;
      }
    }
    render();
  }

  function loadRoute() {
    render();
    root.querySelector('h1')?.focus({preventScroll: true});
    window.scrollTo(0, page && !page.line ? listScroll.get(page.notice.id) || 0 : 0);
  }

  function navigate(href, returning = false) {
    if (page && !page.line) listScroll.set(page.notice.id, window.scrollY);
    const next = new URL(href, location.href).search.slice(1) || 'inbox';
    if (returning && history.state?.inventoryPrevious === next) { history.back(); return; }
    const previous = location.hash.slice(1) || location.search.slice(1) || 'inbox';
    history.pushState({inventoryPrevious: previous}, '', '#' + next);
    loadRoute();
  }

  function showError(form, message) {
    const error = form.querySelector('[role="alert"]');
    error.textContent = message;
    error.hidden = false;
    error.focus();
  }

  root.addEventListener('click', event => {
    const {target} = event;
    if (!employee) {
      const mode = target.closest('[data-login-mode]');
      const info = target.closest('[data-login-info]');
      const form = root.querySelector('#demo-login');
      if (mode) {
        loginMode = mode.dataset.loginMode;
        codeForPhone = '';
        loadRoute();
      } else if (target.closest('[data-demo-phone]')) useDemoPhone(form);
      else if (target.closest('[data-send-code]')) requestCode(form);
      else if (info) {
        const terms = info.dataset.loginInfo === 'terms';
        loginInfo.querySelector('h2').textContent = terms ? '用户协议' : '隐私政策';
        loginInfo.querySelector('p').textContent = terms ? '正式《用户协议》请在博商管理 APP 内查看。' :
          '此演示将模拟账号和盘点数据保存在当前浏览器。正式《隐私政策》请在博商管理 APP 内查看。';
        loginInfo.showModal();
      }
      return;
    }
    const route = target.closest('[data-route]');
    if (route && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      navigate(route.href, route.hasAttribute('data-back'));
      return;
    }
    const slot = target.closest('[data-slot]');
    if (target.closest('[data-photo-examples]')) {
      const kinds = I.photoKinds(editing.result);
      for (const section of examples.querySelectorAll('[data-example-kind]')) {
        section.hidden = !kinds.includes(section.dataset.exampleKind);
      }
      const labelExample = examples.querySelector('[data-example-kind="label"]');
      labelExample.querySelector('h3').textContent = E.labelFor('label', editing.result);
      labelExample.querySelector('p').textContent = editing.result === 'mismatch' ?
        '拍清资产编号，或对准不符的位置拍摄。' : '对准标签近拍，确保资产编号清晰可读。';
      examples.showModal();
    } else if (target.closest('[data-add-photo]')) {
      selectedSlot = slot;
      sourceSheet.querySelector('h2').textContent = E.labelFor(slot.dataset.slot, editing.result);
      sourceSheet.showModal();
    } else if (target.closest('[data-preview-draft]')) {
      const photo = editing.photos.find(photo => photo.id === target.closest('[data-draft-photo]').dataset.draftPhoto);
      if (photo) showPhoto({label: E.labelFor(photo.kind, editing.result), file: photo.file});
    } else if (target.closest('[data-remove-photo]')) {
      const id = target.closest('[data-draft-photo]').dataset.draftPhoto;
      editing.photos = editing.photos.filter(photo => photo.id !== id);
      paintPhotos(slot);
      photoStatus(slot, '已移除照片', true);
      slot.querySelector('[data-add-photo]').focus();
    } else if (target.closest('#logout')) {
      sessionStorage.removeItem(sessionKey);
      employee = null;
      loginMode = 'sms';
      codeForPhone = '';
      drafts.clear();
      listScroll.clear();
      loadRoute();
    }
  });

  examples.addEventListener('click', ({target}) => {
    const image = target.closest('[data-example-preview]')?.querySelector('img');
    if (image) showPhoto({label: image.alt, src: image.src});
  });

  sourceSheet.addEventListener('click', ({target}) => {
    if (target === sourceSheet) { sourceSheet.close(); return; }
    const source = target.closest('[data-source]');
    if (!source || !selectedSlot) return;
    sourceSheet.close();
    sourceSheet.querySelector('#' + source.dataset.source).click();
  });

  sourceSheet.addEventListener('change', async ({target}) => {
    if (target.type !== 'file') return;
    const files = [...target.files];
    target.value = '';
    const slot = selectedSlot;
    selectedSlot = null;
    if (!files.length || !slot?.isConnected || slot.hidden) return;
    const add = slot.querySelector('[data-add-photo]');
    const draft = editing;
    add.disabled = true;
    photoStatus(slot, '正在核对照片…');
    try {
      const added = [];
      const problems = [];
      for (const file of files) {
        try {
          await E.validate(file);
          added.push({id: crypto.randomUUID(), kind: slot.dataset.slot, file});
        } catch (error) { problems.push(error.message); }
        if (!slot.isConnected || editing !== draft) return;
      }
      draft.photos.push(...added);
      paintPhotos(slot);
      if (problems.length) {
        photoStatus(slot, (added.length ? '已添加 ' + added.length + ' 张，' : '') + problems.length + ' 张未添加。' + problems[0]);
      } else photoStatus(slot, '已添加 ' + added.length + ' 张照片', true);
    } finally {
      add.disabled = false;
    }
  });

  root.addEventListener('input', ({target}) => {
    if (target.form?.id === 'asset-response' && target.type !== 'radio') editing[target.name] = target.value;
  });

  root.addEventListener('change', ({target}) => {
    const {form, name, value} = target;
    if (form?.id !== 'asset-response' || target.type !== 'radio') return;
    if (name === 'result') {
      if (value === 'missing') {
        editing.conditionsBeforeMissing = conditionNames.map(condition => editing[condition]);
        for (const condition of conditionNames) {
          editing[condition] = 'lost';
          form.elements[condition].value = 'lost';
        }
      } else if (editing.result === 'missing') {
        for (const [index, condition] of conditionNames.entries()) {
          const previous = editing.conditionsBeforeMissing[index];
          editing[condition] = previous;
          for (const radio of form.elements[condition]) radio.checked = radio.value === previous;
        }
        delete editing.conditionsBeforeMissing;
      }
    }
    editing[name] = value;
    if (name === 'result') updateFields(form, value);
  });

  async function sendNotice(form, notice) {
    const employeeId = employee.id;
    const answers = new Map(notice.assets.map(asset => [asset.id, answer(drafts.get(draftKey(notice, asset)))]));
    const evidence = notice.assets.flatMap(asset => {
      const draft = drafts.get(draftKey(notice, asset));
      return draft ? draft.photos.filter(photo => I.photoKinds(draft.result).includes(photo.kind)) : [];
    });
    const button = form.querySelector('button[type="submit"]');
    let written = false;
    saving = true;
    button.disabled = true;
    try {
      await I.change(async tasks => {
        const next = I.submit(tasks, notice.id, employeeId, answers);
        if (next !== tasks && evidence.length) {
          await E.write(evidence);
          written = true;
        }
        return next;
      });
      for (const asset of notice.assets) drafts.delete(draftKey(notice, asset));
      if (form.isConnected) loadRoute();
    } catch (error) {
      if (written) await E.write(evidence, true).catch(() => {});
      const item = I.noticeFor(I.read(), notice.id, employeeId);
      if (!item || item.task.stoppedAt) loadRoute();
      else showError(form, error.message || '提交失败，请重试');
    } finally {
      saving = false;
      button.disabled = false;
    }
  }

  root.addEventListener('submit', event => {
    event.preventDefault();
    const form = event.target;
    if (form.id === 'demo-login') {
      if (loginMode === 'sms') {
        const phone = form.elements.phone.value.trim();
        if (!codeForPhone || phone !== codeForPhone) { showError(form, '请先获取演示验证码。'); return; }
        if (form.elements.code.value.trim() !== demoCode) { showError(form, '验证码有误，请重新输入。'); return; }
        employee = demoPhones.get(phone);
      } else employee = M.person(form.elements.employee.value);
      if (!employee) return;
      codeForPhone = '';
      sessionStorage.setItem(sessionKey, employee.id);
      loadRoute();
      return;
    }
    if (saving || !employee || !page) return;
    if (form.id === 'asset-response') {
      if (form.querySelector('[data-slot]:not([hidden]) [data-add-photo]:disabled')) {
        showError(form, '照片正在处理，请稍后再试。');
        return;
      }
      const {asset, notice} = page.line;
      try { I.validateAnswer(asset, answer(editing)); }
      catch (error) { showError(form, error.message); return; }
      if (notice.assets.length === 1) sendNotice(form, notice);
      else navigate(I.link(page.notice.id), true);
    } else if (form.id === 'batch-response') sendNotice(form, page.notice);
  });

  window.addEventListener('storage', event => { if (event.key === I.storageKey) refresh(); });
  window.addEventListener('popstate', loadRoute);
  render();
  if (new URLSearchParams(location.search).has('marks')) {
    const tools = document.querySelector('.h5-mark-tools');
    tools.hidden = false;
    const view = () => !employee ? 'login' : page?.line ? 'asset' : page ? 'plan' : 'inbox';
    tools.querySelector('erp-iteration-marks').configure(window.ERPInventoryMobileMarks, {
      root, getPage: view, compact: true, documentBase: new URL('../../../', location.href).href,
      navigate(target) {
        if (!employee || target === view() || target === 'login') return;
        if (target === 'inbox') { navigate('mobile.html'); return; }
        const tasks = I.read();
        const task = page?.task || tasks.find(item => item.recipients.some(notice => available(item, notice)));
        const notice = page?.notice || task?.recipients.find(item => available(task, item));
        if (!notice) return;
        const [line] = latestLines(task, notice);
        if (target === 'asset' && line) navigate(assetLink(notice.id, line.asset.id));
        else navigate(I.link(notice.id));
      }
    });
    function available(task, notice) {
      return notice.userId === employee.id && I.notificationReady(task, notice) &&
        (!task.stoppedAt || notice.submittedAt) && latestLines(task, notice).length > 0;
    }
  }
})();
