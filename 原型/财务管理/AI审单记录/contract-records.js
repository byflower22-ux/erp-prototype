/* Contract reporting reads the same synthetic results and submitted feedback as Office approvals. */
(function(root){
  'use strict';
  function buildRecords({records,createResult,review,read}){
    return Array.from(records).map((record,index)=>{
      const result=createResult(record);let feedback=null;
      try{const saved=JSON.parse(read(review.feedbackKey(result))||'null');if(review.normalizeFeedback(saved)&&saved.document_id===record.id&&saved.revision===result.revision)feedback=saved;}catch{}
      return {id:record.id,documentNumber:record.number||'—',number:record.form.contractNumber||'—',title:record.title,applicant:record.person,employeeNo:record.employeeNo||'',applicantId:record.employeeNo||JSON.stringify([record.person,record.department]),department:record.department,type:record.contractKind,typeLabel:record.contractKind==='project'?'项目类合同':'非项目类合同',amount:record.form.amount,partyA:record.form.partyA,partyB:record.form.partyB,result,decision:review.aggregate(result),feedbackLabel:feedback?(feedback.accuracy==='accurate'?'判断准确':'判断不准确'):'未反馈',feedbackReason:feedback?.reason||'',feedbackAt:feedback?.saved_at||'',reviewedAt:feedback?.reviewed_at||`2026-12-01T02:0${index}:00+00:00`};
    });
  }
  const date=value=>value?new Date(value).toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'}):'';
  function filterRecords(rows,filters={}){
    const contains=(value,query)=>!query||String(value).toLowerCase().includes(query.trim().toLowerCase());
    const selected=(value,selection)=>!selection||(Array.isArray(selection)?!selection.length||selection.includes(value):value===selection);
    return rows.filter(row=>contains(row.documentNumber,filters.documentNumber)&&contains(row.number,filters.number)&&contains(row.applicant,filters.applicant)&&selected(row.applicantId,filters.applicantId)&&(!filters.department||row.department===filters.department||row.department.startsWith(filters.department+'/'))&&selected(row.type,filters.type)&&selected(row.decision,filters.decision)&&selected(row.feedbackLabel,filters.feedback)&&(!filters.start||date(row.reviewedAt)>=filters.start)&&(!filters.end||date(row.reviewedAt)<=filters.end));
  }
  const api={buildRecords,filterRecords};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.ContractAuditRecords=api;
})(typeof window==='undefined'?globalThis:window);
