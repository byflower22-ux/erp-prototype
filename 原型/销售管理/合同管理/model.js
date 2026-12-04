(function(root){
  'use strict';
  const partyB='深圳市博商管理科学研究院股份有限公司';
  const customers=[{id:'C2026103128630',name:'胡小琳（C2026103128630）',party:'测试公司'},{id:'C20260916001',name:'徐贺（C20260916001）',party:'福州朴朴电子商务有限公司'},{id:'C20250825001',name:'施琪（C20250825001）',party:'天津南开企业管理有限公司'},{id:'C20260106001',name:'刘佳语（C20260106001）',party:'宁波商友数码技术有限公司'}];
  const allowedOrderStates=['待确认','部分付款','已付款','已完成'];
  function searchCustomers(pool,query=''){const keyword=query.trim().toLocaleLowerCase();return pool.filter(customer=>[customer.name,customer.id,customer.phone].filter(Boolean).join(' ').toLocaleLowerCase().includes(keyword));}
  function orders(){return customers.slice(0,3).flatMap((customer,index)=>['待确认','部分付款','已付款','已完成','已取消','已关闭'].map((status,i)=>({id:customer.id+'-order-'+i,customerId:customer.id,number:`BS2026120${index+1}10000${i+1}`,product:['企业经营咨询项目','企业管理内训课程','经营管理年度服务','项目交付辅导服务','已取消咨询项目','已关闭课程订单'][i],created:`2026-12-0${index+1} 10:${String(i*5).padStart(2,'0')}:00`,total:[12000,24000,36000,48000,5000,8000][i],sales:[10000,20000,30000,40000,5000,8000][i],status})));}
  function availableOrders(pool,customerId){return customerId?pool.filter(order=>order.customerId===customerId&&allowedOrderStates.includes(order.status)):[];}
  function setCustomer(draft,customer){
    const changed=draft.customerId?draft.customerId!==customer.id:draft.customer!==customer.name;
    if(changed){draft.orderId='';draft.order='';}
    Object.assign(draft,{customerId:customer.id,customer:customer.name,partyA:customer.party});
  }
  function cents(value){const text=String(value??'').trim();if(!/^\d+(\.\d{1,2})?$/.test(text))return null;const [whole,fraction='']=text.split('.');const result=Number(whole)*100+Number(fraction.padEnd(2,'0'));return Number.isSafeInteger(result)?result:null;}
  function duplicateContracts(draft,rows){const money=cents(draft.amount),trim=value=>String(value??'').trim();return money===null?[]:rows.filter(row=>row.id!==draft.id&&trim(row.partyA)===trim(draft.partyA)&&trim(row.partyB)===trim(draft.partyB)&&cents(row.amount)===money);}
  function orderIssue(draft,order,rows=[]){
    if(!order)return '无法核验该订单，请重新选择订单或取消关联';
    if(!draft.customerId||order.customerId!==draft.customerId)return '该订单不属于当前客户，不允许关联';
    if(!allowedOrderStates.includes(order.status))return '订单状态为'+order.status+'，仅待确认、部分付款、已付款、已完成支持关联';
    const occupied=rows.find(row=>row.id!==draft.id&&((order.id&&row.orderId===order.id)||(order.number&&row.order===order.number)));
    if(occupied)return '该订单已关联其他合同'+(occupied.number?'（'+occupied.number+'）':'')+'，不允许重复关联';
    return '';
  }
  function orderAmountIssue(draft,order){
    const money=cents(draft.amount);if(money===null||money<=0)return '请填写有效的合同金额后提交';
    if(order&&cents(order.total)!==money)return '订单总额与合同金额不一致，请修改合同金额或更换订单后提交';
    return '';
  }
  function selectOrder(draft,id,rows=[]){const order=orders().find(order=>order.id===id),issue=orderIssue(draft,order,rows);if(issue)throw Error(issue);draft.orderId=order.id;draft.order=order.number;}
  function blank(){return {name:'',customer:'',customerId:'',order:'',orderId:'',partyA:'',partyB,service:'',signed:'',start:'',end:'',userManager:'',creator:'冯建扬',remark:'',amount:'',installment:false,installments:[],files:[],deliveryFiles:[]};}
  function fromOrder(source,rows=[]){
    if(!source?.id||!source.number||!source.customerId||!source.customer||!source.items?.length)throw Error('订单资料不完整，无法创建合同');
    const total=source.items.reduce((sum,item)=>sum+(cents(item.total)??NaN),0),sales=source.items.reduce((sum,item)=>sum+(cents(item.sales)??0),0);
    if(!Number.isSafeInteger(total)||total<=0)throw Error('订单总额无效，无法创建合同');
    const order={id:source.id,number:source.number,customerId:source.customerId,product:source.items.map(item=>item.product).join('、'),created:source.created,total:total/100,sales:sales/100,status:source.status};
    const draft={...blank(),sourceOrderId:source.id,orderSnapshot:order,customerId:source.customerId,customer:source.customer+'（'+source.customerId+'）',partyA:source.enterprise||customers.find(c=>c.id===source.customerId)?.party||'',amount:(total/100).toFixed(2),orderId:source.id,order:source.number};
    const issue=orderIssue(draft,order,rows);if(issue)throw Error(issue);return draft;
  }
  function orderFor(draft){return draft.orderSnapshot?.id===draft.orderId&&draft.orderSnapshot?.number===draft.order?draft.orderSnapshot:orders().find(order=>draft.orderId?order.id===draft.orderId:order.number===draft.order);}
  function withExamples(rows){
    if(rows.some(row=>row.id==='sales-validation-occupied'))return rows.slice();
    const customer=customers[1],order=orders().find(order=>order.customerId===customer.id&&order.status==='已付款');
    return [...rows,{...blank(),id:'sales-validation-occupied',number:'ZX20261202DEMO001',name:'示例：订单已关联合同',customerId:customer.id,customer:customer.name,partyA:customer.party,amount:order.total,orderId:order.id,order:order.number,service:'咨询',signed:'2026-12-02',start:'2026-12-03',status:'未交付',voided:false,files:[{name:'示例合同.pdf',example:true}],approvalStatus:'已通过',created:'2026-12-02 18:00:00'}];
  }
  function validationExamples(){
    const customer=customers[1],pool=orders().filter(order=>order.customerId===customer.id),base={...blank(),customerId:customer.id,customer:customer.name,partyA:customer.party,service:'咨询',signed:'2026-12-02',start:'2026-12-03',files:[{name:'校验示例合同.pdf',example:true}]};
    const draft=(name,amount,order)=>({...structuredClone(base),name,amount,orderId:order?.id||'',order:order?.number||''});
    return {match:draft('校验示例：金额一致',24000,pool[1]),mismatch:draft('校验示例：金额不一致',20000,pool[1]),occupied:draft('校验示例：订单已占用',36000,pool[2]),duplicate:{...draft('校验示例：疑似重复',10),partyA:'测试公司'}};
  }
  function seed(){
    const rows=[
      ['NX202610270932578630','【增购增加提点审批】22','测试公司',10,'BS2610261820048630','XM202610270010','内训','未交付','2026-10-27','2026-10-01','2026-10-31','吴极客','博商深圳/博商科技/质量部'],
      ['ZX202609161704458617','客户维度','福州朴朴电子商务有限公司',0,'','','咨询','未交付','2026-09-16','2026-09-16','2026-09-17','香总','博商深圳'],
      ['NX202604131122254880','课酬结算单的测试','上饶博商锦阳信息技术有限公司',98000,'BS202407151037384880','XM202604130001','内训','交付终止','2026-04-01','2026-04-01','2026-04-30','吴极客','博商深圳/博商科技/质量部'],
      ['ZX202603131415142900','企业名称显示测试','昆山多宾陈列展示股份有限公司',7980,'BS2503172104272900','XM202503170015','咨询','未交付','2026-03-13','2026-03-14','2026-03-16','超级管理员','博商集团/博商集团'],
      ['HZ202601231815547858','坎坎坷坷','宁波商友数码技术有限公司',22,'BS2601231814157858','XM202601230001','合作课程或咨询','未交付','2026-01-07','2026-01-06','','',''],
      ['NX202601061207487858','开开260106','宁波商友数码技术有限公司',16,'BS2601061206377858','XM202601060001','内训','未交付','2026-01-06','2026-01-06','2026-01-08','雷开开','博商深圳/博商科技/质量部']
    ];
    return rows.map((values,index)=>{const [number,name,partyA,amount,order,project,service,status,signed,start,end,manager,department]=values;return {...blank(),id:'sales-contract-'+(index+1),number,name,partyA,amount,order,project,service,status,signed,start,end,manager,department,userManager:manager,customer:customers[index%customers.length].name,customerId:customers[index%customers.length].id,created:'2026-12-02 16:14:40',actualStart:index===2?'2026-04-21':'',actualEnd:index===2?'2026-04-22':'',voided:false,files:[{name:'image.png',size:12000,type:'image/png',example:true}],approvalStatus:'已通过'};});
  }
  function filter(rows,query={}){
    const includes=(value,term)=>!term||String(value||'').toLocaleLowerCase().includes(String(term).trim().toLocaleLowerCase());
    return rows.filter(row=>includes(row.partyA,query.partyA)&&includes(row.number,query.number)&&includes(row.name,query.name)&&(!query.linked||(query.linked==='yes'?!!row.order:!row.order))&&(!query.service||row.service===query.service)&&(!query.status||row.status===query.status)&&(!query.signedStart||row.signed>=query.signedStart)&&(!query.signedEnd||row.signed<=query.signedEnd));
  }
  function validate(draft,rows=[]){
    const errors={};
    for(const [field,label] of [['name','合同名称'],['partyA','甲方'],['service','服务类别'],['signed','签订日期'],['start','交付开始日期']])if(!String(draft[field]||'').trim())errors[field]='请填写'+label;
    if(!/^\d+(\.\d{1,2})?$/.test(String(draft.amount))||Number(draft.amount)<=0)errors.amount='合同成交金额须大于0，最多两位小数';
    if(draft.end&&draft.start>draft.end)errors.end='交付结束日期不能早于开始日期';
    if(!draft.files?.length)errors.files='请选择合同文件';
    if(draft.orderId||draft.order){const order=orderFor(draft);errors.order=orderIssue(draft,order,rows)||orderAmountIssue(draft,order);if(order&&order.number!==draft.order)errors.order='订单标识与编号不一致，请重新选择';if(!errors.order)delete errors.order;}
    if(draft.installment&&(!draft.installments?.length||draft.installments.some(item=>!/^\d+(\.\d{1,2})?$/.test(String(item.amount))||Number(item.amount)<=0)||Math.round(draft.installments.reduce((sum,item)=>sum+Number(item.amount),0)*100)!==Math.round(Number(draft.amount)*100)))errors.installments='各期支付金额须大于0，且合计等于合同成交金额';
    return errors;
  }
  function create(draft,rows){
    if(Object.keys(validate(draft,rows)).length)throw Error('合同信息未通过校验');
    let index=rows.length+1;const prefix={内训:'NX',咨询:'ZX','合作课程或咨询':'HZ'}[draft.service]||'ZX';
    while(rows.some(row=>row.number===prefix+'20261202'+String(index).padStart(10,'0')))index++;
    return {...draft,id:'sales-contract-new-'+index,number:prefix+'20261202'+String(index).padStart(10,'0'),amount:Number(draft.amount),files:draft.files.map(file=>({...file})),deliveryFiles:draft.deliveryFiles.map(file=>({...file})),installments:draft.installment?draft.installments.map(item=>({...item})):[],status:'未交付',order:draft.order||'',project:'',manager:draft.userManager||'',department:'',actualStart:'',actualEnd:'',voided:false,approvalStatus:'待审批',created:new Date().toLocaleString('sv-SE',{timeZone:'Asia/Shanghai'})};
  }
  const api={blank,seed,filter,validate,create,customers,orders,availableOrders,setCustomer,selectOrder,searchCustomers,duplicateContracts,orderIssue,orderAmountIssue,withExamples,validationExamples,fromOrder,orderFor};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.SalesContractModel=api;
})(typeof window==='undefined'?globalThis:window);
