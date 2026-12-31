(() => {
  'use strict';

  const M = FixedAssetsModel;
  const I = AssetInventory;
  const E = InventoryEvidence;
  const root = document.getElementById('inventory');
  const extendDialog = document.getElementById('extend-dialog');
  const extendForm = document.getElementById('extend-round');
  const planDialog = document.getElementById('plan-action-dialog');
  const planForm = document.getElementById('plan-action-form');
  const cancelPlanAction = document.getElementById('cancel-plan-action');
  const confirmPlanAction = document.getElementById('confirm-plan-action');
  const refreshGallery = E.mountGallery(root, E.viewer());
  const {escape: e, moment} = I;
  const key = 'inventory';
  let active = key;
  let screen = 'list';
  let taskId = '';
  let filters = {};
  let status = '';
  let lineFilter = '';
  let assetId = '';
  let sending = false;
  let banner = '';
  let boundaryTimer;
  let candidates = [];
  let visible = [];
  let assetPage = 1;
  const assetPageSize = 10;
  const selected = new Map();
  const compact = matchMedia('(max-width: 690px)');
  const assets = () => M.read() || M.seed();
  const openButton = (label, id) => '<button type="button" class="link" data-task="' + e(id) + '">' + label + '</button>';
  const back = '<button type="button" class="link back" data-action="list">‹ 返回资产盘点</button>';
  const backToTask = '<button type="button" class="link back" data-action="task-detail">‹ 返回盘点结果</button>';
  const badge = (text, kind = '') => '<span class="badge ' + kind + '">' + e(text) + '</span>';
  const channelText = (task, notice) => I.deliveryChannels(task, notice).map(channel => I.notificationChannels[channel]).join('、');
  const taskBadge = status => badge(status, {'已通过': 'green', '进行中': 'blue', '未开始': 'blue', '待复核': 'blue',
    '复盘待提交': 'blue', '已结束': 'amber', '已超期': 'amber', '已中止': 'amber'}[status]);
  const reviewLabels = {approved: '通过', returned: '退回重新盘点', skipped: '已跳过复核'};
  const fields = values => '<dl class="fields">' + values.map(([label, value]) =>
    '<div><dt>' + label + '</dt><dd>' + e(value === '' || value == null ? '—' : value) + '</dd></div>').join('') + '</dl>';
  const table = (label, headers, rows) => '<div class="table-wrap"><table aria-label="' + label + '"><thead><tr>' +
    headers.map(item => '<th scope="col">' + item + '</th>').join('') + '</tr></thead><tbody>' + rows.map(row =>
    '<tr>' + row.map(value => '<td>' + value + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  const countText = number => '共 ' + number + ' 条';
  const percent = new Intl.NumberFormat('zh-CN', {style: 'percent', maximumFractionDigits: 1});
  const resultColumns = [
    {header: '资产名称', width: 36}, {header: '资产编号', width: 24, style: {numFmt: '@'}},
    {header: '使用人', width: 20}, {header: '轮次', width: 10},
    {header: '员工结论', width: 16}, {header: '处理状态', width: 18}
  ];
  const filterRanges = [
    {key: 'start', label: '盘点开始日期'},
    {key: 'end', label: '盘点结束日期'}
  ];
  const withinRange = (date, from, to) => (!from && !to) || date !== '—' && (!from || date >= from) && (!to || date <= to);

  function planAction(task, taskStatus, inList = false) {
    const action = I.canEditPlan(task) ? 'edit' : I.canExtendRound(task) ? 'extend' : '';
    const button = (name, label) => '<button type="button" data-action="' + name + '" data-task="' + e(task.id) + '"' +
      (inList ? ' class="link"' : '') + (name === 'edit' ? '' : ' aria-haspopup="dialog"') +
      '>' + label + '</button>';
    const plan = action ? button(action, action === 'edit' ? '修改计划' : '延长截止日期') :
      inList || task.stoppedAt ? '' : badge('计划已锁定');
    const lifecycle = {'未开始': ['delete-plan', '删除计划'], '进行中': ['stop-plan', '中止盘点']}[taskStatus];
    return plan + (lifecycle ? button(...lifecycle) : '');
  }

  function taskActions(task) {
    return '<div class="task-heading-actions">' + openButton('查看详情', task.id) + planAction(task, task.progress.status, true) + '</div>';
  }

  function listResults() {
    const tasks = I.read().map(task => ({...task, progress: I.progress(task)})).filter(task => {
      const dates = I.dates(task);
      return (!status || task.progress.status === status) && task.title.toLowerCase().includes((filters.query || '').toLowerCase()) &&
        filterRanges.every(({key}) => withinRange(dates[key], filters[key + 'From'], filters[key + 'To']));
    });
    if (!tasks.length) return '<p class="empty">' + (status || Object.values(filters).some(Boolean) ?
      '没有符合条件的盘点任务' : '暂无盘点任务。发起后，资产使用人将在消息中收到盘点链接。') + '</p>';
    const rows = tasks.map(task => {
      const {done, count, passed, skipped, issues, status} = task.progress;
      return [e(task.title), e(I.period(task)), taskBadge(status),
        done + ' / ' + count, passed, skipped, issues, taskActions(task)];
    });
    const cards = tasks.map(task => '<article class="entry-card"><header><strong>' + e(task.title) + '</strong>' +
      taskBadge(task.progress.status) + '</header>' + fields([
        ['已提交资产', task.progress.done + ' / ' + task.progress.count],
        ['复核通过', task.progress.passed], ['自动跳过', task.progress.skipped], ['异常资产', task.progress.issues],
        ['盘点时间', I.period(task)]
      ]) + '<footer>' + taskActions(task) + '</footer></article>').join('');
    return table('资产盘点任务', ['盘点名称', '盘点日期', '状态', '已提交资产', '复核通过', '自动跳过', '异常资产', '操作'], rows) +
      '<div class="cards">' + cards + '</div><p class="row-count" role="status">' + countText(tasks.length) + '</p>';
  }

  function dateRange({key, label}) {
    return '<div class="task-filter-group"><span id="filter-' + key + '">' + label + '</span>' +
      '<div class="delivery-date-range" role="group" aria-labelledby="filter-' + key + '">' +
      ['From', 'To'].map((suffix, index) => (index ? '<span aria-hidden="true">至</span>' : '') +
        '<input type="date" name="' + key + suffix + '" aria-label="' + label + (index ? '止' : '起') +
        '" value="' + e(filters[key + suffix] || '') + '">').join('') + '</div></div>';
  }

  function listPage() {
    return '<section class="paper"><header class="page-heading"><h1>资产盘点</h1>' +
      '<a class="button" href="mobile.html" target="_blank" rel="noopener">员工盘点消息</a></header>' +
      (banner ? '<p class="notice" role="status">' + e(banner) + '</p>' : '') +
      '<form id="task-filter" class="delivery-filter-panel"><div class="task-filter-row">' +
      '<label class="task-filter-group">盘点名称<input name="query" type="search" value="' + e(filters.query || '') + '" placeholder="输入盘点名称"></label>' +
      '</div><div class="task-filter-row">' + filterRanges.map(dateRange).join('') + '</div>' +
      '<div class="delivery-filter-actions"><button class="primary">筛选</button><button type="button" data-action="reset">重置</button></div>' +
      '<p class="form-error" role="alert" hidden></p></form>' +
      '<div class="delivery-toolbar"><button class="primary" type="button" data-action="create">＋ 发起盘点</button></div>' +
      '<div class="tabs task-status-tabs" role="group" aria-label="盘点任务状态">' + ['', ...I.taskStatuses].map(value =>
        '<button type="button" data-status="' + value + '" aria-pressed="' + (value === status) + '">' + (value || '全部') + '</button>').join('') +
      '</div><div id="task-results">' + listResults() + '</div></section>';
  }

  function sectionHeading(id, label) {
    return '<h2 class="inventory-section-heading" id="' + id + '">' + label + '</h2>';
  }

  function planPage(task) {
    const editing = Boolean(task);
    const dates = editing ? I.dates(task) : {start: I.chinaDateInput(new Date()), end: ''};
    const options = values => values.map(name => '<option>' + e(name) + '</option>').join('');
    const teams = [...new Set(candidates.map(asset => asset.team).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'zh-CN'));
    return '<section class="paper">' + (editing ? backToTask : back) + '<h1>' + (editing ? '修改盘点计划' : '发起资产盘点') +
      '</h1><form id="create-task"' + (editing ? ' data-task="' + e(task.id) + '" data-revision="' + (task.planRevision || 0) + '"' : '') + '>' +
      '<section class="panel inventory-section" aria-labelledby="plan-info-heading">' + sectionHeading('plan-info-heading', '盘点信息') +
      '<div class="inventory-section-body form-grid">' +
      '<label>盘点名称<input name="title" maxlength="80" required value="' + e(task?.title || '') + '" placeholder="如 12 月固定资产盘点"></label>' +
      '<label>开始日期<input type="date" name="start" value="' + e(dates.start) + '" required></label>' +
      '<label>结束日期<input type="date" name="end" value="' + e(dates.end) + '" required></label>' +
      '</div></section>' +
      '<section class="panel inventory-section" aria-labelledby="plan-notice-heading">' + sectionHeading('plan-notice-heading', '通知设置') +
      '<div class="inventory-section-body">' + notificationFields(dates.start, I.deliveryChannels(task || {}), task?.notifyAt) + '</div></section>' +
      '<section class="panel inventory-section asset-picker" aria-labelledby="asset-picker-heading">' +
      sectionHeading('asset-picker-heading', '选择盘点资产') + '<div class="inventory-section-body">' +
      '<div class="asset-filters">' +
      '<label>搜索资产<input type="search" name="assetQuery" placeholder="资产名称、编号或使用人"></label>' +
      '<label>资产属性<select name="property"><option value="">全部资产</option>' + options(M.assetProperties) + '</select></label>' +
      '<label>使用团队<select name="team"><option value="">全部团队</option>' + options(teams) + '</select></label>' +
      '</div><div class="asset-select-tools"><label><input type="checkbox" id="select-filtered"> 全选筛选结果</label>' +
      '<button type="button" class="link" data-action="clear-assets">清空已选</button></div>' +
      '<div id="asset-results"></div><section class="scope-preview" id="scope-preview" aria-label="通知范围" aria-live="polite"></section></div></section>' +
      '<p id="create-error" class="form-error" role="alert" hidden></p><div class="form-actions">' +
      '<span id="selection-total"></span>' +
      '<button type="submit" class="primary">' + (editing ? '保存计划' : '发起并通知') + '</button><button type="button" data-action="' +
      (editing ? 'task-detail' : 'list') + '">取消</button></div></form></section>';
  }

  function notificationFields(start, channels, scheduled) {
    const now = new Date();
    const defaultTime = I.defaultNotificationTime(start, now);
    return '<div class="notification-fields"><label>发送通知时间（北京时间）<input type="datetime-local" name="notifyTime" required value="' +
      e(scheduled ? I.chinaDateTimeInput(new Date(scheduled)) : defaultTime) + '" min="' + I.earliestNotificationTime(now) +
      '" data-default-time="' + e(defaultTime) + '"></label>' +
      '<fieldset class="notification-channels"><legend>发送方式</legend><div>' + Object.entries(I.notificationChannels).map(([value, label]) =>
        '<label><input type="checkbox" name="channels" value="' + value + '"' + (channels.includes(value) ? ' checked' : '') +
        '>' + e(label) + '</label>').join('') +
      '</div></fieldset></div>';
  }

  function openExtendDialog(targetTask) {
    const task = I.read().find(item => item.id === targetTask);
    if (!task || !I.canExtendRound(task)) {
      banner = '当前轮次无法延长截止日期。';
      render();
      return;
    }
    extendForm.reset();
    extendForm.dataset.task = targetTask;
    extendForm.querySelector('[role="alert"]').hidden = true;
    extendForm.querySelector('#extend-context').innerHTML = fields([['盘点名称', task.title],
      ['盘点轮次', '首轮盘点'], ['当前结束日期', I.dates(task).end]]);
    extendDialog.showModal();
  }

  function refreshCandidates() {
    candidates = I.scopeAssets(assets());
    const owners = new Map(candidates.map(asset => [asset.id, asset.holder?.id]));
    let removed = 0;
    for (const [id, owner] of selected) {
      if (owners.get(id) === owner) continue;
      selected.delete(id);
      removed++;
    }
    return removed;
  }

  function openPlanDialog(action) {
    const task = I.read().find(item => item.id === taskId);
    if (!task) { render(); return; }
    const deleting = action === 'delete-plan';
    planForm.dataset.action = action;
    planForm.dataset.task = task.id;
    planForm.querySelector('[role="alert"]').hidden = true;
    planDialog.querySelector('h2').textContent = deleting ? '删除盘点计划' : '中止盘点';
    planForm.querySelector('#plan-action-copy').textContent = deleting ?
      '确认删除「' + task.title + '」？删除后，使用人无法再进入这次盘点。' :
      '确认中止「' + task.title + '」？使用人端将移除待盘点项，已提交的记录保留。';
    confirmPlanAction.textContent = deleting ? '删除计划' : '确认中止';
    planDialog.showModal();
  }

  function renderAssets(form) {
    const {assetQuery, property, team} = form.elements;
    const query = assetQuery.value.trim().toLowerCase();
    visible = candidates.filter(asset => (!property.value || asset.property === property.value) &&
      (!team.value || asset.team === team.value) && [asset.name, asset.number, asset.userName].some(value =>
        value?.toLowerCase().includes(query)));
    const pages = Math.max(1, Math.ceil(visible.length / assetPageSize));
    assetPage = Math.min(assetPage, pages);
    const items = visible.slice((assetPage - 1) * assetPageSize, assetPage * assetPageSize);
    const checkbox = asset => '<input type="checkbox" data-asset="' + e(asset.id) + '" aria-label="' +
      e('选择 ' + asset.name + ' ' + asset.number) + '"' + (asset.holder ? '' : ' disabled') + '>';
    const user = asset => asset.holder ? e(asset.holder.name) : badge('未匹配使用人', 'amber');
    const cards = items.map(asset => '<article class="entry-card picker-card"><label>' + checkbox(asset) +
      '<span><strong>' + e(asset.name) + '</strong><small>' + e(asset.number) + '</small></span>' + badge(asset.property) +
      '</label><p>' + user(asset) + ' · ' + e(asset.team || '—') + '</p></article>').join('');
    const rows = items.map(asset => [checkbox(asset), e(asset.name), e(asset.number), e(asset.property), user(asset), e(asset.team || '—')]);
    const pager = pages > 1 ? '<nav class="asset-pagination" aria-label="资产列表分页">' +
      '<button type="button" data-asset-page="' + (assetPage - 1) + '"' + (assetPage === 1 ? ' disabled' : '') + '>上一页</button>' +
      '<span>' + assetPage + ' / ' + pages + '</span><button type="button" data-asset-page="' + (assetPage + 1) + '"' +
      (assetPage === pages ? ' disabled' : '') + '>下一页</button></nav>' : '';
    form.querySelector('#asset-results').innerHTML = (items.length ? compact.matches ? '<div class="cards">' + cards + '</div>' :
      table('可选盘点资产', ['选择', '资产名称', '资产编号', '资产属性', '使用人', '使用团队'], rows) :
      '<p class="empty">没有符合条件的资产</p>') + '<p class="row-count">' + countText(visible.length) + '</p>' + pager;
    syncSelection(form);
  }

  function syncSelection(form) {
    const eligible = visible.filter(asset => asset.holder);
    const selectedVisible = eligible.filter(asset => selected.has(asset.id)).length;
    const selectAll = form.querySelector('#select-filtered');
    selectAll.checked = eligible.length > 0 && selectedVisible === eligible.length;
    selectAll.indeterminate = selectedVisible > 0 && !selectAll.checked;
    selectAll.disabled = !eligible.length;
    for (const input of form.querySelectorAll('[data-asset]')) input.checked = selected.has(input.dataset.asset);
    form.querySelector('[data-action="clear-assets"]').disabled = !selected.size;
    form.querySelector('#selection-total').textContent = '已选 ' + selected.size + ' 项资产';
    const recipients = new Set(selected.values()).size;
    const hidden = selected.size - selectedVisible;
    const unassigned = visible.length - eligible.length;
    form.querySelector('#scope-preview').innerHTML = '<p>已选 <strong>' + selected.size +
      '</strong> 项资产，将通知 <strong>' + recipients + '</strong> 位使用人。每人收到一条带 H5 链接的盘点通知。</p>' +
      (hidden ? '<p>其中 ' + hidden + ' 项已选资产在当前筛选范围外。</p>' : '') +
      (unassigned ? '<p class="warning">当前筛选中有 ' + unassigned + ' 项资产未匹配到使用人，无法勾选。</p>' : '');
    form.querySelector('[type="submit"]').disabled = !selected.size || sending;
  }

  function resultLines(task, filter) {
    const now = Date.now();
    return I.currentLines(task).map(line => ({...line, status: I.lineStatus(task, line, now)}))
      .filter(line => !filter || line.status === filter);
  }

  function resultDetails(task) {
    const visible = resultLines(task, lineFilter);
    const filters = '<div class="result-filter"><label>处理状态<select id="line-filter"><option value="">全部</option>' +
      [...I.lineStatuses, ...(task.stoppedAt ? ['已中止'] : [])].map(value =>
        '<option' + (lineFilter === value ? ' selected' : '') + '>' + value + '</option>').join('') + '</select></label>' +
      '<button type="button" data-action="export-results"' + (visible.length ? '' : ' disabled') + '>导出</button></div>' +
      '<p class="form-error" data-export-error role="alert" hidden></p>';
    if (!visible.length) return filters + '<p class="empty">没有符合条件的资产记录</p>';
    const open = line => '<button type="button" class="link" data-line="' + e(line.asset.id) + '">' +
      (line.status === '待复核' ? '查看并复核' : '查看记录') + '</button>';
    const rows = visible.map(line => [e(line.asset.name), e(line.asset.number), e(line.notice.name), line.notice.round || 1,
      resultBadge(line.asset), taskBadge(line.status), open(line)]);
    const cards = visible.map(line => '<article class="entry-card"><header><strong>' + e(line.asset.name) +
      '</strong>' + taskBadge(line.status) + '</header>' + fields([['资产编号', line.asset.number], ['使用人', line.notice.name],
        ['盘点轮次', line.notice.round || 1], ['员工结论', I.results[line.asset.result]]]) + '<footer>' + open(line) + '</footer></article>').join('');
    return filters + table('盘点结果', [...resultColumns.map(column => column.header), '操作'], rows) +
      '<div class="cards">' + cards + '</div><p class="row-count">' + countText(visible.length) + '</p>';
  }

  async function exportResults(button) {
    const error = button.closest('.detail-results').querySelector('[data-export-error]');
    error.hidden = true;
    button.disabled = true;
    try {
      const task = I.read().find(row => row.id === taskId);
      const lines = task ? resultLines(task, lineFilter) : [];
      if (!lines.length) throw new Error('当前筛选没有可导出的盘点记录');
      const rows = lines.map(({asset, notice, status}) => [
        asset.name, String(asset.number ?? ''), notice.name, notice.round || 1, I.results[asset.result] || '', status
      ]);
      const name = task.title.replace(/[<>:"/\\|?*\p{Cc}]/gu, '-').trim();
      await FixedAssetsExcel.exportTable({
        title: '盘点结果', columns: resultColumns, rows,
        filename: '盘点结果-' + name + '-' + I.chinaDateInput(new Date()) + '.xlsx'
      });
    } catch (failure) {
      error.textContent = failure.message || '盘点结果导出失败，请重试';
      error.hidden = false;
    } finally {
      button.disabled = false;
    }
  }

  function resultBadge(asset) {
    return asset.result ? badge(I.results[asset.result], asset.result === 'matched' ? 'green' : 'amber') : '—';
  }

  function roundDetails(task, {notice, asset}) {
    const review = I.reviewRecord(task, {notice, asset});
    const photos = E.gallery(asset.photos, asset.result);
    const window = I.noticeWindow(task, notice);
    const status = I.lineStatus(task, {notice, asset});
    const submittedAt = I.submissionTime({notice, asset});
    const photoNote = submittedAt ? '本轮提交未附照片' :
      status === '已超期' ? '本轮截止前未提交盘点结果' : '等待使用人提交';
    return '<div class="round-record">' + fields([['提交人', notice.name + '（' + notice.userId + '）'],
      ['提交时间', moment(submittedAt)], ['本轮结束日期', I.dates(window).end],
      ['员工结论', I.results[asset.result]],
      ...(submittedAt ? [['资产状态', I.conditions[asset.assetCondition] || '未记录'],
        ['标签状态', I.conditions[asset.labelCondition] || '未记录']] : []),
      ['实盘地点 / 查找地点', asset.location],
      ['实盘数量', asset.countedQuantity === undefined ? '' : [asset.countedQuantity, asset.unit].filter(Boolean).join(' ')]]) +
      (notice.reason ? '<p class="record-note"><strong>复盘原因</strong> ' + e(notice.reason) + '</p>' : '') +
      '<p class="record-note"><strong>盘点说明</strong> ' + e(asset.remark || '—') + '</p>' +
      '<div class="record-note"><strong>盘点照片</strong>' + (photos || '<p class="muted">' + photoNote + '</p>') + '</div>' +
      (review ? '<div class="review-note"><h3>复核记录</h3>' + fields([['复核结果', reviewLabels[review.decision]],
        ['处理人', review.by], ['处理时间', moment(review.at)]]) +
        '<p class="record-note"><strong>复核意见</strong> ' + e(review.reason || '—') + '</p></div>' : '') + '</div>';
  }

  function reviewForm(line) {
    const dispositionRequired = line.asset.result !== 'matched';
    return '<form id="review-line" class="panel" data-notice="' + e(line.notice.id) + '"><h2>管理员复核</h2>' +
      '<p class="muted">本轮盘点截止后，未处理的提交将自动跳过复核。</p>' +
      '<fieldset class="review-options"><legend>复核意见</legend><div>' +
      '<label><input type="radio" name="decision" value="approved" required>通过</label>' +
      '<label><input type="radio" name="decision" value="returned" required>退回重新盘点</label></div></fieldset>' +
      '<label class="record-note">意见说明<textarea name="reason" rows="3" maxlength="200" placeholder="' +
      (dispositionRequired ? '通过时填写异常处理结论，退回时填写补查或补拍要求' : '退回时请填写需要补查或补拍的内容') +
      '"></textarea></label><p class="form-error" role="alert" hidden></p>' +
      '<div class="review-actions"><button type="button" data-action="task-detail">取消</button>' +
      '<button type="submit" class="primary">提交</button></div></form>';
  }

  function linePage() {
    const task = I.read().find(row => row.id === taskId);
    const line = task && I.currentLines(task).find(line => line.asset.id === assetId);
    if (!line) return '<section class="paper">' + backToTask + '<p class="empty">未找到此盘点记录</p></section>';
    const {asset, notice} = line;
    const status = I.lineStatus(task, line);
    const history = task.recipients.filter(item => item !== notice).flatMap(item =>
      item.assets.filter(record => record.id === assetId).map(record => ({notice: item, asset: record}))).reverse();
    return '<section class="paper record-page">' + backToTask + '<header class="page-heading"><div><p class="muted">' + e(task.title) +
      '</p><h1>' + e(asset.name) + '</h1></div>' + taskBadge(status) + '</header>' +
      (banner ? '<p class="notice" role="status">' + e(banner) + '</p>' : '') +
      '<section class="panel"><h2>资产台账</h2>' + fields([['资产编号', asset.number], ['资产属性', asset.property],
        ['规格', asset.spec], ['台账数量', [asset.quantity, asset.unit].filter(Boolean).join(' ')], ['使用人', notice.name], ['使用团队', asset.team]]) +
      '</section><section class="panel"><h2>第 ' + (notice.round || 1) + ' 轮盘点</h2>' + roundDetails(task, line) +
      '</section>' +
      (status === '待复核' ? reviewForm(line) : '') +
      (history.length ? '<section class="panel"><h2>历史轮次</h2>' + history.map(item =>
        '<details class="history"><summary>第 ' + (item.notice.round || 1) + ' 轮 · ' +
        e(item.asset.review?.decision === 'returned' ? '已退回' : I.lineStatus(task, item)) +
        '</summary>' + roundDetails(task, item) + '</details>').join('') + '</section>' : '') + '</section>';
  }

  function detailPage() {
    const task = I.read().find(row => row.id === taskId);
    if (!task) return '<section class="paper">' + back + '<p class="empty">未找到此盘点任务</p></section>';
    const {done, count, passed, skipped, issues, status, awaitingReview, overdue} = I.progress(task);
    const {reviewed, submitted} = I.reviewProgress(task);
    const window = I.noticeWindow(task);
    const firstNotice = task.recipients.find(notice => !(notice.round > 1));
    const canRetry = task.recipients.some(notice => I.canRetryNotification(task, notice));
    const locked = !I.canEditPlan(task) && !I.canExtendRound(task);
    const lockReason = task.stoppedAt ? '已于 ' + moment(task.stoppedAt) + ' 中止盘点。' :
      status === '已结束' && overdue ? '有 ' + overdue + ' 项资产超期未提交。' :
      count > 0 && passed + skipped === count ? '所有资产已处理完毕。' : !window.startsAt || !window.endsAt ? '此任务未设置盘点日期。' :
      I.windowStatus(window) === '已结束' ? '首轮已截止。' : I.windowStatus(window) === '未开始' ? '通知已发送。' :
      '首轮已无待提交或待复核的资产。';
    return '<section class="paper">' + back + '<header class="page-heading"><div><h1>' + e(task.title) + '</h1>' +
      (locked ? '<p class="muted">' + lockReason + '</p>' : '') + '</div><div class="task-heading-actions">' +
      taskBadge(status) + planAction(task, status) + '</div></header>' +
      (banner ? '<p class="notice" role="status">' + e(banner) + '</p>' : '') +
      '<section class="panel inventory-section summary" aria-labelledby="task-progress-heading">' + sectionHeading('task-progress-heading', '盘点进度') +
      '<div class="inventory-section-body">' + fields([['首轮开始日期', I.dates(task).start],
        ['首轮结束日期', I.dates(task).end], ['发起时间', moment(task.sentAt)], ['已提交资产', done + ' / ' + count],
        ['复核数量', reviewed], ['复核率', submitted ? percent.format(reviewed / submitted) : '—'],
        ['复核通过', passed], ['自动跳过', skipped], ['异常资产', issues], ['待复核', awaitingReview], ['已超期', overdue]]) +
      (task.unassigned ? '<p class="warning">' + task.unassigned + ' 项资产因未匹配使用人未纳入盘点。</p>' : '') + '</div></section>' +
      '<section class="panel inventory-section" aria-labelledby="task-notice-heading">' + sectionHeading('task-notice-heading', '通知设置') +
      '<div class="inventory-section-body">' + fields([['发送通知时间（北京时间）', moment(task.notifyAt || I.notificationAt(task, firstNotice))],
        ['发送方式', channelText(task, firstNotice)]]) +
      (canRetry ? '<p class="warning">部分通知所有渠道均发送失败。<button type="button" class="link" data-action="retry-notices">重试通知</button></p>' : '') +
      '</div></section>' +
      '<section class="panel inventory-section" aria-labelledby="task-results-heading">' +
      sectionHeading('task-results-heading', '盘点结果') +
      '<div class="inventory-section-body detail-results">' + resultDetails(task) + '</div></section></section>';
  }

  function render() {
    clearTimeout(boundaryTimer);
    root.dataset.erpPage = screen === 'list' ? key : 'inventory-' + screen;
    try {
      const task = screen === 'edit' && I.read().find(item => item.id === taskId);
      root.innerHTML = active === null ? '' : screen === 'create' ? planPage() :
        screen === 'edit' ? task ? planPage(task) : detailPage() :
        screen === 'detail' ? detailPage() : screen === 'line' ? linePage() : listPage();
      const form = root.querySelector('#create-task');
      if (form) renderAssets(form);
      else if (active) scheduleBoundaries();
    } catch (error) { root.textContent = error.message || '资产盘点暂时无法加载'; }
    finally { refreshGallery(); }
  }

  function scheduleBoundaries() {
    clearTimeout(boundaryTimer);
    boundaryTimer = I.refreshAtBoundary(I.read().flatMap(task => task.recipients.map(notice => I.notificationBoundaries(task, notice))), refreshProgress);
  }

  function refreshProgress() {
    const taskResults = screen === 'list' && root.querySelector('#task-results');
    if (taskResults) {
      taskResults.innerHTML = listResults();
      scheduleBoundaries();
      return;
    }
    if (screen === 'line') {
      const form = root.querySelector('#review-line');
      if (form) {
        const task = I.read().find(item => item.id === taskId);
        const line = task && I.currentLines(task).find(item => item.asset.id === assetId && item.notice.id === form.dataset.notice);
        if (line && I.lineStatus(task, line) === '待复核') {
          scheduleBoundaries(); return;
        }
      }
    }
    render();
  }

  function show(next) { screen = next; render(); window.scrollTo(0, 0); }
  function navigate() {
    if (active && (extendDialog.open || planDialog.open || ['create', 'edit', 'line'].includes(screen))) return;
    active = key;
    render();
  }
  function close() { extendDialog.close(); planDialog.close(); active = null; screen = 'list'; banner = ''; render(); }

  root.addEventListener('click', async ({target}) => {
    const button = target.closest('button');
    if (!button) return;
    const {action, task, status: step, assetPage: targetPage, line} = button.dataset;
    if (button.hasAttribute('data-view-photo')) return;
    banner = '';
    if (screen === 'list' && task) {
      taskId = task;
      lineFilter = '';
    }
    if (action === 'create' || action === 'edit') {
      const plan = action === 'edit' && I.read().find(item => item.id === taskId);
      if (action === 'edit' && (!plan || !I.canEditPlan(plan))) { show('detail'); return; }
      selected.clear();
      if (plan) for (const notice of plan.recipients) for (const asset of notice.assets) selected.set(asset.id, notice.userId);
      assetPage = 1;
      const removed = refreshCandidates();
      show(action);
      if (removed) warnChangedAssets(removed);
    } else if (action === 'extend') {
      openExtendDialog(taskId);
    } else if (action === 'delete-plan' || action === 'stop-plan') {
      openPlanDialog(action);
    } else if (action === 'retry-notices') {
      if (sending) return;
      sending = button.disabled = true;
      try {
        await I.change(tasks => I.retryNotifications(tasks, taskId));
        banner = '已重试未送达的通知。';
      } catch (error) {
        banner = error.message || '通知重试失败';
      } finally {
        sending = false;
        render();
      }
    } else if (action === 'export-results') await exportResults(button);
    else if (action === 'list') show(action);
    else if (action === 'task-detail') show('detail');
    else if (action === 'clear-assets') { selected.clear(); syncSelection(button.form); }
    else if (targetPage) {
      const form = button.form;
      assetPage = Number(targetPage);
      renderAssets(form);
      form.querySelector('#asset-picker-heading').scrollIntoView({block: 'start'});
    }
    else if (action === 'reset') { filters = {}; status = ''; render(); }
    else if (task) show('detail');
    else if (line) { assetId = line; show('line'); }
    else if (step !== undefined) {
      status = step;
      root.querySelectorAll('[data-status]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      root.querySelector('#task-results').innerHTML = listResults();
    }
  });

  root.addEventListener('focusin', ({target}) => {
    if (target.name === 'notifyTime') target.min = I.earliestNotificationTime();
  });

  root.addEventListener('input', ({target}) => {
    if (target.name === 'start') {
      const time = target.form.elements.notifyTime;
      const nextDefault = I.defaultNotificationTime(target.value);
      time.min = I.earliestNotificationTime();
      if (!time.value || time.value === time.dataset.defaultTime) time.value = nextDefault;
      time.dataset.defaultTime = nextDefault;
    }
    if (target.name !== 'assetQuery') return;
    assetPage = 1;
    renderAssets(target.form);
  });

  root.addEventListener('change', ({target}) => {
    if (target.id === 'line-filter') {
      lineFilter = target.value;
      const task = I.read().find(row => row.id === taskId);
      if (task) {
        root.querySelector('.detail-results').innerHTML = resultDetails(task);
        root.querySelector('#line-filter').focus();
      }
      return;
    }
    const form = target.form;
    if (form?.id !== 'create-task') return;
    if (target.name === 'team' || target.name === 'property') {
      assetPage = 1;
      renderAssets(form);
    } else if (target.id === 'select-filtered' || target.dataset.asset) {
      const affected = visible.filter(asset => asset.holder && (!target.dataset.asset || target.dataset.asset === asset.id));
      for (const asset of affected) {
        if (target.checked) selected.set(asset.id, asset.holder.id);
        else selected.delete(asset.id);
      }
      syncSelection(form);
    }
  });

  root.addEventListener('keydown', event => {
    if (event.target.name === 'assetQuery' && event.key === 'Enter') event.preventDefault();
  });
  root.addEventListener('submit', async event => {
    event.preventDefault();
    const {target: form} = event;
    const data = new FormData(form);
    const values = Object.fromEntries(data);
    if (form.elements.notifyTime) {
      values.channels = data.getAll('channels');
      form.elements.notifyTime.min = I.earliestNotificationTime();
    }
    if (form.id === 'task-filter') {
      const error = form.querySelector('[role="alert"]');
      const invalid = filterRanges.find(({key}) => values[key + 'From'] && values[key + 'To'] && values[key + 'From'] > values[key + 'To']);
      error.hidden = !invalid;
      if (invalid) {
        error.textContent = invalid.label + '范围的止日期不能早于起日期';
        form.elements[invalid.key + 'To'].focus();
        return;
      }
      filters = {...values, query: values.query.trim()};
      root.querySelector('#task-results').innerHTML = listResults();
    } else if (form.id === 'review-line') {
      if (sending) return;
      const submit = event.submitter;
      if (!submit) return;
      const error = form.querySelector('[role="alert"]');
      const returning = values.decision === 'returned';
      const {notice} = form.dataset;
      const targetTask = taskId;
      const targetAsset = assetId;
      sending = true;
      submit.disabled = true;
      error.hidden = true;
      try {
        await I.change(async tasks => {
          if (returning) return I.returnAndReissue(tasks, targetTask, notice, targetAsset, values.reason);
          const reviewed = I.review(tasks, targetTask, notice, targetAsset, values.decision, values.reason);
          const line = I.currentLines(reviewed.find(task => task.id === targetTask)).find(line => line.asset.id === targetAsset);
          if (!line.asset.photos?.length) return reviewed;
          await E.verify(line.asset.photos);
          return I.review(tasks, targetTask, notice, targetAsset, values.decision, values.reason);
        });
        if (form.isConnected) {
          banner = returning ? '已退回，系统将单独通知使用人重新盘点这项资产。' : '本项资产已通过复核。';
          show('line');
        }
      } catch (err) {
        error.textContent = err.message || '保存失败，请重试';
        error.hidden = false;
        error.scrollIntoView({block: 'nearest'});
      } finally {
        sending = false;
        submit.disabled = false;
      }
    } else if (form.id === 'create-task' && !sending) {
      const error = form.querySelector('[role="alert"]');
      const submit = form.querySelector('[type="submit"]');
      sending = true;
      submit.disabled = true;
      error.hidden = true;
      const selection = new Map(selected);
      const {task, revision} = form.dataset;
      try {
        let created;
        await I.change(tasks => {
          if (task) return I.editPlan(tasks, task, Number(revision), assets(), values, selection);
          created = I.createTask(assets(), values, selection);
          return [created, ...tasks];
        });
        if (form.isConnected) {
          if (created) {
            taskId = created.id;
            lineFilter = '';
          }
          banner = created ? '盘点已发起，已为 ' + created.recipients.length +
            ' 位使用人安排通知。' : '盘点计划已保存，通知已按新计划安排。';
          show('detail');
        }
      } catch (err) {
        error.textContent = err.message || '保存失败，请重试';
        error.hidden = false;
        if (form.isConnected) {
          refreshCandidates();
          renderAssets(form);
        }
      } finally {
        sending = false;
        submit.disabled = !selected.size;
      }
    }
  });

  const cancelExtension = extendForm.querySelector('#cancel-extension');
  cancelExtension.addEventListener('click', () => extendDialog.close());
  extendDialog.addEventListener('cancel', event => { if (sending) event.preventDefault(); });
  extendForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending) return;
    const {task} = extendForm.dataset;
    const end = extendForm.elements.end.value;
    const submit = event.submitter;
    const error = extendForm.querySelector('[role="alert"]');
    sending = submit.disabled = cancelExtension.disabled = true;
    error.hidden = true;
    try {
      await I.change(tasks => I.extendRound(tasks, task, '', end));
      if (!extendDialog.open) return;
      extendDialog.close();
      banner = '截止日期已延长。';
      render();
      const message = root.querySelector('.notice');
      message.tabIndex = -1;
      message.focus({preventScroll: true});
    } catch (err) {
      error.textContent = err.message || '延期失败，请重试';
      error.hidden = false;
      error.focus();
    } finally {
      sending = submit.disabled = cancelExtension.disabled = false;
    }
  });

  function warnChangedAssets(removed) {
    const error = root.querySelector('#create-error');
    error.textContent = '有 ' + removed + ' 项已选资产的使用人已变更或资产已删除，请重新核对勾选项。';
    error.hidden = false;
  }

  cancelPlanAction.addEventListener('click', () => planDialog.close());
  planDialog.addEventListener('cancel', event => { if (sending) event.preventDefault(); });
  planForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending) return;
    const {action, task} = planForm.dataset;
    const deleting = action === 'delete-plan';
    const error = planForm.querySelector('[role="alert"]');
    error.hidden = true;
    sending = confirmPlanAction.disabled = cancelPlanAction.disabled = true;
    try {
      const update = deleting ? I.deletePlan : I.stopPlan;
      await I.change(tasks => update(tasks, task));
      if (!planDialog.open) return;
      planDialog.close();
      banner = deleting ? '盘点计划已删除。' : '盘点已中止。';
      if (deleting) show('list');
      else render();
    } catch (failure) {
      error.textContent = failure.message || '操作失败，请重试';
      error.hidden = false;
      error.focus();
    } finally {
      sending = confirmPlanAction.disabled = cancelPlanAction.disabled = false;
    }
  });

  window.addEventListener('storage', event => {
    if (event.key === I.storageKey && active && !['create', 'edit'].includes(screen)) refreshProgress();
    if (event.key === M.storageKey && active && ['create', 'edit'].includes(screen)) {
      const removed = refreshCandidates();
      const form = root.querySelector('#create-task');
      renderAssets(form);
      if (removed) warnChangedAssets(removed);
    }
  });
  compact.addEventListener('change', () => {
    const form = root.querySelector('#create-task');
    if (form) renderAssets(form);
  });
  render();
  ERPClient.connect({navigate, activate: navigate, close, snapshot: () => ({active,
    tabs: active ? [{key, label: '资产盘点', nav: key}] : []})});
  const examplesReady = InventoryReviewExamples.install().then(added => {
    if (added && active && !['create', 'edit'].includes(screen)) refreshProgress();
  }).catch(error => {
    if (active && screen === 'list') {
      banner = error.message || '盘点演示数据加载失败';
      render();
    }
  });
  const markRenderer = document.querySelector('erp-iteration-marks');
  const marks = window.ERPVersionMarks;
  markRenderer.configure({id: 'fixed-asset-inventory-web', versions: marks.versions.filter(item => item.id === 'ERP-I008'),
    marks: marks.marks.filter(mark => mark.module === key && mark.scope === 'page')}, {
    root, module: key, toolbar: !ERPClient.hosted, storage: !ERPClient.hosted,
    documentBase: new URL('../../../', location.href).href,
    navigate(page, mark) {
      if (root.dataset.erpPage === page) return;
      active = key;
      if (page === 'inventory') { show('list'); return; }
      if (page === 'inventory-create') {
        selected.clear();
        assetPage = 1;
        refreshCandidates();
        show('create');
        return;
      }
      const tasks = I.read();
      const reviewTask = page === 'inventory-line' && tasks.find(task => I.currentLines(task).some(line => I.lineStatus(task, line) === '待复核'));
      const task = reviewTask || tasks.find(item => item.id === taskId) || tasks[0];
      if (!task) {
        show('list');
        examplesReady.then(() => {
          if (active && screen === 'list' && I.read().length) markRenderer.locate(mark);
        });
        return;
      }
      taskId = task.id;
      lineFilter = '';
      if (page === 'inventory-line') {
        const lines = I.currentLines(task);
        const line = lines.find(item => I.lineStatus(task, item) === '待复核') || lines[0];
        if (line) { assetId = line.asset.id; show('line'); return; }
      }
      show('detail');
    }
  });
  if (ERPClient.hosted) ERPIterationBridge.renderer(markRenderer, key);
})();
