// Timestamp: 2026-12-21 | Version: 0.7.4 | Author & Credits: https://www.alawise.es/1-s
import {anotar,registrar,rastroInicial,paginas,resultado,exportar,leerArchivo} from './continuidad.mjs';
import {edicion,generar,modeloLocal} from './narrador.mjs';
import {paso} from './pasarela.mjs';
import {crearRitmo} from './ritmo-fase1.mjs';
import {voces,laminas,gremio} from './barcos.mjs';
import {aventura,codigo,recuperar,nuevaSemilla} from './aventura.mjs';
import {mesa} from './tablero.mjs';
import {locales,proveedores,preparar,consultar} from './companeros.mjs';

const ver=id=>document.getElementById(id);
const nod=(tipo,txt='',clase='')=>{
  const el=document.createElement(tipo);
  el.textContent=txt;
  if(clase)el.className=clase;
  return el;
};
const pos=['0% 0%','100% 0%','0% 50%','100% 50%','0% 100%','100% 100%'];
const pies=['La escalera del 4.3','El sendero del olmo','La mesa de los testigos','El gabinete del fotógrafo','El registro de Mateo','La calle del horno'];
const tintas=['#388044','#b18400','#3367a0','#b4403a'];
const llave='fox.aventura.074', anterior='fox.aventura.070';
const recuperarLocal=()=>JSON.parse(localStorage.getItem(llave)??localStorage.getItem(anterior));
const a=ver('acciones'),t=ver('texto'),cap=ver('capitulo');
let semilla,clave='',vista='pregunta',extras=[],pendiente='',siguiente,recientes=[];
let datos,titulo,vozAct,abortador,borrador,laureado=false,prueba=0,filtro='';
let tablero=location.pathname.endsWith('caza.html');
const taller=location.origin==='https://fox.t42.pro';
let ritmo=crearRitmo(), rastro=rastroInicial(), revision=null;
let autor='edicion',redaccion=null;
const ficha=()=>resultado(semilla,clave,rastro,ritmo.resumen(laureado),laureado,prueba,vista);
const duracion=ms=>ms==null?'sin dato':Math.floor(ms/60000)+' min '+String(Math.floor(ms/1000)%60).padStart(2,'0')+' s';
const actual=()=>revision===null?datos:aventura(semilla,clave.slice(0,revision));
const yaVisto=()=>laureado||vista==='prueba';
const fuera=location.protocol==='file:';

const idLibro=()=>codigo(semilla,clave);
function restaurar(ant){
  if(!ant)return false;
  const reg=aventura(ant.semilla,ant.clave);
  semilla=ant.semilla;
  clave=ant.clave;
  ritmo=crearRitmo(ant.ritmo??(clave?{version:2,parcial:true}:undefined));
  rastro=ant.rastro??rastroInicial();
  if(ant.laureado&&!ant.ritmo)rastro.heredado=true;
  revision=Number.isInteger(ant.revision)&&ant.revision>=0&&ant.revision<clave.length?ant.revision:null;
  rastro.pluma??={};
  ritmo.visibilidad(!document.hidden);
  prueba=Number.isInteger(ant.prueba)&&ant.prueba>=0&&ant.prueba<3?ant.prueba:0;
  laureado=reg.fin&&ant.laureado===true;
  vista=reg.fin?(laureado?'fin':['respuesta','prueba'].includes(ant.vista)?ant.vista:'fin')
    :clave&&ant.vista==='respuesta'?'respuesta':'pregunta';
  extras=Array.isArray(ant.extras)?ant.extras.slice(0,clave.length).map(x=>typeof x==='string'?x:''):[];
  registrar(rastro,clave,extras);
  recientes=Array.isArray(ant.recientes)?ant.recientes.filter(x=>Number.isInteger(x)&&x>=0&&x<=0xffffffff).slice(-6):[];
  if(recientes.at(-1)!==semilla)recientes.push(semilla);
  return true;
}
// No keyboard shortcuts, autosaves or restored clocks before entry.
let dentro=false;
function guardar(){
  if(!dentro)return;
  try{
    localStorage.setItem(llave,JSON.stringify({semilla,clave,vista,extras,laureado,prueba,rastro,revision,recientes:recientes.slice(-6),ritmo:ritmo.guardar()}));
  }catch{
    ver('estado').textContent='Guarda la clave '+idLibro()+'. Este navegador no puede guardar la partida.';
  }
}
const pausa=ver('pausa'),estadoPausa=ver('enPausa');
function reloj(){
  const b=ritmo.resumen(laureado);
  ver('tiempo').textContent=(b.parcial?'Parcial · ':'Activo · ')+duracion(b.activoMs);
}
function pintarPausa(){
  pausa.textContent=ritmo.ausente?'Reanudar':'Ausencia';
  pausa.setAttribute('aria-pressed',String(ritmo.ausente));
  estadoPausa.hidden=!ritmo.ausente;
  ver('abierto').inert=ritmo.ausente;
  for(const id of ['volver','retomar','oir','estreno','adulto','cuento','modo'])ver(id).inert=ritmo.ausente;
  reloj();
}
pausa.onclick=()=>{parar();ritmo.ausencia(!ritmo.ausente);pintarPausa();guardar();};
setInterval(()=>{if(!document.hidden&&!ritmo.ausente&&!laureado)reloj();},1000);
document.addEventListener('visibilitychange',()=>{ritmo.visibilidad(!document.hidden);if(document.hidden)guardar();});
window.addEventListener('pagehide',()=>{ritmo.visibilidad(false);guardar();});
window.addEventListener('pageshow',()=>ritmo.visibilidad(!document.hidden));

