// Timestamp: 2026-12-21 | Version: 0.7.4 | Author & Credits: https://www.alawise.es/1-s
// A monotonic clock is private to this tab. Persist sums, never a wall-clock timeline.
const ms = v => Number.isFinite(v) && v >= 0 ? v : 0;
const entero = v => Number.isSafeInteger(v) && v >= 0 ? v : 0;
const pasoValido = p => typeof p === 'string' && /^(folio:[1-4]{0,7}|defensa:[0-2])$/.test(p);
export const pausaLargaMs = 30000;

export function crearRitmo(snapshot, ahora=()=>performance.now()){
  const ant = [1,2].includes(snapshot?.version) ? snapshot : {};
  const tabla = new Map(), revisiones = new Map();
  const fila = paso => ({paso,visitas:0,activoMs:0,primeraRespuestaMs:null});
  let actual = null;
  if (ant.version===1 && Array.isArray(ant.visitas)){
    ant.visitas.forEach((v,i)=>{
      if(!pasoValido(v?.paso))return;
      const d=tabla.get(v.paso)??fila(v.paso);
      if(!d.visitas && v.primeraMs!=null)d.primeraRespuestaMs=ms(v.primeraMs);
      if(d.visitas)revisiones.set(v.paso,(revisiones.get(v.paso)||0)+ms(v.ms));
      d.visitas++; d.activoMs+=ms(v.ms); tabla.set(d.paso,d);
      if(i===ant.actual)actual={paso:d.paso,ms:ms(v.ms),decidida:v.primeraMs!=null};
    });
  }else if(Array.isArray(ant.pasos)){
    for(const d of ant.pasos)if(pasoValido(d?.paso)&&entero(d.visitas)){
      revisiones.set(d.paso,ms(ant.revisiones?.[d.paso]??d.revisionMs));
      tabla.set(d.paso,{paso:d.paso,visitas:d.visitas,activoMs:ms(d.activoMs),
        primeraRespuestaMs:d.primeraRespuestaMs==null?null:ms(d.primeraRespuestaMs)});
    }
    if(tabla.has(ant.actual?.paso))actual={paso:ant.actual.paso,ms:ms(ant.actual.ms),decidida:!!ant.actual.decidida};
  }
  let ausente=ant.ausente===true, visible=true, espera=false, inicio=null;
  let faltas=entero(ant.faltas), pausas=entero(ant.pausas), maxima=ms(ant.maxima);
  let latencia=ant.latencia==null?[...tabla.values()].find(d=>d.primeraRespuestaMs!=null)?.primeraRespuestaMs??null:ms(ant.latencia);
  let acciones=entero(ant.acciones), suma=ms(ant.suma), pausaMs=ms(ant.pausaMs), fuera=null;
  let objetivo=entero(ant.objetivo)||null, parcial=!!ant.parcial||ant.version===1;
  // Hidden tabs and explicit pauses may overlap. A wait for content never counts as an absence.
  function corte(){
    const t=ahora();
    if(inicio!==null && actual){
      const delta=Math.max(0,t-inicio);
      actual.ms+=delta;
      const filaAct=tabla.get(actual.paso);
      filaAct.activoMs+=delta;
      if(filaAct.visitas>1)revisiones.set(actual.paso,(revisiones.get(actual.paso)||0)+delta);
    }
    if(fuera!==null)pausaMs+=Math.max(0,t-fuera);
    inicio=fuera=null;
  }
  function arrancar(){
    if(!actual)return;
    if(ausente||!visible){fuera=ahora();return;}
    if(pausaMs){
      if(pausaMs>=pausaLargaMs)pausas++;
      maxima=Math.max(maxima,pausaMs);pausaMs=0;
    }
    if(!espera)inicio=ahora();
  }
  function ajustar(fn){corte();fn();arrancar();}
  arrancar();
  return {
    mostrar(paso){
      ajustar(()=>{
        if(actual?.paso===paso)return;
        actual=null;
        if(!pasoValido(paso))return;
        const d=tabla.get(paso)??fila(paso);
        d.visitas++;tabla.set(paso,d);
        actual={paso,ms:0,decidida:false};
      });
    },
    decision(){
      ajustar(()=>{
        if(!actual||actual.decidida||ausente||!visible||espera)return;
        const d=tabla.get(actual.paso);
        if(d.primeraRespuestaMs===null)d.primeraRespuestaMs=actual.ms;
        latencia??=actual.ms;
        suma+=actual.ms; acciones++;actual.decidida=true;
      });
    },
    ausencia(valor){ajustar(()=>ausente=!!valor);},
    visibilidad(valor){ajustar(()=>visible=!!valor);},
    espera(valor){ajustar(()=>espera=!!valor);},
    get ausente(){return ausente;},
    objetivo(valor){objetivo=entero(valor)||null;},
    falta(){faltas++;},
    guardar(){
      corte();arrancar();
      return {version:2,actual:actual&&{...actual},pasos:[...tabla.values()].map(d=>({...d})),
        ausente,faltas,pausas,maxima,pausaMs,latencia,suma,acciones,objetivo,parcial,revisiones:Object.fromEntries(revisiones)};
    },
    resumen(completa){
      corte();arrancar();
      const lista=[...tabla.values()], total=lista.reduce((s,d)=>s+d.activoMs,0);
      // Distribute fractional milliseconds once so exporting and reloading never
      // changes the displayed total or flips a result at the target boundary.
      let sumaMs=0;
      const tiempos=lista.map(d=>{
        const antes=Math.round(sumaMs);
        sumaMs+=d.activoMs;
        return Math.round(sumaMs)-antes;
      });
      return {activoMs:Math.round(total),faltas,perfectDefense:Boolean(completa&&faltas===0),
        rapidDefense:completa&&objetivo&&!parcial?Math.round(total)<=objetivo:null,objetivo,parcial,
        firstActionLatencyMs:latencia==null?null:Math.round(latencia),
        idlePausesCount:pausas,maxPauseMs:Math.round(maxima),
        revisiones:Object.fromEntries(lista.map((d,i)=>[d.paso,Math.min(tiempos[i],Math.round(revisiones.get(d.paso)??0))])),
        visitasConDecision:acciones,decisionRhythm:acciones?Math.round(suma/acciones):null,
        pasos:lista.map((d,i)=>({...d,activoMs:tiempos[i],
          primeraRespuestaMs:d.primeraRespuestaMs===null?null:Math.min(tiempos[i],Math.round(d.primeraRespuestaMs)),
          proporcion:total?d.activoMs/total:0}))};
    }
  };
}
