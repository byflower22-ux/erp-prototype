/* Synthetic review fixtures for the two existing contract forms. No document OCR or model call. */
(function(root){
  'use strict';
  function revisionFor(record){
    const source=JSON.stringify(record.form);let hash=2166136261;
    for(const char of source){hash^=char.charCodeAt(0);hash=Math.imul(hash,16777619);}
    return '资料V1-'+(hash>>>0).toString(16).padStart(8,'0');
  }
  const minor=value=>{
    const text=String(value??'').replace(/,/g,'');
    if(!/^\d+(\.\d{1,2})?$/.test(text))return null;
    const [whole,fraction='']=text.split('.');return BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
  };
  function createResult(record){
    const project=record.contractKind==='project',f=record.form;
    const source=(label,locator,excerpt,synthetic=false)=>({label,locator,excerpt,synthetic});
    const system=(field,value)=>source('系统表单',field,String(value));
    const attachment=(page,excerpt)=>source('合成合同示例',`物理第${page}页`,excerpt,true);
    const make=(number,item,category,status,systemValue,referenceValue,criterion,reason,action,evidence)=>({id:'V1.0:'+number,item,category,status,system_value:systemValue,reference_value:referenceValue,criterion,reason,action,evidence,rule_locator:`审批规则!A${number+5}:F${number+5}`});
    const signed=(number,party)=>make(number,party+'签署','签署','通过',null,'可见'+party+'签字','附件合同已由'+party+'签字或签章，接受公章、合同专用章','合成合同签署区域可见'+party+'签字，符合签字或签章标准。',null,[attachment(project?2:3,party+'签署区域可见签字（合成示例）')]);
    const amount=number=>make(number,'合同金额一致','金额','通过',f.amount+' 元',f.amount+' 元','系统合同金额与附件合同金额必须完全一致，不允许尾差','合成合同约定的本期执行金额与系统合同金额一致。',null,[system(project?'合同成交金额':'合同金额（元）',f.amount),attachment(1,'本期执行费用为'+f.amount+'元（合成示例）')]);
    const complete=number=>make(number,'附件完整','附件','通过',f.fileName,project?'正文及签署页共2页':'正文及签署页共3页','合同正文、签署页及合同中引用的附件均须齐全，无缺页','合成合同示例的正文与签署页齐全，无另外引用附件。',null,[attachment(1,'正文与签署页清单齐全（合成示例）')]);
    const clear=number=>make(number,'附件清晰','附件','通过',f.fileName,'合成示例全部页面可读','合同所有页面的内容均须清晰可读','演示证据设定为各页面清晰可读；并非真实文件识别结论。',null,[attachment(project?2:3,'各页面清晰度核验通过（合成示例）')]);
    let checks,summary;
    if(project){
      const contractAmount='2500',referencePartyA='天津南开企业管理有限公司';
      const amountGap=minor(f.amount)===null?null:Number(minor(contractAmount)-minor(f.amount))/100;
      checks=[signed(1,'甲方'),
        make(2,'乙方签署','签署','转人工复核',null,'签署区域识别失败','附件合同已由乙方签字或签章，接受公章、合同专用章','乙方签署区域识别失败，需人工核验原件。','请人工确认乙方签字或签章。',[attachment(2,'乙方签署区域识别失败（合成示例）')]),
        make(3,'合同金额一致','金额',amountGap===null?'转人工复核':amountGap===0?'通过':'不通过',f.amount+' 元',contractAmount+' 元','系统合同金额与附件合同金额必须完全一致，不允许尾差',amountGap===null?'系统金额无法识别，需人工核对。':amountGap===0?'系统金额与合同金额一致。':`系统金额与合同金额不一致，差额${Math.abs(amountGap).toFixed(2)}元。`,'请核对并更正系统金额或合同。',[system('合同成交金额',f.amount),attachment(1,'本期执行金额2500元（合成示例）')]),
        make(4,'甲方一致','主体',f.partyA===referencePartyA?'通过':'不通过',f.partyA,referencePartyA,'系统甲方与附件合同甲方的主体全称必须完全一致',f.partyA===referencePartyA?'系统甲方与合同甲方全称一致。':'系统甲方与合同甲方全称不一致。','请核实签约主体后更正。',[system('甲方',f.partyA),attachment(1,'甲方：'+referencePartyA+'（合成示例）')]),
        make(5,'乙方一致','主体','通过',f.partyB,f.partyB,'系统乙方与附件合同乙方的主体全称必须完全一致','系统乙方与合成合同示例的乙方全称一致。',null,[system('乙方',f.partyB),attachment(1,'乙方：'+f.partyB+'（合成示例）')]),complete(6),
        make(7,'附件清晰','附件','转人工复核',f.fileName,'乙方签署区域未完成识别','合同所有页面的内容均须清晰可读','乙方签署区域未完成识别，清晰度需人工确认。','请人工查看原件，确认签署区域是否清晰。',[attachment(2,'乙方签署区域识别失败，尚未判断原件清晰度（合成示例）')])];
      const failed=checks.filter(c=>c.status==='不通过').map(c=>c.item);
      summary=`${failed.length?failed.join('、')+'核验不通过；':''}乙方签署及附件清晰度需人工复核。`;
      if(record.reviewExample==='pass'){
        checks=[signed(1,'甲方'),signed(2,'乙方'),amount(3),checks[3],checks[4],complete(6),clear(7)];
        summary='项目类7项核验通过，合同金额、双方主体、签署及附件均符合要求。';
      }
    }else{
      const contract=minor(f.amount),order=minor(f.orderTotal);
      const covered=contract!==null&&order!==null&&contract>=order;
      const coverageStatus=contract===null||order===null?'转人工复核':covered?'通过':'不通过';
      const gap=coverageStatus==='不通过'?Number(order-contract)/100:null;
      checks=[signed(8,'甲方'),signed(9,'乙方'),amount(10),
        make(11,'合同金额覆盖订单','金额',coverageStatus,f.amount+' 元',f.orderTotal+' 元','系统合同金额大于等于系统订单总额',coverageStatus==='不通过'?`合同金额${f.amount}元，低于订单总额${f.orderTotal}元，覆盖缺口${gap.toFixed(2)}元。`:covered?'合同金额已覆盖订单总额。':'缺少可比较的金额。',covered?null:'请核实合同金额及订单范围，补正后重新核验。',[system('合同金额（元）',f.amount),system('订单总额（元）',f.orderTotal)]),
        make(12,'收款方一致','付款流水','转人工复核',null,null,'所有有效付款流水逐笔检查，收款方主体全称须与合同乙方完全一致','当前示例未提供有效付款流水，无法核对收款方。','请补充有效付款流水及合同关联；如涉及代收，由人工核验证明有效性。',[system('付款流水','未提供')]),
        make(13,'付款方一致','付款流水','转人工复核',null,null,'所有有效付款流水逐笔检查，付款方主体全称须与合同甲方完全一致','当前示例未提供有效付款流水，无法核对付款方。','请补充有效付款流水；如涉及代付，由人工核验证明有效性。',[system('付款流水','未提供')]),complete(14),clear(15),
        make(16,'合同类型一致','合同类型','转人工复核',f.contractType,'产品合同（合成示例）','系统合同类型与附件合同类型一致，区分产品合同和预存合同','系统合同类型未填写，无法与合成合同示例比较。','请核实并补全系统合同类型。',[system('合同类型',f.contractType),attachment(1,'合同类型：产品合同（合成示例）')])];
      summary=coverageStatus==='不通过'?`合同金额未覆盖订单，差额${gap.toFixed(2)}元；付款流水及合同类型需人工复核。`:'请结合金额覆盖、付款流水及合同类型逐项核验。';
    }
    return {document_id:record.id,revision:revisionFor(record),state:'completed',reviewed_at:new Date().toISOString(),rule_version:'V1.0',skill_version:'1.0.1',review_scope:'full',coverage_complete:project,summary,checks,issues:project?[]:['付款流水未提供，流水核验范围尚未覆盖。'],demo:true};
  }
  root.ContractReviewDemo={revisionFor,createResult};
})(typeof window==='undefined'?globalThis:window);
