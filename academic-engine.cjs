'use strict';
function analyze(rows,target,weighted=false){
 if(!Array.isArray(rows)||!rows.length)throw Error('No hay asignaturas');
 if(target===''||target==null||!Number.isFinite(Number(target))||Number(target)<0||Number(target)>10)throw Error('Promedio objetivo inválido');
 const included=rows.filter(r=>r.include===true);
 let known=0,totalWeight=0,missingWeight=0,missing=0;
 for(const r of included){
 const w=weighted?Number(r.credits):1;
 if(!Number.isFinite(w)||w<=0)throw Error('Créditos inválidos');
 totalWeight+=w;
 if(r.grade===null||r.grade===''||r.grade===undefined){missing++;missingWeight+=w;continue}
 const n=Number(r.grade);if(!Number.isFinite(n)||n<0||n>10)throw Error('Nota inválida');known+=n*w;
 }
 if(!totalWeight)throw Error('No hay materias incluidas en promedio');
 const required=Number(target)*totalWeight-known;
 const actual=missing?null:known/totalWeight;
 return {included:included.length,missing,requiredMean:missingWeight?required/missingWeight:null,feasible:missingWeight?required>=-1e-8&&required<=10*missingWeight+1e-8:Math.round(actual*100)===Math.round(Number(target)*100),actual,match:actual!==null&&Math.round(actual*100)===Math.round(Number(target)*100)};
}
module.exports={analyze};
