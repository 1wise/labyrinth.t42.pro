// Timestamp: 2026-12-21 | Version: 0.7.4 | Author & Credits: https://www.alawise.es/1-s
// Rebuild every observation from the original F7 engine. No imported prose is evidence.
import {aventura,codigo,recuperar} from './aventura.mjs';
import {leerPluma} from './narrador.mjs';
export const sectores=['data','sys','monitor','risk_analysis'];
const entero=x=>Number.isSafeInteger(x)&&x>=0;
const validar=ok=>{if(!ok)throw Error('La continuación está incompleta o es incompatible. Se conserva la aventura abierta.');};
export function rastroInicial(){
  return {rutas:[],abiertos:[],notas:{},confirmadas:0,cambios:0,fallos:[],pluma:{}};
}
export function registrar(r,clave,extras){
  if(clave&&!r.rutas.some(c=>c.startsWith(clave))){
    r.rutas=r.rutas.filter(c=>!clave.startsWith(c)); r.rutas.push(clave);
  }
  extras.forEach((txt,i)=>{if(txt&&i<clave.length)r.notas[clave.slice(0,i+1)]=txt;});
}
export function anotar(r,clave){
  if(!r.abiertos.includes(clave))r.abiertos.push(clave);
}
export function paginas(s,c,r){
  const libro=aventura(s,c),otras=new Map(),fuentes=new Map();
  const origen=pag=>codigo(s,'')+'/'+pag.examen[0];
  const agregar=(pag,p)=>{
    if(pag?.examen&&!fuentes.has(origen(pag)))fuentes.set(origen(pag),{originId:origen(pag),paso:p});
  };
  for(const h of libro.hojas)agregar(h.pag,c.slice(0,h.n));
  for(const ruta of r.rutas){
    for(const h of aventura(s,ruta).hojas){
      const p=ruta.slice(0,h.n+1);
      agregar(h.pag,p.slice(0,-1));
      if(!c.startsWith(p))otras.set(p,h);
    }
  }
  const leidas=[];
  for(const p of r.abiertos){
    const pag=aventura(s,p).pag;
    agregar(pag,p);
    if(!c.startsWith(p)&&!r.rutas.some(x=>x.length>p.length&&x.startsWith(p)))leidas.push(pag);
  }
  return {otras,leidas,fuentes:[...fuentes.values()]};
}
export function resultado(s,c,r,b,sello,prueba,vista){
  const d=aventura(s,c);
  const {fuentes}=paginas(s,c,r);
  const terminado=sello&&d.fin;
  const pasos=b.pasos.map(p=>({paso:p.paso,visitas:p.visitas,activoMs:p.activoMs,
    primeraRespuestaMs:p.primeraRespuestaMs,revisionMs:b.revisiones?.[p.paso]??p.revisionMs??0,proporcion:p.proporcion}));
  const previo=r.heredado;
  const faltas=previo?null:b.faltas;
  return {
    version:1,estado:terminado?'completa':'incompleta',sala:vista,dictamen:terminado?3:prueba,
    decisiones:[...c],ecos:[],sectores:d.hojas.map(h=>sectores[h.i]),sector:sectores[d.pie],
    tablero:{pos:d.tab.pos,guardia:[...d.tab.guardia],ocupadas:new Set([d.tab.pos,...d.tab.guardia]).size,casillas:64,recorrido:d.hojas.map(h=>h.dest).filter(Boolean)},
    evidencias:fuentes,rutas:[...r.rutas],abiertos:[...r.abiertos],
    contradicciones:[...new Set(r.fallos)],retornos:{confirma:r.confirmadas,rectifica:r.cambios},
    activoMs:b.parcial?null:b.activoMs,firstActionLatencyMs:b.parcial?null:b.firstActionLatencyMs,
    idlePausesCount:b.parcial?null:b.idlePausesCount,maxPauseMs:b.parcial?null:b.maxPauseMs,
    decisionRhythm:b.parcial?null:b.decisionRhythm,visitasConDecision:b.visitasConDecision,objetivoMs:b.objetivo,
    defenseFaults:faltas,perfectDefense:previo?null:terminado&&faltas===0,
    rapidDefense:terminado?b.rapidDefense:null,pasos,
  };
}
// A small, self-contained receipt for the next narrator. The Fox board is
// historical context. No destination grid or future observation exists here.
export function fichaPuck(s,c,f){
  const d=aventura(s,c);
  validar(d.fin&&f.estado==='completa'&&f.dictamen===3&&f.decisiones.join('')===c);
  const fuentes=f.evidencias.map(({originId,paso})=>{
    const p=aventura(s,paso).pag;
    validar(p?.examen&&originId===codigo(s,'')+'/'+p.examen[0]);
    return {originId,folio:paso.length+1,paso,titulo:p.titulo,observacion:p.relato};
  });
  const dictamenes=d.examen.map(([pregunta],i)=>({
    originId:codigo(s,'')+'/'+pregunta,pregunta,rectificado:f.contradicciones.includes(i)
  }));
  return {schemaVersion:'t42-puck-subroot-v1',destino:'/subroot',receptor:'Puck',jornada:1,revision:1,
    libro:codigo(s,c),titulo:d.titulo,desenlace:d.veredicto,estado:f.estado,
    perfil:{sector:f.sector,recuento:Object.fromEntries(sectores.map((k,i)=>[k,d.cuenta[i]]))},
    decisiones:d.hojas.map(h=>({folio:h.n+1,sector:sectores[h.i],pregunta:h.pregunta,
      consecuencia:h.resultado,desde:h.origen,hasta:h.dest??h.origen})),
    fox:{juego:'Fox and Hounds',...f.tablero},evidencias:fuentes,dictamenes,ecos:[],
    defensa:{defenseFaults:f.defenseFaults,perfectDefense:f.perfectDefense},
    ritmo:{activoMs:f.activoMs,firstActionLatencyMs:f.firstActionLatencyMs,idlePausesCount:f.idlePausesCount,
      maxPauseMs:f.maxPauseMs,decisionRhythm:f.decisionRhythm,objetivoMs:f.objetivoMs,
      rapidDefense:f.rapidDefense,retornos:f.retornos},
    tarea:'Construir el escenario y sus pruebas a partir del desenlace. Cotejar por originId. Las notas narrativas no son evidencias.'};
}
export function exportar(s,c,fase,pluma={},sesion){
  const d=aventura(s,c),key=codigo(s,c);
  const literatura=leerPluma(pluma,fase);
  const cap=d.hojas.map(h=>{
    const voz=literatura[c.slice(0,h.n)]?.texto;
    const cierre=h.n===7?literatura[c]?.texto:'';
    const text=[voz&&'Puck · '+voz,h.pag.relato,h.pag.gemma,h.pregunta,h.resultado,h.pag.mini,
      cierre&&'Puck · '+cierre].filter(Boolean).join('\n');
    return {index:h.n+1,title:h.pag.titulo,text,content:text};
  });
  const fecha=new Date().toISOString();
  const pase=fase.estado==='completa'?fichaPuck(s,c,fase):null;
  return {schemaVersion:'t42-fox-handoff-v2',sourceServer:'fox.t42.pro',receivedAt:fecha,
    ...(pase?{estacion:'/subroot'}:{}),bookKey:key,clave:key,bookTitle:d.titulo,bookEdition:'fox-0.7.4',bookChoices:[...c],
    bookChapters:cap,bookFullText:cap.map(h=>h.title+'\n'+h.text).join('\n\n'),
    extraData:{bk_fmt:'t42-fox-book-v1',v_prot:'t42-book/1',src_app:'fox',chr_ts:fecha,
      phase1Outcome:fase,literatura,...(sesion?{sesion}:{}),...(pase?{puck:pase}:{})}};
}
export function importar(doc){
  validar(doc?.schemaVersion==='t42-fox-handoff-v2'&&typeof (doc.clave??doc.bookKey)==='string');
  const {semilla:s,clave:c}=recuperar(doc.clave??doc.bookKey);
  validar(c.length>0 && (!doc.bookKey||doc.bookKey===codigo(s,c)) &&
    (!doc.bookChoices||Array.isArray(doc.bookChoices)&&doc.bookChoices.join('')===c));
  const f=doc.extraData?.phase1Outcome;
  const r=rastroInicial(), base={semilla:s,clave:c,rastro:r,extras:[],prueba:0,laureado:false};
  if(f===undefined){
    validar(!doc.extraData?.phase2 && !['fox-0.7.3','fox-0.7.4'].includes(doc.bookEdition));
    registrar(r,c,[]);return {...base,vista:c.length===8?'fin':'respuesta',ritmo:{version:2,parcial:true}};
  }
  validar(f?.version===1&&['completa','incompleta'].includes(f.estado)&&Array.isArray(f.decisiones)&&f.decisiones.join('')===c);
  validar(Array.isArray(f.rutas)&&f.rutas.length<=1024&&f.rutas.every(p=>typeof p==='string'&&/^[1-4]{1,8}$/.test(p))&&f.rutas.some(p=>p.startsWith(c)));
  validar(Array.isArray(f.abiertos)&&f.abiertos.length<=8192&&f.abiertos.every(p=>typeof p==='string'&&/^[1-4]{0,7}$/.test(p)&&(!p||f.rutas.some(x=>x.startsWith(p)))));
  validar(entero(f.retornos?.confirma)&&entero(f.retornos?.rectifica)&&Array.isArray(f.contradicciones)&&f.contradicciones.every(i=>entero(i)&&i<3));
  Object.assign(r,{rutas:f.rutas,abiertos:f.abiertos,confirmadas:f.retornos.confirma,cambios:f.retornos.rectifica,fallos:f.contradicciones,heredado:f.defenseFaults===null});
  const completo=f.estado==='completa';
  validar(entero(f.dictamen)&&f.dictamen<=(completo?3:2)&&['pregunta','respuesta','fin','prueba'].includes(f.sala));
  validar(completo?c.length===8&&f.dictamen===3&&f.sala==='fin':
    (c.length===8?f.sala!=='pregunta':['pregunta','respuesta'].includes(f.sala))&&(f.dictamen===0||f.sala==='prueba'));
  for(const k of ['activoMs','firstActionLatencyMs','idlePausesCount','maxPauseMs','decisionRhythm','objetivoMs','defenseFaults'])validar(f[k]===null||entero(f[k]));
  validar(Array.isArray(f.pasos)&&f.pasos.length<=8192&&f.pasos.every(p=>typeof p?.paso==='string'&&/^(folio:[1-4]{0,7}|defensa:[0-2])$/.test(p.paso)&&entero(p.visitas)&&p.visitas>0&&entero(p.activoMs)&&(p.primeraRespuestaMs===null||entero(p.primeraRespuestaMs)&&p.primeraRespuestaMs<=p.activoMs)&&Number.isFinite(p.proporcion)&&p.proporcion>=0&&p.proporcion<=1));
  validar(entero(f.visitasConDecision)&&f.visitasConDecision<=f.pasos.reduce((n,p)=>n+p.visitas,0));
  validar(f.pasos.every(p=>entero(p.revisionMs)&&p.revisionMs<=p.activoMs&&(p.paso.startsWith('defensa:')?c.length===8:
    !p.paso.slice(6)||f.rutas.some(x=>x.startsWith(p.paso.slice(6))))));
  validar(new Set(f.pasos.map(p=>p.paso)).size===f.pasos.length);
  validar(f.defenseFaults===null||f.defenseFaults>=r.fallos.length);
  validar([null,180000,300000,480000].includes(f.objetivoMs));
  const suma=f.pasos.reduce((v,p)=>v+p.activoMs,0);
  validar(f.activoMs===null||suma===f.activoMs);
  const b={...f,parcial:f.activoMs===null,objetivo:f.objetivoMs,faltas:f.defenseFaults};
  const real=resultado(s,c,r,b,completo,f.dictamen,f.sala);
  for(const k of ['evidencias','ecos','tablero','sectores','sector','perfectDefense'])validar(JSON.stringify(real[k])===JSON.stringify(f[k]));
  validar(f.rapidDefense===(completo&&f.objetivoMs&&f.activoMs!==null?f.activoMs<=f.objetivoMs:null));
  if(doc.bookEdition==='fox-0.7.4'){
    validar(!doc.extraData.phase2);
    validar(completo?JSON.stringify(doc.extraData.puck)===JSON.stringify(fichaPuck(s,c,real)):!doc.extraData.puck);
  }
  r.pluma=leerPluma(doc.extraData.literatura,r);
  const n=f.visitasConDecision;
  const {revision=null,enBosque=!!doc.extraData.phase2,actual=null}=doc.extraData.sesion??{};
  validar(revision===null||entero(revision)&&revision<c.length);
  validar(typeof enBosque==='boolean'&&(!enBosque||doc.extraData.phase2&&revision===null));
  const paso=completo?null:revision!==null?'folio:'+c.slice(0,revision):f.sala==='pregunta'?'folio:'+c:f.sala==='prueba'?'defensa:'+f.dictamen:null;
  validar(!actual||actual.paso===paso&&entero(actual.ms)&&typeof actual.decidida==='boolean'&&f.pasos.some(p=>p.paso===paso&&actual.ms<=p.activoMs));
  return {...base,laureado:completo,prueba:completo?0:f.dictamen,vista:f.sala,
    revision,ritmo:{version:2,actual,pasos:f.pasos,parcial:b.parcial,faltas:b.faltas,objetivo:b.objetivo,latencia:f.firstActionLatencyMs,
      pausas:f.idlePausesCount,maxima:f.maxPauseMs,suma:n*(f.decisionRhythm??0),acciones:n}};
}

export async function leerArchivo(archivo){
  return importar(JSON.parse(await archivo.text()));
}
// Ei's reader retains extraData while normalizing top-level chapter fields.
// Rebuild the brief from F7, not from the supplied narrative.
export function recibirEnSubroot(doc){
  const libro=doc?.extraData?.puck?.libro;
  const a=importar({...doc,clave:doc.clave??doc.bookKey??libro});
  validar(a.laureado&&libro===codigo(a.semilla,a.clave));
  return fichaPuck(a.semilla,a.clave,doc.extraData.phase1Outcome);
}
