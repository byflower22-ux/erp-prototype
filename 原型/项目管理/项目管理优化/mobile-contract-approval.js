/* Mobile Office approval demo. Review data and feedback reuse the desktop contract model. */
(function(root){
  'use strict';
  function createRecords(original){
    const rows=original.map(record=>({...record,form:{...record.form},mobileTab:'pending'}));
    return rows.concat(original.slice(0,2).map((record,index)=>({...record,
      id:'contract-mobile-completed-'+index,number:'2026112611000000000'+index,
      title:index?'已审批项目合同申请单':'已审批培训合同上传申请单',
      created:'2026-11-26 10:00:00',status:'已完成',mobileTab:'done',mobileExample:true,
      completedAt:'2026-11-26 11:00:00',humanDecision:'同意',form:{...record.form}
    })));
  }
  function filterRecords(records,{tab='pending',query=''}={}){
    const keyword=query.trim().toLocaleLowerCase();
    return records.filter(record=>record.mobileTab===tab&&[record.number,record.title,record.documentType,record.person,record.employeeNo,record.department,record.form.contractNumber].join(' ').toLocaleLowerCase().includes(keyword));
  }
  const api={createRecords,filterRecords};
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.MobileContractApproval=api;
  if(!root.document)return;
  const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon=(name)=>{
    const paths={back:'m15 3-9 9 9 9',office:'M4 8h16v13H4ZM8 8V4h8v4M4 12h16',file:'M5 3h11l3 3v15H5ZM8 8h8M8 12h7M8 16h5',approve:'M5 3h12v6M5 3v18h8M8 8h5M8 12h4m2 6 3 3 5-7',submit:'M5 3h14v12M5 3v18h7M8 8h8M8 12h5m1 6 3 3 5-7',home:'m3 11 9-8 9 8M6 10v11h12V10M10 21v-7h4v7',person:'M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 22v-3a8 8 0 0 1 16 0v3Z',bookmark:'M6 3h12v18l-6-4-6 4Z'};
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.file}"/></svg>`;
  };
  const button=(text,action,extra='',cls='')=>`<button type="button" class="${cls}" data-mca-action="${action}" ${extra}>${text}</button>`;
  const time=value=>new Date(value).toLocaleString('sv-SE',{timeZone:'Asia/Shanghai'});
  const field=(label,value)=>`<div class="mca-field"><dt>${e(label)}</dt><dd>${e(value||'—')}</dd></div>`;
  const decisionLabel=result=>({'通过':'通过','不通过':'驳回','转人工复核':'复核'}[root.ERPAIReview.aggregate(result)]);
  api.create=function({host,onHome,toast}){
    const records=createRecords(root.ContractApprovalDemo.createRecords()),results=new Map(),drafts=new Map();
    const state={page:'office',tab:'pending',query:'',id:null,section:'form',listScroll:0,detailScroll:0};
    let pendingFeedback=null,feedbackError='';
    function current(){return records.find(record=>record.id===state.id);}
    function resultFor(record){
      if(!results.has(record.id)){
        const result=root.ContractReviewDemo.createResult(record);
        result.reviewed_at=new Date(new Date(record.created.replace(' ','T')+'+08:00').getTime()+10*60000).toISOString();
        results.set(record.id,result);
      }
      return results.get(record.id);
    }
    function header(title,back='back',search=false){
      const now=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date());
      return `<header class="mca-header"><div class="mca-status" aria-hidden="true"><b>${now} ◢</b><span>▮▮▮  5G  ▰</span></div><div class="mca-nav">${back?button(icon('back'),back,'aria-label="返回"','mca-back'):'<span></span>'}${search?`<label class="mca-search"><span aria-hidden="true">⌕</span><input type="search" id="mca-search" aria-label="搜索审批单据" placeholder="搜索合同、编号或申请人" value="${e(state.query)}" enterkeyhint="search"></label>`:`<h1>${e(title)}</h1>`}${search?button('取消','clear-query','','mca-cancel'):'<span></span>'}</div></header>`;
    }
    function office(){
      const links=['查询服务人员','课表查询','开班计划','开班预告','商旅预订','打卡'];
      return `${header('办公','')}<div class="mca-office-actions">${button(icon('file')+'<span>新申请</span>','unavailable')}${button(icon('approve')+'<span>我审批</span>','list')}${button(icon('submit')+'<span>已提交</span>','unavailable')}</div><div class="mca-office-links">${links.map((label,index)=>button(`<i class="mca-app-icon mca-app-${index}">${icon(index===5?'person':'file')}</i><span>${label}</span><b aria-hidden="true">›</b>`,'unavailable')).join('')}</div><nav class="mobile-home-bottom" aria-label="移动端主导航">${button(icon('home')+'<span>首页</span>','home')}${button(icon('file')+'<span>任务</span>','unavailable')}${button('<i aria-hidden="true">◷</i><span>消息</span>','unavailable')}${button(icon('office')+'<span>办公</span>','office','aria-current="page"','active')}${button(icon('person')+'<span>我的</span>','unavailable')}</nav>`;
    }
    function listCards(){
      const rows=filterRecords(records,state);
      return rows.length?rows.map(record=>`<article class="mca-record">${button(`<div class="mca-card-heading"><strong>${e(record.documentType)}</strong><span class="mca-state">${e(record.status)}</span><time>${e(record.created.slice(0,10).replaceAll('-','/'))}</time></div><div class="mca-card-body"><p>${e(record.title)}</p><div>申请人：${e(record.person)}${record.employeeNo?'（'+e(record.employeeNo)+'）':''}</div><div>申请部门：${e(record.department)}</div><div>单据编号：${e(record.number)}</div><div>${record.contractKind==='project'?'合同编号：'+e(record.form.contractNumber):'订单编号：'+e(record.form.orderNumber)}</div><div>合同金额：${e(record.form.amount)}</div></div>`,'detail',`data-id="${e(record.id)}" aria-label="查看${e(record.title)}"`,'mca-card-open')}<span class="mca-example">示例数据</span></article>`).join(''):'<p class="mca-empty" role="status">暂无符合条件的审批单据</p>';
    }
    function list(){
      return `${header('我审批','back',true)}<div class="mca-tabs" role="tablist" aria-label="我的审批列表">${[['pending','待审批'],['done','已审批']].map(([value,label])=>button(label,'list-tab',`data-value="${value}" role="tab" aria-selected="${state.tab===value}"`)).join('')}</div><div id="mca-list" aria-live="polite">${listCards()}</div>`;
    }
    function linkedOrder(record){
      const order=record.form.linkedOrder,money=value=>value==null||value===''?'—':Number.isFinite(Number(value))?Number(value).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
      return '<h2>关联订单信息</h2>'+(order?.number?[['订单号',order.number],['产品名称',order.product],['下单时间',order.created],['订单总额（元）',money(order.total)],['销售额（元）',money(order.sales)],['订单状态',order.status]].map(([label,value])=>field(label,value)).join(''):'<p class="mca-empty">未关联订单</p>');
    }
    function form(record){
      const f=record.form,project=record.contractKind==='project';
      return `<dl class="mca-form">${field('标题',record.title)}${field('申请人',record.person)}${field('申请部门',record.department)}${field('单据编号',record.number)}${field('申请时间',record.created)}${field('合同金额',f.amount)}${project?field('合同编号',f.contractNumber)+field('合同名称',f.contractName)+field('申请事由',record.reason):field('订单编号',f.orderNumber)+'<h2>订单信息</h2>'+field('客户编号',f.customerNumber)+field('客户姓名',f.customerName)+field('报读产品',f.product)+field('订单创建时间',f.orderCreated)+field('合计报读人数',f.students)+field('订单总额（元）',f.orderTotal)}${field('甲方',f.partyA)}${field('乙方',f.partyB)}${project?field('服务类别',f.service)+field('交付开始时间',f.deliveryStart)+field('交付结束时间',f.deliveryEnd)+field('客户经理',f.customerManager)+field('签订日期',f.signed)+field('是否分期',f.installment):''}${field('备注',f.remark)}${project?linkedOrder(record):''}<h2>合同文件</h2><div class="mca-file"><span>${e(f.fileName)}</span>${button('查看','file')}</div></dl>`;
    }
    function history(record){
      const result=resultFor(record),decision=decisionLabel(result),tone=decision==='通过'?'pass':decision==='驳回'?'fail':'manual';
      return `<ol class="mca-timeline"><li><i class="mca-dot pass" aria-hidden="true">↑</i><div><h2>${e(record.person)} <span>提交申请</span></h2><time>${e(record.created)}</time></div></li><li class="mca-ai-entry"><i class="mca-dot ai" aria-hidden="true">AI</i><div><h2>AI审单助手（B011111）</h2><p class="mca-ai-state">审单完成 <small>示例结果</small></p><div class="mca-opinion"><div><strong>审批意见</strong><span class="mca-suggestion ${tone}">AI建议：${decision}</span>${button('查看详情','review','','mca-review-trigger')}</div><p>${e(result.summary)}</p></div><time>${time(result.reviewed_at)}</time></div></li>${record.mobileTab==='done'?`<li><i class="mca-dot ${record.humanDecision==='驳回'?'fail':record.humanDecision==='转审'?'waiting':'pass'}" aria-hidden="true">${record.humanDecision==='驳回'?'×':record.humanDecision==='转审'?'→':'✓'}</i><div><h2>吴极客 <span>${e(record.humanDecision||'同意')}</span></h2><p>${e(record.humanReason||'同意')}</p><time>${e(record.completedAt)}</time></div></li>`:`<li><i class="mca-dot waiting" aria-hidden="true">•••</i><div><h2>${e(record.approver)} <span>审批中</span></h2></div></li>`}</ol>`;
    }
    function detail(){
      const record=current();if(!record)return '<p class="mca-empty">单据不存在</p>';
      const title=(record.contractKind==='project'?'项目合同录入申请详情':'培训合同上传申请单详情')+(record.mobileTab==='done'?'（已审批）':'');
      return `${header(title)}<div class="mca-tabs" role="tablist" aria-label="合同审批详情分类">${[['form','单据详情'],['history','审批记录']].map(([value,label])=>button(label,'section',`role="tab" data-value="${value}" aria-selected="${state.section===value}"`)).join('')}</div>${state.section==='form'?form(record):history(record)}${record.mobileTab==='pending'?`<footer class="mca-actionbar">${button('驳回','reject')}${button('同意','approve','','primary')}${button('更多','more')}</footer>`:''}<dialog class="mca-dialog" id="mca-action-dialog" aria-labelledby="mca-dialog-title"></dialog>`;
    }
    function savedFeedback(record){
      try{const saved=JSON.parse(root.localStorage.getItem(root.ERPAIReview.feedbackKey(resultFor(record))));return root.ERPAIReview.normalizeFeedback(saved)?saved:null;}catch{return null;}
    }
    function draftFor(record){
      if(!drafts.has(record.id))drafts.set(record.id,{accuracy:'',reason:''});
      return drafts.get(record.id);
    }
    function feedbackContent(){
      const record=current(),saved=savedFeedback(record),draft=draftFor(record);
      return `<h2>审批结果是否准确？</h2>${saved?`<div class="mca-feedback-saved"><strong>${saved.accuracy==='accurate'?'准确':'不准确'}</strong><span>已提交，不可修改</span></div>${saved.reason?`<p class="mca-feedback-reason">${e(saved.reason)}</p>`:''}`:`<form id="mca-feedback-form"><div class="mca-feedback-options">${[['accurate','准确'],['inaccurate','不准确']].map(([value,label])=>`<label><input type="radio" name="accuracy" value="${value}" required ${draft.accuracy===value?'checked':''}>${label}</label>`).join('')}</div><button type="submit" class="primary">提交反馈</button>${draft.accuracy==='inaccurate'?`<label class="mca-reason-label" for="mca-feedback-reason">不准确原因 <span>*</span></label><textarea id="mca-feedback-reason" name="reason" rows="2" maxlength="1000" required placeholder="请说明哪项结果不准确及原因">${e(draft.reason)}</textarea>`:''}${feedbackError?`<p role="alert">${e(feedbackError)}</p>`:''}</form>`}`;
    }
    function reviewPage(){
      const record=current(),result=resultFor(record),checks=root.ERPAIReview.selectChecks(result),decision=root.ERPAIReview.aggregate(result),tone=decision==='通过'?'pass':decision==='不通过'?'fail':'manual';
      const label=status=>status==='转人工复核'?'需复核':status;
      return `${header('AI审单详情')}<div class="mca-review-scroll" tabindex="-1"><div class="mca-review-context">${e(record.title)}</div><section class="mca-review-overall"><div><h2>总体结论</h2><span class="mca-suggestion ${tone}">${label(decision)}</span></div><p>${e(result.summary)}</p><div class="mca-review-counts">${[['不通过','不通过'],['转人工复核','需复核'],['通过','通过']].map(([value,name])=>`<span>${name} <b>${checks.filter(check=>check.status===value).length}</b></span>`).join('')}</div></section>${result.issues?.length?`<p class="mca-review-notice">待核实：${e(result.issues.join('；'))}</p>`:''}<section aria-label="核验明细"><div class="mca-check-heading"><h2>核验明细</h2><span>共 ${checks.length} 项</span></div><ul class="mca-checks">${checks.map(check=>`<li><div><h3>${e(check.item)}</h3><span class="mca-suggestion ${check.status==='通过'?'pass':check.status==='不通过'?'fail':'manual'}">${e(label(check.status))}</span></div><p>${e(check.reason)}</p>${check.system_value!=null?`<p class="mca-check-value"><span>系统值</span>${e(check.system_value)}</p>`:''}${check.reference_value!=null?`<p class="mca-check-value"><span>对照值</span>${e(check.reference_value)}</p>`:''}</li>`).join('')}</ul></section></div><footer class="mca-feedback" aria-label="审批结果准确性反馈">${feedbackContent()}</footer><dialog class="mca-dialog mca-feedback-confirm" id="mca-feedback-dialog" aria-labelledby="mca-feedback-title"></dialog>`;
    }
    function render(){return `<section class="mca ${state.page==='review'?'mca-review-page':''} ${state.page==='detail'&&current()?.mobileTab==='pending'?'mca-has-actions':''} ${state.page==='office'?'mca-office':''}" aria-label="移动合同审批">${state.page==='office'?office():state.page==='list'?list():state.page==='review'?reviewPage():detail()}</section>`;}
    function draw(scroll=0){host.innerHTML=render();root.scrollTo(0,scroll);}
    function returnFromReview(){state.page='detail';state.section='history';pendingFeedback=null;draw(state.detailScroll);host.querySelector('.mca-review-trigger')?.focus({preventScroll:true});}
    root.addEventListener('popstate',event=>{
      if(state.page==='detail'&&event.state?.mcaReview===state.id){state.page='review';draw();}
      else if(state.page==='review')returnFromReview();
    });
    function paintFeedback(){host.querySelector('.mca-feedback').innerHTML=feedbackContent();}
    function cancelFeedback(){host.querySelector('#mca-feedback-dialog').close();pendingFeedback=null;host.querySelector('#mca-feedback-form [type="submit"]')?.focus();}
    function requestFeedback(){
      if(savedFeedback(current())||pendingFeedback)return;
      const value=root.ERPAIReview.normalizeFeedback(draftFor(current()));
      if(!value){const reason=host.querySelector('#mca-feedback-reason');reason?.setCustomValidity('请填写不准确的具体原因');reason?.reportValidity();return;}
      pendingFeedback=value;
      const dialog=host.querySelector('#mca-feedback-dialog');
      dialog.innerHTML=`<h2 id="mca-feedback-title">确认提交反馈</h2><p>提交后不可修改，请确认以下内容。</p><div class="mca-confirm-content"><strong>${value.accuracy==='accurate'?'准确':'不准确'}</strong>${value.reason?`<p>${e(value.reason)}</p>`:''}</div><div class="mca-confirm-buttons">${button('返回修改','cancel-feedback')}${button('确认提交','confirm-feedback','','primary')}</div>`;
      dialog.showModal();host.querySelector('[data-mca-action="cancel-feedback"]').focus();
    }
    function saveFeedback(){
      if(!pendingFeedback)return;
      const result=resultFor(current()),value=root.ERPAIReview.normalizeFeedback(pendingFeedback);if(!value)return;
      try{
        if(!savedFeedback(current()))root.localStorage.setItem(root.ERPAIReview.feedbackKey(result),JSON.stringify({...value,document_id:result.document_id,revision:result.revision,rule_version:result.rule_version,skill_version:result.skill_version,reviewed_at:result.reviewed_at,decision:root.ERPAIReview.aggregate(result),saved_at:new Date().toISOString()}));
        host.querySelector('#mca-feedback-dialog').close();pendingFeedback=null;feedbackError='';paintFeedback();
      }catch{host.querySelector('#mca-feedback-dialog').close();pendingFeedback=null;feedbackError='提交失败，请重试';paintFeedback();}
    }
    function actionDialog(action){
      const dialog=host.querySelector('#mca-action-dialog');
      if(action==='more'){
        dialog.innerHTML=`<h2 id="mca-dialog-title">更多操作</h2>${button('转审','transfer','','mca-transfer')}${button('取消','cancel-action')}`;dialog.showModal();return;
      }
      const label={approve:'同意',reject:'驳回',transfer:'转审'}[action];
      dialog.innerHTML=`<form id="mca-confirm-action" data-kind="${action}"><h2 id="mca-dialog-title">确认${label}</h2><p>本次操作仅用于演示。</p>${action==='transfer'?'<label>转审人<select name="assignee" required><option value="">请选择审批人</option><option>吴极客（B04141）</option><option>超级管理员（B00000）</option></select></label>':''}<label>审批意见${action==='reject'?'（必填）':''}<textarea name="reason" maxlength="500" rows="3" ${action==='reject'?'required':''} placeholder="请输入审批意见"></textarea></label><div>${button('取消','cancel-action')}<button type="submit" class="primary">确认${label}</button></div></form>`;
      if(!dialog.open)dialog.showModal();
    }
    host.addEventListener('click',event=>{
      const target=event.target.closest('[data-mca-action]');if(!target)return;event.preventDefault();
      const action=target.dataset.mcaAction;
      if(action==='home'){onHome();return;}
      if(action==='unavailable'){toast('此入口暂无演示内容');return;}
      if(action==='office'){state.page='office';draw();}
      if(action==='list'){state.page='list';draw();}
      if(action==='clear-query'){state.query='';const input=host.querySelector('#mca-search');input.value='';host.querySelector('#mca-list').innerHTML=listCards();}
      if(action==='list-tab'){state.tab=target.dataset.value;draw();}
      if(action==='detail'){state.listScroll=root.scrollY;state.id=target.dataset.id;state.section='form';state.page='detail';draw();}
      if(action==='back'){
        if(state.page==='review'){if(root.history.state?.mcaReview===state.id)root.history.back();else returnFromReview();return;}
        if(state.page==='detail'){state.page='list';draw(state.listScroll);}else{state.page='office';draw();}
      }
      if(action==='section'){state.section=target.dataset.value;draw();}
      if(action==='review'){state.detailScroll=root.scrollY;state.page='review';feedbackError='';root.history.pushState({...root.history.state,mcaReview:state.id},'', '#mobile-ai-review');draw();host.querySelector('.mca-back')?.focus({preventScroll:true});}
      if(action==='cancel-feedback')cancelFeedback();
      if(action==='confirm-feedback')saveFeedback();
      if(action==='file')toast('示例合同附件，用于展示审批页面');
      if(['approve','reject','more','transfer'].includes(action))actionDialog(action);
      if(action==='cancel-action')host.querySelector('#mca-action-dialog').close();
    });
    host.addEventListener('input',event=>{
      if(event.target.id==='mca-search'){state.query=event.target.value;host.querySelector('#mca-list').innerHTML=listCards();}
      if(event.target.id==='mca-feedback-reason'){draftFor(current()).reason=event.target.value;event.target.setCustomValidity('');}
      if(event.target.name==='reason')event.target.setCustomValidity('');
    });
    host.addEventListener('change',event=>{
      if(event.target.name==='accuracy'&&state.page==='review'&&!savedFeedback(current())&&!pendingFeedback){draftFor(current()).accuracy=event.target.value;feedbackError='';paintFeedback();host.querySelector(event.target.value==='inaccurate'?'#mca-feedback-reason':'input[value=accurate]')?.focus();}
    });
    host.addEventListener('cancel',event=>{if(event.target.id==='mca-feedback-dialog'){event.preventDefault();cancelFeedback();}},true);
    host.addEventListener('submit',event=>{
      if(event.target.id==='mca-feedback-form'){event.preventDefault();requestFeedback();return;}
      if(event.target.id!=='mca-confirm-action')return;event.preventDefault();
      const form=event.target,reason=form.elements.reason.value.trim();
      if(form.dataset.kind==='reject'&&!reason){form.elements.reason.setCustomValidity('请输入驳回原因');form.reportValidity();return;}
      const record=current(),label={approve:'同意',reject:'驳回',transfer:'转审'}[form.dataset.kind];
      Object.assign(record,{mobileTab:'done',status:form.dataset.kind==='reject'?'已驳回':form.dataset.kind==='transfer'?'审批中':'已完成',humanDecision:label,humanReason:reason||(form.dataset.kind==='transfer'?'转审给'+form.elements.assignee.value:label),completedAt:time(new Date())});
      host.querySelector('#mca-action-dialog').close();state.tab='done';draw();toast('已'+label+'（演示）');
    });
    host.addEventListener('click',event=>{if(event.target.id==='mca-action-dialog')event.target.close();});
    return {render};
  };
})(typeof window==='undefined'?globalThis:window);