function pintar(el,n){
  const i=(datos.hojas[n]?.pag||datos.pag).lam;
  el.style.backgroundPosition=pos[i];
  el.setAttribute('role','img');
  el.setAttribute('aria-label',laminas[i]);
}
function citar(el,nombre,txt){
  const cita=nod('blockquote');
  cita.append(nod('b',nombre+' '),document.createTextNode('«'+txt+'»'));
  el.append(cita);
}
function boton(txt,fun,num,dest){
  const btn=nod('button',txt,num?'':'verde');
  if(num)btn.prepend(nod('small',String(num)));
  if(dest&&tablero)btn.append(nod('b',dest));
  btn.onclick=fun;
  a.append(btn);
}
function diario(el,h){
  const marca=nod('p',voces[h.i][0]+' · '+voces[h.i][1],'voz');
  marca.style.borderLeft='4px solid '+tintas[h.i];
  marca.style.paddingLeft='10px';
  el.append(marca);
  citar(el,'Del diario de Miniyo.v2',h.pag.mini);
  if(extras[h.n])el.append(nod('p',extras[h.n]));
}
function dedicatoria(el){
  citar(el,'Mariane',datos.carta);
  el.append(nod('p',voces[datos.pie][0]+' · '+voces[datos.pie][1]));
}
function seleccionar(p){
  parar();
  filtro=p;
  dibujar(actual(),'pregunta',filtro);
  opciones();
  a.querySelector('button')?.focus({preventScroll:true});
  if(matchMedia('(max-width:780px)').matches)ver('hoja').scrollIntoView({block:'start'});
}
const dibujar=mesa(nod,seleccionar);
ver('pista').onclick=()=>seleccionar('');
function opciones(){
  const pag=actual().pag;
  a.replaceChildren();
  ver('pista').hidden=!filtro;
  pag.orden.forEach((i,k)=>{
    const dest=pag.destinos[k];
    if(!filtro||dest===filtro){
      const mismo=revision!==null&&clave[revision]===String(k+1);
      boton((mismo?'Confirmar · ':'')+pag.opciones[i][0],()=>elegir(k),k+1,dest);
    }
  });
}
// A prefix names a page. Re-reading it never asks for another version.
function narrar(el,p){
  const pasaje=rastro.pluma[p];
  if(!pasaje?.texto)return;
  const par=nod('p','','narrado');
  par.append(nod('b','Puck · '),document.createTextNode(pasaje.texto));
  el.append(par);
}
function fuente(){
  const notas=Object.values(rastro.pluma);
  const vivas=notas.filter(p=>p.origen==='pasarela');
  const fuentes=[];
  if(notas.some(p=>p.origen==='original'))fuentes.push('Fox original');
  if(notas.some(p=>p.origen==='edicion'))fuentes.push('Edición sin conexión');
  if(vivas.length)fuentes.push('Pasarela de Puck · '+[...new Set(vivas.map(p=>p.modelo||'modelo sin confirmar'))].join(', '));
  return fuentes.join(' · ')||'Fox original';
}
function mostrar(inicio=false){
  ritmo.espera(true);
  const nueva=revision===null&&(vista==='pregunta'||(vista==='fin'&&!laureado));
  if(nueva&&!rastro.pluma[clave]){
    if(autor==='directo'&&!ritmo.ausente&&!document.hidden){
      redactar(inicio);
      return;
    }
    rastro.pluma[clave]=autor==='original'?{origen:'original',texto:'',modelo:null}:edicion(semilla,clave);
  }
  try{render(inicio);}
  finally{
    ritmo.espera(false);
    pintarPausa();
    if(!inicio)guardar();
  }
}
// Waiting for the writer is never charged to the player. A failed request
// switches to the bundled edition for this session, never to a paid API.
async function redactar(inicio){
  if(redaccion)return;
  const ctrl=new AbortController(), dlg=ver('redactando');
  redaccion=ctrl;
  const p=clave, s=semilla;
  const espera=setTimeout(()=>ctrl.abort(),35000);
  dlg.oncancel=ev=>{ev.preventDefault();ctrl.abort();};
  ver('usarEdicion').onclick=()=>ctrl.abort();
  dlg.showModal();
  let pasaje,fallo=false;
  try{pasaje=await generar(s,p,ctrl.signal);}
  catch{fallo=true;pasaje=edicion(s,p);}
  finally{clearTimeout(espera);}
  if(redaccion!==ctrl)return;
  redaccion=null;
  dlg.close();
  if(s!==semilla||p!==clave)return;
  if(fallo)autor='edicion';
  rastro.pluma[p]=pasaje;
  mostrar(inicio);
  if(inicio)guardar();
  if(fallo)ver('estado').textContent='Puck continúa con la edición sin conexión. El tiempo de espera ha quedado fuera del reloj.';
  cap.focus({preventScroll:true});
}
function render(inicio=false){
  parar();
  filtro='';
  pendiente='';
  datos=aventura(semilla,clave);
  const rev=revision!==null;
  if(!rev&&vista==='pregunta')anotar(rastro,clave);
  ritmo.mostrar(laureado?null:rev?'folio:'+clave.slice(0,revision):vista==='pregunta'?'folio:'+clave:vista==='prueba'?'defensa:'+prueba:null);
  ver('retomar').hidden=!rev;
  pausa.hidden=laureado;
  ver('ritmo').hidden=false;
  pintarPausa();
  titulo=datos.titulo;
  document.title=titulo+' · '+(tablero?'Tablero':'Libro')+' · Fox Malapinta';
  const corte=titulo.indexOf(' ');
  ver('titulo').replaceChildren(document.createTextNode(titulo.slice(0,corte+1)),nod('em',titulo.slice(corte+1)));
  const n=rev?revision:clave.length-(vista==='pregunta'?0:1);
  const pag=datos.hojas[n]?.pag||datos.pag;
  ver('modo').textContent=tablero?'Ver libro':'Ver tablero';
  ver('modo').href=tablero?'libro.html':'caza.html';
  ver('estado').textContent='';
  ver('volver').hidden=!clave||revision===0;
  ver('volver').textContent=rev?'Folio anterior':'Volver a cotejar';
  ver('pista').hidden=true;
  const premio=vista==='fin'&&laureado&&!rev;
  ver('abierto').classList.toggle('premio',premio);
  ver('mesa').hidden=!tablero||premio;
  ver('lamina').hidden=tablero&&!premio;
  if(tablero&&!premio)dibujar(actual(),rev?(yaVisto()?'cotejo':'pregunta'):vista,filtro);
  pintar(ver('dibujo'),n);
  ver('pie').textContent=pies[pag.lam];
  if(premio){
    ver('dibujo').style.backgroundPosition='center';
    ver('dibujo').setAttribute('aria-label',gremio);
    ver('pie').textContent='Fox Malapinta';
  }
  ver('nota').textContent=premio?'IT Breach Intelligence Guild':pag.nota;
  const avan=ver('avance');
  avan.replaceChildren(nod('span',vista==='fin'?'Expediente '+idLibro():'Folio '+(n+1)+' de 8'));
  for(let i=0;i<8;i++)avan.append(nod('i','',i<=n?'hecho':''));
  cap.textContent=pag.titulo;
  t.replaceChildren();a.replaceChildren();
  if(rev){
    const h=datos.hojas[n];
    narrar(t,clave.slice(0,n));
    avan.textContent='Cotejo · Folio '+(n+1)+' de 8';
    t.append(nod('p',h.pag.relato));
    citar(t,'Tu elección',h.pregunta);
    t.append(nod('p',h.resultado));
    if(extras[n])t.append(nod('p',extras[n]));
    if(yaVisto())boton('Confirmar la lectura y volver',()=>retomar(true));
    else opciones();
    if(n+1<clave.length)boton('Folio siguiente',()=>{revision++;mostrar();});
  }else if(vista==='prueba'){
    examinar();
    return;
  }
  else if(vista==='pregunta'){
    narrar(t,clave);
    t.append(nod('p',pag.relato));
    citar(t,'Mariane',pag.gemma);
    opciones();
  }else if(vista==='respuesta'){
    const h=datos.hojas[n];
    cap.textContent=h.pregunta;
    t.append(nod('p',h.resultado));
    diario(t,h);
    boton(datos.fin?'Cerrar el expediente':'Pasar la página',()=>{
      if(ritmo.ausente)return;
      vista=datos.fin?'fin':'pregunta';mostrar();
    });
  }else{
    cap.textContent=laureado?'Plaza honorífica':'La última palabra';
    narrar(t,clave);
    dedicatoria(t);
    if(laureado)t.append(nod('p',datos.veredicto));
    else t.append(nod('p','El libro ya es tuyo. Para obtener la plaza honorífica de Fox Malapinta, defiende tres conclusiones con las pruebas del expediente.'));
    if(!laureado)boton('Defender el caso',()=>{if(ritmo.ausente)return;prueba=0;vista='prueba';mostrar();});
    t.append(nod('p',rotulo(),'voz'));
    if(laureado){
      t.append(nod('p','La ficha reúne el desenlace, las pruebas vistas y el ritmo de la defensa. Guárdala para Puck al entrar en /subroot.'));
      boton('Guardar ficha para Puck (.json)',()=>descargarPartida(true));
      a.lastElementChild.classList.add('verde','pasePuck');
    }
    boton('Leer y guardar mi libro',abrirLibro);
    if(!fuera&&laureado)a.append(paso({clave:idLibro()}));
    boton('Nueva aventura',estreno);
  }
  if(!inicio){
    cap.focus({preventScroll:true});
    window.scrollTo(0,0);
  }
}
// Moving between views never rerolls a clue or forks a pending choice.
ver('modo').onclick=ev=>{
  if(fuera){ev.preventDefault();tablero=!tablero;mostrar();return;}
  if(ev.ctrlKey||ev.shiftKey||ev.metaKey||ev.altKey)return;
  ev.preventDefault();
  history.replaceState(null,'',ver('modo').href);
  tablero=!tablero;
  mostrar();
};
function examinar(){
  const [pregunta,opciones,correcta,pista]=datos.examen[prueba];
  cap.textContent=pregunta;
  ver('avance').textContent='Fox Malapinta · Dictamen '+(prueba+1)+' de 3';
  t.replaceChildren(nod('p','El expediente sigue abierto en «Mi libro».'));
  a.replaceChildren();
  opciones.forEach((txt,i)=>boton(txt,()=>{
    if(ritmo.ausente)return;
    ritmo.decision();
    parar();
    if(i!==correcta){
      if(!rastro.fallos.includes(prueba))rastro.fallos.push(prueba);
      ritmo.falta();
      guardar();
      t.replaceChildren();
      citar(t,'Puck',pista);
      return;
    }
    if(++prueba===datos.examen.length){laureado=true;vista='fin';}
    mostrar();
  },i+1));
  cap.focus({preventScroll:true});
  window.scrollTo(0,0);
}
function elegir(k){
  if(ritmo.ausente||yaVisto()||redaccion||(revision===null&&vista!=='pregunta')||document.querySelector('dialog[open]'))return;
  const pag=actual().pag;
  if(filtro&&pag.destinos[k]!==filtro)return;
  ritmo.decision();
  const duda=pag.opciones[pag.orden[k]][2];
  parar();
  pendiente=String(k+1);
  if(!duda)return confirmar();
  ver('duda').textContent=duda;
  ver('puck').showModal();
  if(lectura)hablar('Puck dice. '+duda+' Revisar la pregunta o mantener la elección.');
}
function confirmar(){
  if(ritmo.ausente||!pendiente)return;
  ritmo.decision();
  registrar(rastro,clave,extras);
  if(revision!==null){
    if(clave[revision]===pendiente){retomar(true);return;}
    rastro.cambios++;
    clave=clave.slice(0,revision);
    revision=null;
  }
  clave+=pendiente;
  extras=Array.from(clave,(_,i)=>rastro.notas[clave.slice(0,i+1)]||'');
  registrar(rastro,clave,extras);
  pendiente='';
  vista='respuesta';
  mostrar();
}
ver('revisar').onclick=()=>ver('puck').close();
ver('puck').onclose=()=>{pendiente='';parar();};
ver('seguir').onclick=()=>{confirmar();ver('puck').close();};
function retomar(confirma){
  if(ritmo.ausente)return;
  if(confirma&&!laureado){ritmo.decision();rastro.confirmadas++;}
  revision=null;mostrar();
}
ver('retomar').onclick=()=>retomar(false);
ver('volver').onclick=()=>{
  if(ritmo.ausente||!clave)return;
  if(revision!==null)revision=Math.max(0,revision-1);
  else revision=vista==='prueba'?prueba+2:clave.length-1;
  mostrar();
};
document.addEventListener('keydown',ev=>{
  if(!dentro||ev.repeat||ev.altKey||ev.ctrlKey||ev.metaKey||ev.shiftKey||!['1','2','3','4'].includes(ev.key))return;
  if(ev.target.matches('input,select,textarea,[contenteditable]'))return;
  if(ritmo.ausente||document.querySelector('dialog[open]'))return;
  if(vista==='prueba'&&revision===null)a.children[Number(ev.key)-1]?.click();
  else elegir(Number(ev.key)-1);
});
for(const btn of document.querySelectorAll('[data-fin]')) btn.onclick=()=>btn.closest('dialog').close();

