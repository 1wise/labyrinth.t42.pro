// Timestamp: 2026-12-16 | Version: 0.4.0 | Author & Credits: https://www.alawise.es/1-s
import {paso} from './pasarela.mjs';
import {cols, inicio, vecinos, turno, muestra, contar, proponer} from './motor.mjs';

const nombres = ['Lince','Nutria','Búho','Liebre','Mirlo','Gato','Erizo','Tejón'];
const guias = ['Puck','Confucio','Cyrano'];
const tintas = [
  ['D','Data','Cotejar los partes','#aadbaa'],
  ['S','Systems','Ver conexiones','#f0d784'],
  ['M','Monitor','Leer el último cambio','#a1ccf6'],
  ['P','Penetration','Ensayar un desvío','#f4a296']
];
const cuervo = {
  cantar: 'El cuervo deja el queso en el muro y se aclara la voz.',
  plato: 'El cuervo parte el queso en dos. Acerca la mitad a Mariane.',
  callar: 'El cuervo guarda silencio también. Ahora se oye la persiana.'
};
const clave = 't42:jardin:4';
const $ = id => document.getElementById(id);
const tablero = $('tablero');
const pagina = $('pagina');
const pie = $('pie');
const piezas = [];
const casillas = new Map();
const fases = ['entrada','juego','salida','cerco','oficio','anden','vagon','llegada','parte','cotejo','taller','acta'];

function nueva(nombre = 0, guia = 0) {
  return {nombre, guia, fase:'entrada', pos:'e1', guardia:[...inicio],
          n:0, datos:null, elegidos:[], ultimo:'Mariane espera en e1.', miga:''};
}

function cargar() {
  try {
    const f = JSON.parse(sessionStorage.getItem(clave));
    if (!f || !fases.includes(f.fase) || Date.now() - f.fecha > 900000) return nueva();
    if (![f.pos, ...f.guardia].every(c => /^[a-h][1-8]$/.test(c)) || f.guardia.length !== 4) return nueva();
    return f;
  } catch {
    return nueva();
  }
}
let ficha = cargar();

function guardar() {
  ficha.fecha = Date.now();
  try {
    sessionStorage.setItem(clave, JSON.stringify(ficha));
  } catch {
    $('voz').textContent = 'La partida dura hasta cerrar la página.';
  }
}

function elemento(tipo, clase, texto) {
  const el = document.createElement(tipo);
  el.className = clase;
  if (texto) el.textContent = texto;
  return el;
}
function boton(texto, accion, clase = 'button quiet') {
  const btn = elemento('button', clase, texto);
  btn.type = 'button';
  btn.addEventListener('click', accion);
  return btn;
}
function prepararMesa() {
  const columnas = document.querySelector('.col');
  for (const c of cols) columnas.append(elemento('span','',c));
  const filas = document.querySelector('.fila');
  for (let y = 8; y > 0; y--) {
    filas.append(elemento('span','',String(y)));
    for (const [x, letra] of [...cols].entries()) {
      const pos = letra + y;
      const el = elemento('div', 'celda' + ((x + y) % 2 ? ' par' : ''));
      tablero.append(el);
      casillas.set(pos, el);
    }
  }
  for (let i = 0; i < 5; i++) {
    const pieza = elemento('span', i ? 'ficha guardia' : 'ficha zorro', i ? '♞' : '');
    pieza.setAttribute('role','img');
    piezas.push(pieza);
    tablero.append(pieza);
  }
}
function pintarMesa() {
  const jugar = ['entrada','juego'].includes(ficha.fase);
  const libres = jugar ? vecinos(ficha.pos,ficha.guardia) : [];
  // Use native buttons only for legal destinations so Tab skips empty squares.
  for (const [pos, anterior] of casillas) {
    const legal = libres.includes(pos);
    const clase = anterior.classList.contains('par') ? 'celda par' : 'celda';
    const el = legal ? boton('', () => mover(pos),clase + ' luz') : elemento('div', clase);
    if (legal) {
      el.setAttribute('aria-label', 'Mover a ' + pos);
      el.title = 'Mover a ' + pos;
    } else {
      el.setAttribute('aria-hidden','true');
    }
    el.classList.toggle('desde', ficha.paso?.orig === pos);
    anterior.replaceWith(el);
    casillas.set(pos, el);
  }
  [ficha.pos, ...ficha.guardia].forEach((c,i) => {
    const x = cols.indexOf(c[0]);
    const y = 8 - Number(c[1]);
    piezas[i].style.transform = 'translate(' + (12.5 + 125*x) + '%, ' + (12.5 + 125*y) + '%)';
    piezas[i].classList.toggle('aliada', i > 0 && !jugar && ficha.fase !== 'cerco');
    piezas[i].setAttribute('aria-label',(i ? 'Guardia ' + i : 'Mariane') + ' en ' + c);
  });
  document.querySelector('.leyenda').lastElementChild.hidden = !jugar;
}

