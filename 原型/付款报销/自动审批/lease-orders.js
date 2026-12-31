(() => {
  'use strict';

  const M = FixedAssetsModel;
  const params = new URLSearchParams(location.search);
  const detail = document.getElementById('lease-order-detail');
  const desktopList = document.getElementById('approvalList');
  const mobileList = document.querySelector('[data-list-panel="pending"]');
  const read = () => M.read() || M.seed();
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
    ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]);
  const title = order => order.application?.title || order.period + ' 租赁资产租金 · ' + order.lessor;
  const fields = values => '<dl class="order-fields">' + values.map(([label, value]) =>
    '<div><dt>' + label + '</dt><dd>' + escape(value || '—') + '</dd></div>').join('') + '</dl>';
  const href = order => '租赁付款单详情.html?id=' + encodeURIComponent(order.id) + '&from=approval';

  if (detail) {
    const id = params.get('id');
    const approval = params.get('from') === 'approval';
    const back = document.getElementById('order-back');
    if (approval) {
      back.href = matchMedia('(max-width:600px)').matches ? '移动端审批列表页原型.html' : '审批列表原型.html';
      back.textContent = '‹ 返回报销付款审批';
    } else if (params.has('embedded') && parent !== window) {
      back.addEventListener('click', event => {
        event.preventDefault();
        parent.postMessage({type: 'return-lease-payment'}, '*');
      });
    }
    const feedback = document.getElementById('order-feedback');
    const confirm = document.getElementById('order-confirm');
    const actions = {
      approve: ['审批通过', '确认通过后，付款单将流转至待支付。'],
      reject: ['驳回申请', '驳回后，符合条件的费用明细将恢复为待付款。'],
      cancel: ['撤回申请', '确认尚未实付后撤回，关联费用明细恢复待付款。'],
      void: ['作废付款单', '确认此单未实付后作废，关联费用明细恢复待付款。'],
      fail: ['登记付款失败', '关联明细继续锁定，请在原单重试，或在确认未实付后作废。'],
      pay: ['确认付款', '确认后，付款单内的整笔金额及关联明细将标记为已付款。']
    };
    let pendingAction;

    function renderDetail() {
      const order = M.leasePaymentOrders(read()).find(item => item.id === id);
      if (!order) {
        detail.innerHTML = '<p>未找到此付款单。</p>';
        return;
      }
      const {company, remark, payee, bank, accountTail, invoice} = order.application || {};
      const canRelease = order.lines.every(line => !line.hasReceipts);
      const candidates = {
        submitted: ['approve', 'reject', 'cancel', 'void'],
        approved: order.paymentFailed ? ['pay', 'void'] : ['pay', 'fail', 'void']
      }[order.status] || [];
      const available = approval ? candidates.filter(action =>
        !(order.needsReview && ['approve', 'pay'].includes(action)) &&
        !(!canRelease && ['reject', 'cancel', 'void'].includes(action))) : [];
      const controls = available.map(action => '<button type="button" data-order-action="' + action + '"' +
        (['approve', 'pay'].includes(action) ? ' class="order-primary"' : '') + '>' + actions[action][0] + '</button>').join('');
      const table = order.lines.map(line => '<tr>' + [line.name, line.number, line.team, line.leader?.name || '—', line.amount]
        .map(value => '<td>' + escape(value) + '</td>').join('') + '</tr>').join('');
      const cards = order.lines.map(line => '<li><strong>' + escape(line.name) + '</strong>' + fields([
        ['资产编码', line.number], ['使用团队', line.team], ['分摊人', line.leader?.name], ['申请金额', line.amount + ' 元']
      ]) + '</li>').join('');
      detail.innerHTML = '<section><div class="order-head"><h1>' + escape(title(order)) + '</h1><span class="order-status">' +
        (order.paymentFailed ? '付款失败 · 待支付' : M.leaseOrderStatuses[order.status]) + '</span></div>' + fields([
        ['付款单号', order.number], ['费用月份', order.period], ['申请金额', order.total + ' 元'],
        ['出租方', order.lessor], ['申请日期', order.submittedAt], ['状态日期', order.updatedAt || order.submittedAt],
        ['付款主体', company], ['收款户名', payee], ['开户行', bank], ['银行账号', accountTail && '尾号 ' + accountTail],
        ['是否有发票', invoice === 'yes' ? '是' : invoice === 'no' ? '否' : ''], ['备注', remark]
      ]) + (order.needsReview ? '<p class="order-note">此单包含历史分次付款记录，请先核对账务。</p>' : '') +
        (controls ? '<div class="order-actions">' + controls + '</div>' : '') + '</section>' +
        '<section><h2>关联租赁费用明细</h2><table><thead><tr><th>资产名称</th><th>资产编码</th><th>使用团队</th><th>分摊人</th><th>申请金额（元）</th></tr></thead><tbody>' +
        table + '</tbody></table><ul class="order-lines">' + cards + '</ul></section>';
    }

    detail.addEventListener('click', ({target}) => {
      const action = target.closest('[data-order-action]')?.dataset.orderAction;
      if (!action) return;
      pendingAction = action;
      confirm.returnValue = '';
      confirm.querySelector('h2').textContent = actions[action][0];
      confirm.querySelector('p').textContent = actions[action][1];
      confirm.showModal();
    });
    confirm.addEventListener('close', async () => {
      if (confirm.returnValue !== 'confirm' || !approval) return;
      const action = pendingAction;
      const save = () => M.write(M.updateLeasePaymentOrder(read(), id, action));
      try {
        if (navigator.locks) await navigator.locks.request(M.storageKey, save);
        else save();
        feedback.textContent = '付款单状态已更新';
      } catch (error) {
        feedback.textContent = error instanceof M.LeasePaymentError ? error.message : '保存失败，请稍后重试';
      }
      feedback.hidden = false;
      renderDetail();
    });
    window.addEventListener('storage', event => { if (event.key === M.storageKey) renderDetail(); });
    renderDetail();
    return;
  }

  if (desktopList || mobileList) {
    function renderOrders() {
      document.querySelectorAll('[data-lease-approval]').forEach(row => row.remove());
      const orders = M.leasePaymentOrders(read()).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
      for (const order of orders.reverse()) {
        const status = M.leaseOrderStatuses[order.status];
        const pending = order.status === 'submitted';
        if (desktopList) {
          const row = document.createElement('tr');
          row.dataset.leaseApproval = pending ? 'pending' : 'done';
          row.innerHTML = '<td><a class="document-link" href="' + href(order) + '">' + (pending ? '审批' : '详情') + '</a></td>' +
            '<td><a class="document-link" href="' + href(order) + '">' + escape(order.number) + '</a></td>' +
            [title(order), order.application?.invoice === 'yes' ? '是' : order.application?.invoice === 'no' ? '否' : '—',
              '否', order.submittedAt, '—', '—', order.application?.company || '—', order.lessor,
              '付款', order.total, '租赁付款申请', status, order.updatedAt || order.submittedAt, '—']
              .map(value => '<td>' + escape(value) + '</td>').join('');
          desktopList.prepend(row);
        } else {
          const panel = pending ? mobileList : document.querySelector('[data-list-panel="done"]');
          const link = document.createElement('a');
          link.className = 'approval-item';
          link.dataset.leaseApproval = '';
          link.href = href(order);
          link.innerHTML = '<div class="item-head"><strong>' + escape(title(order)) + '</strong><span class="item-status' +
            (pending ? '' : ' done') + '">' + status + '</span></div><div class="item-meta">' + escape(order.number) +
            '</div><span class="item-tag">租赁付款 · ¥ ' + escape(order.total) + '</span>';
          panel.prepend(link);
        }
      }
      if (desktopList) window.filterApprovals();
    }
    try { renderOrders(); } catch { return; }
    window.addEventListener('storage', event => { if (event.key === M.storageKey) renderOrders(); });
  }
})();
