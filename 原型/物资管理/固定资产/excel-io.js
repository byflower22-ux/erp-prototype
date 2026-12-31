(function () {
  'use strict';

  const M = FixedAssetsModel;
  const sheetName = '固定资产列表';
  const templateColumns = [
    '资产编号(新增时为空)', '资产属性', '*资产名称', '*原资产编号', '规格', '*资产单位', '*资产类型', '*资产子类型名称',
    '配置项', '*数量', '购置日期', '购置渠道', '购置人(工号)', '使用年限(月)', '购入金额', '使用人(工号)',
    '折旧公式', '原使用人', '*使用状态', '备注', '出租方', '租赁起租日', '租期(月)', '初始月租金(元)'
  ];
  const exportColumns = [
    '资产名称', '资产编号', '资产属性', '原资产编号', '规格', '型号', '单位', '资产类型', '配置/价格', '数量', '购置日期',
    '购置渠道', '购入金额(元)', '折旧金额(元)', '剩余价值(元)', '购置人', '使用年限(月)', '目前位置',
    '使用存放点', '使用人', '原使用人', '使用团队', '使用部门', '使用状态', '备注', '出租方',
    '租赁起租日', '租期(月)', '初始月租金(元)', '当前月租金(元)'
  ];
  const originalCategories = [
    ['电子设备', '笔记本电脑', '电脑主机', '显示器', '电脑一体机', '打印机', '手机', '录音笔', '移动硬盘',
      '路由器', '交换机', '服务器', '转换系统', '门禁系统', '监控系统', '网关', '终端机', '打发票机', '防火墙',
      'wiiP点', '翻页笔', '其他'],
    ['电器设备', '电视机', '冰箱', '微波炉', '咖啡机', '饮水机', '空气净化器', '空调', '其他'],
    ['影音设备', '摄像器材', '照相机', '摄影机', '投影仪', '音响', '无线麦克风', '话筒', 'L屏', '调音台', '直播器材', '其他'],
    ['家具家私', '机柜', '保险柜', '白板', '办公椅', '办公桌', '推柜', '会议椅', '会议桌', '沙发', '茶几', '书柜', '壁柜', '椅子', '桌子', '货架', '其他'],
    ['其他低值易耗品', '风扇', '资料展架', '挂钟', '鼠标', '键盘', '电话机', '茶具', '转接头', '其他']
  ];
  const originalChannels = ['手机购销群', '家具购销群', '电器购销群', '音麦购销群', '利时家具', '欧亿达家具',
    '中达-投影设备', '索尼供货商', '皓韵传媒-音响灯光', '京东', '凯智星供应商', '领航供应商', '同警吕音响投影',
    '喜路通信供应商', '苏州福朗家具', '佛山邦卓家具', '佛山唯为家具', 'CUE翻页笔采购售后', '品世纪遮阳窗帘',
    '中创世纪-影音设备', '利时', '凯智星', '总部购买', '长沙星众电子科技-供应商', '未知供应商', '线下大润发',
    '顺为宏业科技', '上饶富泰网络', '小熊U租', '俊业之星科技', '迅维', '美林家具'];
  const excelScript = new URL('../../项目管理/项目管理优化/vendor/exceljs-4.4.0.min.js', document.currentScript.src).href;
  let loading;
  function loadExcel() {
    if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = excelScript;
      const failed = () => {
        clearTimeout(timer);
        script.remove();
        loading = null;
        reject(new Error('Excel 组件加载失败，请重试'));
      };
      const timer = setTimeout(failed, 12000);
      script.onload = () => {
        clearTimeout(timer);
        if (window.ExcelJS) resolve(window.ExcelJS);
        else failed();
      };
      script.onerror = failed;
      document.head.append(script);
    });
    return loading;
  }

  function normalized(value) {
    const label = value.trim().replace(/^\*+\s*/, '').replace(/（/g, '(').replace(/）/g, ')');
    if (['起租日期', '租赁开始日期'].includes(label)) return '租赁起租日';
    if (['租赁月份', '租赁月数'].includes(label)) return '租期(月)';
    if (['起租月租金', '起租月租金(元)', '初始月租金'].includes(label)) return '初始月租金(元)';
    return label;
  }
  const acceptedHeaders = new Set(templateColumns.map(normalized));
  const number = '资产编号(新增时为空)', property = '资产属性', name = '资产名称', originalNumber = '原资产编号';
  const spec = '规格', unit = '资产单位', type = '资产类型', subtype = '资产子类型名称', config = '配置项';
  const quantity = '数量', purchasedAt = '购置日期', channel = '购置渠道', buyer = '购置人(工号)', months = '使用年限(月)';
  const cost = '购入金额', employee = '使用人(工号)', method = '折旧公式', formerUser = '原使用人', status = '使用状态', remark = '备注';
  const lessor = '出租方', startDate = '租赁起租日', term = '租期(月)', rent = '初始月租金(元)';
  const textFields = [
    ['name', name], ['originalNumber', originalNumber], ['spec', spec], ['unit', unit], ['config', config], ['channel', channel],
    ['months', months], ['cost', cost], ['method', method], ['formerUser', formerUser], ['status', status], ['remark', remark]
  ];

  function valueOf(cell) {
    if (cell instanceof Date) return cell;
    if (cell && typeof cell === 'object') {
      // Workbooks are read as data. Excel supplies any cached formula results.
      if ('result' in cell) return valueOf(cell.result);
      if (cell.richText) return cell.richText.map(part => part.text).join('');
      return cell.text ?? '';
    }
    return cell ?? '';
  }

  function excelDate(value, date1904) {
    if (value instanceof Date) return Number.isNaN(value.valueOf()) ? '' : value.toISOString().slice(0, 19);
    if (typeof value === 'number') {
      const first = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, value < 60 ? 31 : 30);
      if ((!date1904 && (value < 1 || Math.floor(value) === 60)) || value < 0) return '';
      const date = new Date(first + Math.round(value * 86400) * 1000);
      return Number.isNaN(date.valueOf()) || date.getUTCFullYear() > 9999 ? '' : date.toISOString().slice(0, 19);
    }
    const parts = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(String(value).trim());
    if (!parts || parts[1] === '0000') return '';
    const date = parts.slice(1, 4).map(part => part.padStart(2, '0')).join('-');
    const time = parts.slice(4, 7).map(part => (part || '00').padStart(2, '0')).join(':');
    const parsed = new Date(date + 'T' + time + 'Z');
    return Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 19) !== date + 'T' + time ? '' : date + 'T' + time;
  }

  function category(typeValue, subtypeValue) {
    const label = value => value.replace(/^[A-Za-z0-9]+-/, '');
    if (Object.hasOwn(M.categories, typeValue) && M.categories[typeValue].includes(subtypeValue)) return [typeValue, subtypeValue];
    const legacyTypes = {'电子设备': '电脑设备', 'A-电子设备': '电脑设备', '影音设备': '电器设备', '家具家私': '办公家具'};
    const byName = legacyTypes[typeValue] || label(typeValue);
    const subName = {'台式电脑': '电脑主机', '手机': '手机(数码通讯设备)'}[label(subtypeValue)] || label(subtypeValue);
    const typeKey = (byName === '电脑设备' && subName === '手机(数码通讯设备)') ? 'EE-数码通讯设备' :
      Object.keys(M.categories).find(key => key === typeValue || key.split('-')[0] === typeValue || label(key) === byName);
    const subKey = M.categories[typeKey]?.find(key => key === subtypeValue || key.split('-')[0] === subtypeValue || label(key) === subName);
    return subKey ? [typeKey, subKey] : [];
  }

  function applyRow(row, current, date1904) {
    const get = key => String(row[key] ?? '').trim();
    const original = current ? {...M.blank(), ...current, ...M.classification(current)} : M.blank();
    const asset = {...original};
    const errors = [];
    const removedMonths = new Set();
    for (const [key, label] of textFields) if (get(label)) asset[key] = get(label);

    const rental = M.assetProperties[1];
    const leaseFields = [lessor, startDate, term, rent];
    asset.property = get(property) || (current ? M.assetProperty(current) : leaseFields.some(get) ? rental : M.assetProperties[0]);
    const leased = M.isLeased(asset);
    if (!M.assetProperties.includes(asset.property)) errors.push('资产属性须为自有资产或租赁资产');
    if (!leased && leaseFields.some(get)) errors.push('填写租赁字段时，资产属性须为租赁资产');
    if (current && M.isLeased(current) !== leased) errors.push('更新资产时请保持原资产属性');
    if (!asset.name) errors.push('请填写资产名称');
    if (!current && !leased && !asset.originalNumber) errors.push('请填写原资产编号');
    if (!M.units.includes(asset.unit)) errors.push('资产单位无效，请按模板选择');

    const [typeKey, subKey] = category(get(type) || asset.type, get(subtype) || asset.subtype);
    if (!typeKey) errors.push('资产类型或子类型无匹配编码，请参照模板的「原型资产分类」');
    else if (current && (original.type !== typeKey || original.subtype !== subKey)) {
      errors.push('已编号资产的类型和子类型不可修改');
    } else [asset.type, asset.subtype] = [typeKey, subKey];

    asset.quantity = get(quantity) || asset.quantity;
    if (!/^\d+$/.test(asset.quantity) || !Number.isSafeInteger(Number(asset.quantity)) || Number(asset.quantity) < 1) {
      errors.push('数量须为正整数');
    }
    if (!leased) {
      if (get(purchasedAt)) asset.purchasedAt = excelDate(row[purchasedAt], date1904);
      if (!asset.purchasedAt) errors.push('请填写有效的购置日期');
    }
    if ((!current && !get(status)) || !M.statuses.includes(asset.status)) errors.push('请填写有效的使用状态');
    if (get(months) && (!/^\d+$/.test(asset.months) || !Number.isSafeInteger(Number(asset.months)))) {
      errors.push('使用年限须为非负整数');
    }
    if (get(cost) && (!/^\d+(?:\.\d+)?$/.test(asset.cost) || !Number.isFinite(Number(asset.cost)))) errors.push('购入金额须为非负数字');
    if (get(method) && asset.method !== '年限法') errors.push('折旧公式须为年限法');
    if (asset.remark.length > 100) errors.push('备注最多100字');
    for (const [label, key] of [[buyer, 'buyerId'], [employee, 'userId']]) {
      const id = get(label);
      if (!id) continue;
      if (!M.person(id)) errors.push(label + '未匹配到人员');
      else asset[key] = id;
    }
    if (leased && !current && !get(employee)) asset.userId = '';
    if (get(employee)) {
      delete asset.userName;
      delete asset.useTeam;
    }
    if (leased) {
      const lease = {...M.blankLease(), ...asset.lease};
      lease.lessor = get(lessor) || lease.lessor;
      if (get(startDate)) lease.startDate = excelDate(row[startDate], date1904).slice(0, 10);
      lease.term = get(term) || lease.term;
      lease.monthlyRent = get(rent) || lease.monthlyRent;
      if (!lease.lessor) errors.push('请填写出租方');
      if (!lease.startDate) errors.push('请填写有效的租赁起租日');
      const range = /^\d+$/.test(lease.term) && M.leaseRange(lease);
      if (!range) errors.push('租期须为有效的正整数月');
      if (M.amountCents(lease.monthlyRent) === null) errors.push('初始月租金须为非负数字，最多两位小数');
      if (lease.stop && !M.validStopDate(lease, lease.stop.lastDate)) errors.push('已有最后计租日须在新租期内');
      if (M.leaseRange(original.lease || {}) && M.amountCents(original.lease.monthlyRent) !== null &&
          M.amountCents(lease.monthlyRent) !== M.amountCents(original.lease.monthlyRent)) {
        errors.push('已有租金计划请在资产页面登记调价');
      }
      if (range) {
        const withinTerm = item => {
          if (!M.outsideLeasePeriod(lease, item)) return true;
          removedMonths.add(item.period || item.year + '-' + item.month);
          return false;
        };
        lease.rates = lease.rates.filter(withinTerm);
        lease.charges = lease.charges.filter(withinTerm);
      }
      asset.lease = lease;
    }
    const issue = current && M.rentChangeIssue(current, asset);
    if (issue) errors.push(issue);
    return {asset, errors, removedMonths: [...removedMonths].sort()};
  }

  async function readImport(file) {
    if (!/\.xlsx$/i.test(file.name)) throw new Error('请选择 .xlsx 格式的固定资产导入模板');
    const ExcelJS = await loadExcel();
    const book = new ExcelJS.Workbook();
    try { await book.xlsx.load(await file.arrayBuffer()); }
    catch { throw new Error('无法读取 Excel，请核对文件是否为有效的 .xlsx 工作簿'); }
    const sheet = book.getWorksheet(sheetName);
    if (!sheet) throw new Error('未找到「固定资产列表」工作表，请使用下载的导入模板');
    const headers = new Map();
    sheet.getRow(1).eachCell((cell, column) => {
      const label = normalized(String(valueOf(cell.value)));
      if (acceptedHeaders.has(label)) headers.set(label, column);
    });
    if (![number, name, originalNumber, unit, type, subtype, quantity, status].every(key => headers.has(key))) {
      throw new Error('导入表头不完整，请使用「下载模板」取得的文件');
    }
    const data = [];
    sheet.eachRow((source, line) => {
      if (line === 1) return;
      const values = Object.fromEntries([...headers].map(([key, column]) => [key, valueOf(source.getCell(column).value)]));
      if (Object.values(values).some(value => String(value).trim() !== '')) data.push({line, values});
    });
    if (!data.length) throw new Error('模板中没有可导入的资产记录');
    return {data, date1904: Boolean(book.properties.date1904)};
  }

  function previewImport(input, current) {
    const byNumber = new Map();
    for (const asset of current) {
      for (const number of M.assetNumbers(asset)) byNumber.set(number.toUpperCase(), asset);
    }
    for (const asset of current) byNumber.set(asset.number.toUpperCase(), asset);
    const used = new Set();
    const entries = [];
    const errors = [];
    for (const {line, values} of input.data) {
      const code = String(values[number] ?? '').trim().toUpperCase();
      const existing = byNumber.get(code);
      const duplicate = existing && used.has(existing.id);
      if (code && (!existing || existing.deleted || duplicate)) {
        errors.push({line, message: '资产编号 ' + code + (duplicate ? ' 对应资产在模板中重复' : ' 未匹配到可更新资产，新增时请留空')});
        continue;
      }
      if (existing) used.add(existing.id);
      const result = applyRow(values, existing, input.date1904);
      if (result.errors.length) errors.push({line, message: result.errors.join('；')});
      else entries.push({line, asset: result.asset, existing, removedMonths: result.removedMonths});
    }
    return {entries, errors};
  }

  function formatHeader(sheet, accentFrom = Infinity, accentColumn) {
    sheet.getRow(1).height = 30;
    sheet.getRow(1).eachCell((cell, column) => {
      cell.alignment = {vertical: 'middle', horizontal: 'center', wrapText: true};
      cell.fill = {type: 'pattern', pattern: 'solid', fgColor: {argb: column >= accentFrom || column === accentColumn ? 'FFE3EEFA' : 'FFF1F3F8'}};
      cell.font = {name: 'Microsoft YaHei', size: 10, bold: true, color: {argb: 'FF232B38'}};
    });
  }

  async function downloadTemplate() {
    const ExcelJS = await loadExcel();
    const book = new ExcelJS.Workbook();
    book.creator = 'ERP 固定资产';
    const sheet = book.addWorksheet(sheetName, {views: [{state: 'frozen', ySplit: 1, showGridLines: false}]});
    sheet.columns = templateColumns.map(label => ({header: label, width: Math.max(13, label.length * 2.15)}));
    for (const col of [1, 3, 4, 5, 7, 8, 11, 16, 21, 22]) sheet.getColumn(col).width = col === 3 ? 30 : 22;
    for (const col of [1, 4, 13, 16]) sheet.getColumn(col).numFmt = '@';
    sheet.getColumn(11).numFmt = 'yyyy-mm-dd hh:mm:ss';
    sheet.getColumn(22).numFmt = 'yyyy-mm-dd';
    sheet.getColumn(24).numFmt = '0.00';
    formatHeader(sheet, 21, 2);
    const legacy = book.addWorksheet('Sheet1');
    originalCategories.forEach((values, index) => { legacy.getColumn(index + 1).values = values; });
    for (let col = 1; col <= originalCategories.length; col++) legacy.getColumn(col).width = 20;
    formatHeader(legacy);
    const channels = book.addWorksheet('购置渠道');
    channels.getColumn(1).values = originalChannels;
    channels.getColumn(1).width = 28;
    const types = book.addWorksheet('原型资产分类');
    Object.entries(M.categories).forEach(([label, subtypes], index) => {
      const column = types.getColumn(index + 1);
      column.values = [label, ...subtypes];
      column.width = 24;
      book.definedNames.add("'原型资产分类'!$" + column.letter + '$2:$' + column.letter + '$' + (subtypes.length + 1),
        'AssetSubtype' + (index + 1));
    });
    book.definedNames.add("'原型资产分类'!$A$1:$" + types.getColumn(Object.keys(M.categories).length).letter + '$1', 'AssetTypeLabels');
    formatHeader(types);
    const dropdown = (address, formula) => sheet.dataValidations.add(address,
      {type: 'list', allowBlank: true, showErrorMessage: true, formulae: [formula]});
    for (const [column, values] of [['F', M.units], ['Q', ['年限法']], ['S', M.statuses], ['B', M.assetProperties]]) {
      dropdown(column + '2:' + column + '2001', '"' + values.join(',') + '"');
    }
    dropdown('G2:G2001', 'AssetTypeLabels');
    dropdown('H2:H2001', 'INDIRECT("AssetSubtype"&MATCH($G2,AssetTypeLabels,0))');
    const notes = book.addWorksheet('填写说明');
    notes.columns = [{header: '适用场景', width: 20}, {header: '填写要求', width: 91}];
    notes.addRows([
      ['新增', '资产编号留空。自有资产以 BS 开头，租赁资产以 ZL 开头。按资产分类取号。'],
      ['更新', '填写台账资产编号。可以用同一资产的历史编号。空白字段沿用原值，资产属性保持原值。'],
      ['公共必填', '新增填写名称、单位、资产类型及子类型、数量和使用状态。'],
      ['自有资产', '资产属性留空或填自有资产。新增须填写原资产编号和购置日期。'],
      ['租赁资产', '购置日期留空，填写出租方、租赁起租日、租期和初始月租金。租期为正整数月，初始月租金可为 0。'],
      ['分月租金', '系统从起租当月生成租期内每月租金。调价和单月调整在资产页面维护。'],
      ['资产分类', '选择「原型资产分类」支持的类型及子类型。'],
      ['使用人及团队', '在 P 列填写使用人工号。系统按工号匹配人员并自动带出使用团队。'],
      ['日期', '使用 Excel 日期或 YYYY-MM-DD 文本。购置日期可包含时分秒。']
    ]);
    notes.getColumn(2).alignment = {wrapText: true, vertical: 'middle'};
    notes.eachRow(row => {row.height = 32;});
    formatHeader(notes);
    await downloadWorkbook(book, '固定资产导入模板.xlsx');
  }

  const asNumber = value => value !== '' && value != null && Number.isFinite(Number(value)) ? Number(value) : null;
  function asDate(value) {
    if (!value) return null;
    const date = new Date(value.length === 10 ? value + 'T00:00:00Z' : value.replace(' ', 'T') + 'Z');
    return Number.isNaN(date.valueOf()) ? null : date;
  }
  function exportRow(asset, date) {
    const leased = M.isLeased(asset);
    const lease = asset.lease || M.blankLease();
    const owner = M.assignment(asset);
    const classification = M.classification(asset);
    const buyerName = M.person(asset.buyerId)?.name;
    return [
      asset.name, asset.number, M.assetProperty(asset), asset.originalNumber, asset.spec, asset.model, asset.unit,
      [classification.type, classification.subtype].filter(Boolean).join('/'),
      [asset.config, asset.configPrice].filter(Boolean).join('/'), asNumber(asset.quantity), leased ? null : asDate(asset.purchasedAt),
      leased ? '' : asset.channel, leased ? null : asNumber(asset.cost), leased ? null : asNumber(asset.depreciation),
      leased ? null : asNumber(asset.remaining), leased ? '' : buyerName, leased ? null : asNumber(asset.months),
      asset.location, asset.storagePoint, owner.name, asset.formerUser, owner.team, owner.department, asset.status, asset.remark,
      leased ? lease.lessor : '', leased ? asDate(lease.startDate) : null,
      leased ? asNumber(lease.term) : null, leased ? asNumber(lease.monthlyRent) : null,
      leased ? asNumber(M.currentRent(lease, date)) : null
    ];
  }

  async function exportFile(assets, title) {
    const ExcelJS = await loadExcel();
    const book = new ExcelJS.Workbook();
    book.creator = 'ERP 固定资产';
    const sheet = book.addWorksheet(sheetName, {views: [{state: 'frozen', ySplit: 1}]});
    sheet.columns = exportColumns.map(header => ({header, width: Math.max(14, header.length * 2.3)}));
    for (const column of [1, 2, 4, 5, 8, 23, 25]) sheet.getColumn(column).width = column === 4 ? 21 : 34;
    const date = new Date();
    for (const asset of assets) sheet.addRow(exportRow(asset, date));
    sheet.getColumn(11).numFmt = 'yyyy-mm-dd hh:mm:ss';
    sheet.getColumn(27).numFmt = 'yyyy-mm-dd';
    for (const column of [13, 14, 15, 29, 30]) sheet.getColumn(column).numFmt = '#,##0.00';
    for (const column of [2, 4]) sheet.getColumn(column).numFmt = '@';
    sheet.autoFilter = {from: {row: 1, column: 1}, to: {row: assets.length + 1, column: exportColumns.length}};
    formatHeader(sheet, 26, 3);
    await downloadWorkbook(book, title + M.businessDate(date) + '.xlsx');
  }

  async function exportLeaseExpenses(entries, period) {
    const ExcelJS = await loadExcel();
    const book = new ExcelJS.Workbook();
    book.creator = 'ERP 固定资产';
    const title = '租赁费用明细';
    const sheet = book.addWorksheet(title, {views: [{state: 'frozen', ySplit: 1}]});
    const widths = [14, 28, 23, 16, 24, 20, 16, 24, 19, 19, 16, 27];
    const columns = [...M.leaseExpenseColumns, ...M.leasePaymentColumns];
    sheet.columns = columns.map((header, index) => ({header, width: widths[index]}));
    const amountColumn = M.leaseExpenseColumns.length;
    sheet.getColumn(1).numFmt = '@';
    sheet.getColumn(3).numFmt = '@';
    sheet.getColumn(4).numFmt = 'yyyy-mm-dd';
    for (const column of [amountColumn, amountColumn + 1, amountColumn + 2]) sheet.getColumn(column).numFmt = '#,##0.00';
    for (const entry of entries) {
      const {asset, amount, settled, payment} = entry;
      const {team, name} = M.assignment(asset);
      const amounts = [amount, payment.paid, payment.unpaid].map(value => value.length <= 16 ? Number(value) : value);
      const row = sheet.addRow([
        entry.period, asset.name, asset.number, asDate(asset.lease?.startDate), asset.lease?.lessor, team, name, ...amounts,
        payment.status, payment.orderIds.map(M.leaseOrderNumber).join('、')
      ]);
      if (settled) row.getCell(amountColumn).note = '停租结算';
    }
    sheet.autoFilter = {from: {row: 1, column: 1}, to: {row: entries.length + 1, column: columns.length}};
    formatHeader(sheet, amountColumn);
    await downloadWorkbook(book, title + '-' + period + '.xlsx');
  }

  async function downloadWorkbook(book, filename) {
    const buffer = await book.xlsx.writeBuffer();
    download(new Blob([buffer], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}), filename);
  }

  async function exportTable({title, columns, rows, filename}) {
    const ExcelJS = await loadExcel();
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet(title, {views: [{state: 'frozen', ySplit: 1}]});
    sheet.columns = columns;
    sheet.addRows(rows);
    sheet.autoFilter = {from: {row: 1, column: 1}, to: {row: rows.length + 1, column: columns.length}};
    formatHeader(sheet);
    await downloadWorkbook(book, filename);
  }

  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  window.FixedAssetsExcel = {readImport, previewImport, exportFile, exportLeaseExpenses, downloadTemplate, templateColumns, exportTable};
})();
