// Timestamp: 2026-12-18 | Version: 0.7.1 | Author & Credits: https://www.alawise.es/1-s
import {paso} from './pasarela.mjs';
import {titulo,paginas,voces,orden,leerBarco,carta,laminas,examen,veredicto,gremio} from './barcos.mjs';
import {locales,proveedores,preparar,consultar} from './companeros.mjs';

const ver=id=>document.getElementById(id);
const nod=(tipo,txt='',clase='')=>{
  const el=document.createElement(tipo);
  el.textContent=txt;
  if(clase) el.className=clase;
  return el;
};
const pos=['0% 0%','100% 0%','0% 50%','100% 50%','0% 100%','100% 100%'];
const pies=['La escalera del 4.3','El sendero del olmo','La mesa de los testigos','El gabinete del fotógrafo','El registro de Mateo','La calle del horno'];
let laureado=false, prueba=0;
const frases=['Tres firmas para una sola mancha.','Un testigo con buena memoria.','La placa conserva las 07:39.','07:30 y 07:34 · 07:45 y 07:49','Recibido a las 07:39 · Publicado a las 07:42','Las tres copias del boletín.','El mapa y los barcos de papel.','Un margen para la declaración.'];
const tintas=['#388044','#b18400','#3367a0','#b4403a'];
const llave='fox.cuervo.060';
const a=ver('acciones'), t=ver('texto');
let clave='',vista='pregunta',extras=[],pendiente,siguiente;
let datos,vozAct,abortador,borrador;
const taller=location.origin==='https://fox.t42.pro';

