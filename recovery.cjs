'use strict';
const {normalize}=require('./previous-pdf.cjs');
const normId=v=>String(v??'').replace(/[^0-9A-Za-z]/g,'').toUpperCase();
const curricular=r=>Number(r.credits)>0&&/NIVEL/.test(normalize(r.level));
const sourceEligible=r=>r.status==='APROBADA'&&Number.isFinite(r.grade)&&r.grade>0&&r.grade<=10;
function comparePrevious(rows,student,source,approvedKeys=[]){
 const result={identityMatch:false,sourceId:source?.sourceId||'',matches:[],conflicts:[],recovered:0,pending:0,fullAverage:null,warnings:[]};
 const output=rows.map(r=>({...r}));const pending=r=>r.ungraded===true||r.sourceGrade==null;
 if(source){
  result.identityMatch=!source.isDraft&&!!normId(student.id)&&normId(student.id)===normId(source.id)&&normalize(student.fullName)===normalize(source.fullName);
  if(!result.identityMatch)result.warnings.push(source.isDraft?'El PDF anterior es un borrador y no se usará para trasladar notas.':'No coinciden la identificación y el nombre completo, o falta identificación; no se recuperó ninguna nota.');
  if(source.warnings?.length)result.warnings.push(...source.warnings);
  if(result.identityMatch){
   const selected=new Set(Array.isArray(approvedKeys)?approvedKeys:[]);
   const currentCounts=new Map();for(const r of rows){const k=normalize(r.subject);currentCounts.set(k,(currentCounts.get(k)||0)+1);}
   for(let i=0;i<output.length;i++){
    const r=output[i],same=source.rows.filter(s=>normalize(s.subject)===normalize(r.subject));
    const candidates=same.filter(s=>sourceEligible(s)&&Number(s.credits)===Number(r.credits)&&Number(s.hours)===Number(r.hours));
    if(!pending(r)){if(candidates.length===1&&Number(r.sourceGrade)!==candidates[0].grade)result.conflicts.push({subject:r.subject,current:r.sourceGrade,previous:candidates[0].grade});continue;}
    if(!r.ungraded||normalize(r.status)!=='APROBADA'||currentCounts.get(normalize(r.subject))!==1||candidates.length!==1||same.length!==1)continue;
    const p=candidates[0],key=String(i)+':'+p.key;
    const accepted=selected.has(key);
    result.matches.push({key,subject:r.subject,previousSubject:p.subject,grade:p.grade,page:p.page,accepted});
    if(accepted){r.grade=p.grade.toFixed(2);r.recoveredGrade=p.grade;r.recovery={sourceId:source.sourceId,sourceKey:p.key,sourceSubject:p.subject,page:p.page,grade:p.grade};result.recovered++;}
   }
  }
 }
 result.pending=output.filter(r=>pending(r)&&!r.recovery).length;
 const curriculum=output.filter(curricular);
 if(curriculum.length&&curriculum.every(r=>!pending(r)||r.recovery))result.fullAverage=curriculum.reduce((sum,r)=>sum+(r.recoveredGrade??r.sourceGrade),0)/curriculum.length;
 if(result.conflicts.length)result.warnings.push(result.conflicts.length+' diferencia(s) con notas actuales; se conservaron las del SGA.');
 if(result.pending)result.warnings.push(result.pending+' asignatura(s) sin calificación numérica acreditada después del cruce.');
 return {rows:output,comparison:result};
}
module.exports={comparePrevious,curricular};
