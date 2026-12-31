(() => {
  'use strict';

  document.documentElement.classList.add('erp-approval-embedded');
  const workspace = document.querySelector('main.workspace');
  const params = new URLSearchParams(location.search);
  const approval = document.getElementById('approvalLayout');
  const detail = !approval && workspace?.querySelector('.review-split');
  const application = workspace?.querySelector('.toolbar-left');
  const leasePayment = params.get('lease-payment') === '1';

  if (workspace && (approval || detail || application)) {
    const back = document.createElement('a');
    back.className = 'demo-return';
    if (application) {
      back.href = '申请中心原型.html';
      back.textContent = '‹ 返回申请';
    } else if (params.get('from') === 'office-approval') {
      back.href = '审批列表原型.html';
      back.textContent = '‹ 返回报销付款审批';
    } else {
      back.href = '财务待办页-AI影子审批原型.html';
      back.textContent = '‹ 返回AI审单';
    }
    workspace.prepend(back);
  }

  if (params.has('office-entry')) {
    const back = application ? workspace.querySelector('.demo-return') : document.querySelector('a[aria-label="返回申请入口"]');
    back?.addEventListener('click', event => {
      event.preventDefault();
      parent.postMessage({type: 'return-application'}, '*');
    });
  }

  if (leasePayment) {
    const back = application ? workspace.querySelector('.demo-return') : document.querySelector('a[aria-label="返回申请入口"]');
    if (back) {
      back.href = '../../物资管理/固定资产/index.html?view=lease-expenses';
      if (application) back.textContent = '‹ 返回固定资产';
      else back.setAttribute('aria-label', '返回固定资产');
      if (parent !== window) back.addEventListener('click', event => {
        event.preventDefault();
        parent.postMessage({type: 'return-lease-payment'}, '*');
      });
    }
    const source = parent !== window ? parent : window.opener;
    const notice = document.createElement('section');
    notice.className = 'lease-payment-status';
    notice.setAttribute('role', 'status');
    notice.textContent = '正在读取租赁费用分摊…';
    const container = application ? application.closest('.toolbar') : document.getElementById('applicationStepper');
    container?.after(notice);
    const submit = document.getElementById(application ? 'submitBtn' : 'submitApplication');
    const next = document.getElementById('stepNext');
    if (submit) submit.disabled = true;
    if (next) next.disabled = true;
    const timer = setTimeout(() => { notice.textContent = '租赁费用未载入，请返回固定资产重新发起付款申请。'; }, 8000);
    window.addEventListener('message', function receiveDraft(event) {
      if (event.source !== source || event.data?.type !== 'lease-payment-draft') return;
      const {draft} = event.data;
      if (!draft || !/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(draft.period) || !Array.isArray(draft.allocations) ||
          !draft.allocations.length || typeof draft.lessor !== 'string' || !draft.lessor.trim() ||
          draft.allocations.some(item => !item || typeof item.team !== 'string' || !item.team.trim() || !/^\d+\.\d{2}$/.test(item.amount) ||
            typeof item.leader?.name !== 'string' || !item.leader.name.trim() ||
            typeof item.leader.department !== 'string' || !item.leader.department.trim())) return;
      window.removeEventListener('message', receiveDraft);
      clearTimeout(timer);
      window.fillLeasePayment(draft);
      if (application) application.closest('.toolbar').querySelector('.draft-state')?.setAttribute('hidden', '');
      notice.remove();
      const accounts = draft.accounts || [];
      const selector = document.createElement('select');
      selector.setAttribute('aria-label', '收款账户');
      selector.className = application ? 'input' : 'form-control';
      selector.required = true;
      selector.add(new Option('请选择收款账户', ''));
      for (const account of accounts) {
        selector.add(new Option(account.bank + ' · 尾号 ' + account.account.slice(-4), account.id));
      }
      const accountField = document.getElementById(application ? 'bankAccount' : 'recipientAccount');
      const payee = document.querySelector('[aria-label="收款单位"]');
      const bank = document.getElementById(application ? 'bankName' : 'recipientBank');
      const bankDisplay = document.getElementById(application ? 'bankNameSearch' : 'recipientBankPickerTrigger');
      const label = document.createElement('label');
      label.className = application ? 'field' : 'form-row';
      const caption = document.createElement('span');
      caption.textContent = '收款账户';
      label.append(caption, selector);
      accountField.closest(application ? '.field' : '.form-row').before(label);
      payee.readOnly = accountField.readOnly = true;
      if (application) {
        bankDisplay.readOnly = true;
        document.getElementById('bankNameSearchHint').textContent = '开户行随所选收款账户带出。';
      } else bankDisplay.disabled = true;
      function fillAccount() {
        const account = accounts.find(item => item.id === selector.value);
        payee.value = account?.payee || draft.lessor;
        bank.value = account?.bank || '';
        accountField.value = account?.account || '';
        if (application) bankDisplay.value = bank.value;
        else bankDisplay.textContent = bank.value || '随收款账户带出';
        accountField.dispatchEvent(new Event('input', {bubbles: true}));
      }
      selector.addEventListener('change', fillAccount);
      if (accounts.length === 1) selector.value = accounts[0].id;
      fillAccount();
      if (!accounts.length) {
        selector.disabled = true;
        label.after(notice);
        notice.textContent = '该出租方没有可用的收款账户，请在现有收款资料模块维护后重新发起。';
      }
      window.submitLeasePayment = () => new Promise((resolve, reject) => {
        if (!selector.value) {
          reject(new Error(accounts.length ? '请选择出租方收款账户' : '该出租方没有可用的收款账户'));
          return;
        }
        function receiveResult(result) {
          if (result.source !== source || result.data?.type !== 'lease-payment-result' || result.data.id !== draft.id) return;
          window.removeEventListener('message', receiveResult);
          clearTimeout(timeout);
          if (result.data.error) reject(new Error(result.data.error));
          else resolve('ZLFK-' + draft.id.slice(0, 12).toUpperCase());
        }
        const timeout = setTimeout(() => {
          window.removeEventListener('message', receiveResult);
          reject(new Error('未收到登记结果，请稍后重试'));
        }, 8000);
        window.addEventListener('message', receiveResult);
        const company = document.getElementById('companyEntity');
        const value = id => document.getElementById(id)?.value.trim() || '';
        const account = (value('bankAccount') || value('recipientAccount')).replace(/\s/g, '');
        const info = {
          accountId: selector.value,
          title: document.querySelector('[aria-label="标题"]')?.value.trim(),
          company: company?.value || company?.textContent.trim(),
          remark: document.querySelector('[aria-label="备注"]')?.value.trim(),
          payee: document.querySelector('[aria-label="收款单位"]')?.value.trim(),
          bank: value('bankName') || value('recipientBank'),
          account,
          accountTail: account.slice(-4),
          invoice: document.querySelector('input[name="hasInvoice"]:checked')?.value
        };
        source.postMessage({type: 'submit-lease-payment', id: draft.id, application: info}, '*');
      });
      if (submit) submit.disabled = !accounts.length;
      if (next) next.disabled = !accounts.length;
    });
    source?.postMessage({type: 'lease-payment-ready'}, '*');
  }

  const preview = document.getElementById('filePreviewView');
  if (preview) {
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'demo-return';
    back.textContent = '‹ 返回审批';
    back.addEventListener('click', () => window.closeFilePreviewTab(document.getElementById('filePreviewTab')));
    preview.prepend(back);
  }

  const list = document.getElementById('todoList');
  if (!list) return;
  const columns = Array.from(list.closest('table').tHead.rows[0].cells, cell => cell.textContent.trim());
  const mobileFields = /^(操作|单号|标题|申请人|金额\(人民币\)|单据类型|状态|AI.*(?:状态|建议))/;
  for (const row of list.rows) {
    Array.from(row.cells).forEach((cell, index) => {
      const label = columns[index];
      if (!label || !mobileFields.test(label) || label.startsWith('状态时间')) return;
      cell.dataset.mobileField = label;
    });
  }
})();