// Keep a single local bookmark. Never persist credentials, prompts or rejected drafts.
try{
  const ant=JSON.parse(localStorage.getItem(llave));
  if(ant){
    const reg=leerBarco(ant.clave);
    clave=ant.clave;
    laureado=reg.fin && ant.laureado===true;
    vista=reg.fin ? (ant.vista==='respuesta'?'respuesta':'fin')
      : clave && ant.vista==='respuesta'?'respuesta':'pregunta';
    if(Array.isArray(ant.extras)) extras=ant.extras.slice(0,clave.length);
  }
}catch{}
function guardar(){
  try{localStorage.setItem(llave,JSON.stringify({clave,vista,extras,laureado}));}
  catch{ver('estado').textContent='Para volver al libro, guarda la clave G'+clave+'.';}
}
function pintar(el,n){
  const i=paginas[n].lam;
  el.style.backgroundPosition=pos[i];
  el.setAttribute('role','img');
  el.setAttribute('aria-label',laminas[i]);
}
function citar(el,nombre,txt){
  const cita=nod('blockquote');
  cita.append(nod('b',nombre+' '),document.createTextNode('«'+txt+'»'));
  el.append(cita);
}
function boton(txt,fun,num){
  const btn=nod('button',txt,num?'':'verde');
  if(num) btn.prepend(nod('small',String(num)));
  btn.onclick=fun;
  a.append(btn);
}
function diario(el,h){
  const marca=nod('p',voces[h.i][0]+' · '+voces[h.i][1],'voz');
  marca.style.borderLeft='4px solid '+tintas[h.i];
  marca.style.paddingLeft='10px';
  el.append(marca);
  citar(el,'Del diario de Miniyo.v2',h.pag.mini);
  if(extras[h.n]) el.append(nod('p',extras[h.n]));
}
function dedicatoria(el){
  citar(el,'Mariane',carta(datos));
  el.append(nod('p',voces[datos.pie][0]+' · '+voces[datos.pie][1]));
}
function mostrar(inicio=false){
  parar();
  datos=leerBarco(clave);
  const n=clave.length-(vista==='pregunta'?0:1), pag=paginas[n];
  ver('estado').textContent='';
  pintar(ver('dibujo'),n);
  ver('pie').textContent=pies[pag.lam];
  const premio=vista==='fin'&&laureado;
  ver('abierto').classList.toggle('premio',premio);
  if(premio){
    ver('dibujo').style.backgroundPosition='center';
    ver('dibujo').setAttribute('aria-label',gremio);
    ver('pie').textContent='Fox Malapinta';
  }
  ver('nota').textContent=premio?'IT Breach Intelligence Guild':frases[n];
  const avan=ver('avance');
  avan.replaceChildren(nod('span',vista==='fin'?'Expediente G'+clave:'Folio '+(n+1)+' de 8'));
  paginas.forEach((_,i)=>avan.append(nod('i','',i<=n?'hecho':'')));
  const cap=ver('capitulo');
  cap.textContent=pag.titulo;
  t.replaceChildren();
  a.replaceChildren();
  if(vista==='pregunta'){
    t.append(nod('p',pag.relato));
    citar(t,'Mariane',pag.gemma);
    orden[n].forEach((i,k)=>boton(pag.opciones[i][0],()=>elegir(k),k+1));
  }else if(vista==='respuesta'){
    const h=datos.hojas[n];
    cap.textContent=h.pregunta;
    t.append(nod('p',h.resultado));
    diario(t,h);
    boton(datos.fin?'Cerrar el expediente':'Pasar la página',()=>{
      vista=datos.fin?'fin':'pregunta';
      mostrar();
    });
  }else{
    cap.textContent=laureado?'Plaza honorífica':'La última palabra';
    dedicatoria(t);
    if(laureado)t.append(nod('p',veredicto));
    else t.append(nod('p','El libro ya es tuyo. Para obtener la plaza honorífica de Fox Malapinta, defiende tres conclusiones con las pruebas del expediente.'));
    if(!laureado)boton('Defender el caso',()=>{prueba=0;examinar();});
    boton('Leer y guardar mi libro',abrirLibro);
    a.append(paso({clave:'G'+clave}));
    boton('Abrir otro expediente',()=>cambiar(''));
  }
  if(!inicio){
    guardar();
    cap.focus({preventScroll:true});
    window.scrollTo(0,0);
  }
}
// The honorary seat is earned separately from the eight reading decisions.
// A route key restores evidence, never a completed defense.
function examinar(){
  parar();
  vista='prueba';
  const [pregunta,opciones,correcta,pista]=examen[prueba];
  const cap=ver('capitulo');
  cap.textContent=pregunta;
  ver('avance').textContent='Fox Malapinta · Dictamen '+(prueba+1)+' de 3';
  t.replaceChildren(nod('p','El expediente sigue abierto en «Mi libro».'));
  a.replaceChildren();
  opciones.forEach((txt,i)=>boton(txt,()=>{
    parar();
    if(i!==correcta){
      t.replaceChildren();
      citar(t,'Puck',pista);
      return;
    }
    if(++prueba<examen.length)return examinar();
    laureado=true;
    vista='fin';
    mostrar();
  },i+1));
  cap.focus({preventScroll:true});
  window.scrollTo(0,0);
}
// Puck can only interrupt before the choice changes the book or its profile.
function elegir(k){
  if(vista!=='pregunta'||document.querySelector('dialog[open]'))return;
  const n=clave.length, duda=paginas[n].opciones[orden[n][k]][2];
  parar();
  pendiente=String(k+1);
  if(!duda) return confirmar();
  ver('duda').textContent=duda;
  ver('puck').showModal();
  if(lectura) hablar('Puck dice. '+duda+' Revisar la pregunta o mantener la elección.');
}
function confirmar(){
  if(!pendiente)return;
  clave+=pendiente;
  pendiente='';
  vista='respuesta';
  mostrar();
}
ver('revisar').onclick=()=>ver('puck').close();
ver('puck').onclose=()=>{pendiente='';parar();};
ver('seguir').onclick=()=>{ver('puck').close();confirmar();};
document.addEventListener('keydown',ev=>{
  if(ev.repeat||ev.altKey||ev.ctrlKey||ev.metaKey||ev.shiftKey||!['1','2','3','4'].includes(ev.key))return;
  if(ev.target.matches('input,select,textarea,[contenteditable]'))return;
  if(vista==='prueba'&&!document.querySelector('dialog[open]'))a.children[Number(ev.key)-1]?.click();
  else elegir(Number(ev.key)-1);
});
for(const btn of document.querySelectorAll('[data-fin]')) btn.onclick=()=>btn.closest('dialog').close();

