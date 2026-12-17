'use strict';
const $=id=>document.getElementById(id),api=window.docu;
let selected='',timer,busy=false,ready=false,settings={},sources=[],approvals=[],dirty=false,legacy={};
const input=()=>({...legacy,currentSourceId:$('current').value,target:$('target').value,includeModules:$('include-modules').checked,sourceId:$('previous').value,approvals,selected:dirty?'':selected});
function setBusy(v){busy=v;for(const id of ['saved','new','record-logo','backup','import-current','import-previous','current','previous','target','include-modules','all-matches','apply-matches'])$(id).disabled=v;$('generate').disabled=v||!$('current').value;$('download').disabled=v||!selected||dirty;$('all-matches').disabled=v||!$('current').value;$('apply-matches').disabled=v||!$('current').value;for(const box of $('matches').querySelectorAll('input'))box.disabled=v||!$('current').value;}
function fill(d){legacy={raw:d.raw||'',id:d.id||'',names:d.names||'',surnames:d.surnames||''};$('target').value=d.target||'';$('include-modules').checked=d.includeModules===true;sourceList(d.currentSourceId||'',d.sourceId||'');approvals=d.approvals||[];setBusy(busy);}
function fromRecord(r){return {raw:r.raw,id:r.student.id,target:r.target,names:r.student.names,surnames:r.student.surnames,includeModules:r.includeModules,currentSourceId:r.currentSource?.sourceId,sourceId:r.source?.sourceId,approvals:r.approvals};}
function showLogo(){$('logo').hidden=!settings.logo;if(settings.logo)$('logo').src=settings.logo;else $('logo').removeAttribute('src');$('logo-status').textContent=settings.logo?'Logo guardado':'Sin logo';}
function list(records){$('saved').replaceChildren(new Option('Seleccionar récord guardado',''));for(const r of records)$('saved').add(new Option(r.student.fullName+' · '+r.student.career+' · '+r.createdAt.slice(0,10),r.id));$('saved').value=selected;}
function sourceList(current='',previous=''){
 $('current').replaceChildren(new Option('Seleccionar PDF actual',''));$('previous').replaceChildren(new Option('Sin récord anterior',''));
 for(const s of sources){const label=s.name+' · '+(s.fullName||'Identidad no detectada');if(!s.isDraft)$('current').add(new Option(label,s.sourceId));if(s.sourceId!==current)$('previous').add(new Option(label,s.sourceId));}
 $('current').value=current;$('previous').value=previous===current?'':previous;showSource();
}
function showSource(){
 const c=sources.find(s=>s.sourceId===$('current').value),p=sources.find(s=>s.sourceId===$('previous').value);
 $('current-info').textContent=c?[c.fullName,c.id,c.career,c.rowCount+' asignaturas · '+c.pageCount+' página(s)'+(c.declaredAverage!=null?' · Promedio SGA: '+Number(c.declaredAverage).toFixed(2):'')].filter(Boolean).join('\n')+((c.warnings||[]).length?'\n'+c.warnings.join(' '):''):'Cargue el PDF del SGA. Los datos se extraen automáticamente.';
 $('previous-info').textContent=p?p.rowCount+' asignaturas · '+p.gradeCount+' con nota positiva · '+p.pageCount+' página(s)'+(p.isDraft?' · PDF marcado como borrador':'')+((p.warnings||[]).length?' · '+p.warnings.join(' '):''):'Opcional: PDF con las calificaciones de respaldo.';
}
function setApproval(){approvals=[...$('matches').querySelectorAll('input:checked')].map(e=>e.value);dirty=true;$('download').disabled=true;$('match-info').textContent=approvals.length+' seleccionada(s). Confirme que las equivalencias están respaldadas y pulse Aplicar.';clearTimeout(timer);timer=setTimeout(()=>saveDraft().catch(e=>$('local-status').textContent=e.message),250);}
function show(record,html){
 selected=record.id;dirty=false;$('saved').value=selected;$('document').srcdoc=html;$('document').hidden=false;$('empty').hidden=true;
 const c=record.comparison;
 $('summary').textContent=record.student.fullName+' · '+record.rows.length+' asignaturas · Promedio SGA: '+record.average+(c?' · '+c.recovered+' recuperadas · '+c.pending+' pendientes':'')+(c?.fullAverage!=null&&c.recovered?' · Promedio curricular de revisión: '+c.fullAverage.toFixed(2):'');
 $('warnings').replaceChildren(...(record.warnings||[]).map(w=>{const li=document.createElement('li');li.textContent=w;return li}));$('warnings').hidden=!record.warnings?.length;
 const matches=c?.matches||[];$('comparison').hidden=!matches.length;
 $('matches').replaceChildren(...matches.map(m=>{const label=document.createElement('label');label.className='match';const cb=document.createElement('input');cb.type='checkbox';cb.value=m.key;cb.checked=m.accepted;cb.onchange=setApproval;const text=document.createElement('span');text.textContent=m.subject+' · PDF pág. '+m.page;const grade=document.createElement('strong');grade.textContent=m.grade.toFixed(2);label.append(cb,text,grade);return label;}));
 approvals=record.approvals||[];$('match-info').textContent=matches.length+' coincidencia(s) exacta(s); '+approvals.length+' aplicadas. Verifique cada equivalencia antes de trasladarla.';$('export-status').textContent='';
}
function clearPreview(){selected='';dirty=false;$('saved').value='';$('document').removeAttribute('srcdoc');$('document').hidden=true;$('empty').hidden=false;$('warnings').hidden=true;$('comparison').hidden=true;$('summary').textContent='Genere el récord para visualizar el documento.';$('download').disabled=true;$('export-status').textContent='';}
async function saveDraft(){clearTimeout(timer);await api.workspaceDraft(input());$('local-status').textContent='Base local · guardada';}
function schedule(resetApprovals=true){if(!ready||busy)return;if(resetApprovals)approvals=[];clearPreview();$('local-status').textContent='Guardando…';clearTimeout(timer);timer=setTimeout(()=>saveDraft().catch(e=>$('local-status').textContent='Error al guardar: '+e.message),250);}
$('current').onchange=()=>{sourceList($('current').value,$('previous').value);legacy={};schedule();setBusy(false);};
for(const id of ['target','include-modules'])$(id).addEventListener('input',()=>schedule(false));
$('previous').onchange=()=>{showSource();schedule();};
async function generate(){if(busy||!$('current').value)return;clearTimeout(timer);setBusy(true);$('input-status').textContent='Procesando…';try{const result=await api.workspaceGenerate(input());if(result.record.currentSource)sources=sources.filter(s=>s.sourceId!==result.record.currentSource.sourceId).concat(result.record.currentSource);fill(fromRecord(result.record));selected=result.record.id;list(result.records);show(result.record,result.html);$('input-status').textContent='Récord guardado en la base local.';$('local-status').textContent='Base local · guardada';}catch(e){$('input-status').textContent=e.message;try{await saveDraft()}catch(err){$('local-status').textContent=err.message}}finally{setBusy(false)}}
$('generate').onclick=generate;$('apply-matches').onclick=generate;
$('all-matches').onclick=()=>{const boxes=[...$('matches').querySelectorAll('input')],all=boxes.every(e=>e.checked);for(const b of boxes)b.checked=!all;setApproval();};
async function importPDF(role){
 if(busy)return;setBusy(true);
 try{const source=await api.workspaceImportPDF();if(source){
  sources=sources.filter(s=>s.sourceId!==source.sourceId).concat(source);
  if(role==='current'&&source.isDraft){$('input-status').textContent='El récord actual debe ser el original del SGA, no un borrador. El archivo se guardó localmente.';sourceList($('current').value,$('previous').value);return;}
  const current=role==='current'?source.sourceId:$('current').value;
  if(role==='previous'&&source.sourceId===current){$('input-status').textContent='El PDF anterior debe ser diferente del actual.';return;}
  const prior=role==='previous'?source.sourceId:$('previous').value;
  if(role==='current')legacy={};
  sourceList(current,prior);approvals=[];clearPreview();await saveDraft();
  $('input-status').textContent='PDF '+(role==='current'?'actual':'anterior')+' leído y guardado localmente.';}}
 catch(e){$('input-status').textContent=e.message;}finally{setBusy(false);}
}
$('import-current').onclick=()=>importPDF('current');$('import-previous').onclick=()=>importPDF('previous');
$('saved').onchange=async()=>{const value=$('saved').value;if(!value)return;clearTimeout(timer);setBusy(true);try{await saveDraft();const {record,html}=await api.workspaceOpen(value);fill(fromRecord(record));show(record,html);await saveDraft();$('input-status').textContent=record.currentSource?'Récord recuperado de la base local.':'Récord antiguo recuperado. Puede descargarlo o cargar el PDF actual para volver a generar.';}catch(e){$('input-status').textContent=e.message}finally{setBusy(false)}};
$('new').onclick=async()=>{clearTimeout(timer);clearPreview();fill({});$('input-status').textContent='';try{await saveDraft()}catch(e){$('input-status').textContent=e.message}};
$('record-logo').onclick=async()=>{setBusy(true);try{const logo=await api.logo();if(logo){settings={...settings,logo};await api.save(settings);showLogo();if(selected&&!dirty){const r=await api.workspaceOpen(selected);show(r.record,r.html);}}}catch(e){$('input-status').textContent=e.message}finally{setBusy(false)}};
$('download').onclick=async()=>{if(!selected||busy||dirty)return;setBusy(true);try{if(await api.workspacePDF(selected))$('export-status').textContent='PDF guardado correctamente.';}catch(e){$('export-status').textContent=e.message}finally{setBusy(false)}};
$('backup').onclick=async()=>{setBusy(true);try{await saveDraft();if(await api.backup())$('input-status').textContent='Respaldo de la base local guardado.';}catch(e){$('input-status').textContent=e.message}finally{setBusy(false)}};
(async()=>{setBusy(true);try{settings=await api.read();showLogo();const w=await api.workspaceRead();sources=w.sources||[];sourceList();fill(w.draft);list(w.records);if(w.draft.selected){const r=await api.workspaceOpen(w.draft.selected);show(r.record,r.html);}$('local-status').textContent='Base local · '+w.records.length+' récord(s)';if(w.draft.selected&&!$('current').value)$('input-status').textContent='Récord antiguo recuperado. Puede descargarlo o cargar el PDF actual para volver a generar.';}catch(e){$('input-status').textContent=e.message}finally{ready=true;setBusy(false)}})();
