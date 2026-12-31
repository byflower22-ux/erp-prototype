(function () {
  'use strict';

  const M = FixedAssetsModel;
  const Excel = FixedAssetsExcel;
  const content = document.getElementById('content');
  const dialog = document.getElementById('dialog');
  const teamDialog = document.getElementById('lease-team-dialog');
  const selectionPage = document.getElementById('selection-page');
  const localTabs = document.getElementById('local-tabs');
  const toast = document.getElementById('toast');
  const handset = matchMedia('(max-width: 640px)');
  const listTab = {key: 'assets', label: '固定资产'};
  const tabs = [listTab];
  const expenseView = {key: 'lease-expenses', label: '租赁费用明细'};
  const expenseScopes = {year: '按年', month: '按月'};
  const emptyQuery = () => ({keyword: '', property: '', userId: '', department: '', type: '', status: '', unit: '',
    createdFrom: '', createdTo: '', purchasedFrom: '', purchasedTo: ''});
  const list = {query: emptyQuery(), keyword: '', dateDraft: {}, advanced: false, page: 1, size: 10, left: 0, selected: new Set()};
  const expenses = {scope: 'year', year: '', month: '', status: '', teams: new Set(), page: 1, size: 10};
  let businessMonth = M.businessDate().slice(0, 7);
  let monthTimer;
  let assetView = listTab.key;
  let rows = M.seed();
  let active = listTab.key;
  let overlay = null;
  const messageTimers = new WeakMap();
  let saving = false;
  const separatePaymentForms = new Map();

  const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
    ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]);
  const nameOf = id => M.person(id)?.name || '';
  const rowFor = id => rows.find(row => row.id === id && !row.deleted);
  const currentTab = () => tabs.find(tab => tab.key === active);
  const paginationState = () => overlay?.picker || currentTab()?.log || (assetView === expenseView.key ? expenses : list);
  const dateText = value => (value || '').replace('T', ' ');
  const placeholders = value => escape(value || '--');
  const attributes = attrs => Object.entries(attrs).map(([key, value]) => ' ' + key + '="' + escape(value) + '"').join('');
  const button = (label, action, attrs = {}, classes = 'btn primary') =>
    '<button type="button" class="' + classes + '" data-action="' + action + '"' + attributes(attrs) + '>' + label + '</button>';
  const options = (values, value, placeholder) =>
    (placeholder ? '<option value="">' + placeholder + '</option>' : '') +
    values.map(item => '<option' + (item === value ? ' selected' : '') + '>' + escape(item) + '</option>').join('');
  const formatRow = (...parts) => parts.filter(Boolean).map(escape).join('<br>');
  const icon = '<span class="search-icon" aria-hidden="true"></span>';
  const numberPattern = asset => (M.numberPrefix(asset) || M.numberLead(asset) + '-资产类型编码-资产子类型编号-') + '四位流水码';
  const categoryText = asset => {
    const {type, subtype} = M.classification(asset);
    return type + '/' + subtype;
  };
  const money = value => value === '' || value == null ? '' : value + ' 元';

  try {
    rows = M.read() || rows;
  } catch {
    notify('本地数据暂时无法读取，当前显示示例资产');
  }

  function notify(message) {
    const feedback = overlay?.root.querySelector('.message') || toast;
    feedback.textContent = message;
    feedback.hidden = false;
    clearTimeout(messageTimers.get(feedback));
    messageTimers.set(feedback, setTimeout(() => { feedback.hidden = true; }, 2800));
  }

  function paginate(state, count) {
    const pages = Math.max(1, Math.ceil(count / state.size));
    state.page = Math.min(state.page, pages);
    const start = Math.floor((state.page - 1) / 10) * 10 + 1;
    const numbers = Array.from({length: Math.min(10, pages - start + 1)}, (_, i) => start + i);
    const pageButton = (label, page, disabled = false, current = false) => button(label, 'page', {
      'data-page': page, ...(disabled ? {disabled: ''} : {}), ...(current ? {'aria-current': 'page'} : {})
    }, 'page-button');
    return '<nav class="pagination" aria-label="分页"><div class="page-buttons">' +
      pageButton('首页', 1, state.page === 1) + pageButton('前一页', state.page - 1, state.page === 1) +
      numbers.map(page => pageButton(page, page, false, page === state.page)).join('') +
      pageButton('下一页', state.page + 1, state.page === pages) + pageButton('尾页', pages, state.page === pages) +
      '</div><div class="page-size"><label><input type="number" min="1" max="100" data-page-control="size" aria-label="每页条数" value="' +
      state.size + '"> 条/每页</label><label>第 <input type="number" min="1" max="' + pages +
      '" data-page-control="jump" aria-label="跳转页码"> 页</label><span>总共 ' + count + ' 条</span></div></nav>';
  }

  const commonColumns = [['', 32], ['操作', 160], ['资产名称/资产编号', 190], ['资产属性', 82]];
  const columns = [
    ...commonColumns, ['原资产编号', 92],
    ['规格/型号/单位', 116], ['资产类型', 145], ['配置/价格', 80], ['数量', 48],
    ['购置日期/租赁日期', 146], ['购置渠道/出租方', 106], ['购入金额/当前月租金(元)', 152], ['折旧金额(元)', 100],
    ['剩余价值(元)', 103], ['购置人/使用年限(月)', 150], ['当前位置', 75], ['使用存放点', 90],
    ['使用人', 90], ['原使用人', 77], ['使用团队', 76], ['使用部门', 140], ['使用状态', 77], ['备注', 55]
  ];
  const leaseColumns = [
    ...commonColumns, ['规格/型号', 168], ['单位', 50], ['数量', 50], ['租赁日期', 102], ['出租方', 90],
    ['当前月租金(元)', 112], ['租期(月)', 73], ['租赁状态', 90],
    ['使用团队', 100], ['使用人', 95], ['备注', 120]
  ];

  function assetActions(asset) {
    const id = {'data-id': asset.id};
    const leased = M.isLeased(asset);
    const actions = [['调拨', 'transfer'], ['修改', 'edit'], ['删除', 'delete'], ['记录', 'records']];
    if (leased) actions.push([asset.lease?.stop ? '更正停租' : '停止租赁', 'stop-lease']);
    return actions.map(([label, action]) => button(label, action, leased && action === 'edit' ?
      {...id, 'data-lease-asset': ''} : id, 'row-button')).join('');
  }

  function assetTableRow(asset, leaseOnly) {
    const owner = M.assignment(asset);
    const leased = M.isLeased(asset);
    const lease = asset.lease || M.blankLease();
    const currentRent = leased ? M.currentRent(lease) : '';
    const assetDate = leased ? placeholders(lease.startDate) : escape(dateText(asset.purchasedAt));
    const property = escape(M.assetProperty(asset)) + (leased && lease.stop && !leaseOnly
      ? '<br>' + escape(M.leaseStatus(lease)) : '');
    const description = formatRow(asset.name, asset.number);
    const status = button(escape(asset.status) + ' <span aria-hidden="true">✎</span>', 'status',
      {'data-id': asset.id, 'aria-label': '修改使用状态：' + asset.status}, 'status-link');
    const common = [
      '<input type="checkbox" data-row-check="' + escape(asset.id) + '" aria-label="选择' + escape(asset.number) +
        '"' + (list.selected.has(asset.id) ? ' checked' : '') + '>',
      '<div class="row-actions">' + assetActions(asset) + '</div>', description, property
    ];
    const cells = leaseOnly ? [
      escape(asset.spec), escape(asset.unit), escape(asset.quantity), assetDate,
      escape(lease.lessor), placeholders(currentRent), placeholders(lease.term), escape(M.leaseStatus(lease)), placeholders(owner.team),
      placeholders(owner.name), escape(asset.remark)
    ] : [
      escape(asset.originalNumber), formatRow(asset.spec, asset.unit), escape(categoryText(asset)),
      formatRow(asset.config, asset.configPrice), escape(asset.quantity), assetDate,
      escape(leased ? lease.lessor : asset.channel),
      placeholders(leased ? currentRent : asset.cost),
      escape(leased ? '' : asset.depreciation), escape(leased ? '' : asset.remaining),
      leased ? '--' : placeholders(nameOf(asset.buyerId)) + '<br>' + placeholders(asset.months),
      escape(asset.location), placeholders(asset.storagePoint), placeholders(owner.name),
      placeholders(asset.formerUser), placeholders(owner.team), placeholders(owner.department), status,
      escape(asset.remark)
    ];
    return '<tr data-asset="' + escape(asset.id) + '">' + [...common, ...cells].map(cell => '<td>' + cell + '</td>').join('') + '</tr>';
  }

  function assetCard(asset) {
    const owner = M.assignment(asset);
    const lease = asset.lease || M.blankLease();
    const leased = M.isLeased(asset);
    const fields = leased
      ? [['租赁日期', lease.startDate], ['出租方', lease.lessor], ['当前月租金', money(M.currentRent(lease))], ['租赁状态', M.leaseStatus(lease)]]
      : [['使用存放点', asset.storagePoint]];
    return '<article class="asset-card"><header><label><input type="checkbox" data-row-check="' + escape(asset.id) +
      '" aria-label="选择' + escape(asset.number) + '"' + (list.selected.has(asset.id) ? ' checked' : '') + '></label>' +
      '<div class="card-title"><strong>' + escape(asset.name) + '</strong><span>' + escape(asset.number) +
      '</span></div><span>' + escape(M.assetProperty(asset)) +
      '</span></header><dl>' + fieldValues([['资产类型', M.classification(asset).subtype], ['使用人', owner.name], ...fields]) +
      '</dl><footer>' + assetActions(asset) + '</footer></article>';
  }

  function datePresets() {
    const today = new Date(M.businessDate() + 'T00:00:00Z');
    const year = today.getUTCFullYear(), month = today.getUTCMonth(), day = today.getUTCDate();
    const monday = day - (today.getUTCDay() + 6) % 7;
    const quarter = month - month % 3;
    const date = (month, day) => new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
    return {
      '全部': ['', ''], '昨天': [date(month, day - 1), date(month, day - 1)], '今天': [date(month, day), date(month, day)],
      '本周': [date(month, monday), date(month, monday + 6)], '上周': [date(month, monday - 7), date(month, monday - 1)],
      '本月': [date(month, 1), date(month + 1, 0)], '上月': [date(month - 1, 1), date(month, 0)],
      '本季度': [date(quarter, 1), date(quarter + 3, 0)], '上季度': [date(quarter - 3, 1), date(quarter, 0)],
      '本年': [date(0, 1), date(12, 0)], '去年': [date(-12, 1), date(0, 0)]
    };
  }

  function desktopFilters() {
    const presets = datePresets();
    const row = (label, controls) => '<div class="asset-filter-row" role="group" aria-label="' + label + '">' +
      '<strong>' + label + '：</strong><div class="asset-filter-options">' + controls + '</div></div>';
    const choice = (label, action, field, value, pressed, index) => button(escape(label), action, {
      id: 'asset-option-' + field + '-' + index, 'data-key': field, 'data-value': value, 'aria-pressed': pressed
    }, 'asset-filter-choice');
    const choices = (label, field, values) => row(label, ['', ...values].map((value, index) =>
      choice(value || '全部', 'filter-choice', field, value, list.query[field] === value, index)).join(''));
    const dates = (label, field) => {
      const from = field + 'From', to = field + 'To';
      const control = (name, end) => '<input type="date"' + attributes({name, 'aria-label': label + end,
        value: list.dateDraft[name] ?? list.query[name]}) + '>';
      const shortcuts = Object.entries(presets).map(([preset, [start, end]], index) =>
        choice(preset, 'filter-period', field, preset, list.query[from] === start && list.query[to] === end, index)).join('');
      return row(label, '<div class="asset-filter-periods">' + shortcuts + '</div><form class="asset-filter-range" data-period="' + field + '">' +
        control(from, '开始日期') + '<span>到</span>' + control(to, '结束日期') +
        '<button class="btn primary" type="submit" aria-label="查询' + label + '">查询</button></form>');
    };
    const units = [...new Set([...M.units, ...rows.filter(asset => !asset.deleted && asset.unit).map(asset => asset.unit)])];
    return '<div id="advanced-form" class="advanced-filters desktop-asset-filters"' + (list.advanced ? '' : ' hidden') + '>' +
      dates('创建时间', 'created') + dates('购置时间', 'purchased') + choices('资产类型', 'type', Object.keys(M.categories)) +
      choices('资产属性', 'property', M.assetProperties) + choices('单位', 'unit', units) + choices('使用状态', 'status', M.statuses) +
      '<div class="asset-filter-actions">' + button('重置', 'reset-query', {}, 'btn outline') + '</div></div>';
  }

  function listPage() {
    const leaseOnly = list.query.property === M.assetProperties[1];
    const ownOnly = list.query.property === M.assetProperties[0];
    const ownHeaders = {'购置日期/租赁日期': '购置日期', '购入金额/当前月租金(元)': '购入金额(元)'};
    const visibleColumns = leaseOnly ? leaseColumns : columns;
    const tableWidth = visibleColumns.reduce((total, [, width]) => total + width, 0);
    const matches = M.filter(rows, list.query);
    const paging = paginate(list, matches.length);
    const visible = matches.slice((list.page - 1) * list.size, list.page * list.size);
    const checked = visible.length && visible.every(asset => list.selected.has(asset.id));
    const propertyFilter = '<label id="asset-property-filter">资产属性 <select id="filter-property">' +
      options(M.assetProperties, list.query.property, '全部资产') + '</select></label>';
    const mobileFilters = '<form id="advanced-form" class="advanced-filters"' + (list.advanced ? '' : ' hidden') +
      '><label>资产类型 <select name="type">' + options(Object.keys(M.categories), list.query.type, '全部') +
      '</select></label><label>使用状态 <select name="status">' + options(M.statuses, list.query.status, '全部') +
      '</select></label><button class="btn primary">查询</button>' + button('重置', 'reset-query', {}, 'btn outline') + '</form>';
    const filters = '<div class="list-filters"><div class="filter-pickers">' + (handset.matches ? propertyFilter : '') +
      button(escape(nameOf(list.query.userId) || '选择使用人'), 'filter-user', {}, 'btn outline') +
      button(escape(list.query.department || '点击选择部门'), 'filter-department', {}, 'btn outline') + '</div>' +
      '<form id="search-form"><label class="search-field"><input type="search" name="keyword" aria-label="关键字查询" value="' +
      escape(list.keyword) + '" placeholder="关键字查询：名称、编号、规格、使用人、团队、出租方">' +
      '<button class="search-button" type="submit" aria-label="查询">' + icon + '</button></label>' +
      button('更多 <span aria-hidden="true">☰</span>', 'advanced', {'aria-expanded': list.advanced, 'aria-controls': 'advanced-form'}) +
      '</form></div>' + (handset.matches ? mobileFilters : desktopFilters());
    const toolbar = '<div class="list-toolbar">' + button('＋新增', 'create', {'aria-label': '新增固定资产'}) +
      '<details class="batch"><summary class="btn primary">批量操作<span aria-hidden="true">▾</span></summary><div>' +
      button('下载模板', 'download-template', {}, 'row-button') +
      button('全部导出', 'export-all', {}, 'row-button') + button('批量导出', 'export-selected', {}, 'row-button') +
      button('批量调拨', 'batch-transfer', {}, 'row-button') + button('导入资产', 'import-assets', {}, 'row-button') +
      button('批量停止租赁', 'batch-stop-lease', {}, 'row-button') +
      button('批量删除', 'batch-delete', {}, 'row-button') +
      '</div></details>' + button('打印教学', 'print-help') + '</div>';
    const empty = '<p class="empty">暂无符合条件的固定资产</p>';
    const table = '<div class="table-wrap" aria-label="固定资产列表"><table class="asset-table' + (leaseOnly ? ' lease-table' : '') + '">' +
      '<colgroup>' + visibleColumns.map(([, width]) => '<col style="width:' + (width / tableWidth * 100).toFixed(3) + '%">').join('') + '</colgroup><thead><tr>' +
      '<th><input type="checkbox" data-select-page aria-label="全选当前页"' + (checked ? ' checked' : '') + '></th>' +
      visibleColumns.slice(1).map(([label]) => '<th scope="col">' +
        (ownOnly ? ownHeaders[label] || label : label) + '</th>').join('') + '</tr></thead><tbody>' +
      visible.map(asset => assetTableRow(asset, leaseOnly)).join('') + '</tbody></table>' + (visible.length ? '' : empty) + '</div>';
    return '<section class="list-page" aria-label="固定资产">' + toolbar + filters +
      (handset.matches ? '<div class="asset-cards">' + (visible.length ? visible.map(assetCard).join('') : empty) + '</div>' : table) + paging + '</section>';
  }

  function assetViewTabs() {
    const views = [{key: listTab.key, label: '资产台账'}, expenseView];
    return '<nav class="asset-view-tabs" aria-label="固定资产视图">' + views.map(({key, label}) =>
      button(label, 'asset-view', {'data-key': key, ...(key === assetView ? {'aria-current': 'page'} : {})}, 'btn outline')
    ).join('') + '</nav>';
  }

  const expensePeriodLabel = period => M.periodLabel({year: period.slice(0, 4), month: period.slice(5)});
  const expenseTeam = asset => M.assignment(asset).team?.trim() || '';

  function bindTeamFilter(host, getTeams, selected, refresh) {
    host.innerHTML = '<button type="button" class="btn lease-team-trigger" aria-label="使用团队筛选" aria-haspopup="dialog">' +
      '<span>使用团队</span><strong></strong><span class="lease-team-chevron" aria-hidden="true">›</span></button>';
    const trigger = host.firstElementChild;
    function updateLabel() {
      const names = [...selected].join('、');
      const label = selected.size === 0 ? '全部团队' : selected.size === 1 ? names : '已选 ' + selected.size + ' 个';
      trigger.querySelector('strong').textContent = label;
      trigger.title = names || '全部团队';
      trigger.setAttribute('aria-label', '使用团队筛选，' + label);
    }
    trigger.addEventListener('click', () => {
      openTeamPicker(getTeams(), selected, result => {
        selected.clear();
        for (const team of result) selected.add(team);
        updateLabel();
        refresh();
      });
    });
    updateLabel();
  }

  function openTeamPicker(values, selected, apply) {
    const teams = [...new Set([...values.filter(Boolean), ...selected])].sort((a, b) =>
      Number(selected.has(b)) - Number(selected.has(a)) || a.localeCompare(b, 'zh-CN'));
    const draft = new Set(selected);
    const search = teamDialog.querySelector('#lease-team-search');
    const list = teamDialog.querySelector('#lease-team-options');
    const selectAll = teamDialog.querySelector('#lease-team-all');
    const clear = teamDialog.querySelector('#lease-team-clear');
    const count = teamDialog.querySelector('#lease-team-count');
    let matching = [];

    function syncChecks() {
      const checked = matching.filter(team => draft.has(team)).length;
      selectAll.disabled = !matching.length;
      selectAll.checked = checked > 0 && checked === matching.length;
      selectAll.indeterminate = checked > 0 && !selectAll.checked;
      clear.disabled = !draft.size;
      count.textContent = draft.size ? '已选 ' + draft.size + ' 个团队' : '全部团队';
      list.querySelectorAll('input').forEach(box => { box.checked = draft.has(box.value); });
    }

    function renderTeams() {
      const query = search.value.trim().toLowerCase();
      matching = teams.filter(team => team.toLowerCase().includes(query));
      list.innerHTML = matching.length ? matching.map(team => '<label><input type="checkbox" value="' +
        escape(team) + '"><span>' + escape(team) + '</span></label>').join('') :
        '<p class="empty">' + (query ? '没有匹配的团队' : '当前没有可选团队') + '</p>';
      list.scrollTop = 0;
      syncChecks();
    }

    search.oninput = renderTeams;
    search.onkeydown = event => { if (event.key === 'Enter') event.preventDefault(); };
    selectAll.onchange = () => {
      for (const team of matching) {
        if (selectAll.checked) draft.add(team);
        else draft.delete(team);
      }
      syncChecks();
    };
    list.onchange = ({target}) => {
      if (target.checked) draft.add(target.value);
      else draft.delete(target.value);
      syncChecks();
    };
    clear.onclick = () => { draft.clear(); syncChecks(); };
    teamDialog.onclose = () => { if (teamDialog.returnValue === 'apply') apply(draft); };
    search.value = '';
    renderTeams();
    teamDialog.style.setProperty('--team-option-height', Math.max(1, Math.min(teams.length, 9)) * 40 + 'px');
    teamDialog.returnValue = '';
    teamDialog.showModal();
    (handset.matches ? teamDialog.querySelector('h2') : search).focus();
  }

  teamDialog.querySelector('#lease-team-back').addEventListener('click', () => teamDialog.close());

  function leaseOrderLinks(ids) {
    return ids.map(id => '<a class="lease-order-link" data-lease-order="' + escape(id) + '" href="../../付款报销/自动审批/租赁付款单详情.html?id=' +
      encodeURIComponent(id) + '">' + escape(M.leaseOrderNumber(id)) + '</a>').join(' ');
  }

  function expensePeriods() {
    if (expenses.scope === 'month') return [expenses.month];
    return Array.from({length: 12}, (_, offset) => expenses.year + '-' + String(12 - offset).padStart(2, '0'));
  }

  function refreshExpenseMonth() {
    clearTimeout(monthTimer);
    const now = new Date();
    const current = M.businessDate(now).slice(0, 7);
    if (current !== businessMonth) {
      if (expenses.year === businessMonth.slice(0, 4)) expenses.year = current.slice(0, 4);
      if (expenses.month === businessMonth) expenses.month = current;
      businessMonth = current;
      if (currentTab() === listTab) redrawList();
      else if (content.querySelector('.rent-preview')) updateRentPreview(currentTab());
      else if (currentTab()) redrawList();
    }
    const delay = M.nextExpenseMonthStarts(now) - now.getTime();
    monthTimer = setTimeout(refreshExpenseMonth, Math.max(1, Math.min(delay, 2 ** 31 - 1)));
  }

  function expenseRow({asset, period, amount, settled, payment}) {
    const {team, name} = M.assignment(asset);
    const {lessor, startDate} = asset.lease || {};
    const periodLabel = expensePeriodLabel(period);
    const settlement = settled ? '<small class="rent-history-label">停租结算</small>' : '';
    const orders = leaseOrderLinks(payment.orderIds) || '—';
    if (handset.matches) {
      return '<article class="asset-card"><header><div class="card-title"><strong>' + escape(asset.name) +
        '</strong></div><div class="expense-amount"><small>当月应计租金</small>' +
        '<strong>' + money(amount) + '</strong>' + settlement + '</div></header><dl>' +
        fieldValues([['费用月份', periodLabel], ['资产编码', asset.number], ['租赁日期', startDate], ['出租方', lessor],
          ['使用团队', team], ['使用人', name], ['已付金额', money(payment.paid)], ['未付金额', money(payment.unpaid)],
          ['付款状态', payment.status]]) + '<div><dt>付款单号</dt><dd>' + orders + '</dd></div></dl></article>';
    }
    const fields = [periodLabel, asset.name, asset.number, startDate, lessor, team, name];
    return '<tr>' + fields.map(field => '<td>' + placeholders(field) + '</td>').join('') +
      '<td class="expense-amount">' + amount + settlement + '</td><td class="expense-amount">' + payment.paid +
      '</td><td class="expense-amount">' + payment.unpaid + '</td><td>' + payment.status + '</td><td>' + orders + '</td></tr>';
  }

  function filteredExpenses() {
    const {entries} = M.leaseExpenses(rows, expensePeriods());
    return entries.filter(({asset, payment}) => (!expenses.status || payment.status === expenses.status) &&
      (!expenses.teams.size || expenses.teams.has(expenseTeam(asset))));
  }

  function renderExpenseTeamFilter() {
    const host = content.querySelector('#lease-expense-teams');
    if (!host) return;
    const teams = () => M.leaseExpenses(rows, expensePeriods()).entries.map(({asset}) => expenseTeam(asset));
    bindTeamFilter(host, teams, expenses.teams, () => {
      refreshExpenseResults();
      if (!host.isConnected) renderExpenseTeamFilter();
    });
  }

  function refreshExpenseResults() {
    expenses.page = 1;
    const {summary, results} = expenseResults();
    content.querySelector('.expense-summary').innerHTML = summary;
    content.querySelector('#lease-expense-results').innerHTML = results;
  }

  function expenseResults() {
    const entries = filteredExpenses();
    let total = 0n, paid = 0n, unpaid = 0n;
    for (const entry of entries) {
      total += M.amountCents(entry.amount);
      paid += M.amountCents(entry.payment.paid);
      unpaid += M.amountCents(entry.payment.unpaid);
    }
    const paging = paginate(expenses, entries.length);
    const visible = entries.slice((expenses.page - 1) * expenses.size, expenses.page * expenses.size);
    const detail = visible.length ? visible.map(expenseRow).join('') : '<p class="empty">所选期间暂无租赁费用明细</p>';
    const results = !visible.length ? detail : handset.matches ? '<div class="asset-cards">' + detail + '</div>' :
      '<div class="expense-table-wrap"><table class="asset-table expense-table" aria-label="租赁费用明细"><thead><tr>' +
      [...M.leaseExpenseColumns, ...M.leasePaymentColumns].map(label => '<th scope="col">' + label + '</th>').join('') +
      '</tr></thead><tbody>' + detail + '</tbody></table></div>';
    const rangeLabel = expenses.scope === 'year' ? expenses.year + '年' : expensePeriodLabel(expenses.month);
    const summary = '<span>' + rangeLabel + ' · ' + entries.length + ' 条</span><span>应计租金合计 <strong>' +
      money(M.formatCents(total)) + '</strong></span><span>已付 ' + money(M.formatCents(paid)) +
      '</span><span>未付 ' + money(M.formatCents(unpaid)) + '</span>';
    return {summary, results: results + (visible.length ? paging : '')};
  }

  function expensePage() {
    const {summary, results} = expenseResults();
    const scopeOptions = Object.entries(expenseScopes).map(([value, label]) => '<option value="' + value + '"' +
      (value === expenses.scope ? ' selected' : '') + '>' + label + '</option>').join('');
    const yearInput = '<label for="lease-expense-year">年份 <input id="lease-expense-year" type="number" min="1" max="9999" ' +
      'step="1" required value="' + escape(expenses.year) + '"></label>';
    const monthInput = '<label for="lease-expense-period">月份 <input id="lease-expense-period" type="month" min="0001-01" ' +
      'max="9999-12" required placeholder="YYYY-MM" value="' + escape(expenses.month) + '"></label>';
    return '<section class="list-page expense-page" aria-label="租赁费用明细"><div class="expense-toolbar">' +
      '<div class="expense-filters" id="lease-expense-month"><label for="lease-expense-scope">统计范围 ' +
      '<select id="lease-expense-scope">' + scopeOptions + '</select></label>' +
      (expenses.scope === 'year' ? yearInput : monthInput) + '<label>付款状态 <select id="lease-expense-payment-status">' +
      options(M.leasePaymentStatuses, expenses.status, '全部') + '</select></label><div id="lease-expense-teams"></div>' +
      button('导出', 'export-expenses') + button('申请付款', 'lease-payment', {id: 'lease-payment-entry'}) +
      '</div><div class="expense-summary" role="status">' +
      summary + '</div></div><div id="lease-expense-results">' + results + '</div></section>';
  }

  function fieldValues(fields) {
    return fields.map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + placeholders(value) + '</dd></div>').join('');
  }

  function priceRows(rates) {
    return rates.map((rate, index) => {
      const remove = button('删除', 'remove-rate', {'data-index': index, 'aria-label': '删除第' + (index + 1) + '次调价'}, 'btn outline');
      return '<div class="rate-row"><label>生效月份<input' + attributes({type: 'month', placeholder: 'YYYY-MM',
        'data-rate-key': 'period', 'data-rate-index': index, value: rate.period, required: ''
      }) + '></label><label>新月租金（元）<input' + attributes({inputmode: 'decimal',
        'data-rate-key': 'amount', 'data-rate-index': index, value: rate.amount, required: ''
      }) + '></label>' + remove + '</div>';
    }).join('');
  }

  function rentPreview(tab) {
    const {lease} = tab.draft;
    const saved = rowFor(tab.id);
    const schedule = M.rentSchedule(lease);
    const dated = [...schedule.months, ...schedule.extra.filter(item =>
      M.monthNumber(item.year + '-' + item.month) !== null && M.amountCents(item.amount) !== null)];
    const range = M.leaseRange(lease);
    const oldRates = new Set(saved?.lease?.rates?.map(rate => rate.period));
    const removed = [...lease.rates.filter(rate => oldRates.has(rate.period)), ...lease.charges]
      .filter(item => M.outsideLeasePeriod(lease, item)).map(item => item.period || item.year + '-' + item.month);
    const pending = lease.rates.filter(rate => !(oldRates.has(rate.period) && M.outsideLeasePeriod(lease, rate)));
    const periods = pending.map(rate => M.monthNumber(rate.period));
    const pendingRates = periods.length > 0 && (!range || new Set(periods).size !== periods.length ||
      periods.some(month => month === null || month < range.start || month > range.end) ||
      pending.some(rate => M.amountCents(rate.amount) === null));
    let html = '';
    if (dated.length) {
      dated.sort((a, b) => (a.year + a.month).localeCompare(b.year + b.month));
      const years = [...new Set(dated.map(item => item.year))];
      const currentYear = M.businessDate().slice(0, 4);
      const defaultYear = years.find(year => year >= currentYear) || years.at(-1);
      const selectedYear = years.includes(tab.rentYear) ? tab.rentYear : defaultYear;
      const yearOptions = years.map(year => '<option value="' + escape(year) + '"' +
        (year === selectedYear ? ' selected' : '') + '>' + escape(year) + '年</option>').join('');
      html = '<label class="rent-year-label" for="rent-year">年份<select id="rent-year">' + yearOptions +
        '</select></label><dl class="rent-months">' + dated.filter(item => item.year === selectedYear).map(item => {
        const label = M.periodLabel(item);
        const status = M.rentPaymentStatus(saved, item.year + '-' + item.month);
        const locked = M.rentIsLocked(status);
        const action = button('改本月', 'edit-month-rent', {
          'data-year': item.year, 'data-month': item.month,
          'aria-label': '调整' + label + '租金', 'aria-haspopup': 'dialog'
        }, 'btn outline rent-month-action');
        const amount = locked ? M.rentForMonth(saved.lease, item.year + '-' + item.month) : item.amount;
        return '<div><dt>' + Number(item.month) + '月</dt><dd>' + escape(money(amount)) +
          (item.settled ? '<small>停租结算</small>' : item.manual ? '<small>已调整</small>' : '') + '</dd>' +
          '<dd>' + (locked ? '<small>' + status + ' · 租金已锁定</small>' : action) + '</dd></div>';
      }).join('') + '</dl>';
    } else {
      const missing = [];
      if (!lease.startDate) missing.push('租赁起租日');
      if (!Number(lease.term)) missing.push('租期');
      if (M.amountCents(lease.monthlyRent) === null) missing.push('初始月租金');
      const message = missing.length ? '待填写：' + missing.join('、') + '。' : '请核对起租日和租期。';
      html = '<p class="rent-hint">' + escape(message) + '</p>';
    }
    if (pendingRates) html += '<p class="rent-hint rent-warning">请补齐或修正调价。尚未生效的调价行未计入预览。</p>';
    if (removed.length) html += '<p class="rent-hint rent-warning">提交后将移除新租期外的租金设定：' +
      escape([...new Set(removed)].sort().join('、')) + '。</p>';
    const issue = saved && M.rentChangeIssue(saved, tab.draft);
    if (issue) html += '<p class="rent-hint rent-warning">' + escape(issue) + '</p>';
    const current = M.businessDate().slice(0, 7);
    const currentLease = M.rentIsLocked(M.rentPaymentStatus(saved, current)) ? saved.lease : lease;
    return {html, current: money(M.currentRent(currentLease)) || '--'};
  }

  function formPage(tab) {
    const draft = tab.draft;
    const creating = !tab.id;
    const leased = M.isLeased(draft);
    const lease = draft.lease;
    const preview = leased ? rentPreview(tab) : null;
    const initialTerms = tab.hasSavedSchedule ? {readonly: ''} : {};
    const assignment = M.assignment(draft);
    const field = (label, key, required, control) => '<div class="field"><label for="field-' + key + '">' +
      label + (required ? '<span aria-hidden="true">*</span>' : '') + '：</label><div class="field-control">' + control + '</div></div>';
    const input = (key, attrs = {}) => '<input' + attributes({id: 'field-' + key, name: key, value: draft[key], ...attrs}) + '>';
    const select = (key, values, placeholder, attrs = {}) => '<select' + attributes({id: 'field-' + key, name: key, ...attrs}) + '>' +
      options(values, draft[key], placeholder) + '</select>';
    const personField = (key, changeable, label) => '<div class="person-field">' +
      input(key, {value: key === 'userId' ? assignment.name : nameOf(draft[key]), readonly: ''}) + (changeable ? button(icon, 'pick-person',
        {'data-key': key, 'aria-label': '选择' + label}, 'search-button') : '') + '</div>';
    const numeric = {type: 'number', min: '0', step: 'any'};
    const date = '<div class="date-field">' + input('purchasedAt', {value: dateText(draft.purchasedAt), placeholder: '购置日期', required: '',
      inputmode: 'numeric'}) + button('×', 'clear-date', {'aria-label': '清除购置日期'}, 'date-button') +
      '<label class="calendar-button"><span class="calendar-icon" aria-hidden="true"></span>' +
      '<input type="datetime-local" id="calendar" aria-label="从日历选择购置日期" step="1" value="' + escape(draft.purchasedAt) + '"></label></div>';
    const remark = '<textarea id="field-remark" name="remark" maxlength="100" placeholder="' +
      (creating ? '请输入备注,限制字数100' : '请输入备注') + '">' + escape(draft.remark) + '</textarea>';
    const numberHelp = creating ? '<p id="asset-number-rule" class="number-rule">资产编号提交后生成：<span>' +
      escape(numberPattern(draft)) + '</span></p>' : '';
    const classificationControl = creating ? {required: ''} : {disabled: ''};
    const property = field('资产属性', 'property', true, select('property', M.assetProperties, '', classificationControl));
    const status = field('使用状态', 'status', true, select('status', M.statuses, '', {required: ''}));
    const originalNumber = creating ? field('原资产编号', 'originalNumber', !leased,
      input('originalNumber', leased ? {} : {required: ''})) : field('资产编号', 'number', false, input('number', {readonly: ''}));
    const leaseInput = (key, attrs = {}) => input(key, {value: lease[key], 'data-lease-key': key, ...attrs});
    const channels = draft.channel && !M.channels.includes(draft.channel) ? [...M.channels, draft.channel] : M.channels;
    const purchaseFields = field('购置渠道', 'channel', false, select('channel', channels, '请选择...')) +
      field('购置人', 'buyerId', false, personField('buyerId', true, '购置人')) +
      field('使用年限', 'months', false, '<div class="with-unit">' + input('months', {type: 'number', min: '0', step: '1'}) + '<span>月</span></div>') +
      field('购入金额', 'cost', creating, input('cost', {...numeric, ...(creating ? {required: ''} : {})})) +
      field('使用存放点', 'storagePoint', false, input('storagePoint')) +
      field('折旧公式', 'method', false, select('method', ['年限法'], '', creating ? {disabled: ''} : {})) +
      field(creating ? '折旧后金额' : '折旧金额', 'depreciation', false, input('depreciation', {readonly: ''})) +
      field('使用人', 'userId', false, personField('userId', creating, '使用人')) +
      field('原使用人', 'formerUser', false, input('formerUser'));
    const lessors = leased ? [...new Set(['小熊U租', ...rows.filter(row => !row.deleted && M.isLeased(row))
      .map(row => row.lease?.lessor?.trim()), lease.lessor].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN')) : [];
    const leaseFields = leased ? field('出租方', 'lessor', true,
      '<select id="field-lessor" name="lessor" data-lease-key="lessor" required>' +
      options(lessors, lease.lessor, '请选择出租方') + '</select>') +
      field('租赁起租日', 'startDate', true, leaseInput('startDate', {type: 'date', required: ''})) +
      field('初始月租金（元）', 'monthlyRent', true, leaseInput('monthlyRent', {inputmode: 'decimal', required: '', ...initialTerms})) +
      field('租期（月）', 'term', false, leaseInput('term', {type: 'number', min: '1', step: '1'})) +
      field('使用团队', 'useTeam', false, input('useTeam', {value: assignment.team})) +
      field('使用人', 'userName', false, input('userName', {value: assignment.name})) : '';
    const leaseSection = leased ? '<section class="lease-charges" aria-labelledby="lease-heading">' +
      '<div class="lease-heading"><h2 id="lease-heading">分月租金</h2>' +
      (lease.stop ? '' : button('＋添加调价', 'add-rate', {}, 'btn outline')) + '</div>' +
      '<p class="rent-hint">' + (lease.stop ? '最后计租日为 ' + escape(lease.stop.lastDate) + '。' :
        '填好起租日、租期和初始月租金后，从起租当月按整月生成。调价从生效月份起适用。') + '</p>' +
      '<p class="rent-hint">付款申请中及已付款月份的租金已锁定。</p>' +
      (lease.stop ? '' : '<div class="rate-rows">' + priceRows(lease.rates) + '</div>') +
      '<div class="rent-preview">' + preview.html + '</div>' +
      '<div class="rent-current">当前月租金 <output id="current-month-rent">' +
      escape(preview.current) + '</output></div></section>' : '';
    return '<form id="asset-form" class="form-page" aria-label="' + tab.label + '"><div class="form-actions">' +
      '<button class="btn primary" type="submit">提交</button>' + button('取消', 'cancel-form') + '</div><div class="form-grid">' +
      property + '<div class="property-spacer"></div>' +
      field('资产名称', 'name', true, input('name', {required: ''})) +
      field('规格', 'spec', false, input('spec')) +
      field('资产类型', 'type', true, select('type', Object.keys(M.categories), '资产类型', {...classificationControl, class: 'plain-select'})) +
      field('资产子类型', 'subtype', true, select('subtype', M.categories[draft.type] || [], '资产子类型',
        {...classificationControl, class: 'plain-select', ...(creating ? {'aria-describedby': 'asset-number-rule'} : {})}) + numberHelp) +
      (leased ? '' : field('配置项', 'config', false, button(escape(draft.config || '请点击'), 'pick-config',
        {id: 'field-config', 'aria-haspopup': 'dialog'}, 'config-control'))) +
      field('资产单位', 'unit', true, select('unit', M.units, '请选择...', {required: ''})) +
      field('数量', 'quantity', creating || leased, input('quantity', {
        type: 'number', step: '1', min: '1', ...(creating || leased ? {required: ''} : {})
      })) +
      (leased ? leaseFields : field('购置日期', 'purchasedAt', true, date) + purchaseFields) + status + originalNumber +
      '<div class="remark">' + field('备注', 'remark', false, remark) + '</div></div>' + leaseSection + '</form>';
  }

  function snapshot() {
    return {active, tabs: tabs.map(tab => ({key: tab.key, label: tab.label, nav: listTab.key, dirty: Boolean(tab.dirty)}))};
  }

  function render() {
    const tab = currentTab();
    content.dataset.erpPage = tab === listTab ? assetView : tab?.key.split(':')[0] || listTab.key;
    localTabs.innerHTML = tabs.map(item => button(escape(item.label), 'activate',
      {'data-key': item.key, ...(item === tab ? {'aria-current': 'page'} : {})}, 'btn outline')).join('');
    content.innerHTML = !tab ? '' : tab === listTab ? assetViewTabs() + (assetView === expenseView.key ? expensePage() : listPage()) :
      tab.log ? recordsPage(tab) : formPage(tab);
    if (tab === listTab) {
      const table = content.querySelector('.table-wrap');
      if (table) table.scrollLeft = list.left;
      syncChecks();
      if (assetView === expenseView.key) renderExpenseTeamFilter();
    }
    ERPClient.publish();
  }

  function rememberPosition() {
    const tab = currentTab();
    if (tab) tab.scroll = window.scrollY;
    const table = content.querySelector('.table-wrap');
    if (table && tab === listTab) list.left = table.scrollLeft;
  }

  function activate(key) {
    if (!tabs.some(tab => tab.key === key)) return;
    if (teamDialog.open) teamDialog.close();
    if (overlay) dismiss();
    toast.hidden = true;
    rememberPosition();
    active = key;
    render();
    window.scrollTo(0, currentTab().scroll || 0);
  }

  function navigate(page) {
    if (page !== listTab.key && page !== expenseView.key) return;
    if (!tabs.includes(listTab)) tabs.unshift(listTab);
    const changed = assetView !== page;
    assetView = page;
    if (page === expenseView.key && !expenses.month) {
      const today = M.businessDate();
      expenses.year = today.slice(0, 4);
      expenses.month = today.slice(0, 7);
    }
    activate(listTab.key);
    if (changed) {
      listTab.scroll = 0;
      window.scrollTo(0, 0);
    }
  }

  function removeTab(key) {
    const index = tabs.findIndex(tab => tab.key === key);
    if (index < 0) return;
    tabs.splice(index, 1);
    if (active === key) {
      active = (tabs.includes(listTab) ? listTab : tabs[Math.max(0, index - 1)])?.key || null;
      render();
      window.scrollTo(0, currentTab()?.scroll || 0);
    } else {
      render();
    }
  }

  function close(key) {
    const tab = tabs.find(item => item.key === key);
    if (tab?.dirty) {
      openOverlay('放弃未提交的修改？', '<p>关闭后，当前表单中尚未提交的内容会丢失。</p>', () => {
        dismiss();
        removeTab(key);
      }, '放弃并关闭');
    } else removeTab(key);
  }

  function openTab(kind, id) {
    const row = rowFor(id);
    if (id && !row) return;
    const key = id ? kind + ':' + id : kind;
    if (!tabs.some(tab => tab.key === key)) {
      const label = kind === 'create' ? '新增固定资产' : '编辑固定资产';
      const tab = {key, label, id};
      const property = row ? M.assetProperty(row) : list.query.property || M.assetProperties[0];
      const lease = {...M.blankLease(), ...structuredClone(row?.lease || {})};
      tab.hasSavedSchedule = M.isLeased(row || {}) && Boolean(M.leaseRange(lease) && M.amountCents(lease.monthlyRent) !== null);
      tab.draft = {...M.blank(), ...row, ...M.classification(row || M.blank()), property, lease};
      if (!row && M.isLeased(tab.draft)) tab.draft.userId = '';
      tabs.push(tab);
    }
    activate(key);
    const heading = content.querySelector('h1, #field-name');
    if (handset.matches && heading) {
      if (heading.tagName === 'H1') heading.tabIndex = -1;
      heading.focus({preventScroll: true});
    }
  }

  function markDirty(tab) {
    if (tab.dirty) return;
    tab.dirty = true;
    ERPClient.publish();
  }

  function syncChecks() {
    const checkboxes = [...content.querySelectorAll('[data-row-check]')];
    const selectPage = content.querySelector('[data-select-page]');
    if (!selectPage) return;
    const count = checkboxes.filter(input => input.checked).length;
    selectPage.checked = count > 0 && count === checkboxes.length;
    selectPage.indeterminate = count > 0 && count < checkboxes.length;
    selectPage.disabled = !checkboxes.length;
  }

  function redrawList() {
    rememberPosition();
    render();
  }

  function applyQuery(part) {
    if (Object.hasOwn(part, 'property') && list.query.property !== part.property) {
      const table = content.querySelector('.table-wrap');
      if (table) table.scrollLeft = 0;
      list.left = 0;
    }
    Object.assign(list.query, part);
    list.page = 1;
    list.selected.clear();
    redrawList();
  }

  function applyDateRange(field, start, end) {
    const from = field + 'From', to = field + 'To';
    delete list.dateDraft[from];
    delete list.dateDraft[to];
    applyQuery({keyword: list.keyword, [from]: start, [to]: end});
  }

  async function commit(change, completed, failed = notify) {
    if (saving) return failed('正在保存，请稍后重试');
    saving = true;
    const save = () => {
      const current = M.read() || rows;
      const next = change(current);
      M.write(next);
      rows = next;
    };
    try {
      if (navigator.locks) await navigator.locks.request(M.storageKey, save);
      else save();
    } catch (error) {
      const knownError = error instanceof AssetConflict || error instanceof M.AssetNumberError || error instanceof M.LeasePaymentError;
      failed(knownError ? error.message : '保存失败，请检查浏览器本地存储后重试');
      return;
    } finally {
      saving = false;
    }
    completed();
  }

  class AssetConflict extends Error {}

  function changeAssets(ids, update, completed) {
    return commit(current => {
      if (ids.some(id => !current.some(row => row.id === id && !row.deleted))) {
        throw new AssetConflict('所选资产已删除，请刷新列表后重试');
      }
      return current.map(row => {
        if (!ids.includes(row.id)) return row;
        const updated = update(row, current);
        const issue = M.rentChangeIssue(row, updated);
        if (issue) throw new AssetConflict(row.name + ' · ' + issue);
        return updated;
      });
    }, completed);
  }

  function recordType(detail) {
    const type = detail.split('：', 1)[0];
    return {'新增固定资产': '固定资产新增', '修改固定资产': '固定资产修改', '修改使用状态': '固定资产状态变更',
      '删除固定资产': '固定资产删除', '调拨': '固定资产调拨'}[type] || type;
  }

  function addRecord(row, detail, changes = {}) {
    return M.recordAsset(row, changes, recordType(detail), detail);
  }

  function leaseRecord(row, detail, changes = {}) {
    const updated = {...row, ...changes};
    const creating = detail === '新增固定资产' || detail === '通过 Excel 导入资产';
    if (!M.isLeased(row) && !M.isLeased(updated)) return addRecord(row, detail, changes);
    const from = creating || !M.isLeased(row) ? M.blankLease() : {...M.blankLease(), ...row.lease};
    const to = M.isLeased(updated) ? {...M.blankLease(), ...updated.lease} : M.blankLease();
    const amount = value => M.formatCents(M.amountCents(value));
    const fields = [];
    const note = (label, before, after) => {
      if ((before ?? '') === (after ?? '')) return;
      fields.push(label + ' ' + (creating ? after : (before || '—') + ' → ' + (after || '—')));
    };
    if (!creating) note('资产属性', M.assetProperty(row), M.assetProperty(updated));
    note('出租方', from.lessor, to.lessor);
    note('租赁起租日', from.startDate, to.startDate);
    note('租期（月）', from.term, to.term);
    note('初始月租金（元）', amount(from.monthlyRent), amount(to.monthlyRent));
    function compareMonths(label, previous, next, key) {
      const before = new Map(previous.map(item => [key(item), amount(item.amount)]));
      const after = new Map(next.map(item => [key(item), amount(item.amount)]));
      for (const month of new Set([...before.keys(), ...after.keys()])) note(label + ' ' + month + '（元）', before.get(month), after.get(month));
    }
    compareMonths('调价生效月', from.rates, to.rates, item => item.period);
    compareMonths('单月租金调整', from.charges, to.charges, item => (item.year || '年份未注明 ') + '-' + item.month);
    if (from.stop && to.stop) note('停租结算租金（元）', amount(from.stop.amount), amount(to.stop.amount));
    const type = detail.includes('Excel') ? '租赁资产导入' : creating ? '租赁资产新增' : '租赁资产修改';
    return M.recordAsset(row, changes, type, detail, fields);
  }

  function completedList(message) {
    dismiss();
    redrawList();
    notify(message);
  }

  async function exportAssets(selectedOnly) {
    const data = selectedOnly
      ? rows.filter(asset => !asset.deleted && list.selected.has(asset.id))
      : M.filter(rows, list.query);
    if (!data.length) return notify(selectedOnly ? '请先勾选需要导出的资产' : '当前查询没有可导出的资产');
    try {
      await Excel.exportFile(data, selectedOnly ? '固定资产批量导出' : '固定资产列表');
    } catch (error) {
      notify(error.message || '导出失败，请重试');
    }
  }

  async function exportExpenses() {
    const entries = filteredExpenses();
    if (!entries.length) return notify('当前筛选范围没有可导出的租赁费用明细');
    const period = expenses.scope === 'year' ? expenses.year : expenses.month;
    try {
      await Excel.exportLeaseExpenses(entries, period);
    } catch (error) {
      notify(error.message || '导出失败，请重试');
    }
  }

  function openLeasePayment() {
    const periods = M.generatedExpensePeriods(expensePeriods());
    if (!periods.length) return notify('租赁费用明细自每月 1 日起可申请付款');
    const sources = month => {
      if (!expenses.status) return rows;
      return M.leaseExpenses(rows, [month]).entries.filter(({payment}) => payment.status === expenses.status).map(entry => entry.asset);
    };
    const current = M.businessDate().slice(0, 7);
    const initial = [current, ...periods].find(month => periods.includes(month) && M.leasePayment(sources(month), month).hasAvailable) ||
      periods.find(month => M.leasePayment(sources(month), month).lessors.length) || periods[0];
    let reviewed, reviewing = false;
    const periodControl = '<select id="lease-payment-period">' + periods.map(period => '<option value="' + period + '"' +
      (period === initial ? ' selected' : '') + '>' + expensePeriodLabel(period) + '</option>').join('') + '</select>';
    openOverlay('申请租赁付款', '<div id="lease-payment-selection"><div class="lease-payment-filters"><label>费用月份 ' + periodControl + '</label>' +
      '<label>出租方 <select id="lease-payment-lessor"></select></label></div><div class="lease-payment-list-tools">' +
      '<div id="lease-payment-teams"></div>' +
      '<input type="search" id="lease-payment-search" aria-label="搜索待选费用明细" placeholder="搜索资产名称、编码或团队"></div>' +
      '<div id="lease-payment-rows" tabindex="0" role="region" aria-label="待选费用明细"></div>' +
      '<nav class="lease-payment-pages" aria-label="待选明细分页"><span id="lease-payment-page-count"></span>' +
      '<div><button type="button" class="page-button" id="lease-payment-previous">上一页</button>' +
      '<button type="button" class="page-button" id="lease-payment-next">下一页</button></div></nav>' +
      '<p id="lease-payment-selection-status" role="status"></p></div>' +
      '<section id="lease-payment-summary" aria-labelledby="lease-payment-review-title" hidden></section>', () => {
      if (confirm.disabled) return;
      const fresh = M.leasePayment(sources(period.value), period.value, lessor.value, selectedIds);
      if (JSON.stringify(fresh) !== reviewed) {
        showSelection();
        updateLessors();
        return notify('租赁费用已更新，请重新勾选明细');
      }
      if (!reviewing) return showReview(fresh);
      const {count, total, allocations, lines} = fresh;
      const draft = {id: crypto.randomUUID(), period: period.value, lessor: lessor.value, total, count, allocations, lines,
        accounts: M.leasePayeeAccounts(lessor.value)};
      if (ERPClient.hosted) {
        parent.postMessage({protocol: 'erp-workspace-v1', type: 'open-lease-payment', draft}, '*');
      } else {
        const file = handset.matches ? '移动端付款申请页原型.html' : '报销申请页-AI审单优化原型.html';
        const target = window.open('../../付款报销/自动审批/' + file + '?lease-payment=1', '_blank');
        if (!target) return notify('浏览器未打开付款申请，请允许打开新窗口后重试');
        for (const page of separatePaymentForms.keys()) if (page.closed) separatePaymentForms.delete(page);
        separatePaymentForms.set(target, draft);
      }
      dismiss();
    }, '下一步', null, undefined, true, 'lease-payment-dialog');
    const {root} = overlay;
    const period = root.querySelector('#lease-payment-period');
    const lessor = root.querySelector('#lease-payment-lessor');
    const optionsList = root.querySelector('#lease-payment-rows');
    const search = root.querySelector('#lease-payment-search');
    const selectionPanel = root.querySelector('#lease-payment-selection');
    const selectionStatus = root.querySelector('#lease-payment-selection-status');
    const pageCount = root.querySelector('#lease-payment-page-count');
    const previousPage = root.querySelector('#lease-payment-previous');
    const nextPage = root.querySelector('#lease-payment-next');
    const summary = root.querySelector('#lease-payment-summary');
    const confirm = root.querySelector('[data-action="confirm-overlay"]');
    confirm.insertAdjacentHTML('beforebegin', '<button type="button" class="btn outline" id="lease-payment-back" hidden>上一步</button>');
    const back = root.querySelector('#lease-payment-back');
    const selectedIds = new Set();
    const selectedTeams = new Set(expenses.teams);
    const teamControl = root.querySelector('#lease-payment-teams');
    const pageSize = 50;
    let candidates = [], matching = [], page = 1;
    bindTeamFilter(teamControl, () => candidates.map(item => item.team), selectedTeams, () => {
      page = 1;
      renderCandidates();
      updatePayment();
    });
    function showSelection() {
      reviewing = false;
      summary.hidden = true;
      selectionPanel.hidden = false;
      back.hidden = true;
      confirm.textContent = '下一步';
      confirm.focus({preventScroll: true});
    }
    function showReview({count, total, allocations, lines}) {
      const teamCounts = new Map();
      for (const line of lines) teamCounts.set(line.team, (teamCounts.get(line.team) || 0) + 1);
      summary.innerHTML = '<h3 id="lease-payment-review-title" tabindex="-1">核对团队分摊</h3>' +
        '<p class="lease-payment-review-context">' + escape(expensePeriodLabel(period.value) + ' · ' + lessor.value) + '</p>' +
        '<p class="lease-payment-review-total">已选 ' + count + ' 条明细，合计 <strong>' + money(total) + '</strong></p>' +
        '<div class="lease-payment-review-table-wrap" tabindex="0" role="region" aria-label="团队分摊金额">' +
        '<table class="lease-payment-table lease-payment-review-table" aria-label="团队分摊"><thead><tr>' +
        '<th scope="col">使用团队</th><th scope="col">明细数</th><th scope="col">申请金额（元）</th>' +
        '</tr></thead><tbody>' + allocations.map(({team, amount}) => '<tr><th scope="row">' + escape(team) + '</th><td>' +
          teamCounts.get(team) + '</td><td>' + amount + '</td></tr>').join('') + '</tbody></table></div>';
      reviewing = true;
      selectionPanel.hidden = true;
      summary.hidden = false;
      back.hidden = false;
      confirm.textContent = '打开付款申请';
      summary.querySelector('h3').focus({preventScroll: true});
    }
    back.addEventListener('click', showSelection);
    root.querySelector('.selection-top [data-action="dismiss"]')?.addEventListener('click', event => {
      if (!reviewing) return;
      event.stopPropagation();
      showSelection();
    });
    function syncSelection() {
      const selectAll = optionsList.querySelector('#lease-payment-select-all');
      if (!selectAll) return;
      const eligible = matching.filter(item => item.canApply);
      const checked = eligible.filter(item => selectedIds.has(item.id)).length;
      selectAll.disabled = eligible.length === 0;
      selectAll.checked = eligible.length > 0 && checked === eligible.length;
      selectAll.indeterminate = checked > 0 && checked < eligible.length;
      optionsList.querySelectorAll('[data-payment-line]').forEach(input => { input.checked = selectedIds.has(input.value); });
    }
    function updatePayment() {
      const payment = M.leasePayment(sources(period.value), period.value, lessor.value, selectedIds);
      reviewed = JSON.stringify(payment);
      const {count, missingTeams, missingLeaders, missingLessors} = payment;
      confirm.disabled = !count || missingTeams.length > 0 || missingLeaders.length > 0 || count !== selectedIds.size;
      const visibleSelected = matching.filter(item => selectedIds.has(item.id)).length;
      const hiddenSelected = selectedIds.size - visibleSelected;
      const selectedText = '已选 ' + selectedIds.size + ' 项' + (hiddenSelected ? '，其中 ' + hiddenSelected + ' 项在筛选结果外' : '');
      const messages = [selectedIds.size ? selectedText : '请选择本次付款的费用明细。'];
      if (count !== selectedIds.size) messages.push('部分所选明细已更新，请重新勾选。');
      if (missingTeams.length) messages.push('以下资产缺少使用团队，请先在台账补齐：' + missingTeams.join('、'));
      if (missingLeaders.length) messages.push('团队未配置负责人：' + missingLeaders.join('、'));
      if (missingLessors) messages.push('有 ' + missingLessors + ' 项费用缺少出租方，请先在台账补齐。');
      selectionStatus.textContent = messages.join(' ');
      selectionStatus.classList.toggle('rent-warning', messages.length > 1);
      syncSelection();
    }
    function candidateRow(item) {
      const disabled = !item.canApply;
      const checkbox = '<input type="checkbox" data-payment-line value="' + escape(item.id) + '" aria-label="选择 ' +
        escape(item.name + ' ' + item.number) + '"' + (disabled ? ' disabled' : '') + '>';
      const team = item.team || '缺少使用团队';
      const orders = leaseOrderLinks(item.orderIds);
      if (handset.matches) {
        return '<li class="lease-payment-mobile-row"' + (disabled ? ' data-ineligible' : '') + '><label class="lease-payment-mobile-head">' +
          checkbox + '<span><strong>' + escape(item.name) + '</strong><small>' + escape(item.number) + '</small></span></label>' +
          '<div class="lease-payment-mobile-meta"><span>' + escape(team) + '</span><span>' + escape(item.status) + '</span></div>' +
          '<div class="lease-payment-mobile-amounts"><span>应付租金 ' + money(item.amount) + '</span>' + orders + '</div></li>';
      }
      return '<tr' + (disabled ? ' data-ineligible' : '') + '><td>' + checkbox + '</td><td>' + escape(item.name) + '</td><td>' +
        escape(item.number) + '</td><td>' + escape(team) + '</td><td>' + escape(item.status) + '</td><td class="lease-payment-number">' +
        item.amount + '</td><td>' + (orders || '—') + '</td></tr>';
    }
    function renderCandidates() {
      const query = search.value.trim().toLowerCase();
      matching = candidates.filter(item => (!selectedTeams.size || selectedTeams.has(item.team)) &&
        [item.name, item.number, item.team].some(value => value?.toLowerCase().includes(query)));
      const pages = Math.max(1, Math.ceil(matching.length / pageSize));
      page = Math.min(page, pages);
      const visible = matching.slice((page - 1) * pageSize, page * pageSize);
      const selectHeader = '<label class="lease-payment-select-header"><input type="checkbox" id="lease-payment-select-all" ' +
        'aria-label="全选筛选结果" title="全选筛选结果（含其他页）"><span>' + (handset.matches ? '全选筛选结果' : '选择') + '</span></label>';
      const headers = [selectHeader, '资产名称', '资产编码', '使用团队', '付款状态', '应付租金（元）', '付款单号'];
      const details = visible.map(candidateRow).join('');
      const empty = query || selectedTeams.size ? '没有符合筛选条件的费用明细' : lessor.options.length > 1 && !lessor.value ?
        '请选择出租方查看费用明细' : '所选月份暂无费用明细';
      optionsList.innerHTML = !visible.length ? '<p class="empty">' + empty + '</p>' :
        handset.matches ? '<div class="lease-payment-mobile-list-head">' + selectHeader + '</div><ul class="lease-payment-mobile-list">' + details + '</ul>' :
          '<table class="lease-payment-table" aria-label="申请付款明细"><thead><tr>' +
          headers.map(label => '<th scope="col">' + label + '</th>').join('') + '</tr></thead><tbody>' + details + '</tbody></table>';
      pageCount.textContent = '共 ' + matching.length + ' 条' + (pages > 1 ? ' · 第 ' + page + '/' + pages + ' 页' : '');
      previousPage.disabled = page === 1;
      nextPage.disabled = page === pages;
      previousPage.parentElement.hidden = pages === 1;
      optionsList.scrollTop = 0;
      syncSelection();
    }
    function updateCandidates() {
      candidates = M.leasePayment(sources(period.value), period.value, lessor.value).candidates;
      selectedIds.clear();
      search.value = '';
      page = 1;
      renderCandidates();
      updatePayment();
    }
    function updateLessors() {
      const previous = lessor.value;
      const {lessors} = M.leasePayment(sources(period.value), period.value);
      lessor.innerHTML = options(lessors, lessors.includes(previous) ? previous : lessors.length === 1 ? lessors[0] : '', '请选择出租方');
      updateCandidates();
    }
    period.addEventListener('change', updateLessors);
    lessor.addEventListener('change', updateCandidates);
    search.addEventListener('input', () => { page = 1; renderCandidates(); updatePayment(); });
    previousPage.addEventListener('click', () => { page--; renderCandidates(); });
    nextPage.addEventListener('click', () => { page++; renderCandidates(); });
    optionsList.addEventListener('input', event => {
      const input = event.target;
      if (input.id === 'lease-payment-select-all') {
        for (const {id, canApply} of matching) {
          if (!canApply) continue;
          if (input.checked) selectedIds.add(id);
          else selectedIds.delete(id);
        }
      } else if (input.hasAttribute('data-payment-line')) {
        if (input.checked) selectedIds.add(input.value);
        else selectedIds.delete(input.value);
      }
      updatePayment();
    });
    updateLessors();
    overlay.refreshLeaseCandidates = () => {
      if (reviewing) showSelection();
      updateLessors();
    };
  }

  function receiveLeasePayment(draft, reply) {
    commit(current => M.submitLeasePayment(current, draft), () => {
      if (!currentTab()?.draft && !overlay) redrawList();
      reply('');
    }, reply);
  }

  function importAssets() {
    let preview;
    let input;
    openOverlay('导入资产', '<label class="asset-import-file">选择固定资产导入模板<input type="file" ' +
      'accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>' +
      '<p class="rent-hint">资产编号留空时新增，有编号时更新对应资产。请核对预览后确认。</p>' +
      '<div class="asset-import-preview" role="status"></div>', () => {
      if (!preview || preview.errors.length || !preview.entries.length) return;
      const reviewed = preview;
      const workbook = input;
      commit(current => {
        const fresh = Excel.previewImport(workbook, current);
        if (fresh.errors.length || fresh.entries.some((entry, index) => {
          const previous = reviewed.entries[index].existing;
          return entry.existing?.id !== previous?.id || entry.existing?.revision !== previous?.revision;
        })) throw new AssetConflict('台账已更新，请重新选择文件并核对预览');
        const updates = new Map();
        const created = [];
        const numbered = current.slice();
        for (const {asset, existing} of fresh.entries) {
          if (existing) {
            updates.set(existing.id, leaseRecord(existing, '通过 Excel 更新资产', asset));
          } else {
            const number = M.nextNumber(asset, numbered);
            const newAsset = leaseRecord({...asset, id: crypto.randomUUID(), number, createdAt: M.businessDate()}, '通过 Excel 导入资产');
            numbered.push(newAsset);
            created.push(newAsset);
          }
        }
        return [...created, ...current.map(asset => updates.get(asset.id) || asset)];
      }, () => {
        list.page = 1;
        completedList('已导入 ' + reviewed.entries.length + ' 条资产');
      });
    }, '确认导入', null, '取消', true);
    const currentOverlay = overlay;
    const fileInput = currentOverlay.root.querySelector('input[type="file"]');
    const summary = currentOverlay.root.querySelector('.asset-import-preview');
    const accept = currentOverlay.root.querySelector('[data-action="confirm-overlay"]');
    accept.disabled = true;
    let request = 0;
    fileInput.addEventListener('change', async () => {
      const version = ++request;
      const file = fileInput.files[0];
      preview = null;
      accept.disabled = true;
      summary.textContent = file ? '正在校验模板…' : '';
      if (!file) return;
      try {
        const result = await Excel.readImport(file);
        if (version !== request || overlay !== currentOverlay) return;
        input = result;
        preview = Excel.previewImport(input, rows);
        if (preview.errors.length) {
          const total = preview.errors.length;
          summary.innerHTML = '<p>有 ' + total + ' 行需要修正。</p><ul>' + preview.errors.slice(0, 15).map(error =>
            '<li>第 ' + error.line + ' 行：' + escape(error.message) + '</li>').join('') + '</ul>' +
            (total > 15 ? '<p>另有 ' + (total - 15) + ' 行，请修正后重新校验。</p>' : '');
          return;
        }
        const updates = preview.entries.filter(entry => entry.existing).length;
        summary.innerHTML = '<p>可新增 ' + (preview.entries.length - updates) + ' 条，更新 ' + updates + ' 条。</p><ul>' +
          preview.entries.slice(0, 8).map(({line, asset}) => '<li>第 ' + line + ' 行：' + escape(asset.name) +
            (M.isLeased(asset) ? '，生成 ' + M.rentSchedule(asset.lease).months.length + ' 个计租月份' : '') +
            '</li>').join('') + '</ul>';
        const cleanup = preview.entries.filter(entry => entry.removedMonths.length);
        if (cleanup.length) {
          summary.insertAdjacentHTML('beforeend', '<details open><summary>' + cleanup.length +
            ' 项租赁资产将移除租期外的租金设置</summary><ul>' + cleanup.map(entry => '<li>第 ' + entry.line + ' 行：' +
            escape(entry.removedMonths.join('、')) + '</li>').join('') + '</ul></details>');
        }
        accept.disabled = !preview.entries.length;
      } catch (error) {
        if (version === request && overlay === currentOverlay) summary.textContent = error.message;
      }
    });
  }

  function invalid(control, message) {
    control.setCustomValidity(message);
    control.reportValidity();
    return false;
  }

  function validateLease(form, draft) {
    const lease = structuredClone(draft.lease);
    lease.lessor = lease.lessor.trim();
    lease.monthlyRent = lease.monthlyRent.trim();
    if (!lease.lessor) return invalid(form.elements.lessor, '请选择出租方');
    if (!lease.monthlyRent) return invalid(form.elements.monthlyRent, '请输入初始月租金');
    if (M.amountCents(lease.monthlyRent) === null) {
      return invalid(form.elements.monthlyRent, '请输入非负金额，最多保留两位小数');
    }
    if (!lease.startDate) return invalid(form.elements.startDate, '请选择租赁起租日');
    if (lease.startDate.length !== 10 || M.monthNumber(lease.startDate.slice(0, 7)) === null) {
      return invalid(form.elements.startDate, '请选择有效的租赁起租日');
    }
    if (lease.stop && !M.validStopDate(lease, lease.stop.lastDate)) {
      return invalid(form.elements.startDate, '已有最后计租日须在新租期内，请先更正停租日期');
    }
    const range = M.leaseRange(lease);
    const rates = lease.stop ? [] : lease.rates;
    if (!range && (lease.term || rates.length)) {
      return invalid(form.elements.term, '请填写有效租期，结束月份须在四位年份范围内');
    }
    const effectiveMonths = new Set();
    const savedPeriods = new Set(rowFor(currentTab().id)?.lease?.rates?.map(rate => rate.period));
    const discarded = new Set();
    for (const [index, rate] of rates.entries()) {
      const control = key => form.querySelector('[data-rate-index="' + index + '"][data-rate-key="' + key + '"]');
      const month = M.monthNumber(rate.period);
      if (month !== null && savedPeriods.has(rate.period) && M.outsideLeasePeriod(lease, rate)) {
        discarded.add(rate);
        continue;
      }
      if (month === null || month < range.start || month > range.end) {
        return invalid(control('period'), '调价生效月份须在租期内');
      }
      if (effectiveMonths.has(month)) return invalid(control('period'), '该生效月份已登记调价');
      rate.amount = rate.amount.trim();
      if (M.amountCents(rate.amount) === null) return invalid(control('amount'), '请输入非负金额，最多保留两位小数');
      effectiveMonths.add(month);
    }
    lease.rates = lease.rates.filter(rate => !discarded.has(rate) && !(lease.stop && M.outsideLeasePeriod(lease, rate)))
      .sort((first, second) => first.period.localeCompare(second.period));
    lease.charges = lease.charges.filter(item => !M.outsideLeasePeriod(lease, item));
    draft.lease = lease;
    draft.userName = draft.userName?.trim();
    draft.useTeam = draft.useTeam?.trim();
    return true;
  }

  function submitAsset(form) {
    const tab = currentTab();
    const draft = {...tab.draft};
    draft.name = draft.name.trim();
    draft.originalNumber = draft.originalNumber.trim();
    const leased = M.isLeased(draft);
    if (leased) {
      if (!validateLease(form, draft)) return;
    } else {
      const dateInput = form.elements.purchasedAt;
      const date = dateInput.value.trim().replace(' ', 'T');
      const nativeDate = form.querySelector('#calendar');
      nativeDate.value = date;
      if (!nativeDate.value || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?$/.test(date)) {
        return invalid(dateInput, '请输入有效购置日期，例如 2026-12-01 00:12:00');
      }
      draft.purchasedAt = date.length === 16 ? date + ':00' : date;
    }
    for (const key of tab.id || leased ? ['name'] : ['name', 'originalNumber']) {
      if (draft[key]) continue;
      return invalid(form.elements[key], '请输入有效内容');
    }
    if (!tab.id && !M.numberPrefix(draft)) {
      return invalid(form.elements.subtype, '请选择有效的资产类型和资产子类型');
    }
    const saved = () => {
      if (!tabs.includes(listTab)) tabs.unshift(listTab);
      if (!tab.id) {
        const property = list.query.property ? draft.property : '';
        list.query = {...emptyQuery(), property};
        list.keyword = '';
        list.dateDraft = {};
        list.page = 1;
        list.selected.clear();
      }
      removeTab(tab.key);
      notify(leased ? '固定资产和租金已保存' : tab.id ? '固定资产已修改' : '固定资产已新增');
    };
    if (tab.id) {
      changeAssets([tab.id], row => {
        if (row.revision !== draft.revision) throw new AssetConflict('此资产已更新，请关闭编辑页签并重新打开');
        const {id, number, revision, records, ...changes} = draft;
        return leaseRecord(row, '修改固定资产', changes);
      }, saved);
    } else {
      commit(current => {
        const asset = {...draft, id: crypto.randomUUID(), number: M.nextNumber(draft, current), createdAt: M.businessDate()};
        return [leaseRecord(asset, '新增固定资产'), ...current];
      }, saved);
    }
  }

  function dismiss() {
    if (!overlay) return;
    const previous = overlay;
    overlay = null;
    if (dialog.open) dialog.close();
    if (!selectionPage.hidden) {
      selectionPage.hidden = true;
      content.hidden = false;
      window.scrollTo(0, previous.scroll);
    }
    previous.trigger?.focus({preventScroll: true});
  }

  function openOverlay(title, body, confirm, label = '确认', picker = null, dismissLabel, fullOnPhone = false, layout = '') {
    dismiss();
    toast.hidden = true;
    const fullPage = Boolean((picker || fullOnPhone) && handset.matches);
    const actions = (confirm ? button(label, 'confirm-overlay') : '') +
      button(dismissLabel || (fullPage ? '返回' : '关闭'), 'dismiss');
    overlay = {confirm, picker, trigger: document.activeElement, scroll: window.scrollY, root: fullPage ? selectionPage : dialog};
    overlay.root.dataset.layout = layout;
    if (fullPage) {
      selectionPage.innerHTML = '<header class="selection-top">' + button('‹ 返回', 'dismiss', {}, 'btn outline') +
        '<h1 id="selection-title" tabindex="-1">' + title + '</h1></header><div class="selection-body">' + body +
        '</div><p class="message" role="status" hidden></p><footer class="selection-actions">' + actions + '</footer>';
      content.hidden = true;
      selectionPage.hidden = false;
      window.scrollTo(0, 0);
      selectionPage.querySelector('h1').focus({preventScroll: true});
    } else {
      dialog.classList.toggle('picker-dialog', Boolean(picker));
      document.getElementById('dialog-title').textContent = title;
      document.getElementById('dialog-body').innerHTML = body + '<p class="message" role="status" hidden></p>';
      document.getElementById('dialog-actions').innerHTML = actions;
      dialog.showModal();
    }
  }

  function pickerCompanies(picker) {
    return M.organizations.map(([company, ...departments]) => {
      const choose = (label, value) => button(escape(label), 'choose-org', {'data-org': value, 'aria-pressed': picker.org === value}, 'tree-node');
      return '<details' + (picker.expanded.has(company) ? ' open' : '') + '><summary>' + choose(company, company) +
        '</summary>' + (departments.length ? '<div>' + departments.map(department => choose(department, company + '/' + department)).join('') + '</div>' : '') +
        '</details>';
    }).join('');
  }

  function drawPeople() {
    const {picker, root} = overlay;
    if (picker.kind !== 'people') return;
    const query = picker.query.toLowerCase();
    const people = M.people.filter(person => (!picker.org || picker.org === person.company || picker.org === person.department) &&
      (person.id.toLowerCase().includes(query) || person.name.includes(query)));
    if (picker.sort) {
      people.sort((a, b) => picker.direction * a[picker.sort].localeCompare(b[picker.sort], 'zh-CN'));
    }
    const paging = paginate(picker, people.length);
    const visible = people.slice((picker.page - 1) * picker.size, picker.page * picker.size);
    const headers = [['id', '员工编号'], ['name', '员工名称'], ['title', '职位']];
    const select = person => '<input type="radio" name="employee" aria-label="选择' + escape(person.name) +
      '" value="' + escape(person.id) + '"' + (picker.value === person.id ? ' checked' : '') + '>';
    const table = '<table class="people-table"><thead><tr><th>操作</th>' + headers.map(([key, label]) =>
      '<th>' + button(label + ' ' + (picker.sort === key && picker.direction < 0 ? '▾' : '▴'), 'sort-people',
        {'data-key': key}, 'sort-button') + '</th>').join('') + '</tr></thead><tbody>' + visible.map(person =>
      '<tr data-person="' + escape(person.id) + '"><td>' + select(person) + '</td><td>' + escape(person.id) + '</td><td>' +
      escape(person.name) + '</td><td>' + escape(person.title) + '</td></tr>').join('') + '</tbody></table>';
    const cards = '<div class="people-cards">' + visible.map(person => '<label>' + select(person) + '<span><strong>' +
      escape(person.name) + '</strong><small>' + escape(person.id + ' · ' + person.title) + '</small></span></label>').join('') + '</div>';
    root.querySelector('.people-results').innerHTML = (handset.matches ? cards : table) +
      (visible.length ? '' : '<p class="empty">暂无匹配的用户</p>') + paging;
  }

  function personPicker(value, selected, clearable = false) {
    const picker = {kind: 'people', value, org: '', query: '', page: 1, size: 5, sort: '', direction: 1, expanded: new Set()};
    const body = '<div class="picker-layout"><aside class="org-tree" aria-label="组织机构">' + pickerCompanies(picker) +
      '</aside><div class="people-pane"><div class="mobile-org"><label>组织机构 <select id="mobile-org">' +
      options(M.organizations.flatMap(([company, ...departments]) => [company, ...departments.map(department => company + '/' + department)]),
        '', '全部组织') + '</select></label></div><form id="people-search"><label class="search-field"><input type="search" name="keyword" ' +
      'placeholder="搜索用户工号或名称" aria-label="搜索用户工号或名称"><button class="search-button" aria-label="搜索用户">' + icon +
      '</button></label>' + (clearable ? button('清除使用人筛选', 'clear-user', {}, 'btn outline') : '') +
      '</form><div class="people-results"></div></div></div>';
    openOverlay('选择用户信息', body, () => {
      if (!picker.value) {
        notify('请先选择用户');
        return;
      }
      selected(picker.value);
    }, '确认', picker);
    drawPeople();
  }

  function departmentPicker() {
    const picker = {kind: 'department', org: list.query.department, expanded: new Set([list.query.department.split('/')[0]])};
    openOverlay('选择部门', '<div class="org-tree department-tree">' + pickerCompanies(picker) +
      button('清除部门筛选', 'clear-department', {}, 'btn outline') + '</div>', () => {
      if (!picker.org) {
        notify('请先选择部门');
        return;
      }
      dismiss();
      applyQuery({department: picker.org});
    }, '确认', picker);
  }

  function setOrganization(org) {
    const {picker, root} = overlay;
    picker.org = org;
    root.querySelectorAll('[data-org]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.org === org)));
    if (picker.kind !== 'people') return;
    picker.value = '';
    picker.page = 1;
    drawPeople();
  }

  function transfer(ids) {
    if (!ids.length) return notify('请先勾选固定资产');
    personPicker('', targetId => {
      changeAssets(ids, row => row.userId === targetId ? row : addRecord(row,
        '调拨：' + (M.assignment(row).name || '未分配') + ' → ' + nameOf(targetId),
        {formerUser: M.assignment(row).name, userId: targetId, userName: undefined, useTeam: undefined}), () => {
        list.selected.clear();
        completedList('调拨已完成');
      });
    });
  }

  function stopLeases(ids, batch = false) {
    if (!ids.length) return notify('请先勾选需要停租的资产');
    const selected = ids.map(rowFor).filter(Boolean);
    const eligible = selected.filter(asset => M.isLeased(asset) && (!batch || !asset.lease?.stop));
    if (!eligible.length) return notify('所选资产中没有可停租的租赁资产');
    const eligibleIds = new Set(eligible.map(asset => asset.id));
    const skipped = selected.filter(asset => !eligibleIds.has(asset.id));
    const correcting = !batch && Boolean(eligible[0].lease?.stop);
    const lastDate = correcting ? eligible[0].lease.stop.lastDate : M.businessDate();
    let period = lastDate.slice(0, 7);
    const earliest = eligible.map(asset => asset.lease?.startDate || '').sort().at(-1);
    const settlementAt = (asset, month) => {
      const lease = asset.lease || M.blankLease();
      return M.rentForMonth(lease.stop?.lastDate.slice(0, 7) === month ? lease : {...lease, stop: undefined}, month);
    };
    const items = eligible.map((asset, index) => {
      const amount = settlementAt(asset, period);
      const locked = M.rentIsLocked(M.rentPaymentStatus(asset, period));
      return '<li><div><strong>' + escape(asset.name) + '</strong><small>' + escape(asset.number) +
        '</small></div><label>最后一个月结算租金（元）<input' +
        attributes({name: 'settlement-' + index, inputmode: 'decimal', required: '', value: amount,
          ...(locked ? {readonly: ''} : {})}) + '></label></li>';
    }).join('');
    const skipNote = skipped.length ? '<details class="stop-skipped"><summary>跳过 ' + skipped.length + ' 项</summary><ul>' +
      skipped.map(asset => '<li>' + escape(asset.name + ' · ' + asset.number + '（' +
        (M.isLeased(asset) ? M.leaseStatus(asset.lease) : '自有资产') + '）') + '</li>').join('') + '</ul></details>' : '';
    const body = '<form id="stop-lease-form"><label class="stop-date">最后计租日<input' +
      attributes({type: 'date', name: 'lastDate', value: lastDate, min: earliest, required: ''}) +
      '></label><p class="rent-hint">停租当月按结算金额记录，次月起停止计租。租金已锁定时沿用原金额。</p>' + skipNote +
      '<p>本次处理 ' + eligible.length + ' 项租赁资产</p><ul class="stop-items">' + items + '</ul></form>';
    openOverlay(batch ? '批量停止租赁' : correcting ? '更正停租' : '停止租赁', body, () => form.requestSubmit(),
      correcting ? '保存更正' : '确认停租', null, '取消', batch);
    const form = overlay.root.querySelector('#stop-lease-form');
    const dateInput = form.elements.lastDate;
    const inputs = eligible.map((_, index) => form.elements['settlement-' + index]);
    dateInput.addEventListener('input', () => {
      dateInput.setCustomValidity('');
      const month = dateInput.value.slice(0, 7);
      if (M.monthNumber(month) === null || month === period) return;
      period = month;
      inputs.forEach((input, index) => {
        const asset = eligible[index];
        input.value = settlementAt(asset, month);
        input.readOnly = M.rentIsLocked(M.rentPaymentStatus(asset, month));
        input.setCustomValidity('');
      });
    });
    inputs.forEach(input => input.addEventListener('input', () => input.setCustomValidity('')));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const date = dateInput.value;
      if (date.length !== 10 || M.monthNumber(date.slice(0, 7)) === null) return invalid(dateInput, '请选择有效日期');
      const stops = new Map();
      for (const [index, input] of inputs.entries()) {
        const asset = eligible[index];
        if (!M.validStopDate(asset.lease || M.blankLease(), date)) {
          return invalid(dateInput, asset.name + '：最后计租日须在起租日至租期最后一月的月末之间');
        }
        const amount = input.value.trim();
        if (M.amountCents(amount) === null) return invalid(input, '请输入非负金额，最多保留两位小数');
        stops.set(asset.id, {lastDate: date, amount, revision: asset.revision});
      }
      changeAssets([...stops.keys()], asset => {
        const {lastDate, amount, revision} = stops.get(asset.id);
        if (asset.revision !== revision || !M.isLeased(asset) || Boolean(asset.lease?.stop) !== correcting ||
            !M.validStopDate(asset.lease || M.blankLease(), lastDate)) {
          throw new AssetConflict('所选资产已更新，请关闭弹窗后重新选择');
        }
        const previous = asset.lease?.stop;
        if (previous?.lastDate === lastDate && M.amountCents(previous.amount) === M.amountCents(amount)) return asset;
        const operation = correcting ? '更正停租' : batch ? '批量停止租赁' : '停止租赁';
        const fields = previous ? ['原最后计租日 ' + previous.lastDate, '原结算租金 ' + money(previous.amount)] : [];
        return M.recordAsset(asset, {
          lease: {...(asset.lease || M.blankLease()), stop: {lastDate, amount}}
        }, operation, operation + '：最后计租日 ' + lastDate + '，结算租金 ' + money(amount), fields);
      }, () => {
        eligibleIds.forEach(id => list.selected.delete(id));
        completedList(correcting ? '停租信息已保存' :
          '已登记 ' + stops.size + ' 项停租' + (skipped.length ? '，跳过 ' + skipped.length + ' 项' : ''));
      });
    });
  }

  function deleteAssets(ids) {
    if (!ids.length) return notify('请先勾选固定资产');
    openOverlay('删除固定资产', '<p>确认删除所选 ' + ids.length + ' 项固定资产？</p>', () => {
      changeAssets(ids, row => addRecord(row, '删除固定资产', {deleted: true}), () => {
        ids.forEach(id => list.selected.delete(id));
        if (ids.includes(currentTab()?.id)) removeTab(active);
        completedList('固定资产已删除');
      });
    });
  }

  function openRecords(id) {
    if (!rowFor(id)) return;
    const key = 'records:' + id;
    if (!tabs.some(tab => tab.key === key)) {
      tabs.push({key, id, label: '查看用户操作日志', log: {keyword: '', page: 1, size: 10}});
    }
    activate(key);
    content.querySelector('#asset-log-heading').focus({preventScroll: true});
  }

  function recordsPage(tab) {
    const asset = rows.find(row => row.id === tab.id);
    if (!asset) return '<p class="empty">未找到该资产的日志</p>';
    const {log} = tab;
    const records = [...asset.records].reverse().map(record => ({...record,
      actor: record.actor || '—', type: record.type || recordType(record.detail), fields: record.fields || []}));
    const matching = records.filter(record => [record.actor, record.actorId, record.type, record.detail, record.at, ...record.fields]
      .some(value => String(value || '').toLowerCase().includes(log.keyword.toLowerCase())));
    const paging = paginate(log, matching.length);
    const visible = matching.slice((log.page - 1) * log.size, log.page * log.size);
    const approvals = [...(asset.leasePayments || [])].reverse().map(item => {
      const request = item.id;
      const submission = records.find(record => record.type === '租赁付款申请' && record.detail.endsWith(M.leaseOrderNumber(request)));
      return {date: submission?.at || item.submittedAt, applicant: submission?.actor,
        order: leaseOrderLinks([request]), status: M.leaseOrderStatuses[M.leaseOrderLineStatus(item)]};
    });
    const logNote = record => escape(record.detail) + (record.fields.length ?
      '<div class="asset-log-summary">' + escape(record.fields[0]) + '</div>' : '') + (record.fields.length > 1 ?
      '<details class="asset-log-detail"><summary>展开</summary><ul>' + record.fields.slice(1).map(field => '<li>' + escape(field) + '</li>').join('') + '</ul></details>' : '');
    const table = (title, headers, data, empty) => {
      if (handset.matches) return data.length ? '<ul class="asset-log-cards" aria-label="' + title + '">' + data.map(cells => '<li>' +
        headers.map((label, i) => '<div><strong>' + label + '</strong><div>' + cells[i] + '</div></div>').join('') + '</li>').join('') + '</ul>' :
        '<p class="empty">' + empty + '</p>';
      const body = data.map(cells => '<tr>' + cells.map(cell => '<td>' + cell + '</td>').join('') + '</tr>').join('');
      return '<table class="asset-log-table" aria-label="' + title + '"><thead><tr>' +
        headers.map(label => '<th scope="col">' + label + '</th>').join('') + '</tr></thead><tbody>' +
        (body || '<tr><td class="empty" colspan="' + headers.length + '">' + empty + '</td></tr>') + '</tbody></table>';
    };
    return '<section class="asset-log-page"><section class="asset-log-panel" aria-labelledby="asset-log-heading"><header>' +
      '<h1 id="asset-log-heading" tabindex="-1">操作日志</h1>' + button('‹ 返回固定资产', 'back', {}, 'btn outline') + '</header>' +
      '<p class="asset-log-name">' + escape(asset.name + ' · ' + asset.number) + '</p>' +
      '<form id="asset-log-search"><label class="search-field"><input type="search" name="keyword" aria-label="搜索日志内容" placeholder="搜索日志内容…" value="' +
      escape(log.keyword) + '"><button class="search-button" type="submit" aria-label="搜索日志">' + icon + '</button></label></form>' +
      table('操作日志', ['记录人姓名', '操作类型', '日志记录', '记录日期'], visible.map(record =>
        [escape(record.actor), escape(record.type), logNote(record), escape(record.at)]), log.keyword ? '没有匹配的操作日志' : '暂无数据') +
      (matching.length ? paging : '') + '</section><section class="asset-log-panel" aria-labelledby="asset-approval-log-heading">' +
      '<h2 id="asset-approval-log-heading">审批日志</h2>' + table('审批日志', ['提交审批时间', '申请人', '审批单号', '审批状态'],
        approvals.map(item => [placeholders(item.date), placeholders(item.applicant), item.order, placeholders(item.status)]), '暂无数据') + '</section></section>';
  }

  function chooseStatus(asset) {
    if (!asset) return;
    openOverlay('修改使用状态', '<label class="choice-field">使用状态 <select id="status-choice">' +
      options(M.statuses, asset.status) + '</select></label>', () => {
      const status = dialog.querySelector('#status-choice').value;
      changeAssets([asset.id], row => row.status === status ? row :
        addRecord(row, '修改使用状态：' + row.status + ' → ' + status, {status}), () => completedList('使用状态已更新'));
    });
  }

  function chooseConfig(tab) {
    const choices = ['标准配置', '外接配件'];
    openOverlay('选择配置项', '<label class="choice-field">配置项 <select id="config-choice">' +
      options(choices, tab.draft.config, '无') + '</select></label>', () => {
      const value = dialog.querySelector('#config-choice').value;
      dismiss();
      if (tab.draft.config !== value) {
        tab.draft.config = value;
        content.querySelector('#field-config').textContent = value || '请点击';
        markDirty(tab);
      }
    });
  }

  function editMonthRent(tab, {year, month}) {
    const key = year + '-' + month;
    const checkLocked = () => M.rentIsLocked(M.rentPaymentStatus(rowFor(tab.id), key));
    if (checkLocked()) return notify('该月租金已锁定，不能修改');
    const lease = tab.draft.lease;
    const amount = M.rentForMonth(lease, key);
    const period = M.periodLabel({year, month});
    const body = '<form id="month-rent-form"><p>' + escape(period) + '</p><label class="choice-field">租金（元）' +
      '<input' + attributes({name: 'amount', inputmode: 'decimal', value: amount, required: '', autofocus: ''}) + '></label></form>';
    openOverlay('修改本月租金', body, () => form.requestSubmit(), '确认', null, '取消');
    const form = dialog.querySelector('#month-rent-form');
    const input = form.elements.amount;
    input.addEventListener('input', () => input.setCustomValidity(''));
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (checkLocked()) return notify('该月租金已锁定，不能修改');
      const value = input.value.trim();
      const cents = M.amountCents(value);
      if (cents === null) return invalid(input, '请输入非负金额，最多保留两位小数');
      dismiss();
      if (cents === M.amountCents(amount)) return;
      if (lease.stop?.lastDate.slice(0, 7) === key) lease.stop.amount = value;
      else {
        const existing = lease.charges.find(item => item.year === year && item.month === month);
        if (existing) existing.amount = value;
        else lease.charges.push({year, month, amount: value});
      }
      updateRentPreview(tab);
      markDirty(tab);
      content.querySelector('[data-action="edit-month-rent"][data-year="' + year + '"][data-month="' + month + '"]')
        ?.focus({preventScroll: true});
    });
  }

  function refreshRates(tab, focusIndex) {
    const rows = content.querySelector('.rate-rows');
    rows.innerHTML = priceRows(tab.draft.lease.rates);
    updateRentPreview(tab);
    const focus = rows.querySelector('[data-rate-index="' + focusIndex + '"]') ||
      content.querySelector('[data-action="add-rate"]');
    focus?.focus();
    markDirty(tab);
  }

  function updateRentPreview(tab) {
    const preview = rentPreview(tab);
    content.querySelector('.rent-preview').innerHTML = preview.html;
    content.querySelector('#current-month-rent').textContent = preview.current;
  }

  function updateForm(event) {
    const input = event.target;
    const tab = currentTab();
    if (!tab?.draft || !input.closest('#asset-form')) return;
    const {leaseKey, rateKey, rateIndex} = input.dataset;
    if (rateKey) {
      const rate = tab.draft.lease.rates[rateIndex];
      if (rate[rateKey] === input.value) return;
      rate[rateKey] = input.value;
      if (rateKey === 'period') {
        content.querySelectorAll('[data-rate-key="period"]').forEach(field => field.setCustomValidity(''));
      }
      input.setCustomValidity('');
      updateRentPreview(tab);
      markDirty(tab);
      return;
    }
    if (leaseKey) {
      input.setCustomValidity('');
      if (tab.draft.lease[leaseKey] === input.value) return;
      tab.draft.lease[leaseKey] = input.value;
      if (leaseKey !== 'lessor') {
        const related = '#field-startDate, #field-term, #field-monthlyRent, [data-rate-key="period"]';
        content.querySelectorAll(related).forEach(field => field.setCustomValidity(''));
        updateRentPreview(tab);
      }
      markDirty(tab);
      return;
    }
    if (input.id === 'calendar') {
      const date = content.querySelector('#field-purchasedAt');
      date.value = dateText(input.value);
      date.dispatchEvent(new Event('input', {bubbles: true}));
      return;
    }
    if (!input.name || input.readOnly) return;
    input.setCustomValidity('');
    const value = input.value;
    if (tab.draft[input.name] === value) return;
    if (input.name === 'userName') {
      tab.draft.useTeam ??= M.assignment(tab.draft).team;
      tab.draft.userId = '';
    }
    tab.draft[input.name] = value;
    if (input.name === 'property') {
      render();
      content.querySelector('#field-property').focus({preventScroll: true});
    }
    if (input.name === 'type') {
      tab.draft.subtype = '';
      const subtype = content.querySelector('#field-subtype');
      subtype.innerHTML = options(M.categories[input.value] || [], '', '资产子类型');
      subtype.setCustomValidity('');
    }
    if (!tab.id && (input.name === 'type' || input.name === 'subtype')) {
      content.querySelector('#asset-number-rule span').textContent = numberPattern(tab.draft);
    }
    markDirty(tab);
  }

  document.addEventListener('click', event => {
    const target = event.target.closest('[data-action]');
    if (!target) {
      const row = event.target.closest('[data-person]');
      if (row && event.target.tagName !== 'INPUT') row.querySelector('input').click();
      return;
    }
    const {action, id, key} = target.dataset;
    const tab = currentTab();
    switch (action) {
      case 'create': openTab('create'); break;
      case 'edit': openTab('edit', id); break;
      case 'activate': activate(key); break;
      case 'asset-view':
        if (key === assetView) break;
        navigate(key);
        content.querySelector('.asset-view-tabs [aria-current="page"]')?.focus({preventScroll: true});
        break;
      case 'back': removeTab(active); break;
      case 'cancel-form': close(active); break;
      case 'advanced':
        list.advanced = !list.advanced;
        redrawList();
        content.querySelector('[data-action="advanced"]').focus({preventScroll: true});
        break;
      case 'filter-choice':
        applyQuery({keyword: list.keyword, [key]: target.dataset.value});
        document.getElementById(target.id).focus({preventScroll: true});
        break;
      case 'filter-period':
        applyDateRange(key, ...datePresets()[target.dataset.value]);
        document.getElementById(target.id).focus({preventScroll: true});
        break;
      case 'reset-query': list.keyword = ''; list.dateDraft = {}; applyQuery(emptyQuery()); break;
      case 'filter-user':
        personPicker(list.query.userId, value => { dismiss(); applyQuery({userId: value}); }, true); break;
      case 'clear-user': dismiss(); applyQuery({userId: ''}); break;
      case 'filter-department': departmentPicker(); break;
      case 'clear-department': dismiss(); applyQuery({department: ''}); break;
      case 'choose-org':
        event.preventDefault();
        if (target.parentElement.tagName === 'SUMMARY') target.closest('details').open = true;
        setOrganization(target.dataset.org); break;
      case 'sort-people':
        overlay.picker.direction = overlay.picker.sort === key ? -overlay.picker.direction : 1;
        overlay.picker.sort = key;
        overlay.picker.page = 1;
        drawPeople();
        overlay.root.querySelector('[data-key="' + key + '"]').focus(); break;
      case 'page': {
        const state = paginationState();
        state.page = Number(target.dataset.page);
        if (state === list || state === expenses || state === currentTab()?.log) {
          redrawList();
          content.querySelector('.page-button[aria-current="page"]')?.focus({preventScroll: true});
        } else {
          drawPeople();
          overlay.root.querySelector('.page-button[aria-current="page"]')?.focus({preventScroll: true});
        }
        break;
      }
      case 'pick-person':
        personPicker(tab.draft[key], value => {
          dismiss();
          if (tab.draft[key] !== value) {
            tab.draft[key] = value;
            if (key === 'userId') {
              delete tab.draft.userName;
              delete tab.draft.useTeam;
            }
            content.querySelector('#field-' + key).value = nameOf(value);
            markDirty(tab);
          }
        }); break;
      case 'pick-config': chooseConfig(tab); break;
      case 'edit-month-rent': editMonthRent(tab, target.dataset); break;
      case 'add-rate': {
        const rates = tab.draft.lease.rates;
        rates.push({period: '', amount: ''});
        refreshRates(tab, rates.length - 1);
        break;
      }
      case 'remove-rate': {
        const index = Number(target.dataset.index);
        const rates = tab.draft.lease.rates;
        rates.splice(index, 1);
        content.querySelectorAll('#field-startDate, #field-term, #field-monthlyRent')
          .forEach(field => field.setCustomValidity(''));
        refreshRates(tab, Math.min(index, rates.length - 1));
        break;
      }
      case 'clear-date': {
        const input = content.querySelector('#field-purchasedAt');
        input.value = '';
        content.querySelector('#calendar').value = '';
        input.dispatchEvent(new Event('input', {bubbles: true}));
        input.focus();
        break;
      }
      case 'transfer': transfer([id]); break;
      case 'batch-transfer': target.closest('details').open = false; transfer([...list.selected]); break;
      case 'stop-lease': stopLeases([id]); break;
      case 'batch-stop-lease': target.closest('details').open = false; stopLeases([...list.selected], true); break;
      case 'download-template':
        target.closest('details').open = false;
        Excel.downloadTemplate().catch(error => notify(error.message || '模板下载失败，请重试'));
        break;
      case 'export-all': target.closest('details').open = false; exportAssets(false); break;
      case 'export-selected': target.closest('details').open = false; exportAssets(true); break;
      case 'export-expenses': exportExpenses(); break;
      case 'lease-payment': openLeasePayment(); break;
      case 'import-assets': target.closest('details').open = false; importAssets(); break;
      case 'delete': deleteAssets([id]); break;
      case 'batch-delete': target.closest('details').open = false; deleteAssets([...list.selected]); break;
      case 'records': openRecords(id); break;
      case 'status': chooseStatus(rowFor(id)); break;
      case 'print-help':
        openOverlay('打印教学', '<p>查询出需要打印的固定资产后，可使用浏览器的打印功能预览当前列表。</p>',
          () => { dismiss(); window.print(); }, '打印当前列表'); break;
      case 'dismiss': dismiss(); break;
      case 'confirm-overlay': overlay?.confirm?.(); break;
    }
  });

  document.addEventListener('input', event => {
    const input = event.target;
    if (input.closest('#search-form') && input.name === 'keyword') list.keyword = input.value;
    if (input.type === 'date' && input.closest('.desktop-asset-filters')) {
      list.dateDraft[input.name] = input.value;
      for (const date of input.closest('.asset-filter-range').querySelectorAll('input')) date.setCustomValidity('');
    }
    updateForm(event);
  });

  document.addEventListener('change', event => {
    const input = event.target;
    if (input.dataset.rowCheck) {
      if (input.checked) list.selected.add(input.dataset.rowCheck);
      else list.selected.delete(input.dataset.rowCheck);
      syncChecks();
    } else if (input.hasAttribute('data-select-page')) {
      content.querySelectorAll('[data-row-check]').forEach(checkbox => {
        checkbox.checked = input.checked;
        if (input.checked) list.selected.add(checkbox.dataset.rowCheck);
        else list.selected.delete(checkbox.dataset.rowCheck);
      });
      syncChecks();
    } else if (input.id === 'rent-year') {
      const tab = currentTab();
      tab.rentYear = input.value;
      updateRentPreview(tab);
      content.querySelector('#rent-year').focus({preventScroll: true});
    } else if (input.id === 'lease-expense-scope') {
      expenses.scope = input.value;
      expenses.page = 1;
      redrawList();
      content.querySelector('#lease-expense-scope').focus({preventScroll: true});
    } else if (input.id === 'lease-expense-payment-status') {
      expenses.status = input.value;
      expenses.page = 1;
      redrawList();
      content.querySelector('#lease-expense-payment-status').focus({preventScroll: true});
    } else if (input.id === 'lease-expense-year' || input.id === 'lease-expense-period') {
      const yearly = input.id === 'lease-expense-year';
      input.setCustomValidity('');
      if (yearly ? !input.validity.valid : M.monthNumber(input.value) === null) {
        input.setCustomValidity(yearly ? '请输入 1 至 9999 之间的年份' : '请选择有效的费用月份');
        input.reportValidity();
        return;
      }
      if (yearly) expenses.year = String(Number(input.value)).padStart(4, '0');
      else expenses.month = input.value;
      refreshExpenseResults();
    } else if (input.id === 'filter-property') {
      applyQuery({property: input.value});
      content.querySelector('#filter-property').focus({preventScroll: true});
    } else if (input.name === 'employee') {
      overlay.picker.value = input.value;
    } else if (input.id === 'mobile-org') {
      setOrganization(input.value);
    } else if (input.dataset.pageControl) {
      const state = paginationState();
      if (!input.value || Number(input.value) < 1) return;
      if (input.dataset.pageControl === 'jump') state.page = Math.floor(Number(input.value));
      else {
        state.size = Math.min(100, Math.floor(Number(input.value)));
        state.page = 1;
      }
      if (state === list || state === expenses || state === currentTab()?.log) redrawList();
      else drawPeople();
    } else updateForm(event);
  });

  document.addEventListener('keydown', event => {
    if (teamDialog.open) return;
    const input = event.target;
    if (event.key === 'Enter' && input.dataset.pageControl) {
      event.preventDefault();
      input.blur();
    }
    if (event.key === 'Escape' && overlay?.root === selectionPage) dismiss();
  });

  document.addEventListener('submit', event => {
    if (teamDialog.contains(event.target)) return;
    event.preventDefault();
    const form = event.target;
    const fields = Object.fromEntries(new FormData(form));
    if (form.matches('.asset-filter-range')) {
      const period = form.dataset.period;
      const start = fields[period + 'From'], end = fields[period + 'To'];
      if (start && end && start > end) return invalid(form.elements[period + 'To'], '结束日期不能早于开始日期');
      applyDateRange(period, start, end);
      content.querySelector('[data-period="' + period + '"] button')?.focus({preventScroll: true});
      return;
    }
    switch (form.id) {
      case 'search-form': applyQuery({keyword: fields.keyword}); break;
      case 'advanced-form': applyQuery({keyword: list.keyword, ...fields}); break;
      case 'asset-form': submitAsset(form); break;
      case 'asset-log-search': {
        const {log} = currentTab();
        log.keyword = fields.keyword.trim();
        log.page = 1;
        render();
        content.querySelector('#asset-log-search input').focus({preventScroll: true});
        break;
      }
      case 'people-search': {
        const picker = overlay.picker;
        picker.query = fields.keyword.trim();
        picker.value = '';
        picker.page = 1;
        drawPeople();
        break;
      }
    }
  });
  document.addEventListener('invalid', event => {
    const field = event.target;
    if (!M.isLeased(currentTab()?.draft || {}) || field.form?.id !== 'asset-form') return;
    if (field === [...field.form.elements].find(control => control.willValidate && !control.validity.valid)) {
      const label = field.labels?.[0]?.textContent.replace(/[：*]/g, '').trim();
      notify(label ? '请检查「' + label + '」后再保存' : '请检查表单后再保存');
    }
  }, true);

  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-lease-order]');
    if (!link || !ERPClient.hosted || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    parent.postMessage({protocol: 'erp-workspace-v1', type: 'open-lease-order', id: link.dataset.leaseOrder}, '*');
  });

  window.addEventListener('message', event => {
    const {type, draft, id, application} = event.data || {};
    if (ERPClient.hosted && event.source === parent && type === 'submit-lease-payment' && event.data.protocol === 'erp-workspace-v1') {
      receiveLeasePayment(draft, error => parent.postMessage({protocol: 'erp-workspace-v1', type: 'lease-payment-result', id: draft.id, error}, '*'));
      return;
    }
    const original = separatePaymentForms.get(event.source);
    if (!original) return;
    if (type === 'lease-payment-ready') event.source.postMessage({type: 'lease-payment-draft', draft: original}, '*');
    if (type === 'submit-lease-payment' && id === original.id) receiveLeasePayment({...original, application}, error => {
      event.source.postMessage({type: 'lease-payment-result', id, error}, '*');
    });
  });
  window.addEventListener('storage', event => {
    if (event.key !== M.storageKey) return;
    try {
      rows = M.read() || M.seed();
      for (const id of list.selected) if (!rowFor(id)) list.selected.delete(id);
      if (content.querySelector('.rent-preview')) updateRentPreview(currentTab());
      else if (!currentTab()?.draft && (!overlay || assetView === expenseView.key)) redrawList();
      overlay?.refreshLeaseCandidates?.();
    } catch {
      notify('固定资产列表同步失败');
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshExpenseMonth();
  });
  handset.addEventListener('change', () => {
    if (overlay?.picker) dismiss();
    rememberPosition();
    render();
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    dismiss();
  });

  if (new URLSearchParams(location.search).get('view') === expenseView.key) navigate(expenseView.key);
  else render();
  refreshExpenseMonth();
  ERPClient.connect({snapshot, navigate, activate, close});
  const markRenderer = document.querySelector('erp-iteration-marks');
  if (markRenderer) {
    const module = 'assets';
    const config = window.ERPVersionMarks;
    markRenderer.configure({
      id: 'fixed-asset-marks',
      versions: config.versions.filter(version => version.id === 'ERP-I008'),
      marks: config.marks.filter(mark => mark.module === module && mark.scope === 'page')
    }, {
      root: content, module, toolbar: !ERPClient.hosted, storage: !ERPClient.hosted,
      documentBase: new URL('../../../', location.href).href,
      navigate(page, mark) {
        if (page === 'create') {
          if (active !== 'create') openTab('create');
        } else if (page !== assetView || active !== listTab.key) navigate(page);
        if (mark.id === 'lease-stop' || mark.id === 'asset-excel') {
          const batch = content.querySelector('.batch');
          if (batch) batch.open = true;
        }
      }
    });
    if (ERPClient.hosted) ERPIterationBridge.renderer(markRenderer, module);
    else window.ERPApplyPublishedMarks?.(markRenderer);
  }
})();
