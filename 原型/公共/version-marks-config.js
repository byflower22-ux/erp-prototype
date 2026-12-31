/* Prototype markers; supporting documents are maintained locally. */
window.ERPVersionMarks = {
  "id": "erp-version-marks",
  "versions": [
    {
      "id": "ERP-I003",
      "label": "预算优化"
    },
    {
      "id": "ERP-I006",
      "label": "项目管理与分析"
    },
    {
      "id": "ERP-I008",
      "label": "固定资产优化"
    },
    {
      "id": "ERP-I001",
      "label": "自动审批"
    }
  ],
  "marks": [
    {
      "id": "mark-mvqfo4cc-0nqsw",
      "version": "ERP-I003",
      "type": "improved",
      "title": "优化预算编制及执行",
      "page": "navigation",
      "pageLabel": "公共菜单",
      "description": "",
      "delivery": "",
      "scope": "menu",
      "documents": [],
      "selector": "button[data-page=\"overview\"]"
    },
    {
      "id": "mark-mvqgogss-zdm7t",
      "version": "ERP-I003",
      "type": "improved",
      "title": "预算录入优化",
      "page": "overview",
      "pageLabel": "财务预算概览",
      "description": "",
      "delivery": "",
      "scope": "page",
      "module": "budget",
      "selector": "tr:nth-of-type(1) > td:nth-of-type(2) > div.legacy-ops > button[data-action=\"team-nav\"][data-page=\"budget\"]:nth-of-type(1)",
      "documents": []
    },
    {
      "id": "budget-negative",
      "version": "ERP-I003",
      "type": "improved",
      "page": "budget",
      "pageLabel": "团队预算编制",
      "title": "收入预算允许负数",
      "description": "已确认需求：收入科目在预算编制、预算导入及调整申请中允许负数，支出仍按原金额校验。当前原型仍有非负输入约束，此标记用于研发与测试追踪，不能据此判定已实现。",
      "delivery": "需求规则说明 · 原型尚未完整实现 · 需求 3.2",
      "documents": [],
      "scope": "page",
      "module": "budget",
      "selector": ".annual-table thead"
    },
    {
      "id": "overview-execution",
      "version": "ERP-I003",
      "type": "new",
      "page": "overview",
      "pageLabel": "财务预算概览",
      "title": "执行入口替换原“实际”入口",
      "description": "保留预算、预测及概览表格结构。“执行”携带责任团队与财年，打开唯一预算执行页签；从其他团队再次进入时复用该页签。",
      "delivery": "原型可演示 · 需求 3.1",
      "documents": [],
      "scope": "page",
      "module": "budget",
      "selector": "tr:nth-of-type(1) > td:nth-of-type(2) > div.legacy-ops > button[data-action=\"team-nav\"][data-page=\"execute\"]:nth-of-type(3)"
    },
    {
      "id": "execution-monthly",
      "version": "ERP-I003",
      "type": "new",
      "page": "execute",
      "pageLabel": "月度预算执行",
      "title": "展示预算执行情况",
      "description": "按预算归属月展示预算、实际、当前有效冻结及管控可用额度。实际与冻结支持下钻；收入科目冻结及支出管控额度不适用时显示“—”。",
      "delivery": "原型可演示 · 需求 3.3",
      "documents": [],
      "scope": "page",
      "module": "budget",
      "selector": "div.panel.execution-panel"
    },
    {
      "id": "document-lifecycle",
      "version": "ERP-I003",
      "type": "rule",
      "page": "execute",
      "pageLabel": "冻结与实际状态规则",
      "title": "14 类单据冻结、释放及转已使用",
      "description": "正式提交成功冻结；业务／财务审批中、待支付、支付失败继续冻结。驳回（含退回修改）、撤回或终止成功释放，重新提交成功再冻结。内部调账单财务确认成功、费用记账单整条流程审批通过、其余 12 类单据支付成功后整单转已使用，不存在“部分已使用”。",
      "delivery": "需求规则说明 · 生产事件及接口验证待执行 · 需求第 2 节",
      "documents": [],
      "scope": "page",
      "module": "budget",
      "selector": "thead > tr"
    },
    {
      "id": "mark-mvqh0baw-q8g7m",
      "version": "ERP-I003",
      "type": "improved",
      "title": "导出预算",
      "page": "overview",
      "pageLabel": "财务预算概览",
      "description": "导出预算excel模版不锁定预算金额输入单元格",
      "delivery": "",
      "scope": "page",
      "module": "budget",
      "selector": "button[data-action=\"legacy-existing\"]:nth-of-type(5)",
      "documents": []
    },
    {
      "id": "menu-application",
      "version": "ERP-I003",
      "type": "improved",
      "page": "navigation",
      "pageLabel": "公共菜单",
      "title": "申请菜单进入团队预算调整",
      "description": "通过办公管理“申请”进入团队预算调整申请入口，选择团队及财年后打开独立工作页签。",
      "delivery": "原型可演示；提交与审批为本地模拟",
      "documents": [],
      "scope": "menu",
      "selector": "[data-module=\"budget\"][data-page=\"application\"]"
    },
    {
      "id": "adjustment-entry",
      "version": "ERP-I003",
      "type": "improved",
      "page": "application",
      "pageLabel": "申请入口",
      "title": "团队预算调整申请入口",
      "description": "从办公管理“申请”选择财年与责任团队后打开调整申请页签；同一团队重复打开复用页签。",
      "delivery": "原型可演示 · 需求 3.7",
      "documents": [],
      "scope": "page",
      "module": "budget",
      "selector": ".application-entry"
    },
    {
      "id": "adjustment-request",
      "version": "ERP-I003",
      "type": "new",
      "page": "request",
      "pageLabel": "预算调整申请",
      "title": "预算调整草稿与提交快照",
      "description": "默认当前月，可展开全年；二级科目填写调整后预算及原因，一级自动汇总。草稿按团队保存，未保存关闭需确认，提交后保存只读快照供审批对比。",
      "delivery": "原型可演示本地草稿与提交；不接入真实审批 · 需求 3.7",
      "documents": [],
      "scope": "page",
      "module": "budget",
      "selector": ".application-request-page .panel:last-child"
    },
    {
      "id": "menu-approval",
      "version": "ERP-I003",
      "type": "improved",
      "page": "navigation",
      "pageLabel": "公共菜单",
      "title": "审批菜单进入预算调整审批",
      "description": "通过办公管理“审批”进入预算调整审批列表，再查看本次调整与完整预算。正式规则为整条流程审批通过后生效。",
      "delivery": "原型可演示；正式审批及预算生效待实现",
      "documents": [],
      "scope": "menu",
      "selector": "[data-module=\"budget\"][data-page=\"approval\"]"
    },
    {
      "id": "mark-mvqgpydy-ky37i",
      "version": "ERP-I003",
      "type": "improved",
      "title": "预算调整审批",
      "page": "approval",
      "pageLabel": "approval",
      "description": "",
      "delivery": "",
      "scope": "page",
      "module": "budget",
      "selector": "td:nth-of-type(4)",
      "documents": []
    },
    {
      "id": "adjustment-review",
      "version": "ERP-I003",
      "type": "new",
      "page": "adjustment",
      "pageLabel": "预算调整审批详情",
      "title": "审批详情对比本次调整与完整预算",
      "description": "展示原始预算、提交时调整前预算、调整后、变动金额、变动率及科目原因，可定位完整预算。正式规则为整条流程审批通过后预算生效；当前原型审批仅为本地演示。",
      "delivery": "原型可演示对比；真实流程与生效逻辑待联调 · 需求 3.7",
      "documents": [],
      "scope": "page",
      "module": "budget",
      "selector": ".adjustment-comparison"
    },
    {
      "id": "mark-mw94nbgi-u7z35",
      "version": "ERP-I006",
      "type": "improved",
      "title": "项目成员新增收入比例",
      "page": "navigation",
      "pageLabel": "公共菜单",
      "description": "",
      "delivery": "",
      "scope": "menu",
      "selector": "button[data-page=\"projects\"]",
      "documents": []
    },
    {
      "id": "mark-mw95jua1-r9wle",
      "version": "ERP-I006",
      "type": "improved",
      "title": "新增咨询师角色及收入比例配置",
      "page": "projects",
      "pageLabel": "projects",
      "description": "",
      "delivery": "",
      "scope": "page",
      "module": "project",
      "documents": [],
      "selector": "tr:nth-of-type(1) > td:nth-of-type(12) > button[data-action=\"project-detail\"]:nth-of-type(1)"
    },
    {
      "id": "mark-mw94o8uq-y7ahw",
      "version": "ERP-I006",
      "type": "new",
      "title": "新增项目日程管理",
      "page": "navigation",
      "pageLabel": "公共菜单",
      "description": "",
      "delivery": "",
      "scope": "menu",
      "selector": "button[data-page=\"schedule\"]",
      "documents": []
    },
    {
      "id": "mark-mw94opk0-5xcix",
      "version": "ERP-I006",
      "type": "new",
      "title": "新增项目分析",
      "page": "navigation",
      "pageLabel": "公共菜单",
      "description": "",
      "delivery": "",
      "scope": "menu",
      "selector": "button[data-page=\"project-analysis\"]",
      "documents": []
    },
    {
      "id": "mark-mw94p5bz-wds46",
      "version": "ERP-I006",
      "type": "new",
      "title": "新增项目人效分析",
      "page": "navigation",
      "pageLabel": "公共菜单",
      "description": "",
      "delivery": "",
      "scope": "menu",
      "selector": "button[data-page=\"person-analysis\"]",
      "documents": []
    },
    {
      "id": "mark-mw94poov-dyygp",
      "version": "ERP-I006",
      "type": "new",
      "title": "新增咨询师管理",
      "page": "navigation",
      "pageLabel": "公共菜单",
      "description": "",
      "delivery": "",
      "scope": "menu",
      "selector": "button[data-page=\"consultants\"]",
      "documents": []
    },
    {
      "id": "mark-mwt3whkh-alt82",
      "version": "ERP-I006",
      "type": "improved",
      "title": "新增收入比例",
      "page": "projects",
      "pageLabel": "projects",
      "description": "",
      "delivery": "",
      "scope": "page",
      "module": "project",
      "documents": [],
      "selector": "th:nth-of-type(11)"
    },
    {
      "id": "mark-mwt3x38e-i9d9k",
      "version": "ERP-I006",
      "type": "improved",
      "title": "新增收入比例",
      "page": "projects",
      "pageLabel": "projects",
      "description": "",
      "delivery": "",
      "scope": "page",
      "module": "project",
      "selector": "button[data-action=\"delivery-application\"]:nth-of-type(2)",
      "documents": []
    },
    {
      "id": "asset-number-rule",
      "version": "ERP-I008",
      "type": "rule",
      "title": "固定资产编号按资产分类生成",
      "page": "create",
      "pageLabel": "新增固定资产",
      "description": "自有资产以 BS 开头，租赁资产以 ZL 开头，例如 BS-CE-01-0073 和 ZL-CE-01-0073。流水按属性、类型及子类型分别递增。",
      "delivery": "原型可演示",
      "scope": "page",
      "module": "assets",
      "selector": "#asset-number-rule",
      "documents": []
    },
    {
      "id": "lease-asset-property",
      "version": "ERP-I008",
      "type": "new",
      "title": "新增租赁资产属性",
      "page": "assets",
      "pageLabel": "固定资产",
      "description": "在固定资产列表筛选自有或租赁资产。列表展示当前月租金，分月租金在详情和编辑页查看及维护。",
      "delivery": "原型可演示",
      "scope": "page",
      "module": "assets",
      "selector": "#asset-property-filter",
      "documents": []
    },
    {
      "id": "lease-rent-schedule",
      "version": "ERP-I008",
      "type": "improved",
      "title": "自动生成分月租金，支持按月份调价",
      "page": "create",
      "pageLabel": "新增固定资产",
      "description": "选择租赁资产，填写起租日、租期和初始月租金。从起租当月生成分月金额，调价从生效月份起适用，单月手工金额优先。",
      "delivery": "原型可演示",
      "scope": "page",
      "module": "assets",
      "selector": "#field-property",
      "documents": []
    },
    {
      "id": "lease-stop",
      "version": "ERP-I008",
      "type": "new",
      "title": "租赁资产支持单项及批量停租",
      "page": "assets",
      "pageLabel": "固定资产",
      "description": "在操作列停止租赁，或勾选多项后使用批量操作。填写最后计租日和每项结算租金，停租当月保留结算额，后续月份停止计租。",
      "delivery": "原型可演示",
      "scope": "page",
      "module": "assets",
      "selector": ".batch > summary",
      "documents": []
    },
    {
      "id": "asset-excel",
      "version": "ERP-I008",
      "type": "improved",
      "title": "固定资产模板及导入导出支持租赁资产",
      "page": "assets",
      "pageLabel": "固定资产",
      "description": "批量操作中可下载模板、导入资产及导出列表。租赁资产导入后按起租日、租期和初始月租金生成分月计划，导出列出当前月租金及租赁状态。",
      "delivery": "原型可演示",
      "scope": "page",
      "module": "assets",
      "selector": ".batch",
      "documents": []
    },
    {
      "id": "lease-expenses",
      "version": "ERP-I008",
      "type": "new",
      "title": "按月查看租赁费用明细",
      "page": "lease-expenses",
      "pageLabel": "租赁费用明细",
      "description": "默认按年查看当年费用，可改按月查询。明细以资产和费用月份为单位，展示租赁起租日及应计租金。汇总和 Excel 导出覆盖筛选范围内的全部明细。",
      "delivery": "原型可演示",
      "scope": "page",
      "module": "assets",
      "selector": "#lease-expense-month",
      "documents": []
    },
    {
      "id": "lease-payment",
      "version": "ERP-I008",
      "type": "new",
      "title": "租赁费用按团队分摊并发起付款",
      "page": "lease-expenses",
      "pageLabel": "租赁费用明细",
      "description": "在租赁费用明细勾选当次付款的资产，同一团队合并分摊。每项资产按月记录申请、实付和余额，可分次付款。",
      "delivery": "原型可演示",
      "scope": "page",
      "module": "assets",
      "selector": "#lease-payment-entry",
      "documents": []
    }
  ]
};