function abrirLibro(){
  parar();
  const libro=ver('historia');
  libro.replaceChildren(nod('h2',titulo));
  if(!clave)libro.append(nod('p','Elige la primera pregunta para escribir junto a Mariane. Aquí aparecerán vuestras páginas.'));
  else libro.append(nod('p','Con Mariane, Miniyo.v2 y Puck · '+idLibro()));
  for(const h of datos.hojas){
    const bloque=nod('div','','hist');
    bloque.append(nod('h3',h.pag.titulo));
    const img=nod('div','','estampa');
    pintar(img,h.n);
    bloque.append(img);
    narrar(bloque,clave.slice(0,h.n));
    bloque.append(nod('p',h.pag.relato));
    citar(bloque,'Mariane',h.pag.gemma);
    bloque.append(nod('p','—'+h.pregunta));
    const duda=h.pag.opciones[h.i][2];
    if(duda)citar(bloque,'Puck',duda);
    bloque.append(nod('p',h.resultado));
    diario(bloque,h);
    if(h.dest)bloque.append(nod('p','Mariane · '+h.origen+' a '+h.dest+(h.tab.paso?'   /   Guardia · '+h.tab.paso.orig+' a '+h.tab.paso.fin:''),'paso'));
    libro.append(bloque);
  }
  const {otras,leidas}=paginas(semilla,clave,rastro);
  if(otras.size||leidas.length)libro.append(nod('h3','Hojas conservadas al cotejar'));
  for(const [ruta,h] of otras){
    const hoja=nod('div','','hist');
    hoja.append(nod('h3',h.pag.titulo));
    narrar(hoja,ruta.slice(0,-1));
    hoja.append(nod('p',h.pag.relato),nod('p',h.pregunta),nod('p',h.resultado));
    if(rastro.notas[ruta])hoja.append(nod('p',rastro.notas[ruta]));
    libro.append(hoja);
  }
  for(const pag of leidas)libro.append(nod('h3',pag.titulo),nod('p',pag.relato));
  if(datos.fin){
    narrar(libro,clave);
    libro.append(nod('h3','Carta de Mariane'));
    dedicatoria(libro);
    if(laureado){
      const placa=nod('div','','acta');
      const img=nod('img');
      img.src='assets/fox-malapinta.webp';
      img.alt=gremio;
      placa.append(img,nod('h3','Plaza honorífica'),nod('p',gremio),nod('p',titulo+' · '+idLibro()),nod('p',datos.veredicto));
      libro.append(placa);
    }
    const lamina=nod('details'), recuerdo=nod('img');
    recuerdo.src='assets/gemma.webp';
    recuerdo.alt='Cuatro escenas de la versión que Miniyo.v2 dibujó en su cuaderno.';
    lamina.append(nod('summary','El caso según Miniyo.v2 · Apunte a color'),recuerdo);
    libro.append(lamina);
  }
  btn_jsn.textContent=laureado?'Guardar ficha para Puck (.json)':'Guardar partida (.json)';
  ver('aviso').textContent='';
  ver('descargar').hidden=!clave;
  if(ver('descargar-json'))ver('descargar-json').hidden=!clave;

  // Advise players to download their book before continuing to Labyrinth (they will be prompted to upload it).
  if (ver('aviso') && !ver('aviso-libro')) {
    const aviso_lib = nod('p', 'El HTML conserva la lectura y tus notas. El JSON permite continuar con las decisiones, el cuaderno y un resumen del ritmo. Las notas del taller se quedan fuera del JSON.', 'aviso-libro');
    aviso_lib.id = 'aviso-libro';
    aviso_lib.style.cssText = 'font-size:0.9em;color:#174b3b;margin-top:0.5em;';
    ver('descargar')?.insertAdjacentElement('afterend', aviso_lib);
  }
  ver('leer').showModal();
  ver('leer').scrollTop=0;
}
ver('cuento').onclick=abrirLibro;