function selector(etiqueta, lista, actual) {
  const label = elemento('label','',etiqueta);
  const select = elemento('select','');
  lista.forEach((s,i) => select.add(new Option(s,i,false,i===actual)));
  label.append(select);
  return label;
}
function iniciar() {
  ficha.nombre = Number($('nombre').value);
  ficha.guia = Number($('guia').value);
  ficha.datos = $('observar').checked ? muestra() : null;
  ficha.fase = 'juego';
}
function entrada() {
  pagina.innerHTML = '<blockquote lang="fr">Maître Corbeau, sur un arbre perché,<br>Tenait en son bec un fromage.<footer>Jean de La Fontaine</footer></blockquote>' +
    '<p><strong>Puck</strong> · Al cuervo ya le pediste que cantara. ¿Qué vas a pedirles a los cuatro que vienen por ti?</p>' +
    '<p>Acompañas a Mariane. Alcanza la fila 8 dando un paso en diagonal por turno. Puedes retroceder.</p>';
  const campos = elemento('div','campo');
  campos.append(selector('Seudónimo', nombres, ficha.nombre),selector('Ángel de guardia', guias, ficha.guia));
  campos.querySelectorAll('select').forEach((el,i) => { el.id = i ? 'guia' : 'nombre'; });
  const ayuda = elemento('label','check');
  ayuda.innerHTML = '<input type="checkbox" id="observar"><span>Quiero una sugerencia de oficio según mi primera consulta en seis casillas distintas.</span>';
  pagina.append(campos, ayuda, boton('Empezar la caza', () => {iniciar(); mostrar();},'button primary'));
}

function mover(dest) {
  if (!['entrada','juego'].includes(ficha.fase) || !vecinos(ficha.pos,ficha.guardia).includes(dest)) return;
  if (ficha.fase === 'entrada') iniciar();
  const teclado = document.activeElement === casillas.get(dest) && document.activeElement.matches(':focus-visible');
  const origen = ficha.pos;
  const jugada = turno(origen, ficha.guardia, dest);
  ficha.paso = null;
  Object.assign(ficha,jugada);
  ficha.n++;
  ficha.ultimo = 'Mariane de ' + origen + ' a ' + dest + '.';
  if (jugada.paso) ficha.ultimo += ' Guardia de ' + jugada.paso.orig + ' a ' + jugada.paso.dest + '.';
  if (ficha.fase === 'salida' && ficha.datos) {
    ficha.elegidos = proponer(ficha.datos);
    ficha.recuento = ficha.datos.cuentas;
    ficha.sugeridos = [...ficha.elegidos];
    ficha.datos = null;
  }
  if (ficha.fase === 'cerco') ficha.datos = null;
  mostrar();
  $('voz').textContent = ficha.ultimo + ' ' + pagina.querySelector('h2').textContent;
  if (teclado) (tablero.querySelector('button') || pagina.querySelector('button'))?.focus({preventScroll:true});
  if (ficha.fase !== 'juego' && matchMedia('(max-width:820px)').matches) pagina.scrollIntoView({block:'nearest'});
}

