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
  const api={aggregate,statusOf,selectChecks};
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.ERPAIReview=api;
  if(!root.customElements||!root.HTMLElement)return;
  const inlineCSS=/* AI_REVIEW_STYLES */ null;
  const styleURL=inlineCSS?'':new URL('ai-review.css',document.currentScript?.src||document.baseURI).href;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const tone=status=>({'通过':'pass','不通过':'fail','转人工复核':'manual'}[status]||'neutral');
  const statusLabels={idle:'未审单',running:'审单中',failed:'审单失败',completed:'已完成',stale:'待重新审单'};
  class AIReview extends root.HTMLElement{
    constructor(){
      super();this.attachShadow({mode:'open'});
      this.handleEscape=event=>{if(event.key==='Escape'&&!event.defaultPrevented&&!this.options?.isEvidenceOpen?.()&&this.view?.open){event.preventDefault();this.setOpen(false);}};
      this.shadowRoot.addEventListener('click',event=>{
        const button=event.target.closest('button');if(!button)return;
        const action=button.dataset.action;
        if(action==='open')this.setOpen(true);
        if(action==='close')this.setOpen(false);
        if(action==='status'){this.view.status=button.dataset.status;this.paint();this.shadowRoot.querySelector(`[data-action="status"][data-status="${this.view.status}"]`)?.focus();}
        if(action==='evidence'){
          const check=this.result?.checks.find(c=>c.id===button.dataset.check);
          const evidence=check?.evidence?.[Number(button.dataset.evidence)];
          if(evidence)this.options.onEvidence?.({documentId:this.options.documentId,check,evidence});
        }
      });
      this.shadowRoot.addEventListener('change',event=>{
        if(event.target.id==='review-category'){this.view.category=event.target.value;this.paint();this.shadowRoot.querySelector('#review-category')?.focus();}
      });
    }
    connectedCallback(){document.addEventListener('keydown',this.handleEscape,true);}
    disconnectedCallback(){document.removeEventListener('keydown',this.handleEscape,true);}
    configure(options){
      this.options=options;this.result=options.result?.document_id===options.documentId?options.result:null;
      this.view=options.viewState||{};
      if(!this.view.status)this.view.status=activeChecks(this.result).some(c=>c.status!=='通过')?'attention':'all';
      if(!this.view.category)this.view.category='all';
      this.paint();
    }
    setOpen(open){this.view.open=open;this.paint();this.shadowRoot.querySelector(open?'[data-action="close"]':'[data-action="open"]')?.focus();}
    badge(status){return `<span class="badge ${tone(status)}">${esc(status)}</span>`;}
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
      return `<details class="check ${tone(check.status)}" ${check.status==='通过'?'':'open'}><summary><span class="check-indicator">${check.status==='通过'?'✓':check.status==='不通过'?'×':'!'}</span><span class="check-name">${esc(check.item)}<small>${esc(check.category)}</small></span>${this.badge(check.status)}<span class="chevron">⌄</span></summary><div class="check-body"><p class="reason">${esc(check.reason)}</p><dl class="comparison"><dt>系统值</dt><dd>${esc(check.system_value??'未提供')}</dd><dt>对照值</dt><dd>${esc(check.reference_value??'未提供')}</dd></dl><div class="rule"><strong>核验标准</strong><p>${esc(check.criterion)}</p><small>${esc(check.id)}${check.rule_locator?' · '+esc(check.rule_locator):''}</small></div>${check.action?`<p class="required-action"><strong>处理建议：</strong>${esc(check.action)}</p>`:''}${check.evidence?.length?`<div class="evidence"><strong>证据与出处</strong>${check.evidence.map((e,i)=>`<button type="button" data-action="evidence" data-check="${esc(check.id)}" data-evidence="${i}"><span>${esc(e.label)}</span><small>${esc(e.locator)}</small><span aria-hidden="true">↗</span></button>`).join('')}</div>`:''}</div></details>`;
    }
    panel(state,decision){
      const ready=['completed','stale'].includes(state),counts=this.counts();
      const categories=[...new Set((this.result?.checks||[]).map(c=>c.category))];
      const checks=selectChecks(this.result,this.view);
      const time=this.result?.reviewed_at?new Date(this.result.reviewed_at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):'—';
      return `<aside class="review-panel" aria-label="AI审单参考详情" tabindex="-1"><header class="panel-header"><div><span class="eyebrow">单据级核验</span><h2>AI审单参考${this.result?.demo?'<span class="demo-label">示例结果</span>':''}</h2></div><button class="icon-close" data-action="close" aria-label="关闭AI审单参考">×</button></header><div class="panel-scroll"><div class="document-context"><strong>${esc(this.options.title)}</strong><span>单据号：${esc(this.options.documentNumber||this.options.documentId)}</span></div><section class="overall ${state==='stale'?'stale':tone(decision)}" aria-label="整体核验结论"><div><strong>${state==='stale'?'上次结论':ready?'整体结论':statusLabels[state]}</strong>${ready?this.badge(decision):''}</div><p>${esc(this.lead(state))}</p>${state==='stale'?'<span class="stale-notice">资料已更新 · 本次尚无有效结果</span>':''}${ready?`<div class="counts"><span>核验 <b>${counts.total}</b> 项</span><span>通过 <b>${counts.passed}</b></span><span>不通过 <b>${counts.failed}</b></span><span>需复核 <b>${counts.manual}</b></span></div>`:''}</section>${ready?`<div class="scope-note">各审批人可按职责查看关注项；筛选仅影响明细，整体结论保持完整。</div>${this.result?.issues?.length?`<section class="limitations"><strong>审查范围说明</strong>${this.result.issues.map(issue=>`<p>${esc(issue)}</p>`).join('')}</section>`:''}<section class="check-list" aria-label="逐项核验结果"><div class="list-heading"><h3>逐项核验</h3><label>审核事项<select id="review-category" aria-label="筛选审核事项"><option value="all">全部事项</option>${categories.map(c=>`<option value="${esc(c)}" ${this.view.category===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label></div><div class="status-filters" role="group" aria-label="筛选核验结果">${[['attention','需关注',counts.failed+counts.manual],['all','全部',(this.result.checks||[]).length],['通过','通过',counts.passed],['不通过','不通过',counts.failed],['转人工复核','需人工复核',counts.manual]].map(([key,label,count])=>`<button type="button" data-action="status" data-status="${key}" aria-pressed="${this.view.status===key}">${label}<span>${count}</span></button>`).join('')}</div><p class="visible-count">当前展示 ${checks.length} 项${this.view.category==='all'?'':' · '+esc(this.view.category)}</p>${checks.length?checks.map(c=>this.checkCard(c)).join(''):'<div class="empty"><span>✓</span><strong>当前筛选下没有核验项</strong><p>可切换“全部”或选择其他审核事项查看。</p></div>'}</section>`:`<div class="empty"><span>${state==='running'?'⋯':'—'}</span><strong>${statusLabels[state]}</strong><p>${esc(this.lead(state))}</p></div>`}<section class="metadata"><h3>审单信息</h3><dl><dt>审单时间</dt><dd>${esc(time)}</dd><dt>审核资料版本</dt><dd>${esc(this.result?.revision||'—')}</dd><dt>当前资料版本</dt><dd>${esc(this.options.currentRevision||'—')}</dd><dt>规则版本</dt><dd>${esc(this.result?.rule_version||'—')}</dd><dt>技能版本</dt><dd>${esc(this.result?.skill_version||'—')}</dd></dl>${this.result?.demo?'<p class="demo-note">本页为演示结果。附件对照内容为合成示例，未读取真实合同文件。</p>':''}</section></div><footer class="panel-footer"><span>审单参考 · 由审批人结合原始资料判断</span><button type="button" data-action="close">收起</button></footer></aside>`;
    }
    paint(){
      if(!this.options)return;
      const state=statusOf(this.result,this.options.currentRevision,this.options.documentId),decision=aggregate(this.result),counts=this.counts(),ready=['completed','stale'].includes(state);
      const time=this.result?.reviewed_at?new Date(this.result.reviewed_at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):'';
      const inHistory=this.options.placement==='history';
      this.shadowRoot.innerHTML=`${inlineCSS?`<style>${inlineCSS}</style>`:`<link rel="stylesheet" href="${esc(styleURL)}">`}<section class="review-summary ${state==='stale'?'stale':ready?tone(decision):'neutral'}" aria-label="AI审单摘要"><span class="ai-mark" aria-hidden="true">AI</span><div class="summary-body"><div class="summary-title"><strong>${inHistory?'核验明细':'AI审单参考'}</strong>${state==='completed'?this.badge(decision):`<span class="badge ${state==='stale'?'manual':'neutral'}">${statusLabels[state]}</span>`}${this.result?.demo?'<span class="demo-label">示例结果</span>':''}${inHistory?'':`<span class="summary-lead">${esc(this.lead(state))}</span>`}</div><div class="summary-meta">${ready&&state!=='stale'?`<span>${counts.failed} 项不通过 · ${counts.manual} 项需复核</span>`:''}${time?`<span>审单时间 ${esc(time)}</span>`:''}<span>资料版本 ${esc(state==='stale'?this.options.currentRevision:this.result?.revision||this.options.currentRevision||'—')}</span></div></div><button type="button" class="view-result" data-action="open" aria-expanded="${!!this.view.open}">${state==='stale'?'查看上次结果':'查看详情'}<span aria-hidden="true"> ↗</span></button></section>${this.view.open?this.panel(state,decision):''}`;
    }
  }
  if(!root.customElements.get('erp-ai-review'))root.customElements.define('erp-ai-review',AIReview);
})(typeof window==='undefined'?globalThis:window);