// Serialize constructed text nodes, never HTML supplied by a model.
// A downloaded book contains the illustrations and no executable code.
ver('descargar').onclick=async()=>{
  const copia=ver('historia').cloneNode(true), cod=idLibro();
  ver('descargar').disabled=true;
  try{
    const incrustar=async ruta=>{
    const img=await fetch(ruta);
    if(!img.ok)throw Error();
    const blob=await img.blob();
    return new Promise((ok,err)=>{
      const lec=new FileReader();
      lec.onload=()=>ok(lec.result);
      lec.onerror=err;
      lec.readAsDataURL(new Blob([blob],{type:'image/webp'}));
    });
    };
    const uri=await incrustar('assets/estampas.webp');
    for(const imagen of copia.querySelectorAll('img'))imagen.src=await incrustar(imagen.src);
    const html=copia.innerHTML;
    const css='body{max-width:36em;margin:auto;padding:2em 1em;background:#fff8e6;color:#332b20;font:1.24rem/1.5 Georgia,serif;overflow-wrap:anywhere}h2,h3{color:#174b3b}blockquote{margin:1em;border-left:3px solid #a54;padding-left:1em;font-style:italic}.hist{border-top:1px solid #a86;break-inside:avoid}.estampa{width:68%;margin:auto;aspect-ratio:2;background:url('+uri+');background-size:200% 300%;print-color-adjust:exact;-webkit-print-color-adjust:exact}.acta{text-align:center;break-inside:avoid;border:3px double #917245;padding:1em;margin:2em 0}img{width:100%}.acta img{width:40%}';
    const doc='<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+titulo+'</title><style>'+css+'</style><body>'+html+'</body></html>';
    const link=nod('a');
    link.href=URL.createObjectURL(new Blob([doc],{type:'text/html;charset=utf-8'}));
    link.download='Fox-Malapinta-'+cod+'.html';
    document.body.append(link);
    link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }catch{ver('aviso').textContent='No se ha podido guardar la ilustración. Vuelve a intentarlo cuando haya conexión.';}
  finally{ver('descargar').disabled=false;}
};

