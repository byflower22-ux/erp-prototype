(function(){
  'use strict';
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const baseFields=['操作','单据编号','合同编号','标题','申请人','部门','甲方','乙方','合同类型','合同金额','AI审单状态','AI审批建议','AI反馈结果','不准确原因'];
  const timeFields=['审单完成时间','反馈提交时间','规则版本'];
  const tag=(text,tone)=>`<span class="tag ${tone}">${esc(text)}</span>`;
  const conclusion=value=>tag(value==='转人工复核'?'需复核':value,value==='通过'?'pass':value==='不通过'?'reject':'review');
  const suggestion=value=>tag({'通过':'建议通过','不通过':'建议驳回','转人工复核':'建议复核'}[value],value==='通过'?'pass':value==='不通过'?'reject':'review');
  const formatTime=value=>value?`<time>${esc(new Date(value).toLocaleString('sv-SE',{timeZone:'Asia/Shanghai'}))}</time>`:'—';
  const form=document.getElementById('contract-query');
  let filters={},activeReport='payment',opened=true,renderedRecords=null;
  function rows(){return ContractAuditRecords.buildRecords({records:ContractApprovalDemo.createRecords(),createResult:ContractReviewDemo.createResult,review:ERPAIReview,read:key=>localStorage.getItem(key)});}
  const pickerDialog=document.getElementById('contract-picker-dialog'),pickerSearch=document.getElementById('contract-picker-search'),pickerTree=document.getElementById('contract-picker-tree');
  let pickerTrigger=null,pickerField='';
  function openPicker(trigger){
    closeHeaderMenus();pickerTrigger=trigger;pickerField=trigger.dataset.picker;
    const department=pickerField==='department',selected=form.elements[pickerField].value;
    document.getElementById('contract-picker-title').textContent=department?'选择部门':'选择人员';
    pickerSearch.value='';pickerSearch.placeholder=department?'请输入部门关键字':'输入姓名、工号或部门进行过滤';pickerSearch.setAttribute('aria-label',department?'搜索部门':'搜索人员');
    pickerTree.setAttribute('aria-label',department?'部门树':'部门人员');
    const people=[...new Map(rows().map(row=>[row.applicantId,row])).values()];
    function draw(){
      const query=pickerSearch.value.trim().toLocaleLowerCase(),root={children:new Map(),people:[]};
      const visible=department?people:people.filter(person=>[person.applicant,person.employeeNo,person.department].join(' ').toLocaleLowerCase().includes(query));
      visible.forEach(person=>{
        let node=root;
        person.department.split('/').forEach(name=>{const path=node.path?node.path+'/'+name:name;if(!node.children.has(name))node.children.set(name,{name,path,children:new Map(),people:[]});node=node.children.get(name);});
        node.people.push(person);
      });
      const choice=(value,label)=>`<button type="button" class="contract-picker-node ${selected===value?'selected':''}" aria-pressed="${selected===value}" data-picker-value="${esc(value)}" title="${esc(label)}">${esc(label)}</button>`;
      const matches=node=>!department||node.path.toLocaleLowerCase().includes(query)||[...node.children.values()].some(matches);
      const render=node=>[...node.children.values()].filter(matches).map(child=>{
        const label=department?choice(child.path,child.name):esc(child.name);
        return !department||child.children.size?`<details open><summary>${label}</summary><div>${render(child)}</div></details>`:`<div class="contract-picker-leaf">${label}</div>`;
      }).join('')+(!department?node.people.map(person=>choice(person.applicantId,person.applicant+(person.employeeNo?'（'+person.employeeNo+'）':''))).join(''):'');
      const content=render(root);
      pickerTree.innerHTML=choice('',department?'全部部门':'全部人员')+(content||'<div class="contract-picker-empty">暂无匹配'+(department?'部门':'人员')+'</div>');
    }
    pickerSearch.oninput=draw;draw();pickerDialog.showModal();pickerSearch.focus();
  }
  form.querySelectorAll('[data-picker]').forEach(trigger=>trigger.addEventListener('click',()=>openPicker(trigger)));
  pickerTree.addEventListener('click',event=>{
    const button=event.target.closest('[data-picker-value]');if(!button)return;event.preventDefault();
    const value=button.dataset.pickerValue;form.elements[pickerField].value=value;
    const label=pickerField==='department'?value||'全部部门':button.textContent;
    pickerTrigger.querySelector('span').textContent=label;pickerTrigger.title=label;pickerDialog.close();
  });
  pickerDialog.addEventListener('click',event=>{if(event.target.closest('[data-close-contract-picker]')||event.target===pickerDialog)pickerDialog.close();});
  pickerDialog.addEventListener('close',()=>{pickerTrigger?.focus({preventScroll:true});pickerTrigger=null;});
  document.getElementById('contract-report-head').innerHTML=`<tr>${[...baseFields,...timeFields].map(label=>`<th>${label}</th>`).join('')}</tr>`;
  const headerOptions={
    '合同类型':{key:'type',options:[['project','项目类合同'],['training','非项目类合同']]},
    'AI审批建议':{key:'decision',options:[['通过','建议通过'],['不通过','建议驳回'],['转人工复核','建议复核']]},
    'AI反馈结果':{key:'feedback',options:[['判断准确','判断准确'],['判断不准确','判断不准确'],['未反馈','未反馈']]}
  };
  const headerMenus=[];
  function closeHeaderMenus(){headerMenus.forEach(({menu,trigger})=>{menu.hidden=true;trigger.setAttribute('aria-expanded','false');});}
  Object.entries(headerOptions).forEach(([label,{key,options}])=>{
    const cell=[...document.querySelectorAll('#contract-report-head th')].find(th=>th.textContent===label);
    cell.classList.add('has-header-filter');cell.textContent='';
    const trigger=document.createElement('button');trigger.type='button';trigger.className='header-filter-trigger';trigger.textContent=label;trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls','contract-header-'+key);
    const menu=document.createElement('div');menu.id='contract-header-'+key;menu.className='header-filter-menu contract-header-menu';menu.hidden=true;menu.setAttribute('role','group');menu.setAttribute('aria-label',label+'筛选');
    menu.innerHTML=options.map(([value,name])=>`<label class="header-filter-option"><input type="checkbox" value="${esc(value)}">${esc(name)}</label>`).join('')+'<div class="header-filter-actions"><button type="button" data-filter-clear>清空</button><button type="button" data-filter-done>完成</button></div>';
    menu.addEventListener('change',()=>{filters[key]=[...menu.querySelectorAll('input:checked')].map(input=>input.value);trigger.classList.toggle('active',filters[key].length>0);renderRecords();});
    menu.addEventListener('click',event=>{if(event.target.closest('[data-filter-clear]')){filters[key]=[];menu.querySelectorAll('input').forEach(input=>input.checked=false);trigger.classList.remove('active');renderRecords();}if(event.target.closest('[data-filter-done]')){closeHeaderMenus();trigger.focus();}});
    trigger.addEventListener('click',()=>{const wasOpen=!menu.hidden;closeHeaderMenus();if(wasOpen)return;const box=trigger.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(box.left,innerWidth-190))+'px';menu.style.top=box.bottom+5+'px';menu.style.maxHeight=Math.max(90,innerHeight-box.bottom-14)+'px';menu.hidden=false;trigger.setAttribute('aria-expanded','true');});
    cell.append(trigger);document.body.append(menu);headerMenus.push({menu,trigger});
  });
  document.addEventListener('click',event=>{if(!event.target.closest('.contract-header-menu,.header-filter-trigger'))closeHeaderMenus();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'){const active=headerMenus.find(({menu})=>!menu.hidden);if(active){closeHeaderMenus();active.trigger.focus();}}});
  window.addEventListener('resize',closeHeaderMenus);document.querySelector('#contract-records .table-wrap').addEventListener('scroll',closeHeaderMenus);
  function renderRecords(){
    const records=ContractAuditRecords.filterRecords(rows(),filters);
    const markup=records.map(row=>{
      const documentUrl='../../预算管理/预算优化/prototype/index.html?document='+encodeURIComponent(row.id)+'#approval';
      const values=[`<button type="button" class="btn contract-detail-button" data-contract-detail="${esc(row.id)}">审批详情</button>`,`<a class="code contract-document-link" href="${esc(documentUrl)}" target="_blank" rel="noopener" data-contract-document="${esc(row.id)}" aria-label="查看单据${esc(row.documentNumber)}审批详情">${esc(row.documentNumber)}</a>`,`<span class="code">${esc(row.number)}</span>`,`<div class="contract-title">${esc(row.title)}</div>`,esc(row.applicant),esc(row.department),`<div class="contract-party">${esc(row.partyA)}</div>`,`<div class="contract-party">${esc(row.partyB)}</div>`,esc(row.typeLabel),`<span class="money">¥ ${Number(row.amount).toLocaleString('zh-CN',{minimumFractionDigits:2})}</span>`,tag('已完成','pass'),suggestion(row.decision),tag(row.feedbackLabel,row.feedbackLabel==='判断准确'?'pass':row.feedbackLabel==='判断不准确'?'reject':'wait'),`<div class="contract-feedback-reason">${esc(row.feedbackReason||'—')}</div>`,formatTime(row.reviewedAt),formatTime(row.feedbackAt),esc(row.result.rule_version)];
      return `<tr data-contract-id="${esc(row.id)}">${values.map(value=>`<td>${value}</td>`).join('')}</tr>`;
    }).join('');
    // Focusing this iframe must not replace the link receiving the first click.
    if(markup!==renderedRecords){document.getElementById('contract-report-rows').innerHTML=markup;renderedRecords=markup;}
    document.getElementById('contract-record-count').textContent=`共 ${records.length} 条`;
    document.getElementById('contract-empty').classList.toggle('show',records.length===0);
  }
  const detailDialog=document.getElementById('contract-detail-dialog');let detailId=null;
  function openDetail(id){
    const row=rows().find(value=>value.id===id);if(!row)return;
    detailId=id;
    document.getElementById('contract-detail-content').innerHTML=`<div class="contract-detail-context"><strong>${esc(row.title)}</strong><span>单据编号：${esc(row.documentNumber)}</span><span>合同编号：${esc(row.number)}</span><span>合同类型：${esc(row.typeLabel)}</span></div><div class="contract-detail-summary">${suggestion(row.decision)}<span>${esc(row.result.summary)}</span></div><div class="table-wrap"><table class="contract-detail-table"><thead><tr><th>核验项</th><th>审批条件</th><th>审批结果</th></tr></thead><tbody>${ERPAIReview.selectChecks(row.result).map(check=>{
      const values=[check.system_value==null?'':`系统值：${check.system_value}`,check.reference_value==null?'':`对照值：${check.reference_value}`].filter(Boolean).join('；');
      return `<tr><th scope="row">${esc(check.item)}</th><td>${esc(check.criterion)}</td><td>${conclusion(check.status)}<p>${esc(check.reason)}</p>${values?`<span class="detail-values">${esc(values)}</span>`:''}</td></tr>`;
    }).join('')}</tbody></table></div>`;
    detailDialog.showModal();
  }
  document.getElementById('contract-report-rows').addEventListener('click',event=>{
    const link=event.target.closest('[data-contract-document]');
    if(link&&ERPClient.hosted&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();parent.postMessage({protocol:'erp-workspace-v1',type:'open-contract',documentId:link.dataset.contractDocument},location.origin);return;}
    const button=event.target.closest('[data-contract-detail]');if(button)openDetail(button.dataset.contractDetail);
  });
  detailDialog.addEventListener('click',event=>{if(event.target.closest('[data-close-contract-detail]')||event.target===detailDialog)detailDialog.close();});
  detailDialog.addEventListener('close',()=>{document.querySelector(`[data-contract-detail="${detailId}"]`)?.focus({preventScroll:true});detailId=null;});
  function show(report){
    closeHeaderMenus();
    if(pickerDialog.open)pickerDialog.close();
    if(detailDialog.open)detailDialog.close();
    activeReport=report==='contract'?'contract':'payment';
    document.querySelectorAll('[data-report]').forEach(button=>{const selected=button.dataset.report===activeReport;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;});
    document.getElementById('payment-records').hidden=!opened||activeReport!=='payment';document.getElementById('contract-records').hidden=!opened||activeReport!=='contract';
    if(activeReport==='contract')renderRecords();
    ERPClient.publish();
  }
  form.addEventListener('submit',event=>{event.preventDefault();const start=form.elements.start,end=form.elements.end;end.setCustomValidity(start.value&&end.value&&start.value>end.value?'结束日期不能早于开始日期':'');if(!form.reportValidity())return;filters={...filters,...Object.fromEntries(new FormData(form))};renderRecords();});
  form.addEventListener('input',()=>form.elements.end.setCustomValidity(''));
  form.addEventListener('reset',()=>{filters={};form.elements.end.setCustomValidity('');form.querySelectorAll('[data-picker]').forEach(trigger=>{form.elements[trigger.dataset.picker].value='';const label=trigger.dataset.picker==='department'?'全部部门':'全部人员';trigger.querySelector('span').textContent=label;trigger.title=label;});headerMenus.forEach(({menu,trigger})=>{menu.querySelectorAll('input').forEach(input=>input.checked=false);trigger.classList.remove('active');});closeHeaderMenus();renderRecords();});
  document.querySelector('.audit-tabs').addEventListener('click',event=>{const button=event.target.closest('[data-report]');if(button)show(button.dataset.report);});
  document.querySelector('.audit-tabs').addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();show(event.key==='Home'?'payment':event.key==='End'?'contract':activeReport==='payment'?'contract':'payment');document.querySelector('[data-report][aria-selected=true]').focus();});
  window.addEventListener('storage',event=>{if(event.key===null||event.key.startsWith('erp-ai-feedback-v1:')){if(activeReport==='contract')renderRecords();}});
  window.addEventListener('focus',()=>{if(activeReport==='contract')renderRecords();});
  ERPClient.connect({snapshot:()=>({active:opened?'records':null,tabs:opened?[{key:'records',label:'AI审单记录',nav:'records'}]:[]}),navigate(page){if(page!=='records')return;opened=true;show(activeReport);},activate(key){if(key==='records'){opened=true;show(activeReport);}},close(key){if(key==='records'){opened=false;show(activeReport);}}});
  renderRecords();
})();