for (const [key, page, pageLabel, title, selector, description] of [
  ['reimbursement', 'application', '申请', '报销申请', '[data-application-entry="reimbursement"]', '同步普通报销和项目报销的申请表单、费用及分摊、发票与附件。'],
  ['payment', 'application', '申请', '付款申请', '[data-application-entry="payment"]', '同步普通付款和项目付款的申请表单、收款信息、发票与附件。'],
  ['office-approval', 'approval', '审批', '报销付款审批', '[data-action="office-approval-view"][data-view="expense"]', '在办公管理的审批页切换查看报销付款单据及审批详情。'],
  ['todo', 'navigation', '财务管理', 'AI审单', '[data-module="autoApproval"][data-page="todo"]', '同步财务待办、AI 审批建议、逐项核验、结果反馈和文件预览。']
]) {
  const menu = page === 'navigation';
  window.ERPVersionMarks.marks.push({
    id: 'auto-approval-' + key, version: 'ERP-I001', scope: menu ? 'menu' : 'page', module: menu ? 'autoApproval' : 'budget',
    page, pageLabel, type: 'new', title, description, selector, delivery: 'Demo 可演示', documents: []
  });
}

window.ERPApplyAutoApprovalEntryMarks = function (element) {
  const locations = new Map(['reimbursement','payment','office-approval'].map(key => {
    const mark = element.defaultConfig.marks.find(item => item.id === 'auto-approval-' + key);
    return [mark.id, {mark, previous: '[data-module="autoApproval"][data-page="' + key + '"]'}];
  }));
  let changed = false;
  const marks = element.config.marks.map(current => {
    const location = locations.get(current.id);
    if (!location || current.scope !== 'menu' || current.selector !== location.previous) return current;
    changed = true;
    const {scope, module, page, pageLabel, selector} = location.mark;
    return {...current, scope, module, page, pageLabel, selector};
  });
  if (changed) element.commitConfig({...element.config, marks});
};

