(function(root){
  'use strict';
  const statuses=['待付款','待确认','部分付款','已付款','已完成','售后中','已失效','已关闭'];
  const customers=[{id:'C202103286901',name:'洪升',phone:'+86-150****9605',enterprise:''},{id:'C202108529629',name:'获客1组数据',phone:'+86-138****0048',enterprise:'深圳市星澜科技有限公司'},{id:'C20260916001',name:'徐贺',phone:'—',enterprise:'福州朴朴电子商务有限公司'}];
  const people=[{id:'B00000',name:'超级管理员',department:'博商集团/博商集团'},{id:'B04141',name:'吴极客',department:'博商深圳/博商科技/质量部'},{id:'B01925',name:'杨柳',department:'博商管理咨询'}];
  function seed(){
    const specs=[
      ['BS2612031553006901','2026-12-03 15:53:59','已付款',100,10,90,'常年财税咨询项目','2023061202','咨询','定制咨询'],
      ['BS2612031517076901','2026-12-03 15:17:15','部分付款',20,0,10,'特训营评价致胜系列卷·人才测评','202506171652','工具','人才测评'],
      ['BS2610221137106901','2026-10-22 11:37:39','待付款',1,0,0,'特训营评价致胜系列卷·人才测评','202506171652','工具','人才测评'],
      ['BS2610131045259629','2026-10-13 10:45:11','待付款',10,0,0,'复训测试','20261013001','课程','公开课程'],
      ['BS2612010930006901','2026-12-01 09:30:00','待确认',12000,0,0,'经营管理咨询项目','20261201001','咨询','定制咨询'],
      ['BS2611281000006901','2026-11-28 10:00:00','已完成',48000,0,48000,'企业经营年度辅导','20261128001','咨询','定制咨询'],
      ['BS2611261010009629','2026-11-26 10:10:00','售后中',24000,0,24000,'管理干部训练营','20261126001','课程','公开课程'],
      ['BS2611250900006901','2026-11-25 09:00:00','已失效',8000,0,0,'企业人才诊断','20261125001','工具','人才测评'],
      ['BS2611240900009629','2026-11-24 09:00:00','已关闭',6000,0,0,'企业管理内训','20261124001','课程','内训课程'],
      ['BS20261202100001','2026-12-02 10:00:00','待确认',12000,0,0,'企业经营咨询项目','20261202001','咨询','定制咨询'],
      ['BS20261202100002','2026-12-02 10:05:00','部分付款',24000,0,12000,'企业管理内训课程','20261202002','课程','内训课程'],
      ['BS20261202100003','2026-12-02 10:10:00','已付款',36000,0,36000,'经营管理年度服务','20261202003','咨询','定制咨询']
    ];
    return specs.map((s,index)=>{
      const [number,created,status,total,discount,paid,product,code,productType,subtype]=s,customer=customers[index>=9?2:[3,6,8].includes(index)?1:0],person=people[index>=4?index%3:0],completed=status==='已完成';
      const row={id:'order-'+(index+1),number,created,status,customerId:customer.id,customer:customer.name,phone:customer.phone,enterprise:customer.enterprise,owner:person.name,ownerId:person.id,department:person.department,team:'效率工程部',teamId:'TS20181201000001',source:'转介绍',scenario:'非课堂成交',method:'代客下单',type:productType==='咨询'||index<3?'项目合同':'产品合同',productType,mark:index===6?'重点关注':'无标记',remark:'',followups:[],confirmedAt:index===0?'2026-12-03 15:57:03':created,paidAt:paid?index===0?'2026-12-03 15:57:05':created:'',completedAt:completed?'2026-12-02 17:30:00':'',project:index===0||completed?{number:index===0?'XM202612030001':'XM202611280001',status:completed?'已完成':'未提交',manager:completed?'杨柳':'',leads:'X2025062500037/肖易成、X2025042500003/雷开开、X2025011100001/张铭钰',team:'博商管理咨询/杨柳（B01925）',entity:'深圳市博商管理咨询有限公司'}:null,contractId:'',contractNumber:'',payments:paid?[{time:index===0?'2026-12-03 15:57:05':created,employee:person.name+'（'+person.id+'）',kind:'消费',account:customer.name+'（GRC'+customer.id.slice(1)+'）',method:'余额支付',amount:paid,afterSale:'',linked:true,flow:'R0546OG001EQCYb2341236'+index,replacement:''}]:[],deliveries:completed?[{number:'XM202611280001',name:product,completed:'2026-12-02 17:30:00',applicant:'杨柳',status:'已确认',approval:'JF202612020001',amount:48000,ratio:'100%'}]:[],items:[{id:'item-'+index,number:number+'1',product,code,productType,subtype,standard:index===0?1200000:productType==='工具'?20000:total,total,discount,paid,refund:0,sales:paid,business:productType==='咨询'?'ToB':'ToC',status}]};
      if(index===11)row.id='C20260916001-order-2';
      if(index===10)row.id='C20260916001-order-1';
      if(index===9)row.id='C20260916001-order-0';
      return row;
    });
  }
  const sum=(items,key)=>Math.round(items.reduce((value,item)=>value+Number(item[key]||0),0)*100)/100;
  function totals(row){const result={};for(const key of ['total','discount','paid','refund','sales'])result[key]=sum(row.items,key);result.payable=Math.round((result.total-result.discount)*100)/100;result.pending=Math.max(0,Math.round((result.payable-result.paid)*100)/100);return result;}
  function filter(rows,q={}){
    const includes=(value,query)=>!query||String(value||'').toLocaleLowerCase().includes(String(query).trim().toLocaleLowerCase());
    return rows.filter(row=>(!q.status||row.status===q.status)&&(!q.customerId||row.customerId===q.customerId)&&includes(row.enterprise,q.enterprise)&&includes(q.numberKind==='child'?row.items.map(i=>i.number).join(' '):row.number,q.number)&&(!q.ownerId||row.ownerId===q.ownerId)&&(!q.department||row.department===q.department)&&(!q.type||row.type===q.type)&&(!q.productType||row.items.some(item=>item.productType===q.productType))&&(!q.mark||row.mark===q.mark)&&includes(row.items.map(i=>i.product).join(' '),q.product)&&(!q.start||String(row[q.timeKind||'created']||'').slice(0,10)>=q.start)&&(!q.end||!!row[q.timeKind||'created']&&row[q.timeKind||'created'].slice(0,10)<=q.end));
  }
  function progress(row){return {'待确认':0,'待付款':1,'部分付款':1,'已付款':3,'已完成':4,'售后中':3,'已失效':0,'已关闭':0}[row.status]??0;}
  function contractIssue(row,contract,rows=[]){
    if(!contract||contract.voided)return '该合同不可关联';
    if(!['待确认','部分付款','已付款','已完成'].includes(row.status))return '当前订单状态不支持关联合同';
    if(contract.customerId!==row.customerId)return '该合同不属于当前客户';
    if(Math.round(Number(contract.amount)*100)!==Math.round(totals(row).total*100))return '合同金额与订单总额不一致';
    if(contract.order&&contract.order!==row.number||contract.orderId&&contract.orderId!==row.id||rows.some(other=>other.id!==row.id&&other.contractId===contract.id))return '该合同已关联其他订单';
    return '';
  }
  const api={seed,totals,filter,progress,statuses,customers,people,contractIssue};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.OrderListModel=api;
})(typeof window==='undefined'?globalThis:window);
