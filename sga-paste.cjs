'use strict';
const clean=v=>String(v??'').replace(/<br\s*\/?\s*>/gi,'\n').replace(/\*\*/g,'').replace(/[\\]+$/gm,'').replace(/&#x20;|&nbsp;/gi,' ').trim();
const norm=v=>clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const number=v=>{const s=clean(v);return /^\d+(?:[.,]\d+)?$/.test(s)?Number(s.replace(',','.')):null};
function parseSGA(raw){
 if(typeof raw!=='string'||raw.length>2e6)throw Error('Texto inválido o demasiado extenso.');
 const lines=raw.replace(/\r/g,'').split('\n'), rows=[], seen=new Set(), warnings=[];
 const plain=clean(raw), meta=(key)=>clean((plain.match(new RegExp('(?:^|\\n)\\s*(?:#{1,6}\\s*)?'+key+':\\s*([^\\n]+)','i'))||[])[1]);
 const count=(key)=>number((plain.match(new RegExp(key+'\\s+(\\d+(?:[.,]\\d+)?)','i'))||[])[1]);
 const student=meta('Estudiante'),career=meta('Programa'),curriculum=meta('Malla');
 const declared={average:count('Promedio\\s+General'),approved:count('Cantidad\\s+Aprobadas'),failed:count('Cantidad\\s+Reprobadas'),hours:count('Total\\s+Horas'),credits:count('Total\\s+Cr[eé]ditos')};
 function add(c){
   c=c.map(clean);
   // SGA clipboard joins the final numeric line of multiline cells with the preceding text.
   function splitLastNumeric(index){const parts=(c[index]||'').split('\n');if(parts.length>1&&number(parts.at(-1))!==null){const tail=parts.pop();c.splice(index,1,parts.join('\n'),tail);}}
   if(number(c[1])!==null)splitLastNumeric(0);
   splitLastNumeric(4);
   if(c.length<13||!c[0]||number(c[1])===null||number(c[2])===null||! /^(APROBADA|REPROBADA|PENDIENTE|RETIRADA|CURSANDO)$/.test(norm(c[12])))return false;
   const subj=c[0].split('\n').map(s=>s.trim()).filter(Boolean), levelIdx=subj.findIndex((s,i)=>i>0&&/\bNIVEL\b|^MODULO|NO CONSTA EN MALLA/i.test(norm(s)));
   const level=levelIdx>=0?subj.splice(levelIdx).join(' '):'';
   const p=c[4].split('\n').map(s=>s.trim()).filter(Boolean), period=p.find(s=>/^PERIODO/i.test(norm(s)))||'';
   const rawGrade=number(c[5]), include=norm(c[11])==='SI', convalidation=c[9];
   const ungraded=rawGrade===0&&norm(convalidation)!=='NO'&&!include;
   const row={subject:subj.join(' '),level,credits:number(c[1]).toFixed(4),hours:number(c[2]),quality:c[3],period,enrollment:(level.match(/(\d+)\s*MAT/i)||[])[1]||(norm(convalidation)!=='NO'&&norm(convalidation)!==''?'0':(/NORMAL|ARRASTRE/i.test(p[0]||'')?'1':'')),grade:ungraded?'—':rawGrade===null?'—':rawGrade.toFixed(2),sourceGrade:rawGrade,attendance:c[6],date:c[7],absence:c[8],convalidation,countsCredits:c[10],include,status:c[12],professorPeriod:c[4],ungraded};
   if(rawGrade===null||rawGrade>10){row.grade='—';row.sourceGrade=null;warnings.push('Nota no válida o ausente: '+row.subject);}
   const id=JSON.stringify(row);if(!seen.has(id)){seen.add(id);rows.push(row);}return true;
 }
 let buf=[],active=false;
 for(const original of lines){
   const l=original.trim();
   if(l.startsWith('|')){if(buf.some(x=>x.includes('\t')))warnings.push('Fila tabulada incompleta.');buf=[];active=false;add(l.slice(1).split('|'));continue;}
   if(/^Asignatura\s*\t/i.test(clean(l))){buf=[];active=true;continue;}
   if(/^(?:#{1,6}\s*)?(?:Record acad[eé]mico|Estudiante:|Programa:|Malla:)/i.test(clean(l))){buf=[];active=false;continue;}
   if(!active)continue;
   if(!l||/^\d+$/.test(l))continue;
   buf.push(original);
   const cells=buf.join('\n').split('\t');
   if(cells.length>=11&&cells.some(c=>/^(APROBADA|REPROBADA|PENDIENTE|RETIRADA|CURSANDO)$/.test(norm(c)))){if(!add(cells))warnings.push('Fila tabulada no reconocida: '+clean(cells[0]).slice(0,120));buf=[];}
 }
 if(buf.some(x=>x.includes('\t')))warnings.push('Fila tabulada incompleta al final.');
 if(!rows.length)throw Error('No se detectaron asignaturas. Copie el récord completo con los encabezados de la tabla.');
 if(!student)warnings.push('No se detectó el nombre del estudiante.');
 if(!career)warnings.push('No se detectó el programa.');
 const included=rows.filter(r=>r.include), known=included.filter(r=>r.sourceGrade!==null), actual=included.length&&known.length===included.length?known.reduce((sum,r)=>sum+r.sourceGrade,0)/included.length:null;
 const approved=rows.filter(r=>norm(r.status)==='APROBADA').length, failed=rows.filter(r=>norm(r.status)==='REPROBADA').length;
 if(declared.approved!==null&&approved!==declared.approved)warnings.push('Aprobadas detectadas: '+approved+'; declaradas: '+declared.approved+'. Revise que estén todas las páginas.');
 if(declared.failed!==null&&failed!==declared.failed)warnings.push('Reprobadas detectadas: '+failed+'; declaradas: '+declared.failed+'.');
 if(rows.some(r=>r.ungraded))warnings.push(rows.filter(r=>r.ungraded).length+' convalidaciones sin nota numérica acreditada; se muestran como —.');
 if(actual!==null&&declared.average!==null&&Math.round(actual*100)!==Math.round(declared.average*100))warnings.push('El promedio calculado no coincide con el declarado.');
 return {student,career,curriculum,declared,rows,actual,approved,failed,warnings};
}
module.exports={parseSGA};
