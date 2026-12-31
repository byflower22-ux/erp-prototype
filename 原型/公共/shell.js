(function () {
  'use strict';
  const phoneViewport=matchMedia('(max-width:600px)');
  function closePhoneNav(){if(!phoneViewport.matches)return;document.body.classList.add('nav-collapsed');const toggle=document.getElementById('toggle-nav');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','展开导航');}
  closePhoneNav();phoneViewport.addEventListener('change',closePhoneNav);
  const workspace = ERPWorkspace.createWorkspace();
  const frames = {}, ready = new Set(), pending = {};
  const sources = {
    orders:'原型/订单管理/订单列表/index.html?erp=1&v=20261231-release1',
    sales:'原型/销售管理/合同管理/index.html?erp=1&v=20261231-release1',
    budget:'原型/预算管理/预算优化/prototype/index.html?erp=1&v=20261231-release1#overview',
    receipt:'原型/付款报销/回单对接/index.html?erp=1',
    audit:'原型/财务管理/AI审单记录/index.html?erp=1&v=20261231-release1',
    assets:'原型/物资管理/固定资产/index.html?erp=1&v=20261231-release1',
    inventory:'原型/物资管理/资产盘点/index.html?erp=1&v=20261231-release1',
    autoApproval:'原型/付款报销/自动审批/index.html?erp=1&v=20261231-release1',
    project:'原型/项目管理/项目管理优化/index.html?erp=1&v=20261231-release1'+(performance.getEntriesByType('navigation')[0]?.type==='reload'?'&reload=1':'')
  };
  let requestedModule = null, previousNav = null;
  let leaveRequest=null,leaveSequence=0;
  let loadingTimer, retryRequest;
  const loading=document.getElementById('erp-loading'),loadingText=document.getElementById('erp-loading-text'),retry=document.getElementById('erp-load-retry');
  function loadFailed(module){
    if(requestedModule!==module)return;
    clearTimeout(loadingTimer);loading.hidden=false;
    loadingText.textContent='页面未能打开，可能是网络超时或页面资源加载失败。请重试。';retry.hidden=false;
  }
  function startLoading(module,value){
    clearTimeout(loadingTimer);retryRequest={module,value};loading.hidden=false;retry.hidden=true;loadingText.textContent='正在打开页面…';
    loadingTimer=setTimeout(()=>loadFailed(module),20000);
  }
  const stage = document.getElementById('erp-stage');
  const iterationMarks=ERPIterationBridge.host({
    element:document.getElementById('erp-version-marks'),frames,
    getActive:()=>workspace.tabs.find(tab=>tab.id===workspace.active),
    navigate:module=>command(module,{action:'navigate',page:({project:'schedule',budget:'approval',sales:'contracts',orders:'orders',audit:'records',assets:'assets',inventory:'inventory'})[module]||'overview'})
  });
  function post(module, command) {
    if (module === 'autoApproval' && command.action === 'navigate' && phoneViewport.matches) {
      command = {...command, page: command.page + '?mobile=1'};
    }
    frames[module].contentWindow.postMessage({protocol:'erp-workspace-v1',type:'command',...command}, '*');
  }
  function command(module, value,leaveConfirmed=false) {
    const active=workspace.tabs.find(tab=>tab.id===workspace.active);
    if(!leaveConfirmed&&active?.module==='project'&&active.nav==='schedule'&&active.dirty&&module!=='project'){
      leaveRequest={id:++leaveSequence,module,value};
      post('project',{action:'prepare-leave',requestId:leaveRequest.id});
      return;
    }
    requestedModule = module;
    startLoading(module,value);
    if (!frames[module]) {
      const frame = document.createElement('iframe');
      frame.title = {orders:'订单管理业务页面',sales:'项目类合同管理业务页面',budget:'预算管理业务页面',receipt:'付款报销业务页面',project:'项目管理与核算业务页面',audit:'AI审单记录业务页面',assets:'固定资产业务页面',inventory:'资产盘点业务页面',autoApproval:'自动审批业务页面'}[module];
      frame.dataset.module = module;
      frame.hidden = true;
      frames[module] = frame;
      pending[module] = value;
      frame.src = sources[module];
      stage.append(frame);
      frame.addEventListener('error',()=>loadFailed(module));
    } else if (ready.has(module)) post(module, value);
    else pending[module] = value;
  }
  function render() {
    const active = workspace.tabs.find(t => t.id === workspace.active);
    for (const [key, frame] of Object.entries(frames)) frame.hidden = key !== active?.module;
    document.getElementById('erp-empty').hidden = !!active;
    const bar = document.getElementById('erp-tabs');
    const focused = document.activeElement;
    const focusId = focused?.dataset.tabId, focusAction = focused?.dataset.action;
    bar.replaceChildren(...workspace.tabs.map(tab => {
      const item = document.createElement('div');
      item.className = 'erp-tab' + (tab.id === workspace.active ? ' current' : '');
      const open = document.createElement('button');
      open.type = 'button'; open.textContent = tab.label;
      open.dataset.tabId = tab.id; open.dataset.action = 'activate';
      if (tab.id === workspace.active) open.setAttribute('aria-current','page');
      if (tab.dirty) { const dot = document.createElement('span'); dot.className='erp-dirty'; dot.textContent='●'; dot.title='未保存'; open.append(dot); }
      const close = document.createElement('button');
      close.type='button';close.className='erp-close';close.textContent='×';
      close.dataset.tabId=tab.id;close.dataset.action='close';close.setAttribute('aria-label','关闭'+tab.label);
      item.append(open,close);return item;
    }));
    if (focusId) bar.querySelectorAll('button').forEach(button => {if (button.dataset.tabId === focusId && button.dataset.action === focusAction) button.focus({preventScroll:true});});
    bar.querySelector('.current')?.scrollIntoView({block:'nearest',inline:'nearest'});
    const approvalNav = {reimbursement: 'budget:application', payment: 'budget:application', 'lease-payment': 'assets:assets', 'lease-order': 'assets:assets'};
    const currentNav = active && (active.module === 'autoApproval' && approvalNav[active.nav] || active.module + ':' + active.nav);
    document.querySelectorAll('.erp-subnav button').forEach(button => {
      const selected = button.dataset.module + ':' + button.dataset.page === currentNav;
      button.classList.toggle('active', selected);
      if (selected) {button.setAttribute('aria-current','page');if(currentNav!==previousNav)button.closest('details').open=true;}
      else button.removeAttribute('aria-current');
    });
    document.querySelectorAll('nav details').forEach(group => group.classList.toggle('selected',!!group.querySelector('.active')));
    previousNav = currentNav;
    iterationMarks.update();
  }
  window.addEventListener('message', event => {
    if (event.data?.protocol === 'erp-workspace-v1') {
      if (event.source === frames.budget?.contentWindow && event.data.type === 'open-application' &&
          ['reimbursement', 'payment'].includes(event.data.page)) {
        command('autoApproval', {action: 'navigate', page: event.data.page});
        return;
      }
      if (event.source === frames.autoApproval?.contentWindow && event.data.type === 'return-application') {
        command('budget', {action: 'navigate', page: 'application'});
        return;
      }
      if (event.source === frames.assets?.contentWindow && event.data.type === 'open-lease-payment') {
        const draft = event.data.draft;
        if (draft && /^[\da-f-]{36}$/i.test(draft.id)) command('autoApproval', {action: 'navigate', page: 'lease-payment:' + draft.id, draft});
        return;
      }
      if (event.source === frames.assets?.contentWindow && event.data.type === 'open-lease-order' &&
          /^[\da-f-]{36}$/i.test(event.data.id)) {
        command('autoApproval', {action: 'navigate', page: 'lease-order:' + event.data.id});
        return;
      }
      if (event.source === frames.autoApproval?.contentWindow && event.data.type === 'return-lease-payment') {
        command('assets', {action: 'navigate', page: 'lease-expenses'});
        return;
      }
      if (event.source === frames.autoApproval?.contentWindow && event.data.type === 'submit-lease-payment' && frames.assets) {
        frames.assets.contentWindow.postMessage(event.data, '*');
        return;
      }
      if (event.source === frames.assets?.contentWindow && event.data.type === 'lease-payment-result' && frames.autoApproval) {
        frames.autoApproval.contentWindow.postMessage(event.data, '*');
        return;
      }
    }
    if(event.source===frames.orders?.contentWindow&&event.data?.protocol==='erp-workspace-v1'&&event.data.type==='open-sales-contract'&&(/^create-order:[a-zA-Z0-9-]+$/.test(event.data.page||'')||/^view:sales-[a-z0-9-]+$/.test(event.data.page||''))){
      command('sales',{action:'navigate',page:event.data.page});return;
    }
    if(event.source===frames.audit?.contentWindow&&event.data?.protocol==='erp-workspace-v1'&&event.data.type==='open-contract'&&typeof event.data.documentId==='string'&&/^contract-[a-z0-9-]+$/.test(event.data.documentId)){
      command('budget',{action:'navigate',page:'contract:'+event.data.documentId});return;
    }
    if(event.source===frames.project?.contentWindow&&event.data?.protocol==='erp-workspace-v1'&&event.data.type==='leave-confirmed'&&leaveRequest?.id===event.data.requestId){
      const request=leaveRequest;leaveRequest=null;command(request.module,request.value,true);return;
    }
    if(event.data?.protocol==='erp-workspace-v1'&&event.data.type==='load-error'){
      const module=Object.keys(frames).find(key=>frames[key].contentWindow===event.source);
      if(module)loadFailed(module);
      return;
    }
    const parsed = ERPWorkspace.readMessage(event,Object.fromEntries(Object.entries(frames).map(([key,frame])=>[key,frame.contentWindow])));
    if (!parsed) return;
    const {module,snapshot} = parsed;
    if (!ready.has(module)) {
      ready.add(module);
      if (pending[module]) {const value=pending[module];delete pending[module];post(module,value);return;}
    }
    const previous = workspace.active;
    workspace.update(module,snapshot,requestedModule === module);
    if (requestedModule === module) {requestedModule=null;clearTimeout(loadingTimer);loading.hidden=true;retry.hidden=true;}
    render();
    // The receiving business module owns its state; activate its selected tab on fallback.
    const active = workspace.tabs.find(t=>t.id===workspace.active);
    if (active && previous !== active.id && active.module !== module) post(active.module,{action:'activate',key:active.key});
  });
  retry.addEventListener('click',()=>{
    if(!retryRequest)return;
    const {module,value}=retryRequest;
    // A module with open tabs may hold unsaved changes: retry its command in place.
    if(!workspace.tabs.some(tab=>tab.module===module)){
      frames[module]?.remove();delete frames[module];ready.delete(module);delete pending[module];
    }
    command(module,value);
  });
  document.querySelector('nav').addEventListener('click', event => {
    const button = event.target.closest('button[data-module]');
    if (button) {command(button.dataset.module,{action:'navigate',page:button.dataset.page});closePhoneNav();}
  });
  document.getElementById('erp-tabs').addEventListener('click', event => {
    const button = event.target.closest('button[data-tab-id]');
    const tab = workspace.tabs.find(t=>t.id===button?.dataset.tabId);
    if (!tab) return;
    // Bring an inactive page forward so any unsaved-changes dialog is visible.
    if (button.dataset.action === 'close' && tab.id !== workspace.active) command(tab.module,{action:'activate',key:tab.key});
    command(tab.module,{action:button.dataset.action,key:tab.key});
  });
  document.getElementById('toggle-nav').addEventListener('click', event => {
    const collapsed = document.body.classList.toggle('nav-collapsed');
    event.currentTarget.setAttribute('aria-expanded',String(!collapsed));
    event.currentTarget.setAttribute('aria-label',collapsed?'展开导航':'折叠导航');
    document.getElementById('erp-version-marks').schedule();
  });
  window.addEventListener('beforeunload', event => {
    // The project prototype handles refresh without a native confirmation dialog.
    if (workspace.tabs.some(t=>t.dirty&&t.module!=='project')) {event.preventDefault();event.returnValue='';}
  });
  command('project',{action:'navigate',page:'schedule'});
})();