const fixedAssetLegacyMarks = new Map(window.ERPVersionMarks.marks.filter(mark => mark.version === 'ERP-I008').map(mark => [mark.id, mark]));
const fixedAssetPublishedMarks = [
  ['asset-number-rule', 'FA-01 按属性和分类生成资产编码', 'rule', 'assets', 'create', '新增固定资产', '#asset-number-rule', '自有资产用 BS，租赁资产用 ZL。按属性、类型和子类型分别递增四位流水。历史编号可用于查询和导入更新。'],
  ['lease-asset-property', 'FA-02 资产属性和更多筛选', 'new', 'assets', 'assets', '固定资产', '[data-action="advanced"]', '在同一台账维护自有和租赁资产。Web 点更多展开资产属性，与时间、类型、单位和状态组合查询。'],
  ['asset-ledger-display', 'FA-03 台账日期和租金展示', 'improved', 'assets', 'assets', '固定资产', '.asset-table thead, .asset-cards .asset-card', '租赁资产展示起租日和当前月租金。资产名称以文本展示，分月租金可从修改页查看。'],
  ['lease-rent-schedule', 'RL-01 生成和调整分月租金', 'improved', 'assets', 'create', '新增固定资产', '#field-property', '选择租赁资产后，填写起租日和初始月租金，按租期生成月租金。按年查看，从生效月调价，改单月通过弹窗并随资产提交。'],
  ['lease-stop', 'RL-02 单项和批量停租', 'new', 'assets', 'assets', '固定资产', '[data-action="batch-stop-lease"]', '在操作列或批量菜单停租，确认最后计租日及每项结算租金。停租后的月份停止计租。'],
  ['asset-excel', 'FA-04 下载模板、导入和导出', 'improved', 'assets', 'assets', '固定资产', '[data-action="download-template"]', '资产属性紧跟资产编号。导入沿用 P 列使用人工号并带出团队，租赁资产自动生成月租金。台账导出显示当前月租金。'],
  ['lease-expenses', 'RL-03 租赁费用按年或按月查询', 'new', 'assets', 'lease-expenses', '租赁费用明细', '#lease-expense-month', '默认按年展示当年。每项资产每月一条，可按团队多选并导出筛选范围内的全部页。'],
  ['lease-expense-sync', 'RL-04 月初生成和资产台账同步', 'rule', 'assets', 'lease-expenses', '租赁费用明细', '.expense-summary', '每月 1 日起生成当月费用。新增、删除和有效租金调整同步，付款申请中或已付款的月份锁定租金。'],
  ['lease-payment', 'RL-05 批量申请付款和团队分摊', 'new', 'assets', 'lease-expenses', '租赁费用明细', '#lease-payment-entry', '同月份、同出租方的待付款明细可多选，按每条全额申请。先核对团队汇总，再带入原付款表单和团队负责人。'],
  ['lease-payment-state', 'RL-06 逐条付款状态和付款单号', 'rule', 'assets', 'lease-expenses', '租赁费用明细', '#lease-expense-payment-status', '明细使用待付款、付款申请中、已付款三种状态。申请中和已付款显示关联单号，并拦截重复申请。'],
  ['inventory-menu', 'IV-01 新增资产盘点入口', 'new', 'inventory', 'navigation', '物资管理', '[data-module="inventory"][data-page="inventory"]', '进入盘点计划列表，发起盘点并跟踪提交和复核。详情显示通知设置与盘点结果。'],
  ['inventory-list', 'IV-01 日期筛选和计划操作', 'improved', 'inventory', 'inventory', '资产盘点', '#task-filter', '分别按开始、结束日期范围筛选。未开始可删除，满足条件可修改或延长截止日期，进行中可中止。'],
  ['inventory-create', 'IV-02 发起计划和勾选资产', 'new', 'inventory', 'inventory-create', '发起资产盘点', '#asset-picker-heading', '按年月日设定起止日期，搜索和筛选后多选资产，跨页保留已选项。'],
  ['inventory-notify', 'IV-03 设置发送时间和渠道', 'new', 'inventory', 'inventory-create', '发起资产盘点', '#plan-notice-heading', '默认开始日北京时间 09:00，发送时间须在当前时间之后。可多选邮箱、企微和博商管理 APP。'],
  ['inventory-progress', 'IV-05 复核数量、复核率和计划进度', 'improved', 'inventory', 'inventory-detail', '盘点计划详情', '#task-progress-heading', '人工通过和退回计入复核数量。复核率按已提交记录数计算，自动跳过只计入分母。'],
  ['inventory-export', 'IV-07 导出盘点结果', 'new', 'inventory', 'inventory-detail', '盘点计划详情', '[data-action="export-results"]', '按当前处理状态筛选导出本计划各资产最新一轮的盘点记录，支持 Excel。'],
  ['inventory-review', 'IV-06 逐项复核、退回和超期处理', 'rule', 'inventory', 'inventory-line', '资产盘点记录', '.record-page > .page-heading', '退回直接在原计划按资产发复盘通知，消息打开该资产。截止后自动跳过待复核记录，超期未提交的只保留查看。'],
  ['inventory-employee', 'IV-04 员工 H5 入口', 'new', 'inventory', 'inventory', '资产盘点', '.page-heading a[href="mobile.html"]', '员工从通知进入个人盘点，在 H5 的版本标记中可继续查看消息、清单、结果和照片的改动。'],
  ['resignation-handover', 'EX-01 离职单逐项指定资产接收人', 'improved', 'budget', 'resignation-apply', '新增离职单', '.resignation-assets', '已有资产按类别展开，展示编码、名称、属性和资产接收人。每项须通过弹窗单选接收人。'],
  ['resignation-extra-code', 'EX-02 补充资产编码和提交校验', 'rule', 'budget', 'resignation-apply', '新增离职单', '.resignation-extra-row', '勾选补充资产后须填写资产编码。编码和接收人随草稿保存并带入审批详情。'],
  ['resignation-snapshot', 'EX-03 审批查看资产交接快照', 'improved', 'budget', 'resignation-detail', '离职单详情', '.resignation-assets', '审批查看送审时的已有资产、资产接收人及补充资产编码。']
].map(([id, title, type, module, page, pageLabel, selector, description]) => ({
  id, title, type, module, page, pageLabel, selector, description, version: 'ERP-I008',
  scope: page === 'navigation' ? 'menu' : 'page', delivery: 'Demo 可演示', documents: id === 'inventory-employee' ?
    [{title: '带标记的员工盘点 H5', url: '原型/物资管理/资产盘点/mobile.html?marks=1'}] : []
}));
const fixedAssetEntryMarks = [
  ['fixed-assets-menu', 'FA-02 固定资产入口', 'assets', '物资管理 → 固定资产', '[data-module="assets"][data-page="assets"]', '进入固定资产台账，可筛选自有和租赁资产，并切换到租赁费用明细。'],
  ['resignation-application-menu', 'EX-01 申请入口', 'budget', '办公管理 → 申请', '[data-module="budget"][data-page="application"]', '从申请页打开离职单，逐项选择已有资产接收人，并填写补充资产编码。'],
  ['resignation-approval-menu', 'EX-03 审批入口', 'budget', '办公管理 → 审批', '[data-module="budget"][data-page="approval"]', '从审批列表查询离职单，查看送审时的资产、接收人和补充资产编码。']
].map(([id, title, module, pageLabel, selector, description]) => ({
  id, title, module, pageLabel, selector, description, version: 'ERP-I008', page: 'navigation', scope: 'menu',
  type: 'improved', delivery: 'Demo 可演示', documents: []
}));
const fixedAssetPageEntryMarks = [
  ['asset-create-entry', 'FA-01 新增固定资产入口', 'improved', 'assets', 'assets', '固定资产', '.list-toolbar [data-action="create"]', '点击新增，选择资产属性、类型和子类型，提交后按规则取号。'],
  ['asset-batch-entry', 'FA-04 批量操作入口', 'improved', 'assets', 'assets', '固定资产', '.batch > summary', '展开批量操作，查看新版模板、导入、导出和批量停止租赁入口。'],
  ['lease-edit-entry', 'RL-01 租赁资产修改入口', 'improved', 'assets', 'assets', '固定资产', '[data-action="edit"][data-lease-asset]', '进入租赁资产编辑页，按年查看分月租金，维护调价和改单月。'],
  ['lease-stop-entry', 'RL-02 单项停止租赁入口', 'new', 'assets', 'assets', '固定资产', '[data-action="stop-lease"]', '从资产行发起停租，确认最后计租日和停租当月结算额。'],
  ['lease-expenses-entry', 'RL-03 租赁费用明细入口', 'new', 'assets', 'assets', '固定资产', '.asset-view-tabs [data-key="lease-expenses"]', '从台账上方进入租赁费用明细，可按年、按月和使用团队查询。'],
  ['lease-expenses-export-entry', 'RL-03 租赁费用导出入口', 'new', 'assets', 'lease-expenses', '租赁费用明细', '[data-action="export-expenses"]', '导出当前筛选范围内的全部明细及付款单号。'],
  ['inventory-launch-entry', 'IV-02 发起盘点入口', 'new', 'inventory', 'inventory', '资产盘点', '.delivery-toolbar [data-action="create"]', '打开发起盘点表单，设置日期、通知时间和渠道，并选择盘点资产。'],
  ['resignation-apply-entry', 'EX-01 离职单申请入口', 'improved', 'budget', 'application', '申请', '[data-application-entry="resignation"]', '点击离职单进入申请，按资产填写接收人和补充资产编码。'],
  ['resignation-review-entry', 'EX-03 离职单审批详情入口', 'improved', 'budget', 'approval', '审批', 'tr[data-resignation] .approval-row-actions [data-action="approval-detail"], .resignation-approval-card footer [data-action="approval-detail"]', '从审批列表离职单记录的详情入口查看提交时的资产和交接信息。']
].map(([id, title, type, module, page, pageLabel, selector, description]) => ({
  id, title, type, module, page, pageLabel, selector, description, version: 'ERP-I008', scope: 'page',
  delivery: 'Demo 可演示', documents: []
}));
const fixedAssetLogMark = {
  id: 'asset-operation-log', title: 'FA-05 固定资产记录入口', type: 'improved', module: 'assets',
  page: 'assets', pageLabel: '固定资产', selector: '[data-action="records"]', version: 'ERP-I008', scope: 'page',
  description: '从资产行打开操作日志和审批日志。租赁新增、导入、调价、改单月、停租及付款审批等操作随资产留痕。',
  delivery: 'Demo 可演示', documents: []
};
window.ERPVersionMarks.marks = window.ERPVersionMarks.marks.filter(mark => mark.version !== 'ERP-I008')
  .concat(fixedAssetPublishedMarks, fixedAssetEntryMarks, fixedAssetPageEntryMarks, fixedAssetLogMark);

