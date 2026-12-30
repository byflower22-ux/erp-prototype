(() => {
  'use strict';

  const pages = {
    reimbursement: ['报销申请', '报销申请页-AI审单优化原型.html?documentType=reimbursement', '移动端报销申请页原型.html'],
    payment: ['付款申请', '报销申请页-AI审单优化原型.html', '移动端付款申请页原型.html'],
    'office-approval': ['报销付款审批', '审批列表原型.html', '移动端审批列表页原型.html'],
    todo: ['AI审单', '财务待办页-AI影子审批原型.html']
  };
  const workspace = document.getElementById('demo-workspace');
  const nav = document.getElementById('demo-nav');
  const phone = matchMedia('(max-width: 600px)');
  const frames = new Map();
  const leaseDrafts = new WeakMap();
  let active = null;

  function activate(key) {
    if (!frames.has(key)) return;
    active = key;
    for (const [page, frame] of frames) frame.hidden = page !== active;
    for (const button of nav.querySelectorAll('[data-page]')) {
      if (button.dataset.page === key) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    ERPClient.publish();
  }

  function navigate(key, mobileView = phone.matches, draft) {
    const leasePayment = key === 'lease-payment:' + draft?.id && /^[\da-f-]{36}$/i.test(draft.id);
    const leaseOrder = /^lease-order:[\da-f-]{36}$/i.test(key);
    const page = leasePayment ? 'payment' : key;
    if (!leaseOrder && !Object.hasOwn(pages, page)) return;
    if (!frames.has(key)) {
      const [label, desktop, mobile] = leaseOrder ? ['付款单详情', '租赁付款单详情.html'] : pages[page];
      const frame = document.createElement('iframe');
      frame.title = label + ' Demo';
      frame.dataset.page = key;
      frame.hidden = true;
      const url = new URL(mobileView && mobile ? mobile : desktop, location.href);
      if (leasePayment) {
        url.searchParams.set('lease-payment', '1');
        leaseDrafts.set(frame, draft);
      } else if (leaseOrder) {
        url.searchParams.set('id', key.split(':')[1]);
        url.searchParams.set('embedded', '1');
      } else if (ERPClient.hosted && ['reimbursement', 'payment'].includes(page)) url.searchParams.set('office-entry', '1');
      frame.src = url.href;
      frames.set(key, frame);
      workspace.append(frame);
    }
    activate(key);
  }

  function close(key) {
    frames.get(key)?.remove();
    frames.delete(key);
    if (key === active) {
      active = null;
      const previous = [...frames.keys()].at(-1);
      if (previous) activate(previous);
    }
  }

  ERPClient.connect({
    snapshot: () => ({active, tabs: [...frames].map(([key, frame]) => {
      const draft = leaseDrafts.get(frame);
      if (key.startsWith('lease-order:')) return {key, label: '付款单 · ZLFK-' + key.split(':')[1].slice(0, 12).toUpperCase(), nav: 'lease-order'};
      return {key, label: draft ? '租赁付款 · ' + draft.lessor + ' · ' + draft.period : pages[key][0], nav: draft ? 'lease-payment' : key};
    })}),
    navigate(page, command) {
      const [key, search] = page.split('?');
      navigate(key, new URLSearchParams(search).get('mobile') === '1', command.draft);
    },
    activate, close
  });

  window.addEventListener('message', event => {
    if (!ERPClient.hosted) return;
    if (event.source === parent && event.data?.protocol === 'erp-workspace-v1' && event.data.type === 'lease-payment-result') {
      frames.get('lease-payment:' + event.data.id)?.contentWindow.postMessage(event.data, '*');
      return;
    }
    if (event.data?.type === 'lease-payment-ready') {
      const frame = [...frames.values()].find(item => item.contentWindow === event.source);
      const draft = leaseDrafts.get(frame);
      if (draft) event.source.postMessage({type: 'lease-payment-draft', draft}, '*');
      return;
    }
    if (event.data?.type === 'submit-lease-payment') {
      const paymentFrame = frames.get('lease-payment:' + event.data.id);
      const draft = leaseDrafts.get(paymentFrame);
      if (draft && paymentFrame.contentWindow === event.source) {
        parent.postMessage({protocol: 'erp-workspace-v1', type: 'submit-lease-payment', draft: {...draft, application: event.data.application}}, '*');
      }
      return;
    }
    const frame = frames.get(active);
    if (event.source !== frame?.contentWindow) return;
    const type = event.data?.type;
    if (type === 'return-lease-payment' && (leaseDrafts.has(frame) || active.startsWith('lease-order:')) ||
        type === 'return-application' && ['reimbursement', 'payment'].includes(active)) {
      parent.postMessage({protocol: 'erp-workspace-v1', type}, '*');
    }
  });

  if (!ERPClient.hosted) {
    nav.hidden = false;
    nav.addEventListener('click', event => {
      const button = event.target.closest('button[data-page]');
      if (button) navigate(button.dataset.page);
    });
    const page = new URLSearchParams(location.search).get('page');
    navigate(Object.hasOwn(pages, page) ? page : 'reimbursement');
  }
})();
