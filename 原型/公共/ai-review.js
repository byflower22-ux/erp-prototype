/* Document-level AI review presentation. No workflow-node or approval-action coupling. */
(function(root){
  'use strict';
  const activeChecks=result=>(result?.checks||[]).filter(c=>!['不适用','停用'].includes(c.status));
  function aggregate(result){
    const checks=activeChecks(result);
    if(checks.some(c=>c.status==='不通过'))return '不通过';
    if(result?.state!=='completed'||!checks.length||result.coverage_complete!==true||result.review_scope==='partial'||result.issues?.length||checks.some(c=>c.status!=='通过'))return '转人工复核';
    return '通过';
  }
  function statusOf(result,currentRevision,documentId){
    if(!result||result.document_id!==documentId)return 'idle';
    if(result.state==='completed'&&(!currentRevision||!result.revision||result.revision!==currentRevision))return 'stale';
    return ['idle','running','failed','completed'].includes(result.state)?result.state:'failed';
  }
  function selectChecks(result,{status='all',category='all'}={}){
    const rank={'不通过':0,'转人工复核':1,'通过':2,'不适用':3,'停用':4};
    return (result?.checks||[]).filter(c=>{
      const categoryMatch=category==='all'||c.category===category;
      const statusMatch=status==='all'||(status==='attention'?!['通过','不适用','停用'].includes(c.status):c.status===status);
      return categoryMatch&&statusMatch;
    }).slice().sort((a,b)=>(rank[a.status]??1)-(rank[b.status]??1));
  }
  function normalizeFeedback(value){
    if(!['accurate','inaccurate'].includes(value?.accuracy))return null;
    const reason=value.accuracy==='inaccurate'?String(value.reason||'').trim():'';
    return value.accuracy==='inaccurate'&&!reason?null:{accuracy:value.accuracy,reason};
  }
  function feedbackKey(result){
    const identity=JSON.stringify([result?.document_id,result?.revision,result?.rule_version,result?.skill_version,result?.checks,result?.summary,result?.issues,result?.coverage_complete,result?.review_scope]);
    return 'erp-ai-feedback-v1:'+encodeURIComponent(identity);
  }
  const api={aggregate,statusOf,selectChecks,normalizeFeedback,feedbackKey};
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.ERPAIReview=api;
  if(!root.customElements||!root.HTMLElement)return;
  const inlineCSS=/* AI_REVIEW_STYLES */ null;
  const scriptURL=new URL(document.currentScript?.src||document.baseURI);
  const styleURL=inlineCSS?'':new URL('ai-review.css'+scriptURL.search,scriptURL).href;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const tone=status=>({'通过':'pass','不通过':'fail','转人工复核':'manual'}[status]||'neutral');
  const statusLabels={idle:'未审单',running:'审单中',failed:'审单失败',completed:'已完成',stale:'待重新审单'};
  class AIReview extends root.HTMLElement{
    constructor(){
      super();this.attachShadow({mode:'open'});
      this.handleEscape=event=>{if(event.key==='Escape'&&!event.defaultPrevented&&!this.options?.isEvidenceOpen?.()&&this.view?.open){event.preventDefault();if(this.pendingFeedback)this.cancelFeedback();else this.setOpen(false);}};
      this.shadowRoot.addEventListener('click',event=>{
        if(event.target.matches('[data-dismiss-review]')){this.setOpen(false);return;}
        const button=event.target.closest('button');if(!button)return;
        const action=button.dataset.action;
        if(action==='open')this.setOpen(true);
        if(action==='close')this.setOpen(false);
        if(action==='cancel-feedback')this.cancelFeedback();
        if(action==='confirm-feedback')this.saveFeedback();
      });
      this.shadowRoot.addEventListener('change',event=>{
        if(event.target.name!=='accuracy'||this.feedback||this.pendingFeedback)return;
        this.feedbackDraft={accuracy:event.target.value,reason:this.feedbackDraft?.reason||''};
        this.feedbackError='';this.paintFeedback();
        this.shadowRoot.querySelector(event.target.value==='inaccurate'?'#feedback-reason':'input[value="accurate"]')?.focus();
      });
      this.shadowRoot.addEventListener('input',event=>{
        if(event.target.id==='feedback-reason'&&!this.feedback&&!this.pendingFeedback){this.feedbackDraft.reason=event.target.value;event.target.setCustomValidity('');}
      });
      this.shadowRoot.addEventListener('submit',event=>{
        if(event.target.id!=='review-feedback-form')return;
        event.preventDefault();this.requestFeedback();
      });
      this.shadowRoot.addEventListener('cancel',event=>{if(event.target.matches('.feedback-confirm')){event.preventDefault();this.cancelFeedback();}},true);
    }
    connectedCallback(){document.addEventListener('keydown',this.handleEscape,true);}
    disconnectedCallback(){document.removeEventListener('keydown',this.handleEscape,true);}
    configure(options){
      this.options=options;this.result=options.result?.document_id===options.documentId?options.result:null;
      this.view=options.viewState||{};
      const key=feedbackKey(this.result);
      if(this.feedbackStorageKey!==key){
        this.feedbackStorageKey=key;this.feedback=null;
        try{const saved=JSON.parse(root.localStorage.getItem(key));if(normalizeFeedback(saved))this.feedback=saved;}catch{}
        this.feedbackDraft=this.feedback?{...this.feedback}:{accuracy:'',reason:''};this.pendingFeedback=null;this.feedbackError='';
      }
      this.paint();
    }
    setOpen(open){this.view.open=open;this.paint();this.options.trigger?.setAttribute('aria-expanded',String(open));const target=open?this.shadowRoot.querySelector('[data-action="close"]'):this.options.trigger||this.shadowRoot.querySelector('[data-action="open"]');target?.focus();}
    badge(status){return `<span class="badge ${tone(status)}">${esc(status)}</span>`;}
    feedbackSection(){
      return `<section class="review-feedback" aria-label="审批结果准确性反馈"><h3>审批结果是否准确？</h3>${this.feedback?`<div class="feedback-saved"><span>${this.feedback.accuracy==='accurate'?'准确':'不准确'}</span><small role="status">已提交，不可修改</small></div>${this.feedback.reason?`<p class="feedback-reason">${esc(this.feedback.reason)}</p>`:''}`:`<form id="review-feedback-form"><div class="feedback-options">${[['accurate','准确'],['inaccurate','不准确']].map(([value,label])=>`<label><input type="radio" name="accuracy" value="${value}" required ${this.feedbackDraft?.accuracy===value?'checked':''}>${label}</label>`).join('')}</div>${this.feedbackDraft?.accuracy==='inaccurate'?`<label class="feedback-reason-label" for="feedback-reason">不准确原因 <span>*</span></label><textarea id="feedback-reason" name="reason" rows="2" required maxlength="1000" placeholder="请说明哪项结果不准确及原因">${esc(this.feedbackDraft.reason)}</textarea>`:''}<div class="feedback-actions"><button type="submit">提交反馈</button>${this.feedbackError?`<span role="alert">${esc(this.feedbackError)}</span>`:''}</div></form>`}${this.pendingFeedback?`<dialog class="feedback-confirm" aria-labelledby="feedback-confirm-title" aria-describedby="feedback-confirm-note"><h3 id="feedback-confirm-title">确认提交反馈</h3><p id="feedback-confirm-note">提交后不可修改，请确认以下内容。</p><div class="feedback-confirm-content"><dl><dt>审批结果</dt><dd>${this.pendingFeedback.accuracy==='accurate'?'准确':'不准确'}</dd>${this.pendingFeedback.reason?`<dt>不准确原因</dt><dd>${esc(this.pendingFeedback.reason)}</dd>`:''}</dl></div><div class="feedback-confirm-actions"><button type="button" data-action="cancel-feedback">返回修改</button><button type="button" data-action="confirm-feedback">确认提交</button></div></dialog>`:''}</section>`;
    }
    paintFeedback(){
      const section=this.shadowRoot.querySelector('.review-feedback');if(section)section.outerHTML=this.feedbackSection();
    }
    requestFeedback(){
      if(this.feedback||this.pendingFeedback||statusOf(this.result,this.options.currentRevision,this.options.documentId)!=='completed')return;
      const value=normalizeFeedback(this.feedbackDraft);
      if(!value){const reason=this.shadowRoot.querySelector('#feedback-reason');reason?.setCustomValidity('请填写不准确的具体原因');reason?.reportValidity();return;}
      this.pendingFeedback=value;this.feedbackError='';this.paintFeedback();
      this.shadowRoot.querySelector('.feedback-confirm')?.showModal();
      this.shadowRoot.querySelector('[data-action="cancel-feedback"]')?.focus();
    }
    cancelFeedback(){
      this.shadowRoot.querySelector('.feedback-confirm')?.close();this.pendingFeedback=null;this.paintFeedback();
      this.shadowRoot.querySelector('[type="submit"]')?.focus();
    }
    saveFeedback(){
      if(this.feedback||!this.pendingFeedback||statusOf(this.result,this.options.currentRevision,this.options.documentId)!=='completed')return;
      const value=normalizeFeedback(this.pendingFeedback);if(!value)return;
      const record={...value,document_id:this.result.document_id,revision:this.result.revision,rule_version:this.result.rule_version,skill_version:this.result.skill_version,reviewed_at:this.result.reviewed_at,decision:aggregate(this.result),saved_at:new Date().toISOString()};
      try{
        const existing=JSON.parse(root.localStorage.getItem(this.feedbackStorageKey));
        if(normalizeFeedback(existing))this.feedback=existing;
        else{root.localStorage.setItem(this.feedbackStorageKey,JSON.stringify(record));this.feedback=record;}
      }
      catch{this.pendingFeedback=null;this.feedbackError='提交失败，请重试';this.paintFeedback();return;}
      this.pendingFeedback=null;this.feedbackDraft={accuracy:this.feedback.accuracy,reason:this.feedback.reason};this.feedbackError='';this.paintFeedback();
    }
    counts(){
      const checks=activeChecks(this.result);
      return {passed:checks.filter(c=>c.status==='通过').length,failed:checks.filter(c=>c.status==='不通过').length,manual:checks.filter(c=>!['通过','不通过'].includes(c.status)).length,total:checks.length};
    }
    lead(state){
      if(state==='idle')return '本单据暂无AI审单结果，可继续按原流程审核。';
      if(state==='running')return '正在核验本单据的资料，完成后展示审单参考。';
      if(state==='failed')return this.result?.error||'本次审单未完成，请稍后重新获取结果。';
      if(state==='stale')return '当前资料已变化，上次结果待更新，请以最新资料核对。';
      return this.result?.summary||'请结合逐项核验与原始资料审核。';
    }
    checkCard(check){
      const hasValues=check.system_value!=null||check.reference_value!=null;
      const values=hasValues?`<span class="result-values">系统值：${esc(check.system_value??'未提供')}；对照值：${esc(check.reference_value??'未提供')}。</span>`:'';
      return `<tr class="check-row ${tone(check.status)}"><th scope="row">${esc(check.item)}</th><td>${this.badge(check.status)}<span class="result-reason">${esc(check.reason)}</span>${values}</td></tr>`;
    }
    panel(state,decision){
      const ready=['completed','stale'].includes(state),counts=this.counts();
      const checks=selectChecks(this.result);
      const findings=ready?`<section class="check-list" aria-label="逐项核验结果"><div class="list-heading"><h3>核验明细</h3><span class="visible-count">共 ${checks.length} 项</span></div>${checks.length?`<table class="check-table"><thead><tr><th scope="col">核验项</th><th scope="col">审批结果</th></tr></thead><tbody>${checks.map(c=>this.checkCard(c)).join('')}</tbody></table>`:'<div class="empty"><strong>暂无核验明细</strong></div>'}</section>`:'';
      return `<div class="review-backdrop" data-dismiss-review aria-hidden="true"></div><aside class="review-panel" aria-label="AI审单参考详情" tabindex="-1"><header class="panel-header"><div><h2>AI审单详情${this.result?.demo?'<span class="demo-label">示例结果</span>':''}</h2></div><button class="icon-close" data-action="close" aria-label="关闭AI审单参考">×</button></header><div class="panel-scroll"><div class="document-context"><strong>${esc(this.options.title)}</strong></div><section class="overall ${state==='stale'?'stale':ready?tone(decision):'neutral'}" aria-label="整体核验结论"><div><strong>${state==='stale'?'上次结论':ready?'总体结论':statusLabels[state]}</strong>${ready?this.badge(decision):''}</div><p>${esc(this.lead(state))}</p>${state==='stale'?'<span class="stale-notice">资料已变化，请重新审单；以下为上次结果。</span>':''}${ready?`<div class="counts"><span>不通过 <b>${counts.failed}</b></span><span>需复核 <b>${counts.manual}</b></span><span>已通过 <b>${counts.passed}</b></span></div>`:''}</section>${ready&&this.result?.issues?.length?`<div class="limitations"><strong>待核实：</strong>${this.result.issues.map(esc).join('；')}</div>`:''}${findings}</div>${state==='completed'?this.feedbackSection():''}</aside>`;
    }
    paint(){
      if(!this.options)return;
      const state=statusOf(this.result,this.options.currentRevision,this.options.documentId),decision=aggregate(this.result),counts=this.counts(),ready=['completed','stale'].includes(state);
      const time=this.result?.reviewed_at?new Date(this.result.reviewed_at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):'';
      const inHistory=this.options.placement==='history';
      this.shadowRoot.innerHTML=`${inlineCSS?`<style>${inlineCSS}</style>`:`<link rel="stylesheet" href="${esc(styleURL)}">`}${this.options.hideSummary?'':`<section class="review-summary ${state==='stale'?'stale':ready?tone(decision):'neutral'}" aria-label="AI审单摘要"><span class="ai-mark" aria-hidden="true">AI</span><div class="summary-body"><div class="summary-title"><strong>${inHistory?'核验明细':'AI审单参考'}</strong>${state==='completed'?this.badge(decision):`<span class="badge ${state==='stale'?'manual':'neutral'}">${statusLabels[state]}</span>`}${this.result?.demo?'<span class="demo-label">示例结果</span>':''}${inHistory?'':`<span class="summary-lead">${esc(this.lead(state))}</span>`}</div><div class="summary-meta">${ready&&state!=='stale'?`<span>${counts.failed} 项不通过 · ${counts.manual} 项需复核</span>`:''}${time?`<span>审单时间 ${esc(time)}</span>`:''}<span>资料版本 ${esc(state==='stale'?this.options.currentRevision:this.result?.revision||this.options.currentRevision||'—')}</span></div></div><button type="button" class="view-result" data-action="open" aria-expanded="${!!this.view.open}">${state==='stale'?'查看上次结果':'查看详情'}<span aria-hidden="true"> ↗</span></button></section>`}${this.view.open?this.panel(state,decision):''}`;
    }
  }
  if(!root.customElements.get('erp-ai-review'))root.customElements.define('erp-ai-review',AIReview);
})(typeof window==='undefined'?globalThis:window);
