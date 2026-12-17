'use strict';
const path=require('node:path'), {pathToFileURL}=require('node:url'), {createHash}=require('node:crypto');
const normalize=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const validNumber=v=>/^\d+(?:[.,]\d+)?$/.test(String(v).trim())?Number(String(v).replace(',','.')):null;
const statusPattern=/^(APROBADA|REPROBADA|PENDIENTE|RETIRADA|CURSANDO)$/;
function groupLines(items,tolerance=2.4){
 const rows=[];
 for(const item of [...items].sort((a,b)=>a.y-b.y||a.x-b.x)){
  let row=rows.at(-1);if(!row||Math.abs(row.y-item.y)>tolerance){row={y:item.y,items:[]};rows.push(row);}row.items.push(item);
 }
 return rows.map(r=>({...r,text:r.items.sort((a,b)=>a.x-b.x).map(i=>i.str).join(' ').trim()}));
}
function parsePages(pages){
 const rows=[],warnings=[];let fullName='',id='',career='',surnames='',givenNames='',isDraft=false,declaredAverage=null;
 for(let pi=0;pi<pages.length;pi++){
  const {items,width}=pages[pi];const lines=groupLines(items);
  for(const line of lines){const m=line.text.match(/\bPROMEDIO\s+(?:DE\s+)?(?:NOTAS|GENERAL|SGA)\s*:?\s*(\d+(?:[.,]\d+)?)/i);if(m){const v=validNumber(m[1]);if(v!==null&&v<=10){if(declaredAverage!==null&&declaredAverage!==v)warnings.push('Se encontraron promedios declarados distintos.');else declaredAverage=v;}}}
  if(lines.some(l=>/BORRADOR|NO V[ÁA]LIDO COMO DOCUMENTO OFICIAL/i.test(l.text)))isDraft=true;
  if(!fullName){
   const identity=lines.find(l=>/\b(?:APELLIDOS|ESTUDIANTE)\s*:/i.test(l.text));
   const names=lines.find(l=>/^NOMBRES\s*:/i.test(l.text));
   if(identity){
    const name=identity.text.match(/(?:APELLIDOS|ESTUDIANTE)\s*:\s*(.*?)(?=\s+IDENTIFICACI[ÓO]N|$)/i)?.[1]||'';
    surnames=names?name.trim():'';givenNames=names?names.text.replace(/^NOMBRES\s*:/i,'').trim():'';fullName=[name,givenNames].filter(Boolean).join(' ').trim();
   }
   const idLine=lines.find(l=>/IDENTIFICACI[ÓO]N/i.test(l.text));id=idLine?.text.match(/IDENTIFICACI[ÓO]N\s*:?\s*([\dA-Z-]{5,})\b/i)?.[1]||'';
   const title=lines.findIndex(l=>normalize(l.text)==='RECORD ACADEMICO');if(title>=0)career=lines[title+1]?.text||'';
  }
  const head=lines.find(l=>l.items.some(i=>normalize(i.str)==='ASIGNATURAS'||normalize(i.str)==='ASIGNATURA')&&l.items.some(i=>normalize(i.str)==='NOTA'));
  if(!head){if(lines.some(l=>/APROBADA|REPROBADA/i.test(l.text)))warnings.push('Página '+(pi+1)+': no se reconoció la cabecera de la tabla.');continue;}
  const nearby=items.filter(i=>Math.abs(i.y-head.y)<12);
  const find=(regex)=>nearby.find(i=>regex.test(normalize(i.str)));
  const subject=find(/^ASIGNATURAS?$/), level=find(/^NIVEL$/),credit=find(/^CRED(?:ITOS|IDOS)?$/),hours=find(/^HORAS$/),grade=find(/^NOTA$/),conv=find(/^CONVALIDA(?:DA)?$/),status=find(/^ESTADO$/),matr=find(/^(MATR|MATRICULA|NO MATR)$/);
  if(![subject,level,credit,hours,grade,conv,status].every(Boolean)){warnings.push('Página '+(pi+1)+': columnas no reconocidas.');continue;}
  const center=i=>i.x+i.w/2, half=(a,b)=>(center(a)+center(b))/2;
  const bounds=[0,subject.x-5,matr?center(matr)-12:center(level)-24,matr?half(matr,level):center(level)-12,half(level,credit),half(credit,hours),half(hours,grade),half(grade,conv),half(conv,status),width+1];
  const col=i=>{const x=center(i);return bounds.findIndex((b,j)=>j>0&&x<b)-1;};
  const body=items.filter(i=>i.y>head.y+9&&!/^(PAGINA|PROMEDIO NOTAS)/.test(normalize(i.str)));
  const anchors=body.filter(i=>col(i)===4&&validNumber(i.str)!==null).sort((a,b)=>a.y-b.y);
  // Numeric credit cells provide stable row centers even with wrapped status/subject text.
  for(let r=0;r<anchors.length;r++){
   const a=anchors[r];const top=r?(anchors[r-1].y+a.y)/2:head.y+8;
   const bottom=r+1<anchors.length?(a.y+anchors[r+1].y)/2:a.y+Math.min(24,Math.max(12,r?(a.y-anchors[r-1].y)/2:16));
   const cells=Array.from({length:9},()=>[]);
   for(const item of body){if(item.y<top||item.y>=bottom)continue;const c=col(item);if(c>=0&&c<9)cells[c].push(item);}
   const text=cells.map(c=>groupLines(c).map(l=>l.text).join(' ').trim());
   const state=normalize(text[8]).replace(/ /g,''), numeric=validNumber(text[6]), credits=validNumber(text[4]), h=validNumber(text[5]);
   if(!text[1]||!statusPattern.test(state)||credits===null||h===null||!text[3]){warnings.push('Página '+(pi+1)+': fila '+(r+1)+' no reconocida; no se utilizará.');continue;}
   const gradeValue=numeric!==null&&numeric>=0&&numeric<=10?numeric:null;
   rows.push({key:'p'+(pi+1)+'r'+(r+1),page:pi+1,subject:text[1],level:text[3],credits,hours:h,grade:gradeValue,status:state,convalidation:text[7],enrollment:text[2],dateOrPeriod:text[0]});
  }
 }
 if(!rows.length)throw Error('No se encontraron filas legibles en el PDF. Se requiere un récord con texto seleccionable y tabla reconocible; un escaneo debe convertirse mediante OCR antes de cargarlo.');
 if(!fullName||!id)warnings.push('No se pudo leer la identidad completa del PDF. No se transferirán notas sin coincidencia de identidad.');
 if(isDraft)warnings.push('El PDF es un borrador; no se utilizará como respaldo de notas.');
 return {fullName,id,career,surnames,givenNames,isDraft,declaredAverage,rows,warnings,pageCount:pages.length};
}
async function readPreviousPDF(buffer,name){
 if(!Buffer.isBuffer(buffer)||buffer.length>15*1024*1024||buffer.subarray(0,5).toString()!=='%PDF-')throw Error('Seleccione un PDF válido de hasta 15 MB.');
 const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');
 const root=path.dirname(require.resolve('pdfjs-dist/package.json'));
 const loading=pdfjs.getDocument({data:Uint8Array.from(buffer),isEvalSupported:false,disableFontFace:true,standardFontDataUrl:pathToFileURL(path.join(root,'standard_fonts')+path.sep).href,cMapUrl:pathToFileURL(path.join(root,'cmaps')+path.sep).href,cMapPacked:true,verbosity:0});
 try{
  const doc=await loading.promise;if(doc.numPages>50)throw Error('El PDF supera 50 páginas.');
  const pages=[];
  for(let i=1;i<=doc.numPages;i++){const page=await doc.getPage(i);const viewport=page.getViewport({scale:1}),t=await page.getTextContent();const items=t.items.filter(x=>typeof x.str==='string'&&x.str.trim()).map(x=>{const [px,py]=viewport.convertToViewportPoint(x.transform[4],x.transform[5]);return {x:px,y:py,w:x.width,str:x.str.trim()};});pages.push({width:viewport.width,items});}
  const result=parsePages(pages);
  return {...result,sourceId:createHash('sha256').update(buffer).digest('hex'),name:path.basename(name),pdfBase64:buffer.toString('base64'),importedAt:new Date().toISOString()};
 }finally{await loading.destroy();}
}
module.exports={readPreviousPDF,parsePages,normalize};
