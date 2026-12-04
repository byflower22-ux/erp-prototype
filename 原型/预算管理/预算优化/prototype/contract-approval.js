/* Contract forms inside the existing Office > Approval workflow. Demo data only. */
(function(global){
  'use strict';
  global.ContractApprovalDemo={createRecords(){const originals=[
    {id:'contract-training',contractKind:'training',documentType:'培训合同上传申请单',number:'20251216174521236342',title:'吴极客（B04141）的培训合同上传申请',person:'吴极客',employeeNo:'B04141',department:'博商深圳/博商科技/质量部',created:'2025-12-16 17:45:21',date:'2025-12-16 17:45:21',status:'待审批',statusTime:'2025-12-16 17:45:23',approver:'超级管理员(B00000)',mine:true,cc:false,tags:[],reason:'',history:[],form:{orderNumber:'BS2512161723548078',amount:'100',contractType:'--',customerNumber:'C2025083128078',customerName:'产品课程子订单销售额交付',orderCreated:'2025-12-16 17:23:18',product:'教务绩效-新测试产品(BSPD20250513001)',students:'1',orderTotal:'999.00',partyA:'青海键硕生物科技有限公司-B20250800002381',partyB:'深圳市博商管理科学研究院股份有限公司',remark:'',fileName:'25449165865000007998-电子发票.pdf'}},
    {id:'contract-project',contractKind:'project',documentType:'（项目合同）合同录入申请',number:'20250903104448032224',title:'项目合同申请单',person:'肖易成',employeeNo:'',department:'博商集团/博商集团',created:'2025-09-03 10:44:48',date:'2025-09-03 10:44:48',status:'审批中',statusTime:'2025-09-03 11:42:00',approver:'吴极客(B04141)',mine:true,cc:false,tags:[],reason:'请审批此页信息是否与合同文件数据一致，并批复是否准许录入系统。',history:[],form:{contractNumber:'ZX202508251420518025',contractName:'tob项目需求测试合同41阿斯蒂芬121',customer:'xyc1',partyA:'天津南开私营一口式二测试公司',partyB:'深圳市博商管理科学研究院股份有限公司',service:'咨询',deliveryStart:'2025-08-01',deliveryEnd:'2025-08-31',customerManager:'肖易成',userManager:'肖易成',signed:'2025-08-25',amount:'2000',installment:'否',remark:'1123123',deliveryOwner:'',fileName:'20250903001',fileType:'jpg',fileSize:'0.01MB',linkedOrder:{number:'BS20250825100001',product:'企业经营咨询项目',created:'2025-08-25 10:00:00',total:2000,sales:1800,status:'已付款'}}}
  ];
    const source=originals[1],title='项目合同反馈示例01',time='2026-12-01 10:01:00';
    const example={...source,id:'contract-feedback-pass-01',feedbackDemo:true,reviewExample:'pass',number:'20261201100100000001',title,created:time,date:time,status:'待审批',statusTime:time,tags:[],history:[],form:{...source.form,linkedOrder:null,amount:'2500',partyA:'天津南开企业管理有限公司',fileName:title+'.pdf',fileType:'pdf'}};
    return [...originals,example];
  }};

  global.createContractApprovalPage=function({esc,record,getId,render,close,drawer,closeDrawer,notify}){
    const states=new Map();
    function stateFor(id){if(!states.has(id))states.set(id,{section:'form',reviewState:'completed',reviewView:{open:false}});return states.get(id);}
    const reports=new Map();
    function reviewData(r){
      if(!reports.has(r.id))reports.set(r.id,global.ContractReviewDemo.createResult(r));
      const original=reports.get(r.id),s=stateFor(r.id),revision=global.ContractReviewDemo.revisionFor(r);
      const result=s.reviewState==='completed'?original:{...original,state:s.reviewState,checks:[],summary:''};
      return {result,currentRevision:revision};
    }
    function sync(){
      const r=record(getId());if(!r?.contractKind)return;
      const tools=document.getElementById('contract-ai-tools'),s=stateFor(r.id);
      if(tools){tools.hidden=false;document.getElementById('contract-ai-state').value=s.reviewState;}
      const element=document.querySelector('erp-ai-review');if(!element)return;
      const data=reviewData(r);
      element.configure({placement:'history',hideSummary:true,trigger:document.querySelector('[data-action="contract-review-detail"]'),documentId:r.id,documentNumber:r.number,title:r.title,...data,viewState:s.reviewView,isEvidenceOpen:()=>!document.getElementById('overlay').hidden,onEvidence:({check,evidence})=>{
        drawer('核验依据',check.item,`<dl class="definition"><dt>证据来源</dt><dd>${esc(evidence.label)}</dd><dt>位置</dt><dd>${esc(evidence.locator)}</dd><dt>内容</dt><dd>${esc(evidence.excerpt)}</dd><dt>规则</dt><dd>${esc(check.id)} · ${esc(check.rule_locator)}</dd></dl>${evidence.synthetic?'<div class="drawer-callout">合成示例证据，用于演示审单结果的展示方式。未读取或验证真实附件。</div>':''}`);
      }});
    }
    function setReviewState(value){
      if(!['completed','idle','running'].includes(value))return;
      const state=stateFor(getId());state.reviewState=value;
      if(['idle','running'].includes(value))state.reviewView.open=false;
      render();
    }
    const title=r=>r.contractKind==='training'?'培训合同上传申请单详情':'（项目合同）合同录入申请详情';
    const field=(label,value,required=false)=>`<div class="contract-field"><dt>${required?'<span class="contract-required">*</span>':''}${esc(label)}：</dt><dd>${value}</dd></div>`;
    const value=(label,text,required=false)=>field(label,esc(text),required);
    const topAction=(label,action,r)=>`<button type="button" class="primary" data-action="${action}" data-id="${r.id}">${label}</button>`;
    function training(r){
      const f=r.form;
      return `<section class="contract-form contract-training" aria-label="培训合同表单"><div class="contract-training-meta">${value('标题',r.title)}${value('申请人',r.person)}${value('申请部门',r.department)}${value('申请时间',r.created)}</div><div class="contract-order"><div class="contract-order-summary"><label><span class="contract-required">*</span>订单编号：<input aria-label="订单编号" value="${esc(f.orderNumber)}" disabled></label><label><span class="contract-required">*</span>合同金额（元）：<input aria-label="合同金额（元）" value="${esc(f.amount)}" disabled></label><div><span class="contract-required">*</span>合同类型： <span>${esc(f.contractType)}</span></div></div><div class="contract-order-table"><table aria-label="订单信息"><tbody><tr><th scope="row">客户编号</th><td>${esc(f.customerNumber)}</td><th scope="row">客户姓名</th><td>${esc(f.customerName)}</td><th scope="row">订单创建时间</th><td>${esc(f.orderCreated)}</td></tr><tr><th scope="row">报读产品</th><td>${esc(f.product)}</td><th scope="row">合计报读人数</th><td>${esc(f.students)}</td><th scope="row">订单总额（元）</th><td>${esc(f.orderTotal)}</td></tr><tr><th scope="row">甲方</th><td>${esc(f.partyA)}</td><th scope="row">乙方</th><td>${esc(f.partyB)}</td><th aria-label="保留字段"></th><td></td></tr></tbody></table></div></div><label class="contract-remark">备注：<textarea aria-label="培训合同备注" rows="5" disabled>${esc(f.remark)}</textarea></label><div class="contract-upload"><span><span class="contract-required">*</span>上传合同：</span><span>${esc(f.fileName)}</span><button type="button" class="link" data-action="contract-file" data-id="${r.id}">查看</button></div></section>`;
    }
    function projectOrder(r){
      const order=r.form.linkedOrder,money=number=>number==null||number===''?'—':Number.isFinite(Number(number))?Number(number).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
      const columns=order?[['订单号',order.number],['产品名称',order.product],['下单时间',order.created],['订单总额（元）',money(order.total)],['销售额（元）',money(order.sales)],['订单状态',order.status]]:[];
      return `<section class="contract-linked-order" aria-label="关联订单信息"><h2>关联订单信息：</h2>${order?.number?`<div class="table-wrap"><table aria-label="关联订单"><thead><tr>${columns.map(([label])=>`<th scope="col">${esc(label)}</th>`).join('')}</tr></thead><tbody><tr>${columns.map(([,text])=>`<td>${esc(text??'—')}</td>`).join('')}</tr></tbody></table></div>`:'<p class="contract-order-empty">未关联订单</p>'}</section>`;
    }
    function project(r){
      const f=r.form;
      return `<section class="contract-form contract-project" aria-label="项目合同表单"><dl class="contract-project-grid">${value('标题',r.title,true)}${value('申请事由',r.reason,true)}${value('申请人',r.person,true)}${value('申请人部门',r.department,true)}${value('申请时间',r.created.slice(0,10),true)}${field('合同编号',`<button type="button" class="link" data-action="contract-reference">${esc(f.contractNumber)}</button>`,true)}${value('合同名称',f.contractName,true)}${value('客户',f.customer)}${value('甲方',f.partyA,true)}${value('乙方',f.partyB,true)}${value('服务类别',f.service,true)}${value('交付开始时间',f.deliveryStart,true)}${value('交付结束时间',f.deliveryEnd)}${value('客户经理',f.customerManager,true)}${value('用户经理',f.userManager)}${value('签订日期',f.signed)}${value('合同成交金额',f.amount,true)}${value('是否分期',f.installment,true)}</dl><div class="contract-project-note"><strong>备注：</strong><p>${esc(f.remark)}</p></div><div class="contract-project-note"><strong>交付负责人（合同负责人选择）：</strong><p>${esc(f.deliveryOwner)}</p></div><section class="contract-installments" aria-label="分期信息"><h2>分期信息：</h2><div class="table-wrap"><table><thead><tr><th>期数</th><th>支付金额</th></tr></thead><tbody><tr><td colspan="2" class="contract-no-data">暂无数据</td></tr></tbody></table></div></section>${projectOrder(r)}<section class="contract-files" aria-label="合同文件"><h2><span class="contract-required">*</span>合同文件：</h2><div class="table-wrap"><table><thead><tr><th>文件名</th><th>文件类型</th><th>文件大小(MB)</th><th>操作</th></tr></thead><tbody><tr><td><strong>${esc(f.fileName)}</strong></td><td>${esc(f.fileType)}</td><td>${esc(f.fileSize)}</td><td><button type="button" class="link" data-action="contract-file" data-id="${r.id}">↓查看</button></td></tr></tbody></table></div></section><div class="contract-project-note"><strong>项目交付资料：</strong></div></section>`;
    }
    function history(r){
      const {result,currentRevision}=reviewData(r),state=global.ERPAIReview.statusOf(result,currentRevision,r.id);
      const ready=['completed','stale'].includes(state),decision=global.ERPAIReview.aggregate(result);
      const suggestion={'通过':'通过','不通过':'驳回','转人工复核':'复核'}[decision];
      const time=value=>new Date(value.includes('T')?value:value.replace(' ','T')+'+08:00').getTime();
      const displayTime=value=>value.includes('T')?new Date(value).toLocaleString('sv-SE',{timeZone:'Asia/Shanghai'}):value;
      const events=[{time:r.created,html:`<li class="contract-record submitted"><span class="record-icon" aria-hidden="true">↑</span><div class="record-content"><time>${esc(r.created)}</time><div class="record-heading"><strong>${esc(r.person)}</strong><span>提交申请</span></div></div></li>`},...r.history.map(item=>({time:item.time,html:`<li class="contract-record"><span class="record-icon note" aria-hidden="true">●</span><div class="record-content"><time>${esc(item.time)}</time><div class="record-heading">${esc(item.text)}</div></div></li>`}))];
      const opinion=ready?`<div class="record-opinion"><div class="opinion-title"><strong>审批意见</strong><span class="ai-suggestion ${decision==='不通过'?'fail':decision==='通过'?'pass':'manual'}">${state==='stale'?'上次':''}AI建议：${suggestion}</span>${state==='stale'?'<span class="record-stale">资料已变更，待重新审单</span>':''}<button type="button" class="link opinion-detail" data-action="contract-review-detail" aria-expanded="${!!stateFor(r.id).reviewView.open}">查看详情 ↗</button></div><p class="opinion-summary">${esc(result.summary)}</p><erp-ai-review></erp-ai-review></div>`:'';
      const aiEntry=`<li class="contract-record ai-record"><span class="record-icon ai" aria-hidden="true">AI</span><div class="record-content"><time>${ready?esc(displayTime(result.reviewed_at)):'尚无已完成的审单记录'}</time><div class="record-heading"><strong>AI审单助手（B011111）</strong><span class="record-action">${ready?'审单完成':state==='running'?'审批中':'待审批'}</span><span class="record-example">示例结果</span></div>${opinion}</div></li>`;
      if(ready)events.push({time:result.reviewed_at,html:aiEntry});
      events.sort((a,b)=>time(a.time)-time(b.time));
      const legend=[['agree','✓','同意'],['reject','×','驳回'],['pending','•••','审批中'],['waiting','◷','未审批'],['copied','➤','抄送'],['transfer','➜','转审'],['added','＋','加签']].map(([key,icon,label])=>`<span><i class="${key}" aria-hidden="true">${icon}</i>${label}</span>`).join('');
      return `<section class="contract-history" aria-label="合同审批记录"><div class="contract-record-legend" aria-label="审批状态图例">${legend}</div><ol class="contract-records">${events.map(item=>item.html).join('')}${ready?'':aiEntry}${['待审批','审批中'].includes(r.status)?`<li class="contract-record current"><span class="record-icon pending" aria-hidden="true">•••</span><div class="record-content"><div class="record-heading"><strong>${esc(r.approver)}</strong><span class="record-pending">${esc(r.status)}</span></div></div></li>`:''}</ol></section>`;
    }
    function renderPage(){
      const r=record(getId());
      if(!r?.contractKind)return '<section class="contract-form">未找到该申请单。<button data-action="contract-close">返回审批</button></section>';
      const s=stateFor(r.id),canAct=['待审批','审批中'].includes(r.status)&&r.mine;
      return `<article class="contract-approval-page" aria-label="${title(r)}"><div class="adjustment-actionbar contract-actionbar"><div>${canAct?topAction('同意','approval-agree',r)+topAction('驳回','approval-reject',r)+topAction('转审','approval-transfer',r):''}${r.contractKind==='project'?topAction('打印','contract-print',r):''}${topAction('取消','contract-close',r)}${topAction('评论','contract-comment',r)}${topAction('标签','approval-tag',r)}</div><span class="adjustment-status">${esc(r.status)} · 审批人：${esc(r.approver)}</span></div><div class="adjustment-sections contract-sections" role="tablist" aria-label="合同申请单详情分类">${[['form','表单详情'],['history','审批记录']].map(([key,label])=>`<button type="button" role="tab" aria-selected="${s.section===key}" class="${s.section===key?'active':''}" data-action="contract-section" data-section="${key}">${label}</button>`).join('')}</div>${s.section==='history'?history(r):r.contractKind==='training'?training(r):project(r)}</article>`;
    }
    function click(button){
      const r=record(getId());
      switch(button.dataset.action){
        case 'contract-section':stateFor(getId()).section=button.dataset.section==='history'?'history':'form';render();break;
        case 'contract-review-detail':document.querySelector('erp-ai-review')?.setOpen(true);break;
        case 'contract-close':close();break;
        case 'contract-comment':drawer('评论',r.number,'<label class="approval-dialog-field">评论内容<textarea id="contract-comment" rows="4" placeholder="请输入评论"></textarea></label>','<button class="primary" data-action="contract-save-comment">提交评论</button>');break;
        case 'contract-save-comment':{
          const text=document.getElementById('contract-comment').value.trim();if(!text){notify('请输入评论内容');return;}
          r.history.push({time:new Date().toLocaleString('sv-SE'),text:'超级管理员评论：'+text});closeDrawer();render();notify('评论已保存');break;
        }
        case 'contract-file':drawer('附件预览',r.form.fileName,`<p>文件名：${esc(r.form.fileName)}</p><p class="muted">该示例附件暂未提供文件内容。</p>`);break;
        case 'contract-reference':drawer('合同信息',r.form.contractNumber,`<p>合同名称：${esc(r.form.contractName)}</p><p>甲方：${esc(r.form.partyA)}</p><p>乙方：${esc(r.form.partyB)}</p><p>合同成交金额：${esc(r.form.amount)} 元</p>`);break;
        case 'contract-print':drawer('打印预览',r.number,`<article class="approval-print-sheet"><h3>${esc(r.documentType)}</h3>${project(r)}</article>`,'<button class="primary" data-action="approval-print-confirm">打印</button>',true);break;
      }
    }
    return {render:renderPage,click,sync,setReviewState,reset:()=>{states.clear();reports.clear();}};
  };
})(window);
