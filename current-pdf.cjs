'use strict';
const {normalize}=require('./previous-pdf.cjs');
function currentFromPDF(source){
 if(source.isDraft)throw Error('El récord actual debe ser un PDF del SGA, no un borrador generado por la aplicación.');
 if(!source.fullName||!source.id||!source.career)throw Error('No se pudo extraer identificación, estudiante y programa del PDF actual. Cargue un récord completo y legible.');
 const warnings=[...(source.warnings||[])];
 if(warnings.some(w=>/no se reconoció|no reconocid[ao]|promedios declarados distintos/i.test(w)))throw Error('El PDF actual tiene filas, columnas o promedios ambiguos. Revise el archivo completo antes de generar.');
 const rows=source.rows.map(r=>{
  const convalidation=normalize(r.convalidation);
  const homologated=!!convalidation&&!['NO','N','FALSE'].includes(convalidation);
  // In this SGA print layout an approved convalidation with 0 is an ungraded entry.
  const ungraded=homologated&&r.status==='APROBADA'&&(r.grade===0||r.grade===null);
  const grade=Number.isFinite(r.grade)?r.grade:null;
  return {subject:r.subject,level:r.level,credits:Number(r.credits).toFixed(4),hours:r.hours,
   sourceGrade:grade,grade:ungraded||grade===null?'—':grade.toFixed(2),ungraded,
   status:r.status,convalidation:homologated?r.convalidation:'No',enrollment:r.enrollment,
   period:r.dateOrPeriod,date:r.dateOrPeriod,include:null,sourcePage:r.page,sourceKey:r.key};
 });
 const actual=Number.isFinite(source.declaredAverage)?source.declaredAverage:null;
 if(actual===null)warnings.push('El PDF actual no declara un promedio legible; no se puede verificar el promedio oficial sin ese dato.');
 return {rows,student:{fullName:source.fullName,id:source.id,career:source.career,curriculum:'',names:source.givenNames||'',surnames:source.surnames||''},actual,declared:{average:actual},warnings};
}
module.exports={currentFromPDF};
