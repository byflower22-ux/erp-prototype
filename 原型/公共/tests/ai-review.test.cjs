const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const filename=path.resolve(__dirname,'../ai-review.js');
const api=fs.existsSync(filename)?require(filename):{};
const item=(id,status,category='金额')=>({id,status,category,item:id});
const result=checks=>({document_id:'A',revision:'r1',state:'completed',coverage_complete:true,checks});
test('聚合优先级：不通过高于人工复核，空适用和不完整覆盖不能通过',()=>{
  assert.equal(typeof api.aggregate,'function');
  assert.equal(api.aggregate(result([item('1','通过'),item('2','不通过'),item('3','转人工复核')])),'不通过');
  assert.equal(api.aggregate(result([item('1','通过'),item('2','转人工复核')])),'转人工复核');
  assert.equal(api.aggregate(result([item('1','通过')])),'通过');
  assert.equal(api.aggregate(result([item('1','不适用'),item('2','停用')])),'转人工复核');
  assert.equal(api.aggregate({...result([item('1','通过')]),coverage_complete:false}),'转人工复核');
  assert.equal(api.aggregate({...result([item('1','通过')]),issues:['规则来源不明']}),'转人工复核');
  assert.equal(api.aggregate(result([item('1','未知')])),'转人工复核');
});
test('结果只匹配当前单据，旧版本优先显示待重新审单',()=>{
  assert.equal(typeof api.statusOf,'function');
  assert.equal(api.statusOf(null,'r1','A'),'idle');
  assert.equal(api.statusOf(result([item('1','通过')]),'r1','B'),'idle');
  assert.equal(api.statusOf(result([item('1','通过')]),'r2','A'),'stale');
  assert.equal(api.statusOf(result([item('1','通过')]),'r1','A'),'completed');
  for(const state of ['idle','running','failed'])assert.equal(api.statusOf({...result([]),state},'r1','A'),state);
});
test('类别／状态过滤只改变明细；整体结果和原始规则不变',()=>{
  assert.equal(typeof api.selectChecks,'function');
  const r=result([item('1','通过','签署'),item('2','不通过','金额'),item('3','转人工复核','流水')]);
  const before=JSON.stringify(r);
  assert.deepEqual(api.selectChecks(r,{status:'attention',category:'all'}).map(x=>x.id),['2','3']);
  assert.deepEqual(api.selectChecks(r,{status:'all',category:'签署'}).map(x=>x.id),['1']);
  assert.equal(api.aggregate(r),'不通过');
  assert.equal(JSON.stringify(r),before);
});
test('运行未完成或局部审核不能展示为通过，明确不通过仍保留',()=>{
  assert.equal(typeof api.aggregate,'function');
  assert.equal(api.aggregate({...result([item('1','通过')]),review_scope:'partial'}),'转人工复核');
  assert.equal(api.aggregate({...result([item('1','不通过')]),coverage_complete:false}),'不通过');
  assert.equal(api.aggregate({...result([item('1','通过')]),state:'running'}),'转人工复核');
});