function analizar(i) {
  const {pos, guardia} = ficha;
  const libres = vecinos(pos,guardia);
  if (i === 0) return 'Guardia inicial en ' + inicio.join(', ') + '. Ahora en ' + guardia.join(', ') + '.';
  if (i === 1) return libres.map(c => c + ' enlaza con ' + vecinos(c,guardia).join(', ') + '.').join(' ');
  if (i === 2) return ficha.ultimo + ' La guardia más adelantada está en la fila ' + Math.min(...guardia.map(c => +c[1])) + '.';
  return libres.map(c => {
    const sig = turno(pos,guardia,c);
    if (sig.fase === 'salida') return c + ' permite escapar.';
    if (sig.fase === 'cerco') return c + ' acaba en cerco.';
    const n = vecinos(c,sig.guardia).length;
    return c + ' deja ' + n + (n===1 ? ' salida.' : ' salidas.');
  }).join(' ');
}
function vistas() {
  const guion = [
    'Te concedo el primer paso. Ya me cobraré el segundo.',
    'Tengo cuatro pares de ojos y una sola jugada.',
    '¿De verdad querías ir por ahí o querías que te siguiera?',
    'El cuervo acaba de cambiar de rama. Yo también.',
    'La verja está donde estaba. Los guardias, en cambio…'
  ];
  if (ficha.guia === 1) return ficha.n % 2 ? 'Antes del próximo paso, cuenta los que te quedarían.' : 'Desde la misma casilla se ven caminos distintos.';
  if (ficha.guia === 2) return ficha.n % 2 ? 'Un paso atrás también puede ser una invitación.' : '¿Una carrera? Concededme al menos un buen rodeo.';
  return guion[ficha.n % guion.length];
}
function herramientas(editar = false) {
  const lista = elemento('div','opciones');
  const parte = elemento('div','info');
  parte.setAttribute('role','status');
  for (let k=0; k<4; k++) {
    const i = editar ? k : (k+ficha.n)%4;
    const [letra, nombre, texto, color] = tintas[i];
    const btn = boton(editar ? nombre : texto, () => {
      if (editar) {
        if (ficha.elegidos.includes(i)) ficha.elegidos = ficha.elegidos.filter(n => n !== i);
        else ficha.elegidos.push(i);
        btn.setAttribute('aria-pressed',String(ficha.elegidos.includes(i)));
      } else {
        contar(ficha.datos, ficha.pos, i, k);
        parte.textContent = analizar(i);
        for (const b of lista.children) b.setAttribute('aria-pressed', String(b === btn));
        if (ficha.datos) $('cuenta').textContent = ficha.datos.vistas.length + '/6 casillas';
      }
      guardar();
    });
    const inicial = elemento('span','tinta',letra);
    inicial.style.setProperty('--tinta',color);
    btn.prepend(inicial);
    btn.setAttribute('aria-pressed',String(editar && ficha.elegidos.includes(i)));
    lista.append(btn);
  }
  pagina.append(lista,parte);
}
function olvidar() {
  ficha.datos = null;
  ficha.elegidos = [];
  delete ficha.recuento;
  delete ficha.sugeridos;
  mostrar();
}
function juego() {
  pagina.append(elemento('div','presente','Turno ' + (ficha.n+1) + ' · ' + nombres[ficha.nombre] + ' en ' + ficha.pos),
    elemento('h2','','Alcanza la fila 8'),elemento('p','',ficha.ultimo),
    elemento('p','',guias[ficha.guia] + ' · ' + vistas()));
  herramientas();
  if (ficha.datos) {
    const cuenta = elemento('span','',ficha.datos.vistas.length + '/6 casillas');
    cuenta.id = 'cuenta';
    pie.append(cuenta,boton('Olvidar consultas',olvidar,'enlace'));
  }
}
function avanzar(fase) {
  ficha.fase = fase;
  mostrar();
  const titulo = pagina.querySelector('h2');
  if (titulo) {
    titulo.tabIndex = -1;
    titulo.focus({preventScroll:true});
    if (titulo.getBoundingClientRect().top < 0) titulo.scrollIntoView({block:'start'});
  }
}
function salida() {
  pagina.append(elemento('h2','','Fin de guardia'),
    elemento('p','','Puck · Alto. Se suspende la caza.'),
    elemento('p','','Los cuatro siguen en sus puestos. Al volverse, Mariane comprende que ahora guardan el camino de vuelta.'),
    elemento('p','','El cuervo baja al muro. Todavía tiene el queso.'));
  const lista = elemento('div','opciones');
  for (const [id, nombre] of [['cantar','Pedirle una canción'],['plato','Poner un plato en el muro'],['callar','Guardar silencio']]) {
    lista.append(boton(nombre, () => {ficha.miga=id; avanzar('oficio');}));
  }
  pagina.append(lista);
}
function oficio() {
  pagina.append(elemento('h2','','El parte de ' + nombres[ficha.nombre]),elemento('p','',cuervo[ficha.miga]));
  if (ficha.recuento) {
    pagina.append(elemento('p','','Primeras consultas D, S, M y P · ' + ficha.recuento.join(' / ')));
    const sug = ficha.sugeridos;
    pagina.append(elemento('p','',sug.length ? 'Sugerencia de la guardia · ' + sug.map(i=>tintas[i][1]).join(' y ') : 'Elección libre. Las consultas admiten varias lecturas.'));
    pie.append(boton('Olvidar sugerencia',olvidar,'enlace'));
  }
  pagina.append(elemento('p','','Elige los oficios que quieras para leer el expediente. Puedes dejar la ficha en blanco.'));
  herramientas(true);
  pagina.append(boton('Cruzar el muro',() => {delete ficha.recuento; delete ficha.sugeridos; avanzar('anden');},'button primary'));
}

