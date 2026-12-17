'use strict';
const fs=require('node:fs/promises'), {randomUUID}=require('node:crypto');
const {parseSGA}=require('./sga-paste.cjs');
function createWorkspace(file){
 let queue=Promise.resolve();
 async function read(){try{return JSON.parse(await fs.readFile(file,'utf8'))}catch(e){if(e.code==='ENOENT')return {};throw e}}
 function mutate(fn){const run=queue.then(async()=>{const db=await read(), w=db.recordWorkspace??={records:[],draft:{}};const result=fn(w);await fs.writeFile(file+'.workspace.tmp',JSON.stringify(db,null,2),{mode:0o600});await fs.rename(file+'.workspace.tmp',file);return result;});queue=run.catch(()=>{});return run;}
 const list=w=>(w.records||[]).map(({id,createdAt,student,average})=>({id,createdAt,student,average})).reverse();
 const getWorkspace=async()=>{await queue;return (await read()).recordWorkspace||{records:[],draft:{}}};
 function generate(input){
  const raw=String(input?.raw??''), id=String(input?.id??'').trim(), target=String(input?.target??'').trim();
  if(id.length>100)throw Error('Identificación demasiado larga.');
  if(target&&(!/^\d+(?:[.,]\d+)?$/.test(target)||Number(target.replace(',','.'))>10))throw Error('Promedio de referencia inválido.');
  const parsed=parseSGA(raw);
  if(!parsed.student||!parsed.career)throw Error('El texto debe incluir Estudiante y Programa.');
  const date=new Date().toISOString(), actual=parsed.actual, average=actual===null?'—':actual.toFixed(2);
  if(target&&(actual===null||Math.round(actual*100)!==Math.round(Number(target.replace(',','.'))*100)))parsed.warnings.push('Promedio de referencia '+target+' no coincide con el calculado. No se modificaron las notas.');
  const record={id:randomUUID(),createdAt:date,raw,student:{fullName:parsed.student,career:parsed.career,curriculum:parsed.curriculum,id},rows:parsed.rows,average,declared:parsed.declared,target,warnings:parsed.warnings};
  return mutate(w=>{const prior=w.records.find(r=>r.raw===raw&&r.student.id===id&&r.target===target);const saved=prior||record;if(!prior)w.records.push(saved);w.draft={raw,id,target,selected:saved.id};return {record:saved,records:list(w)};});
 }
 return {generate,async read(){const w=await getWorkspace();return {draft:w.draft||{},records:list(w)}},async get(id){const w=await getWorkspace();const r=w.records.find(r=>r.id===id);if(!r)throw Error('Récord no encontrado.');return r;},saveDraft(input){const raw=String(input?.raw??'');if(raw.length>2e6)throw Error('Texto demasiado extenso.');return mutate(w=>{w.draft={raw,id:String(input?.id??'').slice(0,100),target:String(input?.target??'').slice(0,20),selected:String(input?.selected??'')};return true;});}};
}
module.exports={createWorkspace};