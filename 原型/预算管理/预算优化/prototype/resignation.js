(function (global) {
  'use strict';

  const assetsModel = global.FixedAssetsModel;
  const storageKey = 'erp-office-resignation-demo-v1';
  const applicantId = 'B00000';
  const handovers = {
    customer: '客户资料交接人', companyCustomer: '企业客户交接人', work: '工作资料交接人'
  };
  const supplemental = ['台式机', '笔记本电脑', '显示器', '手机', '手机卡', '短视频账号', '其他（如系统账号等）'];
  const handoverPeople = [...assetsModel.people].sort((first, second) =>
    Number(second.id === 'DEMO-ASSET-ADMIN') - Number(first.id === 'DEMO-ASSET-ADMIN'));
  const recipientFor = id => handoverPeople.find(person => person.id === id);
  const assetColumns = ['资产编码', '资产名称', '资产属性', '资产接收人'];
  const dateTime = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Shanghai', dateStyle: 'short', timeStyle: 'medium'});
  const now = () => dateTime.format(new Date());
  const today = () => assetsModel.businessDate();

  const employment = {
    B00000: ['2023-11-19', '主管'], D00036: ['2021-08-09', '专员'],
    D00318: ['2020-03-23', '主管'], D00062: ['2022-06-13', '专员']
  };
  const blank = () => ({employeeId: applicantId, lastDay: '', email: '', customer: '', companyCustomer: '', work: '',
    remark: '', attachments: [], assetRecipients: {}, assetScope: null, extra: {}, extraCodes: {}, other: ''});

  function profile(id, date = today()) {
    const person = assetsModel.person(id);
    const [joined, grade] = employment[id] || ['2023-03-01', '专员'];
    const days = (Date.parse(date) - Date.parse(joined)) / 86400000;
    return {...person, joined, grade, tenure: Math.max(0, days / 365.25).toFixed(2) + '年'};
  }

  function assetInfo(asset) {
    const {type, subtype} = assetsModel.classification(asset);
    return {id: asset.id, category: [type, subtype].filter(Boolean).join('~') || '其他资产', number: asset.number,
      name: asset.name, property: assetsModel.assetProperty(asset), count: Number(asset.quantity) || 1};
  }

  function assignedAssets(person, source = assetsModel.read() || assetsModel.seed()) {
    return source.filter(asset => !asset.deleted && (asset.userId === person.id ||
      !asset.userId && assetsModel.assignment(asset).name === person.name)).map(assetInfo);
  }

  function historicalAssets(assets) {
    if (assets.every(asset => asset.name && asset.property)) return assets;
    const ledger = assetsModel.read() || assetsModel.seed();
    return assets.map(asset => {
      if (asset.name && asset.property) return asset;
      const match = ledger.find(item => assetsModel.assetNumbers(item).includes(asset.number));
      return match ? {...assetInfo(match), ...asset} : asset;
    });
  }

  function sample() {
    const applicant = profile('D00318', '2026-12-28');
    const employee = profile('D00036', '2026-12-28');
    const date = '2026-12-28 15:12:29';
    return {
      id: 'resignation-demo-1', number: '20261228151229362180', title: '博商集团-财务部-唐若宁-离职申请',
      person: applicant.name, employeeNo: applicant.id, department: applicant.department, created: date, date,
      documentType: '离职单', status: '待审批', statusTime: date, approver: '超级管理员(B00000)', mine: true,
      cc: false, tags: [], history: [], revision: 0,
      resignation: {...blank(), employeeId: employee.id, applicant, employee, lastDay: '2026-12-31',
        email: 'lin.qiming@example.com', customer: '周晓宁', companyCustomer: '周晓宁', work: '陈思远',
        assets: assignedAssets(employee, assetsModel.seed())}
    };
  }

  function read() {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        const state = JSON.parse(saved);
        if (Array.isArray(state?.records)) return state;
      } catch { /* Use the sample when the local demo data cannot be read. */ }
    }
    return {draft: null, records: [sample()]};
  }

  function write(state) {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); }
    catch { throw new Error('浏览器无法保存离职单，请检查本地存储空间或移除较大的附件。'); }
  }

  function update(record) {
    const state = read();
    const index = state.records.findIndex(item => item.id === record.id);
    if (index < 0 || state.records[index].revision !== record.revision) throw new Error('单据已更新，请关闭窗口后重新查看。');
    state.records[index] = {...record, revision: record.revision + 1};
    write(state);
  }

  function readAttachment(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({id: crypto.randomUUID(), name: file.name, data: reader.result});
      reader.onerror = () => reject(new Error('无法读取附件：' + file.name));
      reader.readAsDataURL(file);
    });
  }

  function createPage({esc, render, dirty, close, confirmDialog, closeDrawer, notify}) {
    let draft;
    let loadingFiles = false;
    let missingAsset = '';
    let picker;
    const sections = new Map();
    const current = () => (draft ||= {...blank(), ...read().draft});
    const action = (label, kind, attrs = '', className = 'primary') =>
      `<button type="button" class="${className}" data-action="${kind}" ${attrs}>${label}</button>`;
    const options = (selected, people = assetsModel.people) => '<option value="">请选择</option>' + people.map(person =>
      `<option value="${esc(person.id)}" ${selected === person.id ? 'selected' : ''}>${esc(person.name)}（${esc(person.id)}）</option>`).join('');
    const required = '<span class="resignation-required" aria-hidden="true">*</span>';
    const field = (label, control, {mandatory = false, wide = false} = {}) =>
      `<div class="resignation-field${wide ? ' wide' : ''}"><span>${mandatory ? required : ''}${label}：</span>${control}</div>`;
    const readonly = (label, value, config) => field(label, `<input aria-label="${label}" value="${esc(value)}" readonly>`, config);

    function basics(form, readOnly) {
      const employee = form.employee || profile(form.employeeId);
      const applicant = form.applicant || profile(applicantId);
      const leaving = readOnly ? readonly('离职人', employee.name) : field('离职人',
        action(esc(employee.name), 'resignation-employee', 'aria-label="选择离职人，当前为' + esc(employee.name) + '"', 'link'));
      return `<section class="resignation-section" aria-labelledby="resignation-basics"><h2 id="resignation-basics">基础信息</h2>
        <div class="resignation-basics">${readonly('申请人', applicant.name)}${readonly('申请部门', applicant.department)}${leaving}
        ${readonly('离职人部门', employee.department)}${readonly('岗位/职位', employee.title)}${readonly('ERP 登录账号', employee.id)}
        ${readonly('入职日期', employee.joined)}${readonly('司龄', employee.tenure)}${readonly('职级', employee.grade)}
        ${field('最后工作日', `<input type="date" name="lastDay" aria-label="最后工作日" value="${esc(form.lastDay)}" ${readOnly ? 'readonly' : 'required'}>`, {mandatory: true, wide: true})}
        ${field('个人邮箱', `<input class="resignation-long" type="email" name="email" aria-label="个人邮箱" value="${esc(form.email)}" placeholder="离职证明将发送至此邮箱，请填写个人邮箱" ${readOnly ? 'readonly' : 'required'}>`, {mandatory: true, wide: true})}</div></section>`;
    }

    function assetGroups(assets, form, readOnly) {
      const groups = new Map();
      for (const asset of assets) {
        if (!groups.has(asset.category)) groups.set(asset.category, []);
        groups.get(asset.category).push(asset);
      }
      if (!groups.size) return '<p class="muted">该离职人名下暂无登记资产。</p>';
      const renderRow = asset => {
        const name = readOnly ? asset.recipient?.name : recipientFor(form.assetRecipients[asset.id])?.name;
        const missing = !readOnly && asset.id === missingAsset;
        const receiver = readOnly ? esc(name || '—') : action(esc(name || '请选择'), 'resignation-pick-recipient',
          `data-id="${esc(asset.id)}" aria-haspopup="dialog" aria-label="${esc(asset.number)} 资产接收人，${esc(name || '请选择')}"${missing ? ' aria-describedby="resignation-recipient-error"' : ''}`, 'link resignation-recipient');
        const cells = [esc(asset.number), esc(asset.name || '—'), esc(asset.property || '—'), receiver];
        return `<tr role="row">${cells.map((cell, index) => `<td role="cell" data-label="${assetColumns[index]}">${cell}</td>`).join('')}</tr>`;
      };
      return [...groups].map(([category, lines]) => `<details class="resignation-asset-group" open><summary>
        <span>${esc(category)}</span><span>× ${lines.reduce((count, line) => count + line.count, 0)}</span></summary>
        <table class="resignation-asset-table" role="table" aria-label="${esc(category)}资产"><thead role="rowgroup"><tr role="row">
          ${assetColumns.map(label => `<th scope="col" role="columnheader">${label}${!readOnly && label === '资产接收人' ? ' ' + required : ''}</th>`).join('')}
        </tr></thead><tbody role="rowgroup">${lines.map(renderRow).join('')}</tbody></table></details>`).join('') +
        '<p class="resignation-asset-note">备注：如其他同事承接使用该资产，请选择其为交接人；如资产移交行政部，接收人请选择行政部资产管理员。</p>' +
        (missingAsset && !readOnly ? '<p id="resignation-recipient-error" role="alert">请为每项已有资产选择资产接收人。</p>' : '');
    }

    function drawRecipients() {
      const search = picker.query.trim().toLowerCase();
      const matches = handoverPeople.filter(person => person.id !== current().employeeId &&
        [person.id, person.name, person.title, person.department].some(value => value.toLowerCase().includes(search)));
      const perPage = 5;
      const pages = Math.max(1, Math.ceil(matches.length / perPage));
      const visible = matches.slice((picker.page - 1) * perPage, picker.page * perPage);
      const pageButton = (label, page, disabled) => action(label, 'resignation-recipient-page',
        `data-page="${page}"${disabled ? ' disabled' : ''}${page === picker.page ? ' aria-current="page"' : ''}`, 'small');
      const rows = visible.map(person => `<tr><td><label><input type="radio" name="asset-recipient" value="${esc(person.id)}"
        aria-label="选择${esc(person.name)}" ${picker.value === person.id ? 'checked' : ''}></label></td><td>${esc(person.id)}</td>
        <td>${esc(person.name)}</td><td>${esc(person.title)}</td></tr>`).join('');
      document.getElementById('resignation-recipient-results').innerHTML =
        `<table class="resignation-recipient-table" aria-label="可选资产接收人"><thead><tr><th scope="col">选择</th><th scope="col">员工编号</th>
        <th scope="col">员工名称</th><th scope="col">职位</th></tr></thead><tbody>${rows}</tbody></table>
        ${rows ? '' : '<p class="resignation-recipient-empty">暂无匹配的员工。</p>'}
        <nav class="resignation-recipient-pages" aria-label="人员分页">${pageButton('上一页', picker.page - 1, picker.page === 1)}
        ${Array.from({length: pages}, (_, index) => pageButton(index + 1, index + 1, false)).join('')}
        ${pageButton('下一页', picker.page + 1, picker.page === pages)}<span>共 ${matches.length} 人</span></nav>`;
    }

    function openRecipient(assetId) {
      picker = {assetId, value: current().assetRecipients[assetId] || '', query: '', page: 1};
      confirmDialog('选择用户信息', `<div class="resignation-recipient-search"><input type="search" id="resignation-recipient-query"
        placeholder="搜索员工编号、姓名或职位" aria-label="搜索资产接收人"></div><div id="resignation-recipient-results"></div>
        <p id="resignation-recipient-selection" aria-live="polite"></p>`,
      action('确认', 'resignation-confirm-recipient') + action('关闭', 'resignation-cancel-recipient', '', ''));
      const modal = document.querySelector('#overlay .drawer');
      modal.classList.add('resignation-recipient-modal');
      modal.querySelector('.drawer-head button').dataset.action = 'resignation-cancel-recipient';
      const search = document.getElementById('resignation-recipient-query');
      const selection = document.getElementById('resignation-recipient-selection');
      const showSelected = () => { selection.textContent = picker.value ? '已选 ' + recipientFor(picker.value).name : ''; };
      search.addEventListener('input', () => {
        picker.query = search.value;
        picker.page = 1;
        drawRecipients();
      });
      const results = document.getElementById('resignation-recipient-results');
      results.addEventListener('click', event => {
        if (!event.target.closest('input, label')) event.target.closest('tbody tr')?.querySelector('input').click();
      });
      results.addEventListener('change', event => {
        if (event.target.name !== 'asset-recipient') return;
        picker.value = event.target.value;
        showSelected();
      });
      drawRecipients();
      showSelected();
      search.focus();
    }

    function focusRecipient(assetId) {
      const button = [...document.querySelectorAll('[data-action="resignation-pick-recipient"]')].find(item => item.dataset.id === assetId);
      button?.focus();
    }

    function attachmentRows(form, readOnly) {
      return `<div class="resignation-attachments">${readOnly ? '' : action('请点击上传', 'resignation-upload', '', 'link') +
        '<input type="file" id="resignation-files" aria-label="工作资料附件" multiple hidden>'}
        ${form.attachments.map(file => `<span>${action(esc(file.name), 'resignation-download', `data-id="${esc(file.id)}"`, 'link')}
          ${readOnly ? '' : action('移除', 'resignation-remove-file', `data-id="${esc(file.id)}" aria-label="移除 ${esc(file.name)}"`, 'link')}</span>`).join('')}
        ${readOnly && !form.attachments.length ? '<span class="muted">—</span>' : ''}</div>`;
    }

    function extraFields(form, readOnly) {
      return supplemental.map((name, index) => {
        const selected = Object.hasOwn(form.extra, index);
        const quantity = form.extra[index];
        const code = form.extraCodes?.[index] || '';
        const assetCode = readOnly ? `<p class="resignation-extra-code">资产编码：${esc(code || '—')}</p>` :
          `<input class="resignation-extra-code" type="text" data-extra-code="${index}" aria-label="${esc(name)}资产编码"
            value="${esc(code)}" placeholder="请填写资产编码" required pattern=".*\\S.*">`;
        return `<div class="resignation-extra-row"><label><input type="checkbox" data-extra="${index}" ${selected ? 'checked' : ''}
          ${readOnly ? 'disabled' : ''}> ${esc(name)}</label>${selected ? `<span class="resignation-stepper">
          ${readOnly ? `<span>× ${esc(quantity)}</span>` : action('−', 'resignation-step', `data-index="${index}" data-delta="-1" aria-label="减少${esc(name)}数量"`) +
          `<input type="number" min="1" step="1" required data-quantity="${index}" aria-label="${esc(name)}数量" value="${esc(quantity)}">` +
          action('+', 'resignation-step', `data-index="${index}" data-delta="1" aria-label="增加${esc(name)}数量"`)}</span>` : ''}</div>${selected ? assetCode : ''}`;
      }).join('') + (Object.hasOwn(form.extra, 6) ? `<input class="resignation-long" name="other" aria-label="其他资产说明" value="${esc(form.other)}" placeholder="填写其他资产说明" ${readOnly ? 'readonly' : ''}>` : '');
    }

    function handover(form, readOnly) {
      const assets = readOnly ? historicalAssets(form.assets || []) : assignedAssets(profile(form.employeeId));
      if (!readOnly) form.assetScope ??= assets.map(asset => asset.id);
      const recipients = Object.entries(handovers).map(([name, label]) => field(label, readOnly ?
        `<span>${esc(form[name])}</span>` : `<select name="${name}" aria-label="${label}" required>${options(form[name])}</select>`, {mandatory: true})).join('');
      return `<section class="resignation-section" aria-labelledby="resignation-handover"><h2 id="resignation-handover">资产交接情况清点</h2>
        <h3>本部门信息资料</h3><div class="resignation-handover-fields">${recipients}
        ${field('备注', `<textarea class="resignation-long" name="remark" aria-label="备注" placeholder="备注信息" ${readOnly ? 'readonly' : ''}>${esc(form.remark)}</textarea>`)}
        ${field('工作资料附件', attachmentRows(form, readOnly))}</div><h3>行政类资产</h3><p>请确认您名下已借用/管理哪些资产？</p>
        <div class="resignation-assets">${assetGroups(assets, form, readOnly)}</div><p>如若有其他资产，请补充：</p>${extraFields(form, readOnly)}</section>`;
    }

    function application() {
      const form = current();
      return `<form id="resignation-form" class="resignation-page" aria-label="新增离职单"><div class="resignation-toolbar">
        ${action('暂存草稿', 'resignation-save')}<button class="primary" type="submit">提交送审</button>${action('取消', 'resignation-close')}</div>
        <div class="resignation-paper"><h1>离职单</h1>${basics(form, false)}${handover(form, false)}</div></form>`;
    }

    function detail(record) {
      if (!record) return '<p class="resignation-paper">未找到该离职单。</p>';
      const form = record.resignation;
      const history = sections.get(record.id) === 'history';
      const controls = (label, kind) => action(label, 'approval-' + kind, `data-id="${esc(record.id)}"`);
      const pending = record.mine && ['待审批', '审批中'].includes(record.status);
      const historyItems = [{time: record.date, text: record.person + ' 提交离职单'}, ...record.history];
      return `<article class="resignation-page" aria-label="离职单详情"><div class="resignation-toolbar">
        ${pending ? controls('同意', 'agree') + controls('驳回', 'reject') + controls('转审', 'transfer') : ''}
        ${action('取消', 'resignation-close')}${controls('评论', 'comment')}${controls('标签', 'tag')}</div>
        <nav class="resignation-tabs" aria-label="离职单详情">${action('表单详情', 'resignation-section', `data-id="${esc(record.id)}" data-section="form" aria-pressed="${!history}"`, '')}
        ${action('审批记录', 'resignation-section', `data-id="${esc(record.id)}" data-section="history" aria-pressed="${history}"`, '')}</nav>
        <div class="resignation-paper">${history ? `<section class="resignation-section"><h2>审批记录</h2>
          <ol class="resignation-history">${historyItems.map(item => `<li><span>${esc(item.text)}</span><time>${esc(item.time)}</time></li>`).join('')}
          ${['待审批', '审批中'].includes(record.status) ? `<li><span>待审批</span><span>${esc(record.approver)}</span></li>` : ''}</ol></section>` :
          basics(form, true) + (record.status === '已同意' ?
            '<p class="resignation-asset-note">请行政资产管理员按下方交接清单办理固定资产调拨，移交结果以台账调拨记录为准。</p>' : '') +
          handover(form, true)}</div></article>`;
    }

    function save() {
      if (loadingFiles) return notify('请等待附件读取完成。');
      try { write({...read(), draft: current()}); dirty(false); notify('离职单草稿已暂存'); }
      catch (error) { notify(error.message); }
    }

    function submit() {
      if (loadingFiles) return notify('请等待附件读取完成。');
      const form = current();
      const applicant = profile(applicantId);
      const employee = profile(form.employeeId);
      const ledger = assetsModel.read() || assetsModel.seed();
      const assigned = assignedAssets(employee, ledger);
      const assignedIds = new Set(assigned.map(asset => asset.id));
      if (form.assetScope && (form.assetScope.length !== assignedIds.size || form.assetScope.some(id => !assignedIds.has(id)))) {
        form.assetScope = [...assignedIds];
        form.assetRecipients = Object.fromEntries(Object.entries(form.assetRecipients).filter(([id]) => assignedIds.has(id)));
        missingAsset = assigned.find(asset => !form.assetRecipients[asset.id])?.id || '';
        dirty(true);
        render();
        if (missingAsset) focusRecipient(missingAsset);
        return notify('名下资产已更新，请核对交接清单后重新提交。');
      }
      const assets = assigned.map(asset => {
        const recipient = recipientFor(form.assetRecipients[asset.id]);
        return {...asset, recipient: recipient && recipient.id !== employee.id ? {id: recipient.id, name: recipient.name} : null};
      });
      const unassigned = assets.find(asset => !asset.recipient);
      if (unassigned) {
        missingAsset = unassigned.id;
        render();
        focusRecipient(missingAsset);
        return;
      }
      const codes = new Set(ledger.filter(asset => assignedIds.has(asset.id)).flatMap(asset =>
        [asset.number, ...(asset.previousNumbers || [])].filter(Boolean).map(value => value.trim().toUpperCase())));
      const extraCodes = {};
      for (const index of Object.keys(form.extra)) {
        const value = (form.extraCodes[index] || '').trim();
        const key = value.toUpperCase();
        if (!key || codes.has(key)) {
          document.querySelector(`[data-extra-code="${index}"]`)?.focus();
          return notify(key ? '补充资产编码重复，请核对后重新提交。' : '请填写补充资产编码。');
        }
        codes.add(key);
        const existing = ledger.find(asset => [asset.number, ...(asset.previousNumbers || [])]
          .some(number => number?.trim().toUpperCase() === key));
        const identity = existing?.number?.toUpperCase() || key;
        if (identity !== key && codes.has(identity)) {
          document.querySelector(`[data-extra-code="${index}"]`)?.focus();
          return notify('补充资产编码与已有资产或另一项补充资产重复。');
        }
        codes.add(identity);
        extraCodes[index] = value;
      }
      const date = now();
      const state = read();
      let number;
      do { number = date.replace(/\D/g, '') + String(crypto.getRandomValues(new Uint32Array(1))[0] % 100000).padStart(5, '0'); }
      while (state.records.some(record => record.number === number));
      const recipients = Object.fromEntries(Object.keys(handovers).map(key => [key, assetsModel.person(form[key]).name]));
      const record = {id: 'resignation-' + crypto.randomUUID(), number,
        title: `${employee.department.replaceAll('/', '-')}-${employee.name}-离职申请`, person: applicant.name,
        employeeNo: applicant.id, department: applicant.department, created: date, date, documentType: '离职单', status: '待审批',
        statusTime: date, approver: `${applicant.name}(${applicant.id})`, mine: true, cc: false, tags: [], history: [], revision: 0,
        resignation: {...form, ...recipients, applicant, employee, extraCodes, assets}};
      try {
        write({draft: null, records: [record, ...state.records]});
        draft = null;
        dirty(false);
        close();
        notify('离职单已提交送审，可在审批列表查看');
      } catch (error) { notify(error.message); }
    }

    function input(control) {
      if (control.form?.id !== 'resignation-form' || control.type === 'file' || control.type === 'checkbox') return;
      if (control.dataset.quantity !== undefined) current().extra[control.dataset.quantity] = control.value;
      else if (control.dataset.extraCode !== undefined) current().extraCodes[control.dataset.extraCode] = control.value;
      else if (control.name) current()[control.name] = control.value;
      dirty(true);
    }

    async function change(control) {
      if (control.dataset.extra !== undefined) {
        if (control.checked) current().extra[control.dataset.extra] = '1';
        else {
          delete current().extra[control.dataset.extra];
          delete current().extraCodes[control.dataset.extra];
        }
        dirty(true);
        render();
        document.querySelector(`[data-extra="${control.dataset.extra}"]`)?.focus();
      } else if (control.id === 'resignation-files' && control.files.length) {
        const target = current();
        const files = [...control.files];
        loadingFiles = true;
        dirty(true);
        try {
          const attachments = await Promise.all(files.map(readAttachment));
          if (draft !== target) return;
          target.attachments.push(...attachments);
          if (document.getElementById('resignation-form')) { dirty(true); render(); }
        } catch (error) { notify(error.message); }
        finally { loadingFiles = false; }
      }
    }

    function click(button, record) {
      const {action: kind, id, section, index, delta} = button.dataset;
      switch (kind) {
        case 'resignation-close': close(); break;
        case 'resignation-save': save(); break;
        case 'resignation-employee':
          confirmDialog('选择离职人', `<label class="resignation-picker">离职人<select id="resignation-person" aria-label="离职人">${options(current().employeeId)}</select></label>`,
            '<button type="button" data-action="close">取消</button>' + action('确认', 'resignation-confirm-person'));
          break;
        case 'resignation-confirm-person': {
          const id = document.getElementById('resignation-person').value;
          if (!id) return notify('请选择离职人');
          if (current().employeeId !== id) {
            current().assetRecipients = {};
            current().assetScope = null;
            missingAsset = '';
          }
          current().employeeId = id;
          dirty(true);
          closeDrawer();
          render();
          document.querySelector('[data-action="resignation-employee"]')?.focus();
          break;
        }
        case 'resignation-pick-recipient': openRecipient(id); break;
        case 'resignation-recipient-page':
          picker.page = Number(button.dataset.page);
          drawRecipients();
          document.querySelector('.resignation-recipient-pages [aria-current="page"]')?.focus();
          break;
        case 'resignation-cancel-recipient':
          closeDrawer();
          focusRecipient(picker.assetId);
          picker = null;
          break;
        case 'resignation-confirm-recipient': {
          if (!picker.value) return notify('请选择资产接收人');
          const {assetId, value} = picker;
          picker = null;
          current().assetRecipients[assetId] = value;
          if (missingAsset === assetId) missingAsset = '';
          dirty(true);
          closeDrawer();
          render();
          focusRecipient(assetId);
          break;
        }
        case 'resignation-upload':
          if (!loadingFiles) document.getElementById('resignation-files').click();
          break;
        case 'resignation-remove-file':
          current().attachments = current().attachments.filter(file => file.id !== id);
          dirty(true);
          render();
          break;
        case 'resignation-download': {
          const file = (record?.resignation || current()).attachments.find(item => item.id === id);
          if (!file) return;
          const link = document.createElement('a');
          link.href = file.data;
          link.download = file.name;
          link.click();
          break;
        }
        case 'resignation-step': {
          const form = current();
          form.extra[index] = String(Math.max(1, (Number(form.extra[index]) || 1) + Number(delta)));
          document.querySelector(`[data-quantity="${index}"]`).value = form.extra[index];
          dirty(true);
          break;
        }
        case 'resignation-section':
          sections.set(id, section);
          render();
          document.querySelector('.resignation-tabs [aria-pressed="true"]')?.focus();
          break;
      }
    }

    function discard() { draft = null; missingAsset = ''; picker = null; }
    return {application, detail, submit, input, change, click, discard,
      reset: () => { discard(); sections.clear(); localStorage.removeItem(storageKey); }};
  }

  global.ResignationDemo = {storageKey, records: () => read().records, update, createPage};
})(window);