// The ticket stays with the traveler. Never use a story choice to infer a role.
const billetes = {
  mano: ['Dos billetes', 'La Marmota cierra la taquilla de golpe. Salta. Durante dos estaciones mira por la ventanilla sin decir palabra.', '—Llevo media vida vendiendo estos billetes. Es la primera vez que alguien me dice «¿vienes?».', 'En el dorso del billete hay dos destinos, cada uno con su propia letra.'],
  golpes: ['Cuatro golpes', 'Mariane da cuatro golpes. Desde fuera le contestan cuatro más. Se corre el cerrojo y entra el sol.', 'Los cuatro guardias llevan un buen rato sentados en el estribo. Le han dejado sitio.', 'El billete tiene cuatro agujeros. A contraluz parecen una ventana.'],
  freno: ['A petición del viajero', 'El tren se detiene en mitad de un prado. La Marmota llega corriendo, con los zapatos en la mano.', '—¡Aquí nunca había una parada! —dice. Y, encantada, clava en la hierba el cartel de la taquilla.', 'El billete lleva el nombre de una estación que ayer no existía.']
};
function sellar() {
  const visible = ['anden','vagon','llegada','acta'].includes(ficha.fase);
  $('boleto').hidden = !visible;
  if (!visible) return;
  $('estacion').textContent = ficha.destino?.trim() || '····················';
  $('viajero').textContent = nombres[ficha.nombre] + '  ·  ' + ficha.n + ' turnos  ·  La Marmota';
  $('sello').textContent = ({mano:'II', golpes:'∷', freno:'✳'})[ficha.billete] || '◎';
}
function viaje() {
  const elegir = id => {ficha.billete = id; avanzar('llegada');};
  const lista = elemento('div','opciones');
  if (ficha.fase === 'anden') {
    pagina.append(elemento('div','presente','Al otro lado del jardín'),
      elemento('h2','','La Marmota'),
      elemento('p','','Detrás del muro hay una vía. En la taquilla, la Marmota agita un fajo de billetes. Tiene medio cuerpo fuera de la ventanilla.'),
      elemento('blockquote','','—¡Vendo billetes para ir adonde os dé la gana!'),
      elemento('p','','—Pero si están en blanco.'),
      elemento('p','','—¡Pues claro! ¡Escribe deprisa, que ya nos vamos!'));
    const rotulo = elemento('label','destino','Destino del billete');
    const campo = elemento('input','');
    campo.placeholder = 'Se puede dejar en blanco';
    campo.maxLength = 26;
    campo.autocomplete = 'off';
    campo.value = ficha.destino || '';
    campo.addEventListener('input', () => {
      ficha.destino = campo.value;
      sellar();
      guardar();
    });
    rotulo.append(campo);
    pagina.append(rotulo);
    lista.append(boton('Saltar al vagón',()=>avanzar('vagon')),boton('Tenderle la mano a la Marmota',()=>elegir('mano')));
  } else if (ficha.fase === 'vagon') {
    pagina.append(elemento('h2','','El vagón'),
      elemento('p','','Por fin en marcha. Mariane se ríe sola, con el viento en las orejas.'),
      elemento('p','','En la primera curva, la puerta se cierra de golpe. El tirador se ha quedado fuera.'),
      elemento('p','','En la oscuridad, un cordón le roza la frente. Al otro lado de la pared se oye respirar a alguien.'));
    lista.append(boton('Tirar del cordón',()=>elegir('freno')),boton('Dar cuatro golpes',()=>elegir('golpes')));
  } else {
    const [titulo, paso, voz] = billetes[ficha.billete];
    pagina.append(elemento('h2','',titulo),elemento('p','',paso),elemento('p','',voz),
      elemento('p','','En el bolsillo, junto al billete, el expediente del 4.3.'),
      boton('Abrir el expediente',()=>avanzar('parte'),'button primary'));
    return;
  }
  pagina.append(lista);
}
const enfoques = [
  '¿Qué palabras cambiaron entre los dos pies de foto?',
  '¿Qué necesita el cliente para arrancar?',
  '¿Qué fecha corresponde a cada documento?',
  '¿Podría encajar otra receta en la misma máquina?'
];
function expediente() {
  const info = elemento('div','info');
  info.setAttribute('role','status');
  const lista = elemento('div','opciones');
  function opcion(texto, destino, aviso) {
    lista.append(boton(texto, () => {
      if (destino) avanzar(destino);
      else info.textContent = aviso;
    }));
  }
  if (ficha.fase === 'parte') {
    pagina.append(elemento('h2','','La persiana'),
      elemento('p','','07:36 · B17 · «Mañana por la mañana paso a recoger la caja de placas. Antes de abrir, acuérdate de cerrar la de arriba».'),
      elemento('p','','07:39 · R17 · Recibido. Referencia B17. Campo «pie».'));
    for (const i of ficha.elegidos) pagina.append(elemento('p','',tintas[i][1] + ' · ' + enfoques[i]));
    pagina.append(boton('Volver a mirar',()=>avanzar('cotejo'),'button primary'));
    return;
  }
  if (ficha.fase === 'cotejo') {
    pagina.append(elemento('h2','','Tres minutos después'),
      elemento('p','','07:42 · P22 · «El lunes por la mañana paso a recoger la caja de placas. Todo cerrado arriba».'),
      elemento('p','','¿Qué consta que se recibió a las 07:39?'));
    opcion('La fotografía publicada en P22',null,'Guillermo · Comprueba qué hora lleva el documento publicado.');
    opcion('El pie del borrador B17','taller');
    opcion('Una respuesta de Mateo',null,'Guillermo · ¿Qué campo figura en el recibo?');
    pie.append(boton('Releer el acuse',()=>avanzar('parte'),'enlace'));
  } else if (ficha.fase === 'taller') {
    pagina.append(elemento('h2','','La ficha T-02'),
      elemento('p','','La prueba se hizo en una máquina x86_64 sin disco, con 512 MB de memoria, musl y BusyBox ash. En la lista sigue apareciendo una receta retirada.'),
      elemento('p','','¿Cuál sirve para el ensayo?'));
    opcion('AUX-R1 · Debian, glibc y disco', null, 'Puck · ¿Has traído el disco? Aquí solo hay memoria.');
    opcion('AUX-R2 · Alpine Virt, musl y ash en RAM','acta');
    opcion('AUX-R3 · Void Live, musl y dash, 768 MB', null, 'Puck · Vuelve a calcular cuánta memoria necesita esa imagen.');
  } else {
    pagina.append(elemento('div','presente',nombres[ficha.nombre] + ' · ' + ficha.n + ' turnos · AUX-R2'),
      elemento('h2','','La taza del ausente'),
      elemento('blockquote','',billetes[ficha.billete]?.[3] || cuervo[ficha.miga]),
      elemento('p','','Mateo · Deja la taza donde estaba, por favor.'),
      elemento('p','','Libro de guardia · Cuento dos tazas. Solo veo una silla.'),
      elemento('p','','Mariane cruza la verja. El billete y la receta abren el siguiente tomo.'));
    const enlace = paso({sello:ficha.billete}) || elemento('a','','Entrar en la Pasarela');
    if (!enlace.href) enlace.href = 'jugar.html';
    enlace.className = 'button primary';
    pagina.append(enlace);
    pie.append(boton('Imprimir billete',()=>window.print(),'enlace'));
    return;
  }
  pagina.append(lista,info);
}
function mostrar() {
  $('voz').textContent = '';
  pagina.replaceChildren();
  pie.replaceChildren();
  pintarMesa();
  sellar();
  switch (ficha.fase) {
    case 'entrada': entrada(); break;
    case 'juego': juego(); break;
    case 'salida': salida(); break;
    case 'cerco':
      pagina.append(elemento('h2','','La guardia cierra el paso'),
        elemento('p','','Puck · Esta vez tu sombra ha llegado antes que tú. ¿Otra vuelta?'),
        boton('Repetir la caza', () => {ficha = nueva(ficha.nombre,ficha.guia); mostrar();},'button primary'));
      break;
    case 'oficio': oficio(); break;
    case 'anden': case 'vagon': case 'llegada': viaje(); break;
    default: expediente();
  }
  if (!['entrada','cerco'].includes(ficha.fase)) pie.append(boton('Reiniciar',() => $('reinicio').showModal(),'enlace'));
  guardar();
}
for (const btn of document.querySelectorAll('[data-abrir]')) {
  btn.onclick = () => $(btn.dataset.abrir).showModal();
}
$('reinicio').addEventListener('close', () => {
  if ($('reinicio').returnValue === 'borrar') {
    $('reinicio').returnValue = '';
    ficha = nueva();
    mostrar();
  }
});
prepararMesa();
mostrar();
