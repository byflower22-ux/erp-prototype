/* Mark renderers only: business data and workflow actions are not changed. */
(function(){
  const module=document.currentScript.dataset.module,root=document.body;
  const all=window.ERPVersionMarks,config={id:'contract-'+module+'-marks',versions:all.versions,marks:all.marks.filter(m=>m.scope==='page'&&m.module===module)};
  const marks=document.createElement('erp-iteration-marks');marks.id=module+'-iteration-marks';root.prepend(marks);
  function page(){
    if(module==='audit')return 'records';
    if(module==='orders')return document.querySelector('.detail-page')?'detail':'orders';
    if(document.querySelector('.view-page'))return 'view';
    if(document.querySelector('#contract-form'))return document.querySelector('#contract-form').dataset.mode;
    return 'contracts';
  }
  function navigate(target,mark){
    if(module==='audit'){document.querySelector('#contract-tab')?.click();return;}
    if(target===page())return;
    if(window.ERPContractMarksNavigate){window.ERPContractMarksNavigate(target);return;}
    // Reuse an open detail/edit draft when present; otherwise navigate through existing buttons.
    if(module==='sales'){
      const label={create:'新增合同',edit:'编辑合同',view:'查看合同'}[target];
      const opened=[...document.querySelectorAll('.standalone-tabs button')].find(b=>b.textContent===label);if(opened){opened.click();return;}
      if(target==='create'){document.querySelector('[data-action="create"]')?.click();return;}
      document.querySelector('[data-action="activate"][data-key="contracts"]')?.click();document.querySelector('[data-action="'+(target==='edit'?'edit':'view')+'"]')?.click();
    }else if(module==='orders'){if(target==='orders'){document.querySelector('[data-action="activate"][data-key="orders"]')?.click();}else document.querySelector('[data-action="detail"]')?.click();}
  }
  marks.configure(config,{root,module,toolbar:!ERPClient.hosted,storage:!ERPClient.hosted,mergeNewVersions:true,getPage:page,navigate,documentBase:new URL('../../',document.currentScript.src).href});
  if(!ERPClient.hosted)window.ERPApplyContractEntryMarks?.(marks);
  if(ERPClient.hosted)ERPIterationBridge.renderer(marks,module);
})();
