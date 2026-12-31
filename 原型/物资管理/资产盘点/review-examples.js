(() => {
  'use strict';

  const I = AssetInventory;
  const E = InventoryEvidence;
  const reviewTaskId = 'demo-inventory-review-v1';
  const decemberTaskId = 'demo-december-inventory';
  const decemberAssetPrefix = 'demo-dec-inventory-';
  const examples = [
    {number: 'BS-A032612-0001', location: '深圳三部办公区', shape: 'monitor'},
    {number: 'BS-B032410-0001', location: '第二会议室', shape: 'projector'},
    {number: 'BS-C032409-0001', location: '财务部资料区', shape: 'cabinet'}
  ];

  function drawAsset(context, shape) {
    context.fillStyle = '#3d4b5d';
    if (shape === 'monitor') {
      context.fillRect(149, 66, 182, 103);
      context.fillRect(230, 169, 20, 24);
      context.fillRect(192, 193, 96, 7);
      context.fillStyle = '#869eaf';
      context.fillRect(157, 74, 166, 86);
    } else if (shape === 'projector') {
      context.fillRect(143, 112, 194, 64);
      context.fillStyle = '#a1b4c3';
      context.beginPath();
      context.arc(290, 144, 21, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillRect(160, 60, 160, 147);
      context.fillStyle = '#8496a6';
      context.fillRect(169, 69, 67, 130);
      context.fillRect(244, 69, 67, 130);
      context.fillStyle = '#344252';
      context.fillRect(226, 121, 4, 21);
      context.fillRect(250, 121, 4, 21);
    }
  }

  function sampleImage(asset, example, kind) {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 300;
    const context = canvas.getContext('2d');
    context.fillStyle = '#eef1f4';
    context.fillRect(0, 0, 480, 300);
    context.fillStyle = '#42576a';
    context.fillRect(0, 0, 480, 42);
    context.font = '16px sans-serif';
    context.fillStyle = '#fff';
    context.fillText('盘点演示 · ' + E.kinds[kind], 18, 27);
    if (kind === 'overall') {
      drawAsset(context, example.shape);
    } else if (kind === 'scene') {
      context.fillStyle = '#c6d2dc';
      context.fillRect(76, 151, 328, 18);
      context.fillRect(91, 169, 12, 38);
      context.fillRect(377, 169, 12, 38);
    } else {
      context.fillStyle = '#fff';
      context.fillRect(62, 82, 356, 114);
      context.fillStyle = '#303133';
      context.font = '16px sans-serif';
      context.fillText('资产编号', 82, 120);
      context.font = '25px monospace';
      context.fillText(asset.number, 82, 161);
    }
    context.fillStyle = '#42576a';
    context.font = '17px sans-serif';
    context.fillText(asset.name, 18, 240, 444);
    context.font = '14px sans-serif';
    context.fillText(example.location + ' · 模拟取证图片', 18, 269, 444);
    return new Promise((resolve, reject) => canvas.toBlob(file =>
      file ? resolve(file) : reject(new Error('无法生成演示盘点图片')), 'image/png'));
  }

  async function sampleAnswer(asset, example, result, remark, files) {
    const photos = await Promise.all(I.photoKinds(result).map(async kind => ({
      id: crypto.randomUUID(), kind, file: await sampleImage(asset, example, kind)
    })));
    files.push(...photos);
    return {result, assetCondition: result === 'missing' ? 'lost' : 'good',
      labelCondition: {matched: 'good', mismatch: 'damaged', missing: 'lost'}[result],
      quantity: asset.quantity, location: example.location, remark,
      photos: photos.map(({id, kind}) => ({id, kind}))};
  }

  function sampleWindow(startDate, endDate) {
    const startsAt = new Date(startDate + 'T00:00:00+08:00');
    const endsAt = new Date(Date.parse(endDate + 'T00:00:00+08:00') + 86400000);
    return {startDate, endDate, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString()};
  }

  function isDecemberPlan(task) {
    return task.id === decemberTaskId || /^12月(?:固定)?资产盘点(?:计划)?$/.test(task.title.replace(/\s+/g, ''));
  }

  function shareDecemberPlanWindow(task) {
    const plan = I.noticeWindow(task);
    if (task.stoppedAt || !plan.startsAt || !plan.endsAt) return task;
    let changed = false;
    const recipients = task.recipients.map(notice => {
      const {startsAt, endsAt, startDate, endDate, ...shared} = notice;
      if (startsAt !== plan.startsAt || endsAt !== plan.endsAt || !notice.assets.length ||
          !notice.assets.every(asset => asset.id.startsWith(decemberAssetPrefix))) return notice;
      changed = true;
      return shared;
    });
    return changed ? {...task, recipients} : task;
  }

  async function decemberExamples(task, selected, files, now) {
    const day = offset => I.chinaDateInput(new Date(now.getTime() + offset * 86400000));
    const dayStamp = date => new Date(date + 'T00:00:00+08:00').getTime();
    const today = day(0);
    const previousDay = day(-1);
    const originalDates = task ? I.dates(task) : {};
    const monthEnd = today.slice(0, 4) + '-12-31';
    const defaultEnd = today.slice(5, 7) === '12' ? monthEnd : day(14);
    const activeEnd = originalDates.end && originalDates.end !== '—' && originalDates.end >= today ? originalDates.end : defaultEnd;
    const active = sampleWindow(day(-2), activeEnd);
    const ended = sampleWindow(day(-3), previousDay);
    const upcoming = sampleWindow(day(1), activeEnd > today ? activeEnd : day(7));
    const variants = [
      {window: upcoming, items: [['monitor', '备用显示器'], ['projector', '备用投影仪']]},
      {window: active, items: [['monitor', '办公显示器'], ['cabinet', '资料文件柜']]},
      {window: active, items: [['monitor', '前台显示器'], ['projector', '培训投影仪']], results: ['matched', 'mismatch']},
      {window: active, items: [['projector', '会议室投影仪'], ['cabinet', '档案文件柜']], results: ['matched', 'matched'], decision: 'approved'},
      {window: ended, items: [['cabinet', '储物文件柜'], ['projector', '备用会议投影仪']]},
      {window: ended, items: [['monitor', '项目组显示器'], ['projector', '培训室投影仪']], results: ['matched', 'missing']},
      {window: active, items: [['monitor', '财务部显示器'], ['cabinet', '资料室文件柜']], results: ['mismatch', 'matched'], decision: 'returned'}
    ];
    const reason = {mismatch: '现场标签有磨损，已附照片供复核。', missing: '已查找原工位及同层库房，现场未找到。'};
    const byShape = new Map(examples.map(example => [example.shape, example]));
    const byNumber = new Map(selected.map(asset => [asset.number, asset]));
    const recipients = [];
    for (const [group, variant] of variants.entries()) {
      for (const [index, [shape, name]] of variant.items.entries()) {
        const number = group * 2 + index + 1;
        const example = byShape.get(shape);
        const {holder, ...source} = byNumber.get(example.number);
        const asset = {...source, id: decemberAssetPrefix + number, number: 'DEMO-12-' + String(number).padStart(4, '0'), name: name + '（演示）'};
        const delivery = dayStamp(variant.window.startDate) + 9 * 60 * 60000;
        const sentAt = new Date(delivery).toISOString();
        const result = variant.results?.[index];
        const submittedAt = result ? new Date(delivery + 60 * 60000).toISOString() : '';
        const notice = {id: crypto.randomUUID(), userId: holder.id, name: holder.name, ...variant.window,
          sentAt, notifyAt: sentAt, openedAt: submittedAt, submittedAt, assets: [asset]};
        if (result) {
          const answer = await sampleAnswer(asset, example, result, reason[result], files);
          const evidence = I.validateAnswer(asset, answer);
          const review = variant.decision && {decision: variant.decision, by: '资产管理员',
            reason: variant.decision === 'returned' ? '请补拍清晰的资产标签。' : '已核对台账信息与模拟照片。',
            at: new Date(delivery + 2 * 60 * 60000).toISOString()};
          notice.assets = [{...asset, ...evidence, ...(review ? {review} : {})}];
        }
        recipients.push(notice);
        if (variant.decision === 'returned') {
          const {review} = notice.assets[0];
          recipients.push({...notice, id: crypto.randomUUID(), round: 2, previous: notice.id,
            sentAt: review.at, notifyAt: review.at, reason: review.reason, openedAt: '', submittedAt: '', assets: [asset]});
        }
      }
    }
    const base = task || {id: decemberTaskId, title: '12月资产盘点', ...active, sentAt: active.startsAt, recipients: []};
    return shareDecemberPlanWindow({...base, recipients: [...base.recipients, ...recipients]});
  }

  async function install() {
    let files = [];
    let written = false;
    let added = false;
    try {
      await I.change(async tasks => {
        const hasReviewExamples = tasks.some(task => task.id === reviewTaskId);
        const originalDecember = tasks.find(isDecemberPlan);
        const december = originalDecember && shareDecemberPlanWindow(originalDecember);
        const hasDecemberExamples = december?.stoppedAt || december?.recipients.some(notice =>
          notice.assets.some(asset => asset.id.startsWith(decemberAssetPrefix)));
        let next = tasks;
        if (december !== originalDecember) {
          next = tasks.map(task => task === originalDecember ? december : task);
          added = true;
        }
        if (hasReviewExamples && hasDecemberExamples) return next;
        const assets = FixedAssetsModel.seed();
        const byNumber = new Map(examples.map(example => [example.number, example]));
        const selected = I.scopeAssets(assets).filter(asset => byNumber.has(asset.number) && asset.holder);
        if (selected.length !== examples.length) throw new Error('找不到盘点演示资产');
        const now = new Date();
        if (!hasReviewExamples) {
          const created = new Date(now.getTime() - 5 * 60 * 1000);
          const task = I.createTask(assets, {
            title: '复核通过演示（3 项资产）',
            start: I.chinaDateInput(now),
            end: I.chinaDateInput(new Date(now.getTime() + 14 * 86400000)),
            notifyTime: I.earliestNotificationTime(created)
          }, new Map(selected.map(asset => [asset.id, asset.holder.id])), created);
          task.id = reviewTaskId;
          const answers = new Map();
          for (const asset of selected) answers.set(asset.id, await sampleAnswer(asset, byNumber.get(asset.number), 'matched', '', files));
          const submitted = task.recipients.reduce((items, notice) => I.submit(items, notice.id, notice.userId, answers), [task]);
          next = [...submitted, ...next];
        }
        if (!hasDecemberExamples) {
          const amended = await decemberExamples(december, selected, files, now);
          next = december ? next.map(task => task === december ? amended : task) : [amended, ...next];
        }
        await E.write(files);
        written = true;
        added = true;
        return next;
      });
    } catch (error) {
      if (written) await E.write(files, true).catch(() => {});
      throw error;
    }
    return added;
  }

  window.InventoryReviewExamples = {install};
})();