const btn_jsn=nod('button','Guardar partida (.json)');
btn_jsn.id='descargar-json';
ver('descargar').after(btn_jsn);
btn_jsn.onclick=()=>descargarPartida(laureado);
function descargarPartida(pase){
  const clv_lec=idLibro();
  const f=ficha(), actual=ritmo.guardar().actual;
  if(actual)actual.ms=Math.min(Math.round(actual.ms),f.pasos.find(p=>p.paso===actual.paso).activoMs);
  const lib_dat=exportar(semilla,clave,f,rastro.pluma,{revision,actual});
  const arc_lib = new Blob([JSON.stringify(lib_dat, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const lnk_tmp = nod('a');
  lnk_tmp.href = URL.createObjectURL(arc_lib);
  lnk_tmp.download = (pase?'Puck-subroot-':'Fox-Malapinta-')+clv_lec+'.json';
  document.body.append(lnk_tmp);
  lnk_tmp.click();
  lnk_tmp.remove();
  setTimeout(() => URL.revokeObjectURL(lnk_tmp.href), 30000);
}

function estreno(){
  cambiar({semilla:nuevaSemilla(recientes),clave:''});
}
function cambiar(nueva){
  siguiente=nueva;
  if(!nueva.rastro&&nueva.semilla===semilla&&nueva.clave===clave){ver('familia').close();return;}
  if(clave)ver('cambio').showModal();
  else sustituir();
}
function sustituir(){
  ver('cambio').close();
  ver('familia').close();
  if(siguiente.semilla!==semilla)recientes=[...recientes,siguiente.semilla].slice(-6);
  restaurar({vista:siguiente.clave.length===8?'fin':siguiente.clave?'respuesta':'pregunta',...siguiente,recientes});
  mostrar();
}
ver('cambiar').onclick=sustituir;
ver('nuevo').onclick=ver('estreno').onclick=estreno;
ver('clave').oninput=()=>ver('clave').setCustomValidity('');
ver('cargar').onsubmit=ev=>{
  ev.preventDefault();
  try{cambiar(recuperar(ver('clave').value));}
  catch{ver('clave').setCustomValidity('La clave F7 no es válida.');ver('clave').reportValidity();}
};
// A second tab may have completed the same chapter or started another case.
// Drop pending drafts and obsolete dialogs rather than writing over that turn.
function sincronizar(){
  if(!dentro)return;
  try{
    if(redaccion){redaccion.abort();redaccion=null;}
    const ant=recuperarLocal();
    if(!ant||!restaurar(ant))return;
    document.querySelectorAll('dialog[open]').forEach(d=>d.close());
    mostrar(true);
  }catch{}
}
window.addEventListener('storage',ev=>{if(ev.key===llave)sincronizar();});
window.addEventListener('pageshow',ev=>{if(ev.persisted)sincronizar();});
ver('adulto').onclick=()=>{
  parar();
  ver('codigo').textContent=idLibro();
  ver('firmaAutor').textContent='Narración · '+fuente();
  ver('clave').value='';
  ver('clave').setCustomValidity('');
  ver('taller').hidden=!taller||!clave;
  ver('miradas').hidden=!datos.fin;
  ver('miradas').open=false;
  ver('detalle').replaceChildren();
  if(datos.fin){
    datos.cuenta.forEach((cant,i)=>{
      const marca=nod('p',voces[i][0]+' · '+voces[i][1]+' · '+cant);
      marca.style.borderLeft='4px solid '+tintas[i];
      marca.style.paddingLeft='10px';
      ver('detalle').append(marca);
    });
    ver('detalle').append(nod('p','En esta partida destacó «'+voces[datos.pie][1]+'». En caso de empate cuenta la última de las miradas empatadas. Las cifras describen solo esta historia.'));
  }
  const enlace=!fuera && clave && paso({clave:idLibro()});
  ver('continuar').replaceChildren(...(enlace?[enlace]:[]));
  ver('continuar').hidden=!enlace;
  ver('objetivo').value=String(ritmo.resumen(false).objetivo||0);
  ver('objetivo').disabled=!!clave;
  ver('errorCarga').textContent='';
  ver('familia').showModal();
};

// The browser reads authored passages on request. There is no microphone.
const sint=window.speechSynthesis;
let lectura=false;
const etiqueta=ver('oir').querySelector('span');
function parar(){
  if(vozAct){vozAct=null;sint.cancel();}
  etiqueta.textContent='Escuchar';
}
function hablar(txt){
  parar();
  const v=new SpeechSynthesisUtterance(txt.replaceAll('Miniyo.v2','Mini yo, versión dos'));
  v.lang='es-ES';
  v.rate=.9;
  vozAct=v;
  const fin=()=>{if(vozAct===v){vozAct=null;etiqueta.textContent='Escuchar';}};
  v.onend=fin;
  v.onerror=()=>{
    if(vozAct===v) ver('estado').textContent='Este dispositivo no ha podido leer la página en voz alta.';
    fin();
  };
  etiqueta.textContent='Detener';
  sint.speak(v);
}
if(sint && 'SpeechSynthesisUtterance' in window){
  ver('oir').hidden=false;
  ver('oir').onclick=()=>{
    lectura=!vozAct;
    if(!lectura)return parar();
    const opciones=[...a.children].map(el=>el.textContent.replace(/^(\d)/,'$1. '));
    hablar([ver('capitulo').textContent,t.innerText,...opciones].join('. '));
  };
  window.addEventListener('pagehide',parar);
}

// Only the protected Fox origin has the Jeeves proxy. The private preview
// never accepts a token or attempts to connect to an external service.
if(taller){
  const mod=ver('modelo'), voz=ver('voz'), resp=ver('respuesta');
  for(const m of locales)mod.add(new Option('Local · '+m,m));
  for(const m of proveedores)mod.add(new Option('Insertcoin · '+m,m));
  mod.onchange=()=>{
    ver('token').value='';
    ver('api').hidden=locales.includes(mod.value);
  };
  voz.onchange=()=>{
    mod.value={'Mariane':locales[2],'Miniyo.v2':locales[1],'Puck':locales[0]}[voz.value];
    mod.onchange();
  };
  voz.onchange();
  ver('consultas').onsubmit=async ev=>{
    ev.preventDefault();
    const h=datos.hojas.at(-1), quien=voz.value, ctrl=new AbortController();
    if(!h || abortador)return;
    abortador=ctrl;
    ver('proponer').disabled=true;
    ver('incluir').hidden=true;
    resp.textContent='Consultando…';
    try{
      const req=preparar({companero:quien,modelo:mod.value,exacto:ver('exacto').value,
        clave:ver('token').value,escena:h.pag.relato,pregunta:h.pregunta,frase:h.resultado,infantil:true});
      ver('token').value='';
      const frase=await consultar(req,ctrl.signal);
      if(ctrl.signal.aborted)return;
      borrador={n:h.n,txt:quien+' · '+frase};
      resp.textContent=borrador.txt;
      ver('incluir').hidden=false;
    }catch(err){
      if(!ctrl.signal.aborted)resp.textContent='Sin propuesta. Comprueba el modelo y el acceso a Ask Jeeves.';
    }finally{
      if(abortador===ctrl){abortador=null;ver('proponer').disabled=false;ver('token').value='';}
    }
  };
  ver('incluir').onclick=()=>{
    if(!borrador)return;
    const {n,txt}=borrador;
    extras[n]=[extras[n],txt].filter(Boolean).join(' ');
    registrar(rastro,clave,extras);
    borrarTaller();
    resp.textContent='Añadido a «Mi libro».';
    if(vista!=='prueba')mostrar();else guardar();
  };
  function borrarTaller(){
    abortador?.abort();
    abortador=null;borrador=null;
    ver('token').value='';
    ver('proponer').disabled=false;
    ver('incluir').hidden=true;
    resp.textContent='';
  }
  ver('familia').onclose=()=>{borrarTaller();ver('taller').open=false;};
}
// The printed verdict and Puck's stage both refer to the same sealed round.
function rotulo(){
  const b=ritmo.resumen(laureado);
  const frase=!laureado?'Defensa pendiente':rastro.heredado?'Defensa anterior · faltas sin registrar':
    b.perfectDefense?'Defensa perfecta':'Defensa completada · '+b.faltas+(b.faltas===1?' falta':' faltas');
  return frase+(rastro.confirmadas+rastro.cambios?' · revisó el cotejo':'');
}
ver('ritmo').onclick=()=>{
  const b=ritmo.resumen(laureado), caja=ver('balance');
  caja.replaceChildren(nod('h3',rotulo()),nod('p',(b.parcial?'Medición parcial · ':'Tiempo activo · ')+duracion(b.activoMs)));
  if(b.parcial)caja.append(nod('p','Solo se muestran tiempos registrados desde la recuperación. No se conoce el ritmo anterior.'));
  const lineas=[
    ['Primera acción',duracion(b.firstActionLatencyMs)],
    ['Promedio hasta decidir por visita',duracion(b.decisionRhythm)],
    ['Pausas de 30 s o más',String(b.idlePausesCount)],
    ['Pausa más larga',duracion(b.maxPauseMs)],
    ['Confirmaciones al volver',String(rastro.confirmadas)],
    ['Cambios de vía',String(rastro.cambios)],
    ['Rapidez',b.rapidDefense===null?'Sin evaluar':b.rapidDefense?'Dentro del objetivo':'Fuera del objetivo']
  ];
  for(const [k,v] of lineas)caja.append(nod('p',k+' · '+v,'dato'));
  for(const p of b.pasos){
    const [tipo,c]=p.paso.split(':');
    const tit=tipo==='folio'?'Folio '+(c.length+1)+' · '+aventura(semilla,c).pag.titulo:'Dictamen '+(Number(c)+1);
    const row=nod('div','','visita');
    row.append(nod('b',tit),nod('p',p.visitas+(p.visitas===1?' visita':' visitas')+' · '+duracion(p.activoMs)+' · '+Math.round(p.proporcion*100)+' %'));
    const barra=nod('progress');barra.value=p.proporcion;barra.max=1;barra.setAttribute('aria-label',tit);
    row.append(barra,nod('p','Primera decisión · '+duracion(p.primeraRespuestaMs)));
    if(p.visitas>1)row.append(nod('p','Primera visita · '+duracion(p.activoMs-(b.revisiones[p.paso]??0))+' · Revisitas · '+duracion(b.revisiones[p.paso]??0)));
    caja.append(row);
  }
  ver('medidas').showModal();ver('medidas').scrollTop=0;
};
ver('objetivo').onchange=()=>{if(!clave){ritmo.objetivo(Number(ver('objetivo').value));guardar();}};
ver('importar').onchange=async ev=>{
  const archivo=ev.target.files[0];ev.target.value='';
  if(!archivo)return;
  try{
    if(archivo.size>2000000){ver('errorCarga').textContent='El archivo supera los 2 MB. Se conserva la partida abierta.';return;}
    const nuevo=await leerArchivo(archivo);
    cambiar(nuevo);
  }catch(err){
    ver('errorCarga').textContent=err instanceof SyntaxError?'El archivo no contiene JSON válido. La partida sigue abierta.':
      'La clave F7, la edición o la ficha de Fox no coinciden. La partida sigue abierta.';
  }
};
// Keep both fields out of game state, exported books and the Fox handoff.
// The form has no field names. Even a native form fallback cannot submit them.
const acceso=ver('accesoFox'), alias=ver('aliasFox'), fecha=ver('fechaFox');
const entrar=ver('entrarFox');
function hoyLocal(){
  const hoy=new Date();
  return [hoy.getFullYear(),String(hoy.getMonth()+1).padStart(2,'0'),String(hoy.getDate()).padStart(2,'0')].join('-');
}
function prepararEntrada(){
  if(dentro)return;
  fecha.max=hoyLocal();
  let partida;
  try{partida=recuperarLocal();}catch{}
  entrar.textContent=partida?.clave?'Reanudar la partida':'Empezar la aventura';
}
prepararEntrada();
window.addEventListener('storage',ev=>{if(ev.key===llave)prepararEntrada();});
fecha.onfocus=()=>{fecha.max=hoyLocal();};
fecha.oninput=()=>fecha.setCustomValidity(fecha.validity.rangeOverflow?'La fecha no puede ser posterior a hoy.':'');
alias.oninput=()=>alias.setCustomValidity(alias.value&&!alias.value.trim()?'Escribe un alias.':'');
acceso.onsubmit=ev=>{
  ev.preventDefault();
  if(dentro||!acceso.reportValidity())return;
  const lector=alias.value.trim();
  if(!lector)return;
  // Show the byline outside the printable and portable content.
  ver('lectorFox').textContent='Ex libris · '+lector;
  autor=ver('autor').value;
  acceso.reset();
  ver('portadaFox').hidden=true;
  ver('cabeceraFox').hidden=false;
  ver('juegoFox').hidden=false;
  dentro=true;
  try{restaurar(recuperarLocal());}catch{}
  if(semilla===undefined){semilla=nuevaSemilla();recientes=[semilla];}
  ritmo.visibilidad(!document.hidden);
  mostrar(true);
  guardar();
  window.scrollTo(0,0);
  if(redaccion)return;
  if(ritmo.ausente)pausa.focus({preventScroll:true});
  else cap.focus({preventScroll:true});
};
// Live narration is a deliberate choice on hosts with a local gateway.
const selector=ver('autor');
const local=location.origin==='http://127.0.0.1:8742';
if(taller||local)selector.add(new Option('Puck · GPT-OSS 20B en vivo','directo'));
selector.onchange=()=>{
  ver('usoAutor').textContent=selector.value==='directo'?
    'Una consulta por folio a '+modeloLocal+' mediante '+(local?'el servicio local':'Ask Jeeves')+'. Solo viajan el texto de ficción y la elección. Sin API de pago.':
    selector.value==='original'?'La aventura original de Fox sin pasajes añadidos.':'Pasajes escritos con GPT y combinados en este navegador.';
};
entrar.disabled=false;
