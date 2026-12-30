(function(){
  'use strict';
  const M=SalesContractModel,content=document.getElementById('content'),dialog=document.getElementById('dialog'),dialogBody=document.getElementById('dialog-body');
  const key='erp-sales-contract-demo-v1';let rows;
  try{const saved=JSON.parse(localStorage.getItem(key));rows=Array.isArray(saved)&&saved.every(row=>row.id&&row.number&&Array.isArray(row.files))?saved:M.seed();}catch{rows=M.seed();}
  const rowsBeforeExamples=rows;rows=M.withExamples(rows);
  if(rows.length!==rowsBeforeExamples.length){try{localStorage.setItem(key,JSON.stringify(rows));}catch{/* keep the in-memory demo when storage is unavailable */}}
  // Keep existing demo customer IDs and order links while correcting old company labels.
  rows=rows.map(row=>{
    const oldLabels=['增购审批单(C2026103128630)','福州朴朴电子商务有限公司(C20260916001)','天津南开企业管理有限公司(C20250825001)','宁波商友数码技术有限公司(C20260106001)'];
    let customer=M.customers.find(customer=>customer.id===row.customerId);
    if(!customer){const index=oldLabels.indexOf(row.customer);if(index>=0)customer=M.customers[index];}
    if(!customer&&/^sales-contract-[1-6]$/.test(row.id)&&/^客户[1-6]$/.test(row.customer))customer=M.customers[(Number(row.id.slice(-1))-1)%M.customers.length];
    return customer?{...row,customerId:customer.id,customer:customer.name}:row;
  });
  const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const btn=(label,action,attrs='',cls='')=>`<button type="button" class="btn ${cls}" data-action="${action}" ${attrs}>${label}</button>`;
  const link=(label,action,attrs='')=>`<button type="button" class="link" data-action="${action}" ${attrs}>${label}</button>`;
  const selectOptions=(values,current,all='请选择')=>`<option value="">${all}</option>`+values.map(value=>`<option value="${e(value)}" ${value===current?'selected':''}>${e(value)}</option>`).join('');
  const services=['内训','咨询','合作课程或咨询'],statuses=['未交付','交付中','交付完成','交付终止'];
  const tabs=[{key:'contracts',label:'合同管理',kind:'list',scroll:0}],listState={tab:'active',query:{},draft:{},expanded:false,page:1,size:10,scroll:0,sort:'',direction:1};
  let active='contracts',toastTimer,pendingClose=null,dialogPick=null,blobUrls=new Map(),orderPicker=null,pendingSubmit=null;
  const current=()=>tabs.find(tab=>tab.key===active);
  const recordFor=tab=>rows.find(row=>row.id===tab.id);
  function toast(message){const el=document.getElementById('toast');el.textContent=message;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,2800);}
  function snapshot(){return {active,tabs:tabs.map(tab=>({key:tab.key,label:tab.label,nav:'contracts',dirty:!!tab.dirty}))};}
  function publish(){ERPClient.publish();}
  function saveScroll(){if(current()){current().scroll=window.scrollY;if(current().kind==='list')listState.scroll=content.querySelector('.table-scroll')?.scrollLeft||0;}}
  function activate(id){if(!tabs.some(tab=>tab.key===id))return;saveScroll();active=id;render();window.scrollTo(0,current().scroll||0);}
  function openForm(id){
    const tabKey=id?'edit:'+id:'create';let tab=tabs.find(tab=>tab.key===tabKey);
    if(!tab){const record=rows.find(row=>row.id===id);tab={key:tabKey,label:id?'编辑合同':'新增合同',kind:'form',id,draft:id?structuredClone(record):M.blank(),errors:{},dirty:false,scroll:0};tabs.push(tab);}
    activate(tabKey);
  }
  function sourceOrder(id){const saved=JSON.parse(localStorage.getItem('erp-order-list-demo-v1'));return (Array.isArray(saved)?saved:OrderListModel.seed()).find(order=>order.id===id);}
  function openOrderForm(id){
    const key='create-order:'+id,existing=tabs.find(tab=>tab.key===key);if(existing){activate(key);return;}
    try{const draft=M.fromOrder(sourceOrder(id),rows);tabs.push({key,label:'新增合同·'+draft.order,kind:'form',draft,errors:{},dirty:false,scroll:0});activate(key);}catch(error){validationAlert('无法创建合同',error.message);}
  }
  function openView(id){if(!rows.some(row=>row.id===id))return;const tabKey='view:'+id;if(!tabs.some(tab=>tab.key===tabKey))tabs.push({key:tabKey,label:'查看合同',kind:'view',id,scroll:0});activate(tabKey);}
  function showExamples(){openDialog('合同校验示例',`<p class="field-help">示例会打开独立的新增合同页签，已填好必填信息和演示附件，可直接试提交。</p><div class="choice-list">${[['match','金额一致','合同24,000元，订单总额24,000元，可正常提交'],['mismatch','金额不一致','合同20,000元，订单总额24,000元，选择可确认，提交时拦截'],['occupied','订单已占用','订单已关联ZX20261202DEMO001，选择确认及提交均拦截'],['duplicate','疑似重复','甲乙方及金额与已有10元合同相同，提交须二次确认']].map(([value,label,description])=>`<button type="button" data-action="load-example" data-example="${value}"><strong>${label}</strong><small>${description}</small></button>`).join('')}</div>`);}
  function loadExample(value){const draft=M.validationExamples()[value];if(!draft)return;const tabKey='example:'+value;closeDialog();if(!tabs.some(tab=>tab.key===tabKey))tabs.push({key:tabKey,label:draft.name.replace('校验示例：','新增合同·'),kind:'form',draft,errors:{},dirty:false,scroll:0});activate(tabKey);}
  function openDialog(title,html){document.getElementById('dialog-title').textContent=title;dialogBody.innerHTML=html;if(!dialog.open)dialog.showModal();}
  const validationDialog=document.createElement('dialog');validationDialog.id='validation-dialog';validationDialog.className='validation-dialog';validationDialog.setAttribute('aria-labelledby','validation-title');
  validationDialog.innerHTML='<header><h2 id="validation-title">校验提示</h2><button type="button" aria-label="关闭校验提示">×</button></header><div class="validation-body"><p id="validation-message"></p><div class="dialog-actions"><button type="button" class="btn primary">我知道了</button></div></div>';
  document.body.append(validationDialog);validationDialog.addEventListener('click',event=>{if(event.target.closest('button'))validationDialog.close();});
  function validationAlert(title,message){validationDialog.querySelector('#validation-title').textContent=title;validationDialog.querySelector('#validation-message').textContent=message;if(!validationDialog.open)validationDialog.showModal();}
  function closeDialog(){dialog.close();dialog.classList.remove('order-dialog');dialogPick=null;pendingClose=null;orderPicker=null;pendingSubmit=null;}
  function closeTab(id,discard=false){
    const index=tabs.findIndex(tab=>tab.key===id);if(index<0)return;
    if(tabs[index].dirty&&!discard){pendingClose=id;openDialog('放弃未提交的合同？','<p>关闭后将丢弃当前合同中尚未提交的内容。</p><div class="dialog-actions">'+btn('继续填写','dialog-close')+btn('放弃并关闭','discard-close','','primary')+'</div>');return;}
    const wasActive=active===id;tabs.splice(index,1);if(wasActive)active=tabs[Math.max(0,index-1)]?.key||null;render();
  }
  function persist(next){try{localStorage.setItem(key,JSON.stringify(next));rows=next;return true;}catch{toast('保存失败，请检查浏览器本地存储后重试');return false;}}
  function refreshRows(){try{const saved=JSON.parse(localStorage.getItem(key));if(saved===null)return true;if(!Array.isArray(saved)||!saved.every(row=>row.id&&row.number&&Array.isArray(row.files)))throw Error();rows=M.withExamples(saved);return true;}catch{toast('无法读取最新合同记录，请检查本地存储后重试');return false;}}
  function filteredRows(){
    let result=M.filter(rows,listState.query).filter(row=>listState.tab==='void'?row.voided:!row.voided);
    if(listState.sort)result=result.slice().sort((a,b)=>String(a[listState.sort]||'').localeCompare(String(b[listState.sort]||''))*listState.direction);
    return result;
  }
  function queryForm(){const q=listState.draft;return `<form id="query-form" class="query-panel"><div class="query-row"><label>甲方：<input name="partyA" placeholder="请输入" value="${e(q.partyA)}"></label><label>合同编号：<input name="number" placeholder="请输入" value="${e(q.number)}"></label><label>合同名称：<input name="name" placeholder="请输入" value="${e(q.name)}"></label><label>是否关联订单：<select name="linked"><option value="">请选择</option><option value="yes" ${q.linked==='yes'?'selected':''}>是</option><option value="no" ${q.linked==='no'?'selected':''}>否</option></select></label><div class="query-actions"><button type="submit" class="btn primary">筛选</button><button type="reset" class="btn">重置</button>${btn(listState.expanded?'收起⌃':'展开⌄','expand')}</div></div><div class="query-extra" ${listState.expanded?'':'hidden'}><label>服务类别：<select name="service">${selectOptions(services,q.service,'全部')}</select></label><label>交付状态：<select name="status">${selectOptions(statuses,q.status,'全部')}</select></label><label>签订日期：<input type="date" name="signedStart" value="${e(q.signedStart)}" aria-label="签订开始日期"></label><label>至：<input type="date" name="signedEnd" value="${e(q.signedEnd)}" aria-label="签订结束日期"></label></div></form>`;}
  function list(){
    const result=filteredRows(),pages=Math.max(1,Math.ceil(result.length/listState.size));listState.page=Math.min(listState.page,pages);
    const visible=result.slice((listState.page-1)*listState.size,listState.page*listState.size),approval=listState.tab==='approval';
    const headings=approval?['序号','合同编号','合同名称','甲方','合同成交金额','审批状态','申请人','创建时间','操作']:['序号','合同编号','合同名称','甲方','合同成交金额','关联订单','关联项目','服务类别','交付状态','签订日期','合同交付周期','实际开始交付日期','实际结束交付日期','客户经理','客户经理部门','操作'];
    const tableRows=visible.map((row,index)=>{
      const values=approval?[row.number,row.name,row.partyA,row.amount,row.approvalStatus,row.creator,row.created]:[row.number,row.name,row.partyA,row.amount,row.order||'—',row.project||'—',row.service,row.status,row.signed,`${row.start} 至 ${row.end||'待定'}`,row.actualStart||'—',row.actualEnd||'—',row.manager||'—',row.department||'—'];
      return `<tr><td>${(listState.page-1)*listState.size+index+1}</td>${values.map((value,i)=>`<td>${i===0?`<a href="#contract-${e(row.id)}" data-action="view" data-id="${e(row.id)}">${e(value)}</a>`:e(value)}</td>`).join('')}<td>${link('查看','view',`data-id="${e(row.id)}"`)}${!approval&&!row.voided?link('编辑','edit',`data-id="${e(row.id)}"`)+link(row.order?'取消关联':'关联订单','order',`data-id="${e(row.id)}"`)+`<details class="more-menu"><summary>更多⌄</summary><div>${link('作废合同','void',`data-id="${e(row.id)}"`)}</div></details>`:''}</td></tr>`;
    }).join('');
    return `<section class="list-page">${queryForm()}<section class="contract-panel"><div class="list-toolbar">${btn('＋ 新增合同','create','','primary')}${btn('导出','export')}${btn('校验示例','examples')}<span class="list-note">示例数据</span></div><div class="list-tabs" role="tablist" aria-label="合同管理列表">${[['active','合同列表'],['void','作废合同列表'],['approval','合同审批记录']].map(([value,label])=>`<button type="button" role="tab" aria-selected="${listState.tab===value}" data-action="list-tab" data-value="${value}">${label}</button>`).join('')}</div><div class="table-scroll" tabindex="0" aria-label="合同列表，可横向滚动"><table class="contract-table"><thead><tr>${headings.map(label=>`<th>${label==='签订日期'?link('签订日期 ↕','sort','data-value="signed"'):label}</th>`).join('')}</tr></thead><tbody>${tableRows}</tbody></table>${visible.length?'':'<div class="empty">暂无符合条件的合同</div>'}</div><div class="pagination"><span>共 ${result.length} 条</span><select id="page-size" aria-label="每页条数">${[10,20,50].map(size=>`<option ${size===listState.size?'selected':''} value="${size}">${size}条/页</option>`).join('')}</select><button type="button" data-action="page" data-value="${listState.page-1}" aria-label="上一页" ${listState.page===1?'disabled':''}>‹</button>${Array.from({length:pages},(_,i)=>`<button type="button" data-action="page" data-value="${i+1}" class="${listState.page===i+1?'active':''}" aria-label="第${i+1}页">${i+1}</button>`).join('')}<button type="button" data-action="page" data-value="${listState.page+1}" aria-label="下一页" ${listState.page===pages?'disabled':''}>›</button></div></section></section>`;
  }
  function input(tab,name,{placeholder='',type='text',disabled=false}={}){return `<input id="field-${name}" name="${name}" type="${type}" value="${e(tab.draft[name])}" placeholder="${placeholder}" ${disabled||tab.draft.sourceOrderId&&name==='amount'?'disabled':''} class="${tab.errors[name]?'error-control':''}" ${type==='number'?'min="0.01" step="0.01"':''}>`;}
  function formField(tab,label,name,control,required=false,help=''){return `<div class="form-field"><label class="form-label" for="field-${name}">${required?'<span class="required">*</span>':''}${label}：</label><div class="form-control">${control}${help?`<div class="field-help">${help}</div>`:''}${tab.errors[name]?`<span class="field-error" role="alert">${e(tab.errors[name])}</span>`:''}</div></div>`;}
  function fileList(files,kind,editable){return `<div class="file-list">${files.map((file,index)=>`<div class="file-item"><span>▧　${e(file.name)}</span>${link('查看','file-view',`data-kind="${kind}" data-index="${index}"`)}${editable?link('移除','file-remove',`data-kind="${kind}" data-index="${index}"`):link('↓','file-download',`data-kind="${kind}" data-index="${index}" aria-label="下载${e(file.name)}"`)}</div>`).join('')}</div>`;}
  const amount=value=>Number(value).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
  const orderLocked=tab=>!!(tab?.id||tab?.draft?.sourceOrderId);
  const customerLocked=tab=>!!(tab?.draft?.sourceOrderId||tab?.id&&(tab.draft.orderId||tab.draft.order));
  function orderDetails(draft){
    const known=M.orderFor(draft);if(known)return known;
    try{const saved=JSON.parse(localStorage.getItem('erp-order-list-demo-v1')),source=(Array.isArray(saved)?saved:OrderListModel.seed()).find(row=>draft.orderId?row.id===draft.orderId&&row.number===draft.order:row.number===draft.order);if(source)return {product:source.items.map(item=>item.product).join('、'),created:source.created,total:OrderListModel.totals(source).total,sales:OrderListModel.totals(source).sales,status:source.status};}catch{/* unavailable historical fields stay empty */}
    return null;
  }
  function orderTable(draft,editable=false){
    if(!draft.order&&!draft.orderId)return '<p class="order-help">未关联订单</p>';
    const order=orderDetails(draft),money=value=>value==null||value===''?'—':amount(value);
    return `<div class="order-table-wrap"><table class="order-table"><thead><tr><th>订单号</th><th>产品名称</th><th>下单时间</th><th>订单总额</th><th>销售额</th><th>订单状态</th>${editable?'<th>操作</th>':''}</tr></thead><tbody><tr><td>${e(draft.order||'—')}</td><td>${e(order?.product||'—')}</td><td>${e(order?.created||'—')}</td><td class="order-money">${money(order?.total)}</td><td class="order-money">${money(order?.sales)}</td><td>${e(order?.status||'—')}</td>${editable?`<td>${link('取消关联','clear-draft-order')}</td>`:''}</tr></tbody></table></div>`;
  }
  function orderModule(tab){
    const draft=tab.draft,locked=orderLocked(tab);
    return `<section class="section order-section" aria-label="订单信息"><div class="order-section-heading"><h2>订单信息${locked?'':' <small>选填</small>'}</h2>${locked?'<span class="order-help">'+(tab.id?'关联订单不可修改':'由订单带入，不可修改')+'</span>':btn(draft.order?'更换订单':'关联订单','pick-order',draft.customerId?'':'disabled')}</div>${!locked&&!draft.customerId?'<p class="order-help">请先在基础信息中选择客户，再关联该客户名下的订单</p>':''}${orderTable(draft,!locked)}${!tab.id&&(draft.order||draft.orderId)?'<p class="order-help order-association-tip">合同审批通过后，若客户一致、订单仍处于生效状态、未关联其他合同，且订单总额与合同金额一致，将自动关联。</p>':''}</section>`;
  }
  function openOrderPicker(record){
    if(orderLocked(current())&&!record)return;
    const recordId=record?.id;if(!refreshRows())return;if(recordId){record=rows.find(row=>row.id===recordId);if(!record){toast('合同记录不存在');return;}}
    const tab=record?null:current(),draft=record||tab?.draft;if(!draft?.customerId){toast('请先选择客户');return;}
    orderPicker={tabKey:tab?.key,recordId:record?.id,customerId:draft.customerId,selected:draft.orderId||'',query:''};
    openDialog('关联订单',`<div class="order-customer">客户：<strong>${e(draft.customer)}</strong></div><p class="order-help">仅支持关联生效（待确认、部分付款、已付款、已完成）状态订单</p><input type="search" id="order-search" class="dialog-search" aria-label="搜索订单号或产品名称" placeholder="输入订单号或产品名称"><div id="order-choices" class="order-table-wrap"></div><div class="order-dialog-footer"><span id="order-choice-count"></span><div class="dialog-actions">${btn('取消','dialog-close')}${btn('确定','confirm-order','','primary')}</div></div>`);
    dialog.classList.add('order-dialog');drawOrders();dialogBody.querySelector('#order-search').focus();
  }
  function drawOrders(){
    const draft=orderPicker.recordId?rows.find(row=>row.id===orderPicker.recordId):tabs.find(tab=>tab.key===orderPicker.tabKey)?.draft;if(!draft){closeDialog();return;}
    const matching=M.availableOrders(M.orders(),orderPicker.customerId).filter(order=>(order.number+' '+order.product).toLocaleLowerCase().includes(orderPicker.query.trim().toLocaleLowerCase()));
    dialogBody.querySelector('#order-choices').innerHTML=`<table class="order-table"><thead><tr><th>选择</th><th>订单号</th><th>产品名称</th><th>下单时间</th><th>订单总额</th><th>销售额</th><th>订单状态</th></tr></thead><tbody>${matching.map(order=>`<tr data-action="select-order" data-order-id="${e(order.id)}" class="${order.id===orderPicker.selected?'selected':''}"><td><input type="radio" name="order-choice" value="${e(order.id)}" aria-label="选择订单${e(order.number)}" ${order.id===orderPicker.selected?'checked':''}></td><td>${e(order.number)}</td><td>${e(order.product)}</td><td>${e(order.created)}</td><td class="order-money">${amount(order.total)}</td><td class="order-money">${amount(order.sales)}</td><td><span class="order-status">${e(order.status)}</span></td></tr>`).join('')}</tbody></table>${matching.length?'':'<div class="empty">'+(orderPicker.query?'没有匹配的订单':'该客户暂无可关联订单')+'</div>'}`;
    dialogBody.querySelector('#order-choice-count').textContent=`共 ${matching.length} 条 · 单选`;
    const selected=M.orders().find(order=>order.id===orderPicker.selected);dialogBody.querySelector('[data-action="confirm-order"]').disabled=!selected;
  }
  function confirmOrder(){
    if(!refreshRows())return;
    const tab=tabs.find(tab=>tab.key===orderPicker?.tabKey),record=rows.find(row=>row.id===orderPicker?.recordId),draft=record?structuredClone(record):tab?.draft;if(!draft||draft.customerId!==orderPicker.customerId){closeDialog();toast('客户信息已变化，请重新选择订单');return;}
    if(tab&&orderLocked(tab)){closeDialog();toast('编辑合同不允许修改关联订单');return;}
    try{M.selectOrder(draft,orderPicker.selected,rows);}catch(error){drawOrders();validationAlert('无法关联订单',error.message);return;}
    if(record){if(persist(rows.map(row=>row.id===record.id?draft:row))){closeDialog();render();toast('订单已关联');}return;}
    const scroll=window.scrollY;delete tab.errors.order;tab.dirty=true;closeDialog();render();window.scrollTo(0,scroll);
  }
  function submitContract(tab,approved){
    if(!refreshRows())return;if(tab.id&&!recordFor(tab)){toast('合同记录不存在，请返回列表检查');return;}
    if(tab.id){const original=recordFor(tab);if(['orderId','order'].some(field=>String(original[field]||'')!==String(tab.draft[field]||''))||((original.orderId||original.order)&&original.customerId!==tab.draft.customerId)){validationAlert('无法提交合同','编辑合同不允许修改关联订单及其客户，请重新打开合同核对。');return;}}
    if(tab.draft.sourceOrderId){
      try{const latest=M.fromOrder(sourceOrder(tab.draft.sourceOrderId),rows.filter(row=>row.id!==tab.id));if((Number(latest.amount)!==Number(tab.draft.amount)||['customerId','customer','orderId','order'].some(field=>String(latest[field])!==String(tab.draft[field])))){validationAlert('订单信息已变化','请返回订单详情核对后重新创建合同。');return;}tab.draft.orderSnapshot=latest.orderSnapshot;}catch(error){validationAlert('无法提交合同',error.message);return;}
    }
    tab.errors=M.validate(tab.draft,rows);if(Object.keys(tab.errors).length){activate(tab.key);if(tab.errors.order){validationAlert('无法提交合同',tab.errors.order);return;}content.querySelector('.field-error')?.scrollIntoView({block:'center'});return;}
    const duplicates=M.duplicateContracts(tab.draft,rows),signature=JSON.stringify([tab.draft,duplicates.map(row=>row.id)]);
    if(duplicates.length&&approved!==signature){
      pendingSubmit={tabKey:tab.key,signature};
      openDialog('疑似重复合同',`<p>已存在疑似相同的合同，请检查。是否确认提交？</p><p class="duplicate-summary">甲方：${e(tab.draft.partyA)}<br>乙方：${e(tab.draft.partyB)}<br>合同金额：${amount(tab.draft.amount)} 元</p><ul class="duplicate-list">${duplicates.map(row=>`<li>${e(row.number)} · ${e(row.name)}${row.voided?'（已作废）':''}</li>`).join('')}</ul><div class="dialog-actions">${btn('返回检查','dialog-close')}${btn('确认提交','confirm-submit','','primary')}</div>`);return;
    }
    const record=tab.id?{...recordFor(tab),...tab.draft,amount:Number(tab.draft.amount),installments:tab.draft.installment?tab.draft.installments:[]}:M.create(tab.draft,rows),next=tab.id?rows.map(row=>row.id===tab.id?record:row):[record,...rows];
    if(!persist(next))return;tab.dirty=false;closeTab(tab.key,true);openView(record.id);toast('合同已提交（演示）');
  }
  function formPage(tab){const d=tab.draft;return `<form id="contract-form" class="form-page" data-mode="${tab.id?'edit':'create'}"><section class="section"><h2>基础信息</h2><div class="form-grid">${formField(tab,'合同名称','name',input(tab,'name',{placeholder:'请输入合同的项目名称'}),true)}${formField(tab,'客户','customer',`<button type="button" id="field-customer" class="picker-trigger ${d.customer?'':'placeholder'}" data-action="customer-toggle" ${customerLocked(tab)?'disabled':''} aria-haspopup="listbox" aria-expanded="false" aria-controls="customer-options"><span>${e(d.customer||'请选择客户')}</span><span>›</span></button>`)}<div></div>${formField(tab,'甲方','partyA',input(tab,'partyA',{placeholder:'请输入甲方'}),true,'如系统带出公司甲方名称与线下文件不一致，请按照需要上传的文件的甲方输入')}${formField(tab,'服务类别','service',`<select name="service" id="field-service">${selectOptions(services,d.service)}</select>`,true)}${formField(tab,'乙方','partyB',input(tab,'partyB',{disabled:true}),true)}${formField(tab,'签订日期','signed',input(tab,'signed',{type:'date'}),true)}${formField(tab,'交付周期','start',`<div class="date-range">${input(tab,'start',{type:'date'})}<span>--</span>${input(tab,'end',{type:'date'})}</div>${tab.errors.end?`<span class="field-error" role="alert">${e(tab.errors.end)}</span>`:''}`,true)}${formField(tab,'用户经理','userManager',`<button type="button" id="field-userManager" class="picker-trigger ${d.userManager?'':'placeholder'}" data-action="pick" data-field="userManager"><span>${e(d.userManager||'请选择C端客户经理')}</span><span>›</span></button>`)}${formField(tab,'创建者','creator',input(tab,'creator',{disabled:true}))}${formField(tab,'备注','remark',`<textarea id="field-remark" name="remark" rows="2" placeholder="请输入备注">${e(d.remark)}</textarea>`)}</div></section><section class="section"><h2>合同支付信息</h2><div class="form-grid">${formField(tab,'合同成交金额','amount',input(tab,'amount',{placeholder:'请输入最终实际入账博商的合同成交总额',type:'number'}),true)}<div></div>${formField(tab,'是否分期','installment',`<label class="switch"><input id="field-installment" name="installment" type="checkbox" role="switch" aria-label="是否分期" ${d.installment?'checked':''}></label>`)}</div>${d.installment?`<table class="installment-table"><thead><tr><th>期数</th><th>支付金额</th><th>操作</th></tr></thead><tbody>${d.installments.map((item,index)=>`<tr><td>第${index+1}期</td><td><input type="number" step="0.01" min="0.01" data-installment="${index}" value="${e(item.amount)}" aria-label="第${index+1}期支付金额"></td><td>${link('删除','remove-installment',`data-index="${index}"`)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="3">${link('＋ 添加分期','add-installment')}${tab.errors.installments?`<span class="field-error" role="alert">${e(tab.errors.installments)}</span>`:''}</td></tr></tfoot></table>`:''}</section>${orderModule(tab)}<section class="section"><h2>文件信息</h2>${[['files','合同文件',true],['deliveryFiles','项目交付资料',false]].map(([kind,label,required])=>`<div class="files-block"><label for="upload-${kind}">${required?'<span class="required">*</span>':''}${label}</label><input type="file" id="upload-${kind}" data-files="${kind}" accept=".pdf,.jpg,.jpeg,.png" multiple hidden>${btn('☁ 选择文件','upload',`data-kind="${kind}"`,'upload')}<div class="file-hint">仅支持pdf/jpg/jpeg/png格式，可一次性上传多个文件</div>${fileList(d[kind],kind,true)}${tab.errors[kind]?`<span class="field-error" role="alert">${e(tab.errors[kind])}</span>`:''}</div>`).join('')}</section><footer class="form-footer">${btn('取消','cancel-form')}<button type="submit" class="btn primary">提交</button></footer></form>`;}
  const viewField=(label,value)=>`<div class="view-field"><dt>${e(label)}：</dt><dd>${e(value===''||value==null?'--':value)}</dd></div>`;
  function viewPage(tab){const r=recordFor(tab);if(!r)return '<div class="empty">合同不存在</div>';return `<article class="view-page"><section class="section"><h2>基础信息</h2><dl class="view-grid">${[['合同编号',r.number],['合同名称',r.name],['客户',r.customer],['甲方',r.partyA],['乙方',r.partyB],['服务类别',r.service],['客户经理',r.manager],['交付负责人',r.deliveryOwner],['交付周期',`${r.start} 至 ${r.end||'待定'}`],['用户经理',r.userManager],['签订日期',r.signed],['交付状态',r.status],['创建者',r.creator],['创建时间',r.created],['备注',r.remark]].map(([label,value])=>viewField(label,value)).join('')}</dl></section><section class="section"><h2>合同支付信息</h2><dl class="view-single">${viewField('合同成交金额',r.amount)}${viewField('合同毛利',r.margin)}${viewField('是否分期',r.installment?'是':'否')}</dl>${r.installment?`<table class="installment-table"><thead><tr><th>期数</th><th>支付金额</th></tr></thead><tbody>${r.installments.map((item,index)=>`<tr><td>第${index+1}期</td><td>${e(item.amount)}</td></tr>`).join('')}</tbody></table>`:''}</section><section class="section"><h2>订单信息</h2>${orderTable(r)}</section><section class="section"><h2>项目信息</h2><dl class="view-single">${viewField('关联项目',r.project)}</dl></section><section class="section"><h2>交付信息</h2><dl class="view-grid">${viewField('开始交付日期',r.actualStart)}${viewField('结束交付日期',r.actualEnd)}</dl></section><section class="section"><h2>文件信息</h2><div class="files-block"><label><span class="required">*</span>合同文件</label>${fileList(r.files,'files',false)}</div><div class="files-block"><label>项目交付资料</label>${r.deliveryFiles.length?fileList(r.deliveryFiles,'deliveryFiles',false):'<p class="no-data">暂无数据</p>'}</div></section></article>`;}
  function render(){closeCustomerDropdown();const tab=current();content.innerHTML=(!ERPClient.hosted?`<nav class="standalone-tabs" aria-label="工作页签">${tabs.map(t=>btn(e(t.label),'activate',`data-key="${e(t.key)}"`,t.key===active?'active':'')).join('')}</nav>`:'')+(tab?.kind==='list'?list():tab?.kind==='form'?formPage(tab):tab?.kind==='view'?viewPage(tab):'<div class="empty">请从菜单打开合同管理</div>');if(tab?.kind==='list')content.querySelector('.table-scroll').scrollLeft=listState.scroll;publish();}
  function markDirty(){current().dirty=true;publish();}
  const customers=M.customers;
  const people=[['吴极客','B04141','博商深圳/博商科技/质量部'],['香总','','博商深圳'],['超级管理员','B00000','博商集团/博商集团'],['雷开开','','博商深圳/博商科技/质量部']];
  const customerDropdown=document.createElement('div');customerDropdown.id='customer-dropdown';customerDropdown.className='customer-dropdown';customerDropdown.setAttribute('popover','auto');
  customerDropdown.innerHTML='<div class="customer-search-row"><input type="search" id="customer-search" aria-label="搜索客户姓名、编号或手机号" aria-controls="customer-options" placeholder="请输入客户姓名、编号、手机号查询..."><button type="button" data-action="customer-search" aria-label="搜索客户"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg></button></div><div id="customer-options" role="listbox" aria-label="客户列表"></div>';
  document.body.append(customerDropdown);
  let customerTabKey=null;
  function closeCustomerDropdown(restore=false){if(!customerDropdown.matches(':popover-open'))return;customerDropdown.hidePopover();document.getElementById('field-customer')?.setAttribute('aria-expanded','false');if(restore)document.getElementById('field-customer')?.focus({preventScroll:true});}
  function drawCustomers(){
    const tab=tabs.find(tab=>tab.key===customerTabKey),choices=M.searchCustomers(customers,customerDropdown.querySelector('input').value);
    customerDropdown.querySelector('#customer-options').innerHTML=choices.map(customer=>`<button type="button" role="option" aria-selected="${tab?.draft.customerId===customer.id}" data-action="customer-select" data-customer-id="${e(customer.id)}">${e(customer.name)}</button>`).join('')||'<div class="customer-no-results" role="status">暂无匹配客户</div>';
  }
  function openCustomerDropdown(){
    if(customerLocked(current()))return;
    if(customerDropdown.matches(':popover-open')){closeCustomerDropdown();return;}
    const trigger=document.getElementById('field-customer');if(!trigger||current()?.kind!=='form')return;
    customerTabKey=active;const box=trigger.getBoundingClientRect(),width=Math.min(400,Math.max(240,box.width-24),innerWidth-24);
    customerDropdown.style.width=width+'px';customerDropdown.style.left=Math.max(12,Math.min(box.left+(box.width-width)/2,innerWidth-width-12))+'px';
    const below=innerHeight-box.bottom-16,above=box.top-16,up=below<180&&above>below,available=Math.max(110,up?above:below),height=Math.min(350,available);
    customerDropdown.style.maxHeight=height+'px';customerDropdown.style.top=(up?Math.max(12,box.top-height-8):box.bottom+8)+'px';customerDropdown.classList.toggle('opens-up',up);
    customerDropdown.querySelector('input').value='';drawCustomers();customerDropdown.showPopover();trigger.setAttribute('aria-expanded','true');customerDropdown.querySelector('input').focus();
  }
  function chooseCustomer(id){
    const tab=tabs.find(tab=>tab.key===customerTabKey),customer=customers.find(customer=>customer.id===id);if(!tab||tab.key!==active||!customer)return;
    if(customerLocked(tab))return;
    const hadOrder=!!tab.draft.order,oldCustomer=tab.draft.customer;M.setCustomer(tab.draft,customer);
    closeCustomerDropdown();if(hadOrder&&oldCustomer!==tab.draft.customer)toast('客户已变更，原关联订单已清空');markDirty();const scroll=window.scrollY;render();window.scrollTo(0,scroll);document.getElementById('field-customer')?.focus({preventScroll:true});
  }
  customerDropdown.addEventListener('toggle',event=>{document.getElementById('field-customer')?.setAttribute('aria-expanded',String(event.newState==='open'));});
  customerDropdown.addEventListener('input',drawCustomers);
  customerDropdown.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();closeCustomerDropdown(true);return;}
    if(event.key==='Enter'&&event.target.id==='customer-search'){event.preventDefault();drawCustomers();customerDropdown.querySelector('[role=option]')?.focus();return;}
    const options=[...customerDropdown.querySelectorAll('[role=option]')],index=options.indexOf(event.target);
    if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();options[index<0?(event.key==='ArrowDown'?0:options.length-1):(index+(event.key==='ArrowDown'?1:-1)+options.length)%options.length]?.focus();}
  });
  document.addEventListener('keydown',event=>{if(event.target.id==='field-customer'&&event.key==='ArrowDown'){event.preventDefault();openCustomerDropdown();}});
  window.addEventListener('resize',()=>closeCustomerDropdown());
  document.addEventListener('scroll',event=>{if(!customerDropdown.contains(event.target))closeCustomerDropdown();},true);
  function picker(){dialogPick='userManager';openDialog('选择用户经理','<input type="search" class="dialog-search" id="picker-search" aria-label="搜索人员" placeholder="输入姓名、工号或部门"><div class="choice-list" id="choices"></div>');drawChoices('');dialogBody.querySelector('input').focus();}
  function drawChoices(query){dialogBody.querySelector('#choices').innerHTML=people.map(([name,no,department],index)=>({name,detail:[no,department].filter(Boolean).join(' · '),index})).filter(item=>(item.name+' '+item.detail).includes(query.trim())).map(item=>`<button type="button" data-action="choose" data-index="${item.index}"><span>${e(item.name)}</span><small>${e(item.detail)}</small></button>`).join('')||'<div class="empty">暂无匹配结果</div>';}

  function getFiles(){const tab=current();return tab.kind==='form'?tab.draft:recordFor(tab);}
  function fileAction(kind,index,download=false){const file=getFiles()?.[kind]?.[index];if(!file)return;const url=blobUrls.get(file.token);if(!url){openDialog('合同文件',`<p>${e(file.name)}</p><p class="file-hint">${file.example?'这是示例文件。':'重新打开页面后，请重新选择本地文件以预览内容。'}</p>`);return;}if(download){const a=document.createElement('a');a.href=url;a.download=file.name;a.click();return;}openDialog(file.name,file.type==='application/pdf'?`<iframe class="preview-frame" title="${e(file.name)}" src="${url}"></iframe>`:`<img class="attachment-preview" alt="${e(file.name)}" src="${url}">`);}
  function exportCSV(){const values=[['合同编号','合同名称','甲方','合同成交金额','关联订单','关联项目','服务类别','交付状态','签订日期'],...filteredRows().map(r=>[r.number,r.name,r.partyA,r.amount,r.order,r.project,r.service,r.status,r.signed])];const csv=values.map(row=>row.map(value=>'"'+String(value??'').replace(/"/g,'""')+'"').join(',')).join('\r\n'),url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='项目合同列表.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  document.addEventListener('click',event=>{
    const target=event.target.closest('[data-action]');if(!target)return;const action=target.dataset.action;event.preventDefault();
    if(action==='create')openForm();if(action==='view')openView(target.dataset.id);if(action==='edit')openForm(target.dataset.id);if(action==='activate')activate(target.dataset.key);
    if(action==='expand'){listState.expanded=!listState.expanded;render();}if(action==='list-tab'){saveScroll();listState.tab=target.dataset.value;listState.page=1;render();}
    if(action==='page'){listState.page=Number(target.dataset.value);render();}if(action==='sort'){listState.direction=listState.sort===target.dataset.value?-listState.direction:1;listState.sort=target.dataset.value;render();}
    if(action==='cancel-form')closeTab(active);if(action==='discard-close'){const id=pendingClose;closeDialog();closeTab(id,true);}if(action==='dialog-close')closeDialog();
    if(action==='customer-toggle'&&!current()?.draft?.sourceOrderId)openCustomerDropdown();if(action==='customer-select'&&!current()?.draft?.sourceOrderId)chooseCustomer(target.dataset.customerId);if(action==='customer-search')drawCustomers();
    if(action==='pick')picker();if(action==='choose'){current().draft.userManager=people[Number(target.dataset.index)][0];closeDialog();markDirty();render();}
    if(action==='upload')document.getElementById('upload-'+target.dataset.kind).click();
    if(action==='file-remove'){const d=current().draft,files=d[target.dataset.kind];files.splice(Number(target.dataset.index),1);markDirty();render();}
    if(action==='file-view'||action==='file-download')fileAction(target.dataset.kind,Number(target.dataset.index),action==='file-download');
    if(action==='add-installment'){current().draft.installments.push({amount:''});markDirty();render();}if(action==='remove-installment'){current().draft.installments.splice(Number(target.dataset.index),1);markDirty();render();}
    if(action==='examples')showExamples();if(action==='load-example')loadExample(target.dataset.example);
    if(action==='pick-order')openOrderPicker();
    if(action==='select-order'){orderPicker.selected=target.dataset.orderId;drawOrders();}
    if(action==='confirm-order')confirmOrder();
    if(action==='confirm-submit'){const pending=pendingSubmit,tab=tabs.find(tab=>tab.key===pending?.tabKey);closeDialog();if(tab)submitContract(tab,pending.signature);}
    if(action==='clear-draft-order'&&!orderLocked(current())){const scroll=window.scrollY;current().draft.order='';current().draft.orderId='';delete current().errors.order;markDirty();render();window.scrollTo(0,scroll);}
    if(action==='export')exportCSV();
    if(action==='order'){const r=rows.find(row=>row.id===target.dataset.id);if(r.order){openDialog('取消关联订单',`<p>确认取消合同 ${e(r.number)} 与订单 ${e(r.order)} 的关联？</p><div class="dialog-actions">${btn('取消','dialog-close')}${btn('确认取消关联','unlink',`data-id="${e(r.id)}"`,'primary')}</div>`);}else openOrderPicker(r);}
    if(action==='unlink'){if(persist(rows.map(row=>row.id===target.dataset.id?{...row,order:'',orderId:''}:row))){closeDialog();render();}}
    if(action==='void'){openDialog('作废合同',`<p>确认将合同 ${e(rows.find(row=>row.id===target.dataset.id).number)} 移入作废合同列表？</p><div class="dialog-actions">${btn('取消','dialog-close')}${btn('确认作废','void-confirm',`data-id="${e(target.dataset.id)}"`,'primary')}</div>`);}
    if(action==='void-confirm'){if(persist(rows.map(row=>row.id===target.dataset.id?{...row,voided:true}:row))){closeDialog();render();toast('合同已移入作废合同列表');}}
  });
  document.addEventListener('input',event=>{const input=event.target;if(input.id==='order-search'){orderPicker.query=input.value;drawOrders();return;}if(input.id==='picker-search'){drawChoices(input.value);return;}if(input.closest('#query-form')){listState.draft=Object.fromEntries(new FormData(input.form));return;}if(input.closest('#contract-form')){if(current().draft.sourceOrderId&&['amount','customer','customerId','order','orderId'].includes(input.name))return;if(input.dataset.installment!=null)current().draft.installments[Number(input.dataset.installment)].amount=input.value;else if(input.name&&input.type!=='checkbox')current().draft[input.name]=input.value;markDirty();}});
  document.addEventListener('change',event=>{
    const input=event.target;if(input.name==='order-choice'&&orderPicker){orderPicker.selected=input.value;drawOrders();return;}if(input.id==='page-size'){listState.size=Number(input.value);listState.page=1;render();}
    if(input.name==='installment'){current().draft.installment=input.checked;if(input.checked&&!current().draft.installments.length)current().draft.installments=[{amount:''}];markDirty();render();}
    if(input.dataset.files){const kind=input.dataset.files,files=[...input.files],invalid=files.some(file=>!(/\.(pdf|jpe?g|png)$/i.test(file.name)));if(invalid){toast('仅支持pdf、jpg、jpeg、png格式');input.value='';return;}for(const file of files){const token=crypto.randomUUID();blobUrls.set(token,URL.createObjectURL(file));current().draft[kind].push({name:file.name,size:file.size,type:file.type||(/\.pdf$/i.test(file.name)?'application/pdf':'image/'+(/\.png$/i.test(file.name)?'png':'jpeg')),token});}markDirty();render();}
    if(input.closest('#contract-form')&&input.tagName==='SELECT'){current().draft[input.name]=input.value;markDirty();}
  });
  document.addEventListener('reset',event=>{if(event.target.id==='query-form'){event.preventDefault();listState.query={};listState.draft={};listState.page=1;render();}});
  document.addEventListener('submit',event=>{
    event.preventDefault();const form=event.target;
    if(form.id==='query-form'){const q=Object.fromEntries(new FormData(form));if(q.signedStart&&q.signedEnd&&q.signedStart>q.signedEnd){toast('结束日期不能早于开始日期');return;}listState.query=q;listState.draft={...q};listState.page=1;render();}
    if(form.id==='contract-form')submitContract(current());
  });
  dialog.addEventListener('cancel',event=>{event.preventDefault();closeDialog();});
  window.addEventListener('beforeunload',()=>blobUrls.forEach(url=>URL.revokeObjectURL(url)));
  ERPClient.connect({snapshot,navigate(page){
    if(!refreshRows())return;
    if(page.startsWith('create-order:')){openOrderForm(page.slice(13));return;}
    if(page==='create'){openForm();return;}
    if(page.startsWith('view:')){openView(page.slice(5));return;}
    if(page!=='contracts')return;
    if(!tabs.some(tab=>tab.key==='contracts'))tabs.unshift({key:'contracts',label:'合同管理',kind:'list',scroll:0});activate('contracts');
  },activate,close:closeTab});
  render();
  window.ERPContractMarksNavigate=page=>{if(page==='contracts'){activate('contracts');return;}if(page==='create'){openForm();return;}const existing=tabs.find(tab=>page==='edit'?tab.kind==='form'&&tab.id:page==='view'&&tab.kind==='view');if(existing){activate(existing.key);return;}const row=rows.find(row=>M.orderFor(row))||rows[0];if(row&&page==='edit')openForm(row.id);if(row&&page==='view')openView(row.id);};
  const initialPage=new URLSearchParams(location.search).get('page');if(initialPage?.startsWith('create-order:'))openOrderForm(initialPage.slice(13));
})();