function abrirLibro(){
  parar();
  const libro=ver('historia');
  libro.replaceChildren(nod('h2',titulo));
  if(!clave)libro.append(nod('p','Elige la primera pregunta para escribir junto a Mariane. Aquí aparecerán vuestras páginas.'));
  else libro.append(nod('p','Con Mariane, Miniyo.v2 y Puck · G'+clave));
  for(const h of datos.hojas){
    const bloque=nod('div','','hist');
    bloque.append(nod('h3',h.pag.titulo));
    const img=nod('div','','estampa');
    pintar(img,h.n);
    bloque.append(img);
    bloque.append(nod('p',h.pag.relato));
    citar(bloque,'Mariane',h.pag.gemma);
    bloque.append(nod('p','—'+h.pregunta));
    const duda=h.pag.opciones[h.i][2];
    if(duda)citar(bloque,'Puck',duda);
    bloque.append(nod('p',h.resultado));
    diario(bloque,h);
    libro.append(bloque);
  }
  if(datos.fin){
    libro.append(nod('h3','Carta de Mariane'));
    dedicatoria(libro);
    if(laureado){
      const placa=nod('div','','acta');
      const img=nod('img');
      img.src='assets/fox-malapinta.webp';
      img.alt=gremio;
      placa.append(img,nod('h3','Plaza honorífica'),nod('p',gremio),nod('p','La hora del cuervo · G'+clave),nod('p',veredicto));
      libro.append(placa);
    }
    const lamina=nod('details'), recuerdo=nod('img');
    recuerdo.src='assets/gemma.webp';
    recuerdo.alt='Cuatro escenas de la versión que Miniyo.v2 dibujó en su cuaderno.';
    lamina.append(nod('summary','El caso según Miniyo.v2 · Apunte a color'),recuerdo);
    libro.append(lamina);
  }
  ver('aviso').textContent='';
  ver('descargar').hidden=!clave;
  ver('leer').showModal();
  ver('leer').scrollTop=0;
}
ver('cuento').onclick=abrirLibro;

// Serialize constructed text nodes, never HTML supplied by a model.
// A downloaded book contains the illustrations and no executable code.
ver('descargar').onclick=async()=>{
  const copia=ver('historia').cloneNode(true), cod=clave;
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
    link.download='Fox-Malapinta-G'+cod+'.html';
    document.body.append(link);
    link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }catch{ver('aviso').textContent='No se ha podido guardar la ilustración. Vuelve a intentarlo cuando haya conexión.';}
  finally{ver('descargar').disabled=false;}
};
function cambiar(nueva){
  siguiente=nueva;
  if(clave && clave!==nueva)ver('cambio').showModal();
  else sustituir();
}
function sustituir(){
  ver('cambio').close();
  ver('familia').close();
  if(siguiente!==clave){extras=[];laureado=false;}
  clave=siguiente;
  vista=clave.length===8?'fin':clave?'respuesta':'pregunta';
  mostrar();
}
ver('cambiar').onclick=sustituir;
ver('nuevo').onclick=()=>cambiar('');
ver('cargar').onsubmit=ev=>{
  ev.preventDefault();
  const cod=ver('clave').value;
  if(/^[gG][1-4]{1,8}$/.test(cod))cambiar(cod.slice(1));
};
ver('adulto').onclick=()=>{
  parar();
  ver('codigo').textContent=clave?'G'+clave:'pendiente de la primera decisión';
  ver('clave').value='';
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
  const enlace=clave && paso({clave:'G'+clave});
  ver('continuar').replaceChildren(...(enlace?[enlace]:[]));
  ver('continuar').hidden=!enlace;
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
mostrar(true);