window.ERPInventoryMobileMarks = {
  id: 'fixed-asset-inventory-h5', versions: [{id: 'ERP-I008', label: '固定资产优化'}],
  marks: [
    ['inventory-h5-login', '博商管理登录和通知链接', 'login', '.h5-login', '登录后进入通知指定的个人盘点任务。'],
    ['inventory-h5-inbox', '盘点消息与提交进度', 'inbox', '.h5-inbox-header', '每条消息显示计划状态、盘点日期、已提交项数和各资产处理状态数量。'],
    ['inventory-h5-list', '个人资产清单与处理状态', 'plan', '.h5-assets', '逐项显示处理状态。点击资产进入详情，可分别填写和提交。'],
    ['inventory-h5-details', '单项盘点和提交', 'asset', '.h5-asset-detail', '填写本项结果后直接提交，可继续盘点下一项。照片按类分行，支持示例、多图和大图预览。']
  ].map(([id, title, page, selector, description]) => ({id, title: 'IV-04 ' + title, page, selector, description,
    version: 'ERP-I008', type: 'improved', documents: []}))
};

window.ERPApplyFixedAssetMarks = function (element) {
  try {
    if (!element.config.versions.some(version => version.id === 'ERP-I008')) return;
    const scopeKey = element.storageKey + ':ERP-I008-scope-v2';
    const entryKey = element.storageKey + ':ERP-I008-entry-v1';
    const pageEntryKey = element.storageKey + ':ERP-I008-page-entry-v1';
    const detailKey = element.storageKey + ':ERP-I008-remove-detail-v1';
    const logKey = element.storageKey + ':ERP-I008-operation-log-v1';
    const loadScope = !localStorage.getItem(scopeKey);
    const loadEntries = !localStorage.getItem(entryKey);
    const loadPageEntries = !localStorage.getItem(pageEntryKey);
    const removeDetail = !localStorage.getItem(detailKey);
    const loadLog = !localStorage.getItem(logKey);
    if (!loadScope && !loadEntries && !loadPageEntries && !removeDetail && !loadLog) return;
    const defaults = new Map(element.defaultConfig.marks.map(mark => [mark.id, mark]));
    const marks = element.config.marks.filter(mark => !removeDetail || mark.version !== 'ERP-I008' || mark.id !== 'lease-detail-entry').map(current => {
      if (removeDetail && current.version === 'ERP-I008' && current.id === 'asset-ledger-display') {
        const revised = {...current};
        const updated = defaults.get(current.id);
        if (updated && current.title === 'FA-03 台账日期、租金和详情入口') revised.title = updated.title;
        if (updated && current.description === '租赁资产展示起租日和当前月租金。资产名称以文本展示，详情从操作入口打开。') revised.description = updated.description;
        return revised;
      }
      const legacy = fixedAssetLegacyMarks.get(current.id);
      const updated = defaults.get(current.id);
      if (!loadScope || !legacy || !updated || current.version !== legacy.version) return current;
      const merged = {...current};
      for (const field of ['title', 'selector', 'description', 'documents']) {
        if (JSON.stringify(current[field]) === JSON.stringify(legacy[field])) merged[field] = updated[field];
      }
      return merged;
    });
    const ids = new Set(marks.map(mark => mark.id));
    if (loadScope) marks.push(...fixedAssetPublishedMarks.filter(mark => defaults.has(mark.id) && !ids.has(mark.id) &&
      !localStorage.getItem(element.storageKey + ':' + mark.id + '-v1')));
    if (loadEntries) marks.push(...fixedAssetEntryMarks.filter(mark => defaults.has(mark.id) && !ids.has(mark.id)));
    if (loadPageEntries) marks.push(...fixedAssetPageEntryMarks.filter(mark => defaults.has(mark.id) && !ids.has(mark.id)));
    if (loadLog && defaults.has(fixedAssetLogMark.id) && !ids.has(fixedAssetLogMark.id)) marks.push(fixedAssetLogMark);
    if (JSON.stringify(marks) !== JSON.stringify(element.config.marks) && !element.commitConfig({...element.config, marks})) return;
    if (loadScope) localStorage.setItem(scopeKey, '1');
    if (loadEntries) localStorage.setItem(entryKey, '1');
    if (loadPageEntries) localStorage.setItem(pageEntryKey, '1');
    if (removeDetail) localStorage.setItem(detailKey, '1');
    if (loadLog) localStorage.setItem(logKey, '1');
  } catch {
    // The project defaults are still available without browser storage.
  }
};
