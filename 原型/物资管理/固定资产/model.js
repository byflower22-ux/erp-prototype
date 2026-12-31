(function () {
  'use strict';

  const storageKey = 'erp-fixed-assets-demo-v1';
  const categories = {
    'CE-电脑设备': ['01-笔记本电脑', '02-显示器', '03-电脑主机', '04-打印机'],
    'EE-数码通讯设备': ['02-手机(数码通讯设备)'],
    'B-电器设备': ['01-空调', '02-冰箱', '03-投影仪'],
    'C-办公家具': ['01-办公桌', '02-办公椅', '03-文件柜']
  };
  const legacyComputerSubtypes = {
    '02-台式电脑': '03-电脑主机',
    '03-显示器': '02-显示器'
  };
  const statuses = ['良好', '维修中', '闲置', '已转让', '已报废', '报废', '损坏还未报废', '丢失', '闲置无归属'];
  const units = ['台', '件', '个', '套', '张', '把', '部', '条', '支', '组', '只'];
  const channels = ['音麦购销群', '京东', '供应商采购', '其他'];
  const organizations = [
    ['博商集团', '行政部', '财务部'], ['博商深圳', '深圳三部', '质量部'],
    ['博商广州', '运营部'], ['博商东莞', '综合部'], ['博商佛山'], ['博商苏州'],
    ['博商长沙'], ['博商重庆'], ['博商管理'], ['博商海外'], ['博商无锡'], ['博商上海'],
    ['博商武汉'], ['博商杭州'], ['博商北京'], ['博商成都'], ['博商中山']
  ];
  const people = [
    ['D00234', '周晓宁', '院长助理', '博商集团', '行政部', '综合支持组'],
    ['B00000', '超级管理员', '助理', '博商集团', '行政部', '博商科技'],
    ['D00015', '测试账号', '助理', '博商集团', '行政部', '综合支持组'],
    ['D00021', '陈晓冰', '副秘书长', '博商集团', '行政部', '综合支持组'],
    ['D00111', '陆文清', '董事长', '博商集团', '行政部', '综合支持组'],
    ['D00318', '唐若宁', '会计', '博商集团', '财务部', '财务组'],
    ['D00036', '林启明', '项目顾问', '博商深圳', '深圳三部', '深圳三部'],
    ['D00048', '周维新', '质检专员', '博商深圳', '质量部', '项目服务团队'],
    ['D00057', '陈思远', '项目顾问', '博商深圳', '深圳三部', '深圳三部'],
    ['D00062', '李禾', '运营专员', '博商广州', '运营部', '运营组'],
    ['D00078', '许宁', '行政专员', '博商东莞', '综合部', '行政组'],
    ['D00081', '方云', '行政专员', '博商集团', '行政部', '综合支持组'],
    ['DEMO-ASSET-ADMIN', '行政部资产管理员', '资产管理员', '博商集团', '行政部', '行政服务部']
  ].map(([id, name, title, company, department, team]) => ({
    id, name, title, company, department: company + '/' + department, team
  }));
  const person = id => people.find(item => item.id === id);
  // 原型组织数据，演示团队负责人带出规则。
  const demoTeamLeaders = new Map([
    ['行政服务部', '陈敏', '行政部'],
    ['财务组', '许清妍', '财务部'],
    ['深圳三部', '梁景航', '深圳三部'],
    ['项目服务团队', '沈亦安', '质量部'],
    ['运营组', '程悦宁', '运营部'],
    ['综合支持组', '周晓宁', '行政部'],
    ['市场推广组', '顾思齐', '市场部'],
    ['商务拓展组', '罗景川', '商务部'],
    ['客户服务组', '林嘉禾', '客户服务部'],
    ['人力资源组', '许若晴', '人力资源部'],
    ['信息技术组', '宋子谦', '信息技术部'],
    ['教务支持组', '唐夕文', '教务部'],
    ['品牌传播组', '郑言溪', '品牌部'],
    ['产品运营组', '周予桐', '产品部'],
    ['供应链支持组', '方书宁', '供应链部'],
    ['博商科技', '沈亦舟', '行政部'],
    ['行政组', '顾安然', '综合部']
  ].map(([team, name, department]) => [team, {name, department}]));
  const admin = 'B00000';
  const assetProperties = ['自有资产', '租赁资产'];
  const leaseExpenseColumns = ['费用月份', '资产名称', '资产编码', '租赁日期', '出租方', '使用团队', '使用人', '当月应计租金（元）'];
  const leasePaymentColumns = ['已付金额（元）', '未付金额（元）', '付款状态', '付款单号'];
  const leasePaymentStatuses = ['待付款', '付款申请中', '已付款'];
  const leaseOrderStatuses = {submitted: '待审批', approved: '待支付', paid: '已付款', rejected: '已驳回',
    cancelled: '已撤回', voided: '已作废', reversed: '已冲正'};
  const activeLeaseOrder = status => status === 'submitted' || status === 'approved';
  const releasedLeaseOrder = status => ['rejected', 'cancelled', 'voided', 'reversed'].includes(status);
  const demoLessors = ['小熊U租', '示例会务设备服务商', '示例设备服务商', '示例办公设备服务商', '示例设备租赁商（批量）'];
  function leasePayeeAccounts(lessor) {
    const index = demoLessors.indexOf(lessor);
    if (index < 0) return [];
    const count = index === 4 ? 2 : 1;
    return Array.from({length: count}, (_, offset) => ({
      id: 'demo-' + index + '-' + offset, payee: lessor,
      bank: offset ? '演示开户行（备用）' : '演示开户行',
      account: String(1000 + index * 10 + offset).padStart(16, '0')
    }));
  }
  const leaseOrderNumber = id => 'ZLFK-' + id.slice(0, 12).toUpperCase();
  const assetProperty = asset => asset.property || assetProperties[0];
  const isLeased = asset => assetProperty(asset) === assetProperties[1];
  const numberLead = asset => isLeased(asset) ? 'ZL' : 'BS';
  const assetNumbers = asset => [asset.number, ...(asset.previousNumbers || [])];
  const blankLease = () => ({lessor: '', startDate: '', monthlyRent: '', term: '', rates: [], charges: []});
  const charge = (year, month, amount) => ({year, month, amount});
  const businessCalendar = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit'
  });

  function businessDate(date = new Date()) {
    const parts = businessCalendar.formatToParts(date);
    return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type).value).join('-');
  }

  const recordClock = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Shanghai', dateStyle: 'short', timeStyle: 'medium'
  });

  function recordAsset(asset, changes, type, detail, fields = []) {
    const actor = person(admin);
    const record = {type, detail, fields, actor: actor.name, actorId: actor.id, at: recordClock.format(new Date())};
    return {...asset, ...changes, revision: (asset.revision || 0) + 1, records: [...asset.records, record]};
  }

  function leaseStatus(lease, date = new Date()) {
    if (!lease.stop) return '租赁中';
    return lease.stop.lastDate <= businessDate(date) ? '已停租' : '待停租';
  }

  function assignment(asset) {
    const employee = person(asset.userId);
    const name = asset.userName ?? employee?.name ?? '';
    const team = asset.useTeam ?? employee?.team ?? '';
    return {name, team, department: employee?.department, company: employee?.company};
  }

  function amountCents(value) {
    const text = String(value).trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
    const [whole, fraction = ''] = text.split('.');
    return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  }

  function periodLabel({year, month}) {
    return year ? year + '年' + Number(month) + '月' : Number(month) + '月（年份未注明）';
  }

  function monthNumber(period) {
    if (!/^(?!0000)\d{4}-(?:0[1-9]|1[0-2])$/.test(period)) return null;
    return Number(period.slice(0, 4)) * 12 + Number(period.slice(5)) - 1;
  }

  function monthParts(index) {
    return {year: String(Math.floor(index / 12)).padStart(4, '0'), month: String(index % 12 + 1).padStart(2, '0')};
  }

  function generatedExpensePeriods(periods, date = new Date()) {
    const current = businessDate(date).slice(0, 7);
    return [...new Set(periods)].filter(period => monthNumber(period) !== null && period <= current);
  }

  function nextExpenseMonthStarts(date = new Date()) {
    const next = monthParts(monthNumber(businessDate(date).slice(0, 7)) + 1);
    return Date.parse(next.year + '-' + next.month + '-01T00:00:00+08:00');
  }

  function leaseRange(lease) {
    const start = /^\d{4}-\d{2}-\d{2}$/.test(lease.startDate) ? monthNumber(lease.startDate.slice(0, 7)) : null;
    const term = Number(lease.term);
    if (start === null || !Number.isSafeInteger(term) || term < 1 || start + term > 10000 * 12) return null;
    return {start, end: start + term - 1};
  }

  function validStopDate(lease, date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const day = new Date(date + 'T00:00:00Z');
    if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) return false;
    const month = monthNumber(date.slice(0, 7));
    const range = leaseRange(lease);
    return month !== null && date >= (lease.startDate || '') && (!range || month <= range.end);
  }

  function outsideLeasePeriod(lease, item) {
    const range = leaseRange(lease);
    const month = monthNumber(item.period || item.year + '-' + item.month);
    return Boolean(range && month !== null && (month < range.start || month > range.end));
  }

  function rentRates(rates, range) {
    const prices = new Map();
    const duplicatePrices = new Set();
    for (const rate of rates) {
      const month = monthNumber(rate.period);
      if (month === null || month < range.start || month > range.end || amountCents(rate.amount) === null) continue;
      if (prices.has(month)) duplicatePrices.add(month);
      prices.set(month, rate.amount);
    }
    for (const month of duplicatePrices) prices.delete(month);
    return prices;
  }

  function rentSchedule(lease) {
    const {rates = [], stop} = lease;
    const cutoff = stop ? monthNumber(stop.lastDate.slice(0, 7)) : null;
    const charges = stop ? lease.charges.filter(item => {
      const index = monthNumber(item.year + '-' + item.month);
      return index === null || index < cutoff;
    }) : lease.charges;
    if (stop) {
      const [year, month] = stop.lastDate.split('-');
      charges.push({year, month, amount: stop.amount, settled: true});
    }
    const range = leaseRange(lease);
    if (!range || amountCents(lease.monthlyRent) === null) return {months: [], extra: charges};
    const end = cutoff === null ? range.end : Math.min(range.end, cutoff);
    const manual = new Map(charges.filter(item => amountCents(item.amount) !== null)
      .map(item => [monthNumber(item.year + '-' + item.month), item]));
    const prices = rentRates(rates, range);
    const months = [];
    let amount = lease.monthlyRent;
    for (let index = range.start; index <= end; index++) {
      amount = prices.get(index) ?? amount;
      const entry = manual.get(index);
      months.push({...monthParts(index), amount: entry?.amount ?? amount, manual: Boolean(entry), settled: entry?.settled});
    }
    const extra = charges.filter(item => {
      const index = monthNumber(item.year + '-' + item.month);
      return index === null || item.settled && (index < range.start || index > end);
    });
    return {months, extra};
  }

  function rentForMonth(lease, period) {
    const index = monthNumber(period);
    if (index === null) return '';
    const [year, month] = period.split('-');
    const stopMonth = lease.stop?.lastDate.slice(0, 7);
    if (stopMonth && period >= stopMonth) return period === stopMonth ? lease.stop.amount : '';
    const range = leaseRange(lease);
    if (range && (index < range.start || index > range.end)) return '';
    const manual = lease.charges.find(item => item.year === year && item.month === month && amountCents(item.amount) !== null);
    if (manual) return manual.amount;
    if (!range || index < range.start || index > range.end || amountCents(lease.monthlyRent) === null) return '';
    let latest = range.start - 1;
    let amount = lease.monthlyRent;
    for (const [effective, price] of rentRates(lease.rates || [], range)) {
      if (effective <= index && effective > latest) {
        latest = effective;
        amount = price;
      }
    }
    return amount;
  }

  function formatCents(cents) {
    return cents === null ? '' : String(cents / 100n) + '.' + String(cents % 100n).padStart(2, '0');
  }

  function currentRent(lease, date = new Date()) {
    return formatCents(amountCents(rentForMonth(lease, businessDate(date).slice(0, 7))));
  }

  function receivedRent(request) {
    return (request.receipts || []).reduce((sum, receipt) => sum + (amountCents(receipt.amount) ?? 0n), 0n);
  }

  const effectiveReceived = request => request.status === 'reversed' ? 0n : receivedRent(request);

  function leaseOrderLineStatus(request) {
    if (request.status) return request.status;
    if (receivedRent(request) >= amountCents(request.amount)) return 'paid';
    return request.releasedAt ? 'rejected' : 'submitted';
  }

  function leasePaymentState(asset, period, due) {
    const requests = (asset.leasePayments || []).filter(item => item.period === period);
    const paid = requests.reduce((sum, request) => sum + effectiveReceived(request), 0n);
    const unpaid = due > paid ? due - paid : 0n;
    const active = requests.some(request => activeLeaseOrder(leaseOrderLineStatus(request)));
    const status = active || paid > 0n && unpaid > 0n ? '付款申请中' : paid > 0n ? '已付款' : '待付款';
    const orderIds = [...new Set(requests.filter(request => effectiveReceived(request) > 0n ||
      !releasedLeaseOrder(leaseOrderLineStatus(request))).map(request => request.id))];
    return {paid: formatCents(paid), unpaid: formatCents(unpaid), canApply: status === '待付款' && unpaid > 0n, status, orderIds, requests};
  }

  function rentPaymentStatus(asset, period) {
    return asset?.lease ? leasePaymentState(asset, period, amountCents(rentForMonth(asset.lease, period)) ?? 0n).status : '';
  }

  const rentIsLocked = status => status === '已付款' || status === '付款申请中';

  function rentChangeIssue(before, after) {
    if (!before.leasePayments?.length || after.deleted) return '';
    const oldLease = isLeased(before) ? before.lease : null;
    const newLease = isLeased(after) ? after.lease : null;
    const oldRange = oldLease && leaseRange(oldLease);
    const newRange = newLease && leaseRange(newLease);
    const oldStart = oldLease?.startDate;
    const newStart = newLease?.startDate;
    const oldStartMonth = monthNumber(oldStart?.slice(0, 7) || '');
    const newStartMonth = monthNumber(newStart?.slice(0, 7) || '');
    const lastDelayedMonth = oldStartMonth !== null && newStartMonth !== null && newStart > oldStart ?
      newStartMonth - Number(newStart.endsWith('-01')) : null;
    const shortened = oldRange && newLease && Number(newLease.term) < Number(oldLease.term);
    const periods = [...new Set(before.leasePayments.map(item => item.period))].sort();
    for (const period of periods) {
      const previous = oldLease ? amountCents(rentForMonth(oldLease, period)) : null;
      const next = newLease ? amountCents(rentForMonth(newLease, period)) : null;
      const {status, requests} = leasePaymentState(before, period, previous ?? 0n);
      if (status === '已付款' || requests.some(item => leaseOrderLineStatus(item) === 'paid')) {
        const month = monthNumber(period);
        if (month !== null && lastDelayedMonth !== null && month >= oldStartMonth && month <= lastDelayedMonth) {
          return period + ' 租金已付款，不能推迟租赁起租日';
        }
        if (month !== null && shortened && month >= oldRange.start && month <= oldRange.end &&
            (!newRange || month > newRange.end)) {
          return period + ' 租金已付款，不能缩短租期';
        }
      }
      const locked = requests.findLast(item =>
        (activeLeaseOrder(leaseOrderLineStatus(item)) || effectiveReceived(item) > 0n));
      if ((previous ?? (locked ? amountCents(locked.amount) : null)) === next) continue;
      if (rentIsLocked(status)) return period + ' 租金' + (status === '付款申请中' ? '正在申请付款' : status) + '，不能修改';
    }
    return '';
  }

  function leaseExpenses(assets, periods, date = new Date()) {
    const entries = [];
    let total = 0n;
    const leased = assets.filter(asset => (!asset.deleted && isLeased(asset) && asset.lease) || asset.leasePayments?.length);
    for (const period of generatedExpensePeriods(periods, date)) {
      for (const asset of leased) {
        let cents = isLeased(asset) && asset.lease ? amountCents(rentForMonth(asset.lease, period)) : null;
        const snapshot = [...(asset.leasePayments || [])].reverse().find(item => item.period === period &&
          (activeLeaseOrder(leaseOrderLineStatus(item)) || effectiveReceived(item) > 0n));
        if (snapshot && (snapshot.userName !== undefined || cents === null)) cents = amountCents(snapshot.amount);
        const payment = leasePaymentState(asset, period, cents ?? 0n);
        if ((asset.deleted || cents === null) && !payment.requests.length) continue;
        if (asset.deleted) payment.canApply = false;
        const {name: userName, team} = assignment(asset);
        const display = snapshot ? {...asset, name: snapshot.name ?? asset.name, number: snapshot.number ?? asset.number,
          userName: snapshot.userName ?? userName, useTeam: snapshot.team ?? team,
          lease: {...asset.lease, lessor: snapshot.lessor, startDate: snapshot.startDate ?? asset.lease?.startDate}} : asset;
        entries.push({asset: display, period, amount: formatCents(cents ?? 0n), payment,
          settled: snapshot?.settled ?? asset.lease?.stop?.lastDate.slice(0, 7) === period});
        total += cents ?? 0n;
      }
    }
    return {entries, total: formatCents(total)};
  }

  function leasePayment(assets, period, lessor, selected) {
    const expenses = leaseExpenses(assets, [period]).entries.filter(({asset, amount}) =>
      !asset.deleted && isLeased(asset) && amountCents(amount) > 0n);
    const lessors = [...new Set(expenses.map(({asset}) => asset.lease.lessor?.trim()).filter(Boolean))];
    const hasAvailable = expenses.some(({asset, payment}) => asset.lease.lessor?.trim() && payment.canApply);
    const teams = new Map();
    const missingTeams = [];
    const candidates = [];
    const lines = [];
    const missingLessors = expenses.filter(({asset, payment}) => !asset.lease.lessor?.trim() && payment.canApply).length;
    let total = 0n;
    for (const {asset, payment, amount} of expenses) {
      if (!lessor || asset.lease.lessor?.trim() !== lessor) continue;
      const team = assignment(asset).team?.trim();
      const {canApply, status, orderIds} = payment;
      candidates.push({id: asset.id, name: asset.name, number: asset.number, team, amount, canApply, status, orderIds});
      if (!canApply || selected && !selected.has(asset.id)) continue;
      const cents = amountCents(amount);
      if (!team) missingTeams.push(asset.number);
      else teams.set(team, (teams.get(team) || 0n) + cents);
      lines.push({id: asset.id, number: asset.number, name: asset.name, team, amount});
      total += cents;
    }
    const allocations = [...teams].map(([team, cents]) => ({team, amount: formatCents(cents), leader: demoTeamLeaders.get(team)}));
    const missingLeaders = allocations.filter(({leader}) => !leader).map(({team}) => team);
    return {lessors, hasAvailable, allocations, lines, candidates, total: formatCents(total), count: lines.length,
      missingTeams, missingLeaders, missingLessors};
  }

  function submitLeasePayment(assets, draft) {
    if (assets.some(asset => asset.leasePayments?.some(item => item.id === draft.id))) return assets;
    const selected = new Set(draft.lines.map(line => line.id));
    const current = leasePayment(assets, draft.period, draft.lessor, selected);
    if (!current.count || current.count !== draft.lines.length || current.missingTeams.length || current.total !== draft.total ||
        current.lines.some(line => !draft.lines.some(item => item.id === line.id && item.team === line.team && item.amount === line.amount))) {
      throw new LeasePaymentError('所选明细的付款状态、租金或分摊团队已变化，请返回固定资产重新选择');
    }
    if (current.missingLeaders.length) throw new LeasePaymentError('团队未配置负责人：' + current.missingLeaders.join('、'));
    const account = leasePayeeAccounts(draft.lessor).find(item => item.id === draft.application?.accountId);
    if (!account) throw new LeasePaymentError('请选择出租方已维护的收款账户');
    const lines = new Map(current.lines.map(line => [line.id, line]));
    const leaders = new Map(current.allocations.map(({team, leader}) => [team, leader]));
    return assets.map(asset => {
      const line = lines.get(asset.id);
      if (!line) return asset;
      const request = {id: draft.id, period: draft.period, lessor: draft.lessor, team: line.team,
        name: asset.name, number: asset.number, leader: leaders.get(line.team), amount: line.amount,
        userName: assignment(asset).name, startDate: asset.lease.startDate,
        settled: asset.lease.stop?.lastDate.slice(0, 7) === draft.period,
        submittedAt: businessDate(), status: 'submitted', receipts: []};
      if (line.id === current.lines[0].id) request.application = {...draft.application,
        payee: account.payee, bank: account.bank, account: account.account, accountTail: account.account.slice(-4)};
      return recordAsset(asset, {leasePayments: [...(asset.leasePayments || []), request]}, '租赁付款申请',
        '提交租赁付款申请 ' + leaseOrderNumber(draft.id), [draft.period + ' 应付租金 ' + line.amount + ' 元', '申请状态 待审批']);
    });
  }

  class LeasePaymentError extends Error {}

  function leasePaymentOrders(assets) {
    const orders = new Map();
    for (const asset of assets) {
      for (const request of asset.leasePayments || []) {
        let order = orders.get(request.id);
        if (!order) {
          order = {id: request.id, number: leaseOrderNumber(request.id), period: request.period, lessor: request.lessor,
            submittedAt: request.submittedAt, lines: [], cents: 0n};
          orders.set(request.id, order);
        }
        if (request.application) order.application = request.application;
        if (request.updatedAt) order.updatedAt = request.updatedAt;
        if (request.paymentFailed) order.paymentFailed = true;
        const rent = asset.lease ? amountCents(rentForMonth(asset.lease, request.period)) : null;
        order.cents += amountCents(request.amount) ?? 0n;
        order.lines.push({name: request.name || asset.name, number: request.number || asset.number, team: request.team,
          amount: request.amount, leader: request.leader, status: leaseOrderLineStatus(request),
          legacy: !request.status, hasReceipts: receivedRent(request) > 0n, fullAmount: rent === amountCents(request.amount)});
      }
    }
    return [...orders.values()].map(({cents, ...order}) => {
      const states = order.lines.map(line => line.status);
      const status = Object.keys(leaseOrderStatuses).find(state => states.includes(state));
      const needsReview = order.lines.some(line => line.legacy && (!line.fullAmount || line.status !== 'paid' && line.hasReceipts));
      return {...order, status, needsReview, total: formatCents(cents)};
    });
  }

  function updateLeasePaymentOrder(assets, id, action) {
    const order = leasePaymentOrders(assets).find(item => item.id === id);
    const allowed = {approve: ['submitted'], reject: ['submitted'], cancel: ['submitted'], void: ['submitted', 'approved'],
      fail: ['approved'], pay: ['approved']};
    if (!order || !allowed[action]?.includes(order.status)) throw new LeasePaymentError('付款单状态已变化，请重新核对');
    if (['reject', 'cancel', 'void'].includes(action) && order.lines.some(line => line.hasReceipts) ||
        order.needsReview && ['approve', 'pay'].includes(action)) throw new LeasePaymentError('历史付款金额需先对账');
    const status = {approve: 'approved', reject: 'rejected', cancel: 'cancelled', void: 'voided',
      fail: 'approved', pay: 'paid'}[action];
    if (action === 'fail' && order.paymentFailed) return assets;
    const date = businessDate();
    const operation = {approve: '租赁付款审批通过', reject: '租赁付款申请驳回', cancel: '撤回租赁付款申请',
      void: '作废租赁付款申请', fail: '租赁付款失败', pay: '租赁确认付款'}[action];
    return assets.map(asset => {
      const pending = item => item.id === id && allowed[action].includes(leaseOrderLineStatus(item));
      const request = asset.leasePayments?.find(pending);
      if (!request) return asset;
      const leasePayments = asset.leasePayments.map(item => {
        if (!pending(item)) return item;
        const receipts = action === 'pay' ? [{date, amount: item.amount}] : item.receipts || [];
        return {...item, status, updatedAt: date, receipts, paymentFailed: action === 'fail'};
      });
      return recordAsset(asset, {leasePayments}, operation, operation + ' ' + order.number,
        [request.period + ' 租金 ' + request.amount + ' 元', '申请状态 ' + leaseOrderStatuses[leaseOrderLineStatus(request)] + ' → ' + leaseOrderStatuses[status]]);
    });
  }

  function blank() {
    return {
      name: '', spec: '', type: '', subtype: '', config: '', configPrice: '', unit: '', quantity: '',
      purchasedAt: '', channel: '', buyerId: admin, months: '', cost: '', storagePoint: '',
      method: '年限法', depreciation: '', remaining: '', userId: admin, formerUser: '',
      status: '良好', originalNumber: '', remark: '', location: '当前位置', records: [], revision: 0,
      property: assetProperties[0]
    };
  }

  function seed() {
    const commonAppliance = {
      type: 'B-电器设备', subtype: '02-冰箱', spec: '2222', unit: '个', quantity: '1',
      originalNumber: '11222222', channel: '音麦购销群', purchasedAt: '2024-10-15T17:10:52',
      months: '60', cost: '5.2', depreciation: '3', remaining: '2'
    };
    const archivedSamples = [
      ['0161', '冰箱'], ['0158', '冰箱'], ['0021', '冰箱'], ['0059', '冰箱'],
      ['0164', '冰箱'], ['0172', '冰箱'], ['0108', '冰箱'], ['0136', '冰箱']
    ].map(([suffix, name]) => ({...commonAppliance, name, number: 'BS-B022411-' + suffix}));
    const owned = [
      {name: '测试戴尔显示器', number: 'BS-A032612-0001', originalNumber: 'CS9032', type: 'A-电子设备',
        subtype: '03-显示器', unit: '台', quantity: '1', purchasedAt: '2026-12-01T00:12:00',
        cost: '2000', depreciation: '2000', remaining: '2000', months: '60', userId: 'D00036',
        formerUser: '超级管理员'},
      {name: '电脑', number: 'BS-A012509-0001', originalNumber: '1356', type: 'A-电子设备',
        subtype: '01-笔记本电脑', unit: '件', quantity: '1', purchasedAt: '2025-09-15T00:00:00',
        depreciation: '0', remaining: '0', buyerId: '', userId: ''},
      {name: '1119资产', number: 'BS-A012411-0001', originalNumber: '123456', type: 'A-电子设备',
        subtype: '01-笔记本电脑', unit: '个', quantity: '1', purchasedAt: '2024-11-19T17:11:03',
        cost: '2.222', depreciation: '2', remaining: '1', months: '60', buyerId: 'D00048',
        userId: 'D00048', formerUser: '赵旭', status: '已转让'},
      ...archivedSamples,
      {name: '会议室投影仪', number: 'BS-B032410-0001', originalNumber: 'PJ201', type: 'B-电器设备',
        subtype: '03-投影仪', unit: '台', quantity: '1', purchasedAt: '2024-10-10T09:30:00',
        cost: '3600', userId: 'D00062', storagePoint: '第二会议室'},
      {name: '财务部文件柜', number: 'BS-C032409-0001', originalNumber: 'CW103', type: 'C-办公家具',
        subtype: '03-文件柜', unit: '个', quantity: '2', purchasedAt: '2024-09-21T14:05:00',
        cost: '980', userId: 'D00318', status: '闲置'}
    ].map((asset, index) => ({...blank(), id: 'demo-' + (index + 1), ...asset}));
    return withRentalExamples(owned);
  }

  function rentalExamples() {
    const laptops = [
      ['0001', '联想昭阳 K4E 14英寸 16G+512G 黑', '2024-03-20', '95', '林启明', '深圳三部'],
      ['0002', '联想 ThinkPad L13 13.3英寸 8+256G', '2024-03-25', '68', '行政服务部', '行政服务部'],
      ['0003', '联想 S14 14英寸 i5/16G+512G 银色', '2024-03-18', '95', '陈思远', '深圳三部']
    ].map(([serial, spec, date, rent, userName, useTeam]) => ({
      id: 'lease-demo-' + serial, number: 'ZL-CE-01-' + serial,
      name: '租赁笔记本电脑', spec, type: 'CE-电脑设备', subtype: '01-笔记本电脑', unit: '台', quantity: '1',
      purchasedAt: date + 'T00:00:00', userName, useTeam,
      lease: {lessor: '小熊U租', monthlyRent: rent, term: '6', charges: [charge('', '11', '0'), charge('', '12', rent)]}
    }));
    const equipment = [
      {id: 'lease-demo-monitor', number: 'ZL-CE-02-0001', name: '租赁显示器', spec: '戴尔 24英寸 IPS',
        deviceName: '戴尔 24英寸 IPS 显示器',
        type: 'CE-电脑设备', subtype: '02-显示器', purchasedAt: '2026-11-12T00:00:00', useTeam: '行政服务部',
        userName: '行政服务部', lease: {lessor: '小熊U租', monthlyRent: '45', term: '12',
          charges: [charge('2026', '11', '28.50'), charge('2026', '12', '45')]}},
      {id: 'lease-demo-projector', number: 'ZL-B-03-0001', name: '租赁会议投影仪', spec: '1080P 短焦投影',
        type: 'B-电器设备', subtype: '03-投影仪', purchasedAt: '2026-11-18T00:00:00', useTeam: '运营组',
        userName: '李禾', lease: {lessor: '示例会务设备服务商', monthlyRent: '180', term: '3',
          charges: [charge('2026', '11', '0'), charge('2026', '12', '180')]}, remark: '11月试用，租金为0元'},
      {id: 'lease-demo-phone', number: 'ZL-EE-02-0001', name: '租赁测试手机', spec: '安卓 128G',
        deviceName: '安卓测试手机 128G',
        type: 'EE-数码通讯设备', subtype: '02-手机(数码通讯设备)', purchasedAt: '2026-12-05T00:00:00',
        useTeam: '项目服务团队', userName: '周维新', lease: {lessor: '示例设备服务商', monthlyRent: '88', term: '3',
          charges: []}, remark: '待登记首月租金'},
      {id: 'lease-demo-printer', number: 'ZL-CE-04-0001', name: '租赁激光打印机', spec: 'A4 双面黑白激光打印',
        deviceName: 'A4 双面黑白激光打印机',
        type: 'CE-电脑设备', subtype: '04-打印机', purchasedAt: '2026-10-20T00:00:00', useTeam: '财务组',
        userName: '唐若宁', lease: {lessor: '示例办公设备服务商', monthlyRent: '120', term: '12',
          charges: [charge('2026', '10', '40'), charge('2026', '11', '120'), charge('2026', '12', '120')]}}
    ];
    return [...laptops, ...equipment].map(asset => ({
      ...blank(), property: assetProperties[1], unit: '台', quantity: '1', userId: '', ...asset
    }));
  }

  function rentalPaymentExamples() {
    const teams = ['行政服务部', '财务组', '深圳三部', '项目服务团队', '运营组', '综合支持组', '市场推广组', '商务拓展组',
      '客户服务组', '人力资源组', '信息技术组', '教务支持组', '品牌传播组', '产品运营组', '供应链支持组'];
    const equipment = [
      ['办公电脑主机', 'CE-电脑设备', '03-电脑主机', 1, 18500, '台'],
      ['办公激光打印机', 'CE-电脑设备', '04-打印机', 2, 11600, '台'],
      ['办公桌', 'C-办公家具', '01-办公桌', 1, 6300, '张']
    ];
    const period = '2026-12';
    const lessor = '示例设备租赁商（批量）';
    const applications = [
      {id: '8733aa87-ee28-49df-b01a-6b92486d038b', paid: 'full'},
      {id: 'cb30835b-305a-4203-a826-db5eea3152c2', paid: 'none'}
    ];
    return Array.from({length: 36}, (_, index) => {
      const team = teams[index % teams.length];
      const [device, type, subtype, firstSerial, baseRent, unit] = equipment[Math.floor(index / teams.length)];
      const serial = String(firstSerial + index % teams.length).padStart(4, '0');
      const cents = BigInt(baseRent + (index % 5) * 250);
      const amount = formatCents(cents);
      const application = applications[Math.floor((index - 27) / 3)];
      const leasePayments = [];
      if (application) {
        const status = application.paid === 'none' ? 'submitted' : 'paid';
        const receipts = status === 'paid' ? [{date: period + '-18', amount}] : [];
        leasePayments.push({id: application.id, period, lessor, team, amount, status,
          leader: demoTeamLeaders.get(team), submittedAt: period + '-15', receipts});
      }
      return {...blank(), id: 'lease-payment-demo-' + (index + 1), name: team + ' · ' + device,
        property: assetProperties[1], number: 'ZL-' + type.split('-')[0] + '-' + subtype.split('-')[0] + '-' + serial,
        type, subtype, unit, quantity: '1', userId: '', useTeam: team, purchasedAt: period + '-01T00:00:00',
        lease: {...blankLease(), lessor, startDate: period + '-01', term: '1', monthlyRent: amount},
        leasePayments, remark: '租赁付款演示数据'};
    });
  }

  function withRentalExamples(assets) {
    const payments = rentalPaymentExamples();
    const examples = [...rentalExamples(), ...payments];
    const byId = new Map(examples.map(asset => [asset.id, asset]));
    const existing = assets.map(asset => {
      const example = byId.get(asset.id);
      if (example?.spec && isLeased(asset) && asset.name === example.name && asset.spec === example.spec) {
        return {...asset, name: example.deviceName || example.spec, spec: ''};
      }
      return asset;
    });
    const existingIds = new Set(existing.map(asset => asset.id));
    const numbers = new Set(existing.flatMap(assetNumbers).map(number => number.toUpperCase()));
    const missing = [];
    for (const {deviceName, ...asset} of examples) {
      if (existingIds.has(asset.id)) continue;
      asset.name = deviceName || asset.spec || asset.name;
      asset.spec = '';
      if (numbers.has(asset.number)) {
        try {
          asset.number = nextNumber(asset, [...existing, ...missing]);
        } catch (error) {
          if (error instanceof AssetNumberError) continue;
          throw error;
        }
      }
      numbers.add(asset.number);
      missing.push(asset);
    }
    if (!missing.length) return existing;
    const paymentIds = new Set(payments.map(asset => asset.id));
    const remaining = missing.filter(asset => !paymentIds.has(asset.id));
    const batch = missing.filter(asset => paymentIds.has(asset.id));
    const firstRepeatedDemo = existing.findIndex(asset => asset.id === 'demo-4');
    const index = firstRepeatedDemo === -1 ? existing.length : firstRepeatedDemo;
    return [...existing.slice(0, index), ...remaining, ...existing.slice(index), ...batch];
  }

  function read() {
    const saved = localStorage.getItem(storageKey);
    if (saved === null) return null;
    const assets = JSON.parse(saved);
    if (!Array.isArray(assets) || !assets.every(asset => asset?.id && asset.number && Array.isArray(asset.records))) {
      throw new Error('无效的固定资产本地数据');
    }
    for (const [index, asset] of assets.entries()) {
      if (!isLeased(asset) || !/^BS-/i.test(asset.number)) continue;
      try {
        assets[index] = numberForProperty(asset, assets);
      } catch (error) {
        // A full sequence must not prevent access to existing assets.
        if (!(error instanceof AssetNumberError)) throw error;
      }
    }
    return withRentalExamples(assets);
  }

  function write(assets) {
    localStorage.setItem(storageKey, JSON.stringify(assets));
  }

  function classification(asset) {
    if (asset.type !== 'A-电子设备') return {type: asset.type, subtype: asset.subtype};
    return {type: 'CE-电脑设备', subtype: legacyComputerSubtypes[asset.subtype] || asset.subtype};
  }

  function creationDate(asset) {
    if (asset.createdAt) return asset.createdAt.slice(0, 10);
    const record = asset.records?.find(item => ['新增固定资产', '通过 Excel 导入资产'].includes(item.detail));
    const date = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?=\D|$)/.exec(record?.at || '');
    return date ? date.slice(1).map(part => part.padStart(2, '0')).join('-') : '';
  }

  function matchesDates(date, from, to) {
    return (!from && !to) || Boolean(date && (!from || date >= from) && (!to || date <= to));
  }

  function filter(assets, query) {
    const keyword = query.keyword.trim().toLowerCase();
    return assets.filter(asset => {
      if (asset.deleted) return false;
      const owner = assignment(asset);
      return (!query.property || assetProperty(asset) === query.property)
        && (!query.userId || asset.userId === query.userId || !asset.userId && owner.name === person(query.userId)?.name)
        && (!query.department || owner.company === query.department || owner.department === query.department ||
          !owner.department && owner.team === query.department.split('/').at(-1))
        && (!query.type || classification(asset).type === query.type)
        && (!query.status || asset.status === query.status)
        && (!query.unit || asset.unit === query.unit)
        && (!(query.createdFrom || query.createdTo) || matchesDates(creationDate(asset), query.createdFrom, query.createdTo))
        && matchesDates(isLeased(asset) ? '' : asset.purchasedAt?.slice(0, 10), query.purchasedFrom, query.purchasedTo)
        && [asset.name, ...assetNumbers(asset), asset.originalNumber, asset.spec, owner.name, asset.formerUser, owner.team,
          isLeased(asset) ? asset.lease?.lessor : asset.channel]
          .some(value => String(value ?? '').toLowerCase().includes(keyword));
    });
  }

  function numberPrefix(asset) {
    const {type, subtype} = classification(asset);
    if (!Object.hasOwn(categories, type) || !categories[type].includes(subtype)) return '';
    return numberLead(asset) + '-' + type.split('-')[0] + '-' + subtype.split('-')[0] + '-';
  }

  class AssetNumberError extends Error {}

  function numberForProperty(asset, assets) {
    const lead = numberLead(asset);
    if (!/^(BS|ZL)-/i.test(asset.number) || asset.number.startsWith(lead + '-')) return asset;
    const candidate = lead + asset.number.slice(2);
    const conflict = assets.some(row => row.id !== asset.id &&
      assetNumbers(row).some(number => number.toUpperCase() === candidate.toUpperCase()));
    const number = conflict ? nextNumber(asset, assets) : candidate;
    const previousNumbers = [...new Set(assetNumbers(asset))].filter(previous => previous !== number);
    return {...asset, number, previousNumbers};
  }

  function nextNumber(asset, assets) {
    const prefix = numberPrefix(asset);
    if (!prefix) throw new AssetNumberError('请选择有效的资产类型和资产子类型');
    let largest = 0;
    for (const row of assets) {
      for (const number of assetNumbers(row)) {
        if (!number.toUpperCase().startsWith(prefix)) continue;
        const serial = number.slice(prefix.length);
        if (/^\d{4}$/.test(serial)) largest = Math.max(largest, Number(serial));
      }
    }
    if (largest === 9999) throw new AssetNumberError('分类 ' + prefix.slice(0, -1) + ' 的四位流水码已用完');
    return prefix + String(largest + 1).padStart(4, '0');
  }

  window.FixedAssetsModel = {
    storageKey, categories, statuses, units, channels, organizations, people, person,
    assetProperties, assetProperty, isLeased, blankLease, assignment, amountCents, formatCents, periodLabel,
    businessDate, leaseStatus, monthNumber, leaseRange, validStopDate, outsideLeasePeriod, rentSchedule, rentForMonth, currentRent, leaseExpenses, leaseExpenseColumns,
    generatedExpensePeriods, nextExpenseMonthStarts, rentPaymentStatus, rentIsLocked, rentChangeIssue,
    leasePayment, leasePaymentState, leasePaymentColumns, leasePaymentStatuses, leasePayeeAccounts, submitLeasePayment, LeasePaymentError,
    leaseOrderStatuses, leaseOrderNumber, leaseOrderLineStatus, leasePaymentOrders, updateLeasePaymentOrder, recordAsset,
    blank, seed, read, write, classification, filter, numberLead, numberPrefix, nextNumber, numberForProperty, assetNumbers, AssetNumberError
  };
})();
