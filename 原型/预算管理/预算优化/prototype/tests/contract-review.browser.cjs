const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.ERP_PLAYWRIGHT_MODULE||'playwright');
const entry=process.env.ERP_ENTRY_URL||pathToFileURL(path.resolve(__dirname,'../../../../../index.html')).href;
const out=process.env.ERP_QA_OUTPUT,checks=[];
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const context=await browser.newContext({viewport:{width:1500,height:1050}}),page=await context.newPage(),errors=[],failed=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('requestfailed',r=>failed.push(r.url()));
  const pass=name=>{checks.push(name);console.log('PASS '+name);};
  await page.goto(entry);
  await page.locator('nav [data-module="budget"][data-page="approval"]').click();
  const f=page.frameLocator('iframe[data-module="budget"]');
  async function open(id){await page.locator('nav [data-module="budget"][data-page="approval"]').click();await f.locator(`[data-action="approval-detail"][data-id="${id}"]`).first().click();}
  await open('contract-training');
  await f.locator('.contract-training').waitFor();assert.equal(await f.locator('erp-ai-review').count(),0);
  await f.locator('[data-action="contract-section"][data-section="history"]').click();
  let ai=f.locator('erp-ai-review');await ai.locator('.review-summary').waitFor();
  assert.match(await ai.locator('.summary-title').innerText(),/不通过/);
  assert.match(await f.locator('.ai-record').innerText(),/仅提供审单建议，未执行审批操作/);
  await ai.locator('[data-action="open"]').click();await ai.locator('[data-action="status"][data-status="all"]').click();
  assert.equal(await ai.locator('.check-list details.check').count(),9);
  await ai.locator('[data-action="status"][data-status="通过"]').click();
  assert.match(await ai.locator('.overall').innerText(),/不通过/);
  await ai.locator('[data-action="status"][data-status="all"]').click();
  const evidence=ai.locator('[data-action="evidence"]').first();await evidence.locator('xpath=ancestor::details').evaluate(el=>el.open=true);await evidence.click();
  await f.locator('#overlay .drawer').waitFor({state:'visible'});assert.match(await f.locator('#overlay .drawer').innerText(),/核验依据|证据来源/);
  await f.locator('#overlay .drawer [data-action="close"]').first().click();
  await page.keyboard.press('Escape');assert.equal(await ai.locator('.review-panel').count(),0);
  pass('培训合同AI意见在审批记录，9项核验、筛选不改变总结论、证据及Esc收起');
  for(const [value,label] of [['idle','未审单'],['running','审单中'],['failed','审单失败'],['stale','待重新审单'],['completed','不通过']]){
   await f.locator('#contract-ai-state').selectOption(value);assert.match(await ai.locator('.summary-title').innerText(),new RegExp(label));
  }
  pass('未审单、审单中、失败、资料变更及完成状态');
  await open('contract-project');await f.locator('.contract-project').waitFor();assert.equal(await f.locator('erp-ai-review').count(),0);
  await f.locator('[data-action="contract-section"][data-section="history"]').click();ai=f.locator('erp-ai-review');
  await ai.locator('[data-action="open"]').click();assert.match(await ai.locator('.overall').innerText(),/通过/);assert.equal(await ai.locator('.check-list details.check').count(),7);
  assert.match(await f.locator('.adjustment-status').innerText(),/审批中/);
  if(out){fs.mkdirSync(out,{recursive:true});await page.screenshot({path:path.join(out,'项目合同AI审批记录.png')});}
  pass('项目合同7项通过、审批状态不因AI意见改变、与培训单据独立');
  await page.locator('nav [data-module="project"][data-page="project-analysis"]').click();
  const project=page.frameLocator('iframe[data-module="project"]');await project.locator('.analysis-page,.management-page,#content').first().waitFor();
  await page.locator('nav [data-module="project"][data-page="person-analysis"]').click();await project.locator('.person-ledger,.person-overview,#content').first().waitFor();
  await open('contract-project');assert.equal(await f.locator('.contract-history').count(),1);assert.equal(await f.locator('erp-ai-review .review-panel').count(),1);
  pass('两分析菜单及跨模块返回合同保留审批记录和抽屉');
  const standalone=await context.newPage();standalone.on('pageerror',e=>errors.push(e.message));
  await standalone.goto(new URL('原型/预算管理/预算优化/预算管理交互原型_当前.html#approval',entry).href);
  for(const id of ['contract-training','contract-project']){
   await standalone.locator('.sidebar [data-page="approval"]').click();await standalone.locator(`[data-action="approval-detail"][data-id="${id}"]`).first().click();
   await standalone.locator('[data-action="contract-section"][data-section="history"]').click();await standalone.locator('erp-ai-review [data-action="open"]').click();
   await standalone.locator('erp-ai-review [data-action="status"][data-status="all"]').click();
   assert.equal(await standalone.locator('erp-ai-review .check-list details.check').count(),id==='contract-project'?7:9);
  }
  pass('独立导出包含两种合同及AI组件');
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
  if(out)fs.writeFileSync(path.join(out,'contract-review-report.json'),JSON.stringify({entry,date:new Date().toISOString(),checks,errors,failedRequests:failed},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
