'use strict';
const fs=require('node:fs/promises'), {randomUUID}=require('node:crypto');
const {parseSGA}=require('./sga-paste.cjs');
const {comparePrevious,curricular}=require('./recovery.cjs');
const {readPreviousPDF,normalize}=require('./previous-pdf.cjs');
const sourceSummary=s=>({sourceId:s.sourceId,name:s.name,fullName:s.fullName,id:s.id,career:s.career,pageCount:s.pageCount,rowCount:s.rows.length,gradeCount:s.rows.filter(r=>r.grade>0).length,isDraft:!!s.isDraft,warnings:s.warnings});
function createWorkspace(file){
 let queue=Promise.resolve();
 async function read(){try{return JSON.parse(await fs.readFile(file,'utf8'))}catch(e){if(e.code==='ENOENT')return {};throw e}}
 function mutate(fn){const run=queue.then(async()=>{const db=await read(),w=db.recordWorkspace??={records:[],draft:{}};w.sources??={};const result=fn(w);await fs.writeFile(file+'.workspace.tmp',JSON.stringify(db,null,2),{mode:0o600});await fs.rename(file+'.workspace.tmp',file);return result;});queue=run.catch(()=>{});return run;}
 const list=w=>(w.records||[]).map(({id,createdAt,student,average})=>({id,createdAt,student,average})).reverse();
 const getWorkspace=async()=>{await queue;return (await read()).recordWorkspace||{records:[],draft:{},sources:{}}};
 const draft=input=>({raw:String(input?.raw??''),id:String(input?.id??'').slice(0,100),target:String(input?.target??'').slice(0,20),names:String(input?.names??'').slice(0,200),surnames:String(input?.surnames??'').slice(0,200),includeModules:input?.includeModules===true,sourceId:String(input?.sourceId??'').slice(0,64),approvals:Array.isArray(input?.approvals)?input.approvals.filter(k=>typeof k==='string').slice(0,500):[],selected:String(input?.selected??'')});
 function generate(input){
  const d=draft(input),{raw,id,target}=d;
  if(target&&(!/^\d+(?:[.,]\d+)?$/.test(target)||Number(target.replace(',','.'))>10))throw Error('Promedio de referencia inválido.');
  const parsed=parseSGA(raw);
  if(!parsed.student||!parsed.career)throw Error('El texto debe incluir Estudiante y Programa.');
  if((d.names||d.surnames)&&(!d.names||!d.surnames||normalize(d.surnames+' '+d.names)!==normalize(parsed.student)))throw Error('Los nombres y apellidos deben coincidir con el nombre completo del SGA.');
  return mutate(w=>{
   if(d.sourceId&&!/^[a-f0-9]{64}$/.test(d.sourceId))throw Error('Identificador de PDF inválido.');
   const source=d.sourceId?w.sources[d.sourceId]:null;if(d.sourceId&&!source)throw Error('El PDF anterior no está disponible en la base local.');
   const date=new Date().toISOString(),actual=parsed.actual,average=actual===null?'—':actual.toFixed(2);
   const student={fullName:parsed.student,career:parsed.career,curriculum:parsed.curriculum,id:id.trim(),names:d.names.trim(),surnames:d.surnames.trim()};
   const {rows,comparison}=comparePrevious(parsed.rows,student,source,d.approvals);
   if(source&&comparison.identityMatch&&!student.names&&!student.surnames){student.names=source.givenNames||'';student.surnames=source.surnames||'';}
   const warnings=parsed.warnings.filter(x=>!x.includes('convalidaciones sin nota numérica acreditada'));
   warnings.push(...comparison.warnings);
   if(target&&(actual===null||Math.round(actual*100)!==Math.round(Number(target.replace(',','.'))*100)))warnings.push('Promedio de referencia '+target+' no coincide con el promedio SGA calculado. No se modificaron las notas.');
   if(target&&comparison.fullAverage!==null&&comparison.recovered&&Math.round(comparison.fullAverage*100)!==Math.round(Number(target.replace(',','.'))*100))warnings.push('El promedio curricular con notas recuperadas no coincide con la referencia. Se conservaron las calificaciones documentadas.');
   const record={id:randomUUID(),createdAt:date,raw,student,rows,average,declared:parsed.declared,target,warnings,comparison,includeModules:d.includeModules,source:source?sourceSummary(source):null,approvals:comparison.matches.filter(m=>m.accepted).map(m=>m.key)};
   const prior=w.records.find(r=>r.raw===raw&&r.student.id===student.id&&r.target===target&&r.student.names===student.names&&r.student.surnames===student.surnames&&r.includeModules===record.includeModules&&r.source?.sourceId===record.source?.sourceId&&JSON.stringify(r.approvals||[])===JSON.stringify(record.approvals));
   const saved=prior||record;if(!prior)w.records.push(saved);
   w.draft={...d,names:student.names,surnames:student.surnames,approvals:saved.approvals,selected:saved.id};
   return {record:saved,records:list(w)};
  });
 }
 return {generate,async importPDF(buffer,name){const source=await readPreviousPDF(buffer,name);return mutate(w=>{w.sources[source.sourceId]??=source;return sourceSummary(w.sources[source.sourceId]);});},
 async read(){const w=await getWorkspace();return {draft:w.draft||{},records:list(w),sources:Object.values(w.sources||{}).map(sourceSummary)}},
 async get(id){const w=await getWorkspace();const r=w.records.find(r=>r.id===id);if(!r)throw Error('Récord no encontrado.');return r;},
 saveDraft(input){const d=draft(input);if(d.raw.length>2e6)throw Error('Texto demasiado extenso.');return mutate(w=>{w.draft=d;return true;});}};
}
module.exports={createWorkspace};
