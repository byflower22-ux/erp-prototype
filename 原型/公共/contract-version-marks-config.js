/* Confirmed AI contract iteration delta; existing ERP pages are not new features. */
(function(){
  const version={id:'ERP-I007',label:'AI合同审批'},marks=[];
  function add(id,module,page,pageLabel,type,title,selector,description,delivery='Demo可演示；生产接入待联调'){
    marks.push({id:'contract-'+id,version:version.id,scope:page==='navigation'?'menu':'page',module,page,pageLabel,type,title,selector,description,delivery,documents:[]});
  }
  add('menu-approval','budget','navigation','办公管理','improved','现有合同审批增加AI审单参考','[data-module="budget"][data-page="approval"]','审批入口与原审批为现有功能；本期增加AI意见、核验详情与准确性反馈。');
  add('menu-sales','sales','navigation','销售管理','improved','现有合同管理优化订单关联','[data-module="sales"][data-page="contracts"]','合同管理及客户选择为现有功能；本期新增关联订单、校验、编辑只读与详情订单信息。');
  add('menu-orders','orders','navigation','订单管理','improved','现有订单创建合同自动带入','[data-module="orders"][data-page="orders"]','订单列表、详情和创建合同入口为现有功能；本期带入订单总额、客户及订单并锁定。');
  add('menu-records','audit','navigation','财务管理','new','新增AI审单记录','[data-module="audit"][data-page="records"]','报销付款单审批沿用原页面，增加合同审批记录查询及详情。');
  add('opinion','budget','contract','合同审批记录','new','AI审批意见与核验详情','.ai-record','AI审单助手带工号；展示三态建议及意见，按钮打开全部核验项，系统值／对照值并入结果。待审批与审批中不展示未生成意见。');
  add('feedback','budget','contract','AI审单详情','new','审批准确性反馈与提交锁定','.opinion-detail','在AI详情底部固定反馈。准确／不准确，不准确必填原因；二次确认后不可修改，刷新重开仍只读。Web详情使用抽屉。');
  add('approval-order','budget','contract','项目合同审批表单','new','审批核对关联订单六项信息','.contract-linked-order','展示本申请关联订单的订单号、产品名称、下单时间、总额、销售额和状态；Web表格，手机纵向字段，无关联显示空态。');
  add('dragon-interfaces','budget','contract','龙虾接口与流程规则','rule','龙虾三项接口及流程变量',undefined,'ERP提供待审批数据、审批单详情及写入结果接口。写入须认证账号为当前有效节点实际审批人，结果作为工作流可配置变量；记录及变量一致保存，防重试、过期和跨节点串用。','需求规则；生产接口与流程变量待实现');
  add('audit-tabs','audit','records','AI审单记录','new','增加合同审批记录页签','#contract-tab','财务管理AI审单记录包含报销付款单审批／合同审批。合同记录只读展示总体建议与准确性反馈。');
  add('audit-query','audit','records','合同审单记录查询','new','编号、部门人员与表头组合筛选','#contract-query','单据编号与合同编号独立查询；部门和申请人弹窗选择；合同类型、AI建议、反馈结果在表头多选，重置清空全部条件。');
  add('audit-result','audit','records','合同审单记录详情','new','查看核验条件、结果及原审批单','.contract-report-table','审批详情弹窗展示全部核验项、条件及结果；单据编号跳转原审批详情。去掉独立待核实提示及技能版本，不提供修改反馈。');
  add('create-order','sales','create','新增合同','new','选填关联客户名下订单','.order-section','客户选择沿用原功能。订单单选，支持四种状态；普通新增可更换和取消，来源订单创建时锁定。');
  add('submit-validation','sales','create','合同提交校验','rule','订单关联限制与疑似重复提醒','.form-footer','选择确认核验归属、状态和占用；提交再核验占用及总额等于合同金额。相同甲乙方＋金额弹疑似重复确认，不得绕过订单硬性校验。');
  add('edit-order','sales','edit','编辑合同','improved','关联订单只读，禁止间接清空','.order-section','编辑页不允许新增关联、更换或取消；有订单时客户锁定，提交检查原关联；无订单显示空态。');
  add('view-order','sales','view','合同详情','improved','关联订单展示六项基础信息','.order-table','合同详情展示订单号、产品名称、下单时间、订单总额、销售额、状态；全只读，缺失显示破折号、零值显示0.00。');
  add('order-prefill','orders','detail','订单详情创建合同','improved','订单总额、客户和订单带入并锁定','[data-action="create-contract"]','订单总额带入成交金额，不使用实付或销售额；客户及关联订单同时锁定，提交复验来源状态、占用及资料变化。');
  add('mobile-opinion','project','schedule','手机合同审批记录','new','现有手机审批展示AI意见','.mca-opinion','沿用办公→我审批的现有导航；审批记录增加AI意见与详情按钮，不把原列表和单据详情计为新增。');
  add('mobile-review','project','schedule','手机AI详情与反馈','new','独立AI详情页与固定底部反馈','.mca-review-page','手机AI详情采用独立页面、明确返回及单列明细，固定底部准确性反馈，不准确须原因，二次确认后不可修改，不照搬PC抽屉。');
  add('entry-sales-create','sales','contracts','合同管理列表','improved','从新增合同体验关联订单','[data-action="create"]','点击新增合同，在合同支付信息下体验选填关联订单；客户选定后可单选其名下有效订单。新增合同入口为现有功能。');
  add('entry-sales-view','sales','contracts','合同管理列表','improved','从查看入口查看订单基础信息','.contract-table tbody button[data-action="view"]','点击操作列的查看进入详情，在订单信息区查看订单号、产品名称、下单时间、订单总额、销售额、状态。查看入口为现有功能。');
  add('entry-sales-edit','sales','contracts','合同管理列表','improved','从编辑入口核对订单只读限制','.contract-table tbody [data-action="edit"]','点击编辑，关联订单仅展示，不可新增关联、更换或取消；已关联订单时客户同时锁定。编辑入口为现有功能，操作列位于表格右侧。');
  add('entry-sales-examples','sales','contracts','合同管理列表','improved','从校验示例体验合同提交校验','[data-action="examples"]','点击校验示例，可体验金额一致、金额不一致、订单占用及疑似重复四种场景；订单占用在选择确认和提交时校验，金额在提交时校验。');
  add('entry-orders-detail','orders','orders','订单列表','improved','从订单详情体验创建合同带入','.order-list-scroll .operation [data-action="detail"]','点击操作列的订单详情，再点击立即创建合同；成交金额带入订单总额，客户及关联订单一并带入且不可修改。原订单列表和详情不计为新增。');
  add('entry-approval-detail','budget','approval','审批列表','improved','通过示例：查看AI意见与反馈','.approval-table td:nth-child(4) [data-action="approval-detail"][data-id="contract-feedback-pass-01"]','点击项目合同反馈示例01，切换审批记录后查看通过结果、核验详情及准确性反馈。');
  add('entry-approval-training','budget','approval','审批列表','improved','培训合同示例：查看AI核验意见','.approval-table td:nth-child(4) [data-action="approval-detail"][data-id="contract-training"]','点击培训合同上传申请，再切换审批记录查看AI建议、金额覆盖及需复核明细。原单据入口为现有功能。');
  add('entry-approval-project','budget','approval','审批列表','improved','项目合同示例：查看订单及AI核验','.approval-table td:nth-child(4) [data-action="approval-detail"][data-id="contract-project"]','点击项目合同申请单，在表单核对关联订单六字段，切换审批记录查看AI意见和不通过／需复核明细。原单据入口为现有功能。');
  add('entry-approval-history','budget','contract','合同审批详情','improved','审批记录：查看AI审单意见及反馈','[data-action="contract-section"][data-section="history"]','点击审批记录，可查看AI审单助手意见，再点查看详情查看全部核验结果及准确性反馈。该tab为现有入口，本期增加AI审单展示和反馈。');
  window.ERPContractVersionMarks={versions:[version],marks};
  // Apply the new entry batch once without resetting prior custom edits or deletions.
  window.ERPApplyContractEntryMarks=function(element){
    const key=element.storageKey+':contract-entries-v3';
    try{
      if(localStorage.getItem(key))return;
      const revised=new Set(['contract-entry-sales-view','contract-entry-orders-detail','contract-entry-approval-detail']);
      const current=element.config.marks.map(mark=>revised.has(mark.id)?{...mark,...marks.find(m=>m.id===mark.id)}:mark);
      const additions=marks.filter(m=>m.id.startsWith('contract-entry-')&&(!element.options.module||m.module===element.options.module)&&!current.some(saved=>saved.id===m.id));
      if((additions.length||JSON.stringify(current)!==JSON.stringify(element.config.marks))&&!element.commitConfig({...element.config,marks:[...current,...additions]}))return;
      localStorage.setItem(key,'1');
    }catch{/* storage unavailable: current defaults still include the entries */}
  };
  for(const [name,module] of [['ERPVersionMarks',null],['BudgetIterationMarks','budget']]){
    const config=window[name];if(!config)continue;
    if(!config.versions.some(v=>v.id===version.id))config.versions.push({...version});
    for(const mark of marks.filter(m=>!module||m.module===module&&m.scope==='page'))if(!config.marks.some(m=>m.id===mark.id))config.marks.push({...mark});
  }
})();
