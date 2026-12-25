// Timestamp: 2026-12-18 | Version: 0.7.1 | Author & Credits: https://www.alawise.es/1-s
import {paso} from './pasarela.mjs';
import {nota} from './rutas.mjs';
import {libro, leer} from './pluma.mjs';
const $ = id => document.getElementById(id);
const key = 't42:domingo:1';
const imgs = [1,5,0,1,4,5,0,1,2,5,5,3,4,0,3,2,4,0,0,5,4,2,0,1,4,2,5,4,3,0,2,1];
const tintas = ['#a7dca4','#f0d780','#a7d3f6','#ffa698'];
function nuevo(clave='') {
  return {clave, alias:'', id: crypto.randomUUID()};
}
function cargar() {
  try {
    const libro = JSON.parse(sessionStorage.getItem(key));
    if (libro && typeof libro.clave==='string' && !/[^1234]/.test(libro.clave) &&
        typeof libro.alias==='string' && /^[a-f0-9-]{36}$/.test(libro.id)) return libro;
  } catch {}
  return nuevo();
}
let copia = cargar();
let estado;
function guardar() {
  try {sessionStorage.setItem(key,JSON.stringify(copia));}
  catch { $('aviso').textContent = 'Guarda la clave antes de salir. Esta pestaña no conserva el libro.'; }
}
function el(tipo,txt,clase='') {
  const nodo = document.createElement(tipo);
  nodo.textContent = txt;
  nodo.className = clase;
  return nodo;
}
const agrupar = () => copia.clave.match(/.{1,7}/g)?.join(' ') || '';
function escribir(k) {
  copia.clave += k;
  mostrar();
  if (matchMedia('(max-width:790px)').matches) document.querySelector('.abierto').scrollIntoView({block:'start',behavior:'instant'});
}
function mostrar() {
  estado = leer(copia.clave);
  const {hojas, siguiente:pag, n} = estado;
  const num = hojas.length, ult = hojas.at(-1);
  $('numero').textContent = 'Hoja ' + (num+1) + '   ·   ' + (num ? 'El relato continúa' : 'El primer cruce');
  $('capitulo').textContent = pag.titulo;
  $('texto').textContent = pag.escena.join(' ');
  $('total').textContent = num;
  $('premio').disabled = $('dictamen').disabled = !num;
  $('testigo').textContent = ult ? 'Hoja ' + num + '   ·   ' + libro.voces[ult.i][0] : 'Puck   ·   En el olmo';
  $('ultima').textContent = ult ? ult.pag.frases[ult.i] : '«Déjale el queso. Averigua qué vio desde el olmo».';
  $('eco').textContent = ult ? (ult.eco || ult.pag.preguntas[ult.i]) : 'Maître Corbeau, sur un arbre perché…';
  // A dedication is shown only on first entry, never on a later loop.
  const origen = num ? '' : location.hash.slice(1);
  const apunte = nota(n, origen);
  $('dedicatoria').textContent = apunte.desde ? ' · Desde ' + apunte.nombre : '';
  $('origen').textContent = apunte.nombre;
  $('pregunta').textContent = apunte.texto;
  $('salida').href = apunte.url;
  $('salida').textContent = 'Abrir ' + apunte.nombre + ' ↗';
  $('salida').title = 'Se abre en otra pestaña';
  $('salida').parentElement.hidden = false;
  const g = imgs[n];
  $('grabado').style.backgroundPosition = (g%2 ? '100%' : '0%') + ' ' + Math.floor(g/2)*50 + '%';
  $('opciones').replaceChildren();
  pag.orden.forEach((i,k)=>{
    const btn=el('button',pag.preguntas[i],'voz');
    btn.prepend(el('small',libro.voces[i][0]));
    btn.setAttribute('aria-keyshortcuts',String(k+1));
    btn.onclick=()=>{
      const teclado = btn.matches(':focus-visible');
      escribir(k+1);
      if (teclado) $('opciones').firstChild.focus({preventScroll:true});
    };
    $('opciones').append(btn);
  });
  guardar();
}
function hoja(h,k) {
  const art=el('article','','pagina');
  art.append(el('h3',(k+1)+' · '+h.pag.titulo),el('p',h.pag.escena.join(' ')),
    el('blockquote',libro.voces[h.i][0]+' · '+h.pag.preguntas[h.i]),
    el('p',h.pag.frases[h.i]));
  if(h.eco) art.append(el('p',h.eco));
  return art;
}
function margen(papel=false) {
  const {cuentas,ultimas,fuerte,hojas}=estado;
  const div=el('div','');
  const voz=libro.voces[fuerte];
  div.append(el('h3','Mi pie firme · '+voz[1]),el('p',voz[3]+' '+voz[4]));
  for(const [i,v] of libro.voces.entries()) {
    const art=el('article','','pagina');
    const t=el('h3',v[0]+' · '+v[1]+' · '+cuentas[i]+'/'+hojas.length);
    if (!papel) t.style.color=tintas[i];
    art.append(t,el('p',v[cuentas[i] ? 5 : 6]));
    const ult=ultimas[i];
    if(ult) art.append(el('blockquote','Hoja '+ult+' · «'+hojas[ult-1].pag.frases[i]+'»'));
    div.append(art);
  }
  div.append(el('p','Cada respuesta cuenta una vez para la voz elegida. Si empatan, decide la más reciente entre las empatadas. Estos cuatro retratos pertenecen a esta partida.'));
  return div;
}
function abrir(titulo,contenido) {
  $('tit-archivo').textContent=titulo;
  $('lectura').replaceChildren(contenido);
  $('archivo').showModal();
  $('archivo').scrollTop=0;
}
function encuadernar() {
  const div=el('div','');
  const num=estado.hojas.length;
  const ex=el('label','Ex libris · Seudónimo opcional');
  const campo = el('input','');
  campo.maxLength=40;
  campo.value=copia.alias;
  campo.placeholder='Firma del ejemplar';
  campo.oninput=()=>{copia.alias=campo.value;guardar();};
  ex.append(campo);
  const btn=el('button','Descargar el libro ilustrado','button primary');
  btn.onclick=()=>descargar(btn);
  div.append(el('p','Ejemplar '+copia.id.slice(0,8).toUpperCase()+' · '+num+(num===1?' hoja':' hojas')),ex,btn,
    el('p','El libro se puede leer e imprimir sin conexión. Incluye las cuatro voces y la clave para continuar.'),
    el('code',agrupar()));
  const lista=el('details','');
  lista.append(el('summary','Releer las hojas'));
  lista.ontoggle=()=>{
    if(lista.open && lista.childElementCount===1) estado.hojas.forEach((h,k)=>lista.append(hoja(h,k)));
  };
  const enlace=paso({clave:copia.clave});
  if(enlace){
    enlace.className='button primary';
    div.append(enlace);
  }
  div.append(lista);
  div.append(hoja(estado.hojas.at(-1),num-1));
  abrir('El domingo robado',div);
}
// The keepsake has no active script or remote dependencies. A nickname is
// always a text node, even if it looks like markup. A code is portable.
async function descargar(btn) {
  btn.disabled=true;
  btn.textContent='Encuadernando…';
  const datos={...copia};
  const doc = document.implementation.createHTMLDocument('El domingo robado');
  doc.documentElement.lang='es';
  doc.head.innerHTML='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>El domingo robado</title>';
  doc.head.append(el('style', `
    body{max-width:42rem;margin:0 auto;padding:6vw;background:#f5ecd6;color:#282319;font:1.21rem/1.55 Georgia,serif}
    h1{font-size:clamp(2.6rem,8vw,4.4rem);line-height:1.04;letter-spacing:-.04em;margin:.6em 0;color:#213e2f}
    h2{margin-top:2.6rem} h3{color:#743921;font-weight:normal;font-size:1.6rem;margin-bottom:.55rem}
    small,code{display:block;overflow-wrap:anywhere;font: .92rem/1.65 system-ui,sans-serif;letter-spacing:.08em}
    .pagina{border-top:1px solid #ac9457;margin-top:1.6em;break-inside:avoid}
    blockquote{border-left:2px solid #ad8234;padding-left:1rem;margin:1rem 0;font-style:italic}
    img{width:100%;height:auto;display:block;margin:1em auto} p{overflow-wrap:anywhere}
    @media print{body{font-size:12pt;padding:0;background:white}h2{break-before:page}h3{break-after:avoid}}
  `));
  const raiz=doc.body;
  const img=el('img','');
  img.alt='El zorro sobre el jardín nocturno';
  raiz.append(el('small','LA SAGA DEL LABERINTO   /   T42'),el('h1','El domingo robado'),img,
    el('p','Ex libris · '+(datos.alias.trim() || 'Anónimo del 4.3')),el('small','Ejemplar '+datos.id),
    el('blockquote','Puck · Déjale el queso. Averigua qué vio desde el olmo.'));
  estado.hojas.forEach((h,k)=>raiz.append(hoja(h,k)));
  raiz.append(el('h2','Los cuatro márgenes'),margen(true),el('h2','Para otro domingo'),
    el('p','Copia esta clave en «Recuperar de iPXE» para reabrir el relato y seguir escribiendo.'),el('code',agrupar()),
    el('small','La caza del zorro · Edición 0.4.2 · https://www.alawise.es/1-s'));
  try {
    const r = await fetch('./assets/zorro.webp');
    if (!r.ok) throw Error('image unavailable');
    img.src=await new Promise((resolve,reject)=>{
      const rd=new FileReader();
      rd.onload=()=>resolve(rd.result);
      rd.onerror=reject;
      r.blob().then(blob=>rd.readAsDataURL(blob),reject);
    });
  } catch {img.remove();}
  const url=URL.createObjectURL(new Blob(['<!doctype html>\n',doc.documentElement.outerHTML],{type:'text/html;charset=utf-8'}));
  const a=el('a','');
  a.href=url;
  a.download='El-domingo-robado-'+datos.id.slice(0,8)+'.html';
  document.body.append(a);
  a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  btn.disabled=false;
  btn.textContent='Descargar de nuevo';
}
$('dictamen').onclick=()=>abrir('Las cuatro voces',margen());
$('premio').onclick=encuadernar;
$('importar').onclick=()=>{
  $('error').textContent='';
  $('sustituye').textContent=copia.clave?'Al abrir el ejemplar se sustituirá la partida de esta pestaña. Guarda antes tu libro.':'';
  $('cargar').showModal();
};
$('recuperar').onsubmit=e=>{
  e.preventDefault();
  const clave=$('clave').value.replace(/[\s-]+/g,'');
  if(!/^[1-4]+$/.test(clave)) {
    $('error').textContent='La clave solo admite las cifras 1, 2, 3 y 4. Revisa los grupos.';
    return;
  }
  copia=nuevo(clave);
  $('clave').value='';
  $('cargar').close();
  mostrar();
  encuadernar();
};
$('reiniciar').onclick=()=>{$('borrar').returnValue='';$('borrar').showModal();};
$('borrar').onclose=()=>{if($('borrar').returnValue==='nuevo'){copia=nuevo();mostrar();}};
document.addEventListener('keydown',ev=>{
  if(ev.repeat || ev.altKey || ev.ctrlKey || ev.metaKey || document.querySelector('dialog[open]'))return;
  if(/^[1-4]$/.test(ev.key)) escribir(ev.key);
  if(ev.key==='6') $('dictamen').click();
  if(ev.key==='7') $('premio').click();
});
mostrar();
