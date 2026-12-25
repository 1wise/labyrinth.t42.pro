// Timestamp: 2026-12-18 | Version: 0.7.1 | Author & Credits: https://www.alawise.es/1-s
// A book is a pure replay of an edition, a seed and the keys actually chosen.
// Small independent streams keep later evidence stable when the reader takes a detour.
import {casos,giros,entradasDeCaso} from './misterios.mjs';
import {voces} from './barcos.mjs';
import {inicio,vecinos} from './motor.mjs';

function azar(sal,n){
  let x=(sal+Math.imul(n,0x9e3779b9))>>>0;
  x=Math.imul(x^(x>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return (x^(x>>>16))>>>0;
}
function barajar(arr,sal){
  const lista=[...arr];
  for(let i=lista.length-1;i>0;i--){
    const j=azar(sal,i)%(i+1);
    [lista[i],lista[j]]=[lista[j],lista[i]];
  }
  return lista;
}
export const tema=s=>s%casos.length;
export function nuevaSemilla(anteriores=[],fuente=()=>crypto.getRandomValues(new Uint32Array(1))[0]){
  const recientes=anteriores.slice(anteriores.length<6?-5:-4);
  const num=fuente()>>>0;
  // Never repeat a recent premise even when randomness is deterministic in tests.
  for(let k=0;k<1024;k++){
    const s=(num+k)>>>0;
    if(recientes.some(r=>tema(s)===tema(r)))continue;
    if(recientes.length&&salida(s)===salida(recientes.at(-1)))continue;
    return s;
  }
  throw Error('No se encontró una apertura.');
}
export function codigo(s,c){return 'F7-'+s.toString(16).toUpperCase().padStart(8,'0')+(c?'-'+c:'');}
export function recuperar(txt){
  const m=/^F7-([0-9A-F]{8})(?:-([1-4]{1,8}))?$/.exec(txt.trim().toUpperCase());
  if(!m)throw Error('Clave de aventura incorrecta.');
  return {semilla:parseInt(m[1],16),clave:m[2]||''};
}
const salida=s=>'aceg'[azar(s,12)%4]+'1';
const subir=(pos,guardia)=>vecinos(pos,guardia).filter(p=>p[1]>pos[1]);
function avanzar(tab,dest,sal){
  const {pos,guardia}=tab;
  if(!subir(pos,guardia).includes(dest))throw Error('Movimiento fuera del tablero.');
  if(dest[1]==='8')return {pos:dest,guardia};
  const posibles=[];
  guardia.forEach((orig,i)=>{
    for(const fin of vecinos(orig,[...guardia,dest],true)){
      const sig=guardia.with(i,fin);
      // Puck can withhold a reply that would seal the only way forward.
      if(hayVia(dest,sig))posibles.push({pos:dest,guardia:sig,paso:{orig,fin}});
    }
  });
  if(posibles.length)return posibles[sal%posibles.length];
  if(hayVia(dest,guardia))return {pos:dest,guardia};
  throw Error('Cerco sin salida.');
}
// Avoid any diagonal that already ends at a wall. Only seven advances are
// needed. The eighth decision is made at the gate, in either reading mode.
function caminos(tab){
  const pasos=subir(tab.pos,tab.guardia);
  if(tab.pos[1]==="1")return pasos;
  return pasos.filter(p=>hayVia(p,tab.guardia));
}
const dos=n=>String(n).padStart(2,'0');
const hora=n=>dos(Math.floor(n/60))+':'+dos(n%60);
const puestos=['el molino','la imprenta','el embarcadero','la estación'];
const ruidos=['el batir de las aspas','el golpe de los tipos','el crujido de los remos','el silbato del tren'];
const agentes=['Guillermo','la Marmota','la maestra','el panadero'];
const lacres=['la luna','la espiga','el ancla','la llave'];
const detalles=['un pelo de cobre','un borde quemado','una gota de cera','una hebra azul','polvo de tiza','una escama de plata'];
const clima=['Cuando cesó la lluvia','Antes de que se levantara la niebla','Al apagarse el último farol','En el silencio que dejó la tormenta','A la luz de una cerilla'];
function componer(s){
  const r=(n,max)=>azar(s,n)%max;
  const caso={...casos[tema(s)]},titulo=caso.nombres[r(1,3)];
  caso.inicio=entradasDeCaso[tema(s)][r(14,3)]+' '+caso.inicio;
  const a=r(2,4),b=r(3,4),sellos=barajar(lacres,azar(s,5));
  const emisor=agentes[a],sitio=puestos[b],sello=sellos[a],detalle=detalles[r(6,6)];
  const instante=360+r(7,840),df=(2+r(8,11))*(r(9,2)?1:-1);
  const local=hora(instante+df),real=hora(instante);
  const nombres=barajar(agentes,azar(s,10)),estaciones=barajar(puestos,azar(s,11));
  const paso=1+r(13,3),origen=estaciones[(estaciones.indexOf(sitio)+4-paso)%4];
  const t=instante-17, fijo=r(17,2),directo=r(18,2);
  const signo=df>0?'adelantaba':'atrasaba';
  const momento=hora(instante+df+17);
  const marca=azar(s,23)%900+100;
  const opciones=(lista,bien,n,pista,preg)=>{
    const mezcla=barajar(lista,azar(s,n));
    return [preg,mezcla,mezcla.indexOf(bien),pista];
  };
  const reloj={
    lam:0,titulo:fijo?'Los minutos prestados':'El reloj del corredor',nota:'El resguardo · '+local,
    relato:'El resguardo '+marca+' lleva la hora del corredor, '+local+'. '+(fijo?
      'Por orden de Mateo, ese reloj '+signo+' '+Math.abs(df)+' minutos con respecto a la torre.':
      'Cuando la torre marcaba las '+hora(t)+', el corredor daba las '+hora(t+df)+'. Los dos relojes avanzan al mismo ritmo.'),
    gemma:'El gremio solo acepta la hora de la torre. ¿Cómo lo dejamos en el acta?',
    mini:'Con un reloj en cada bolsillo llegaba siempre a tiempo a uno de los dos lugares.',
    opciones:[
      ['¿Qué hora se escribió a mano?', 'En el talón, a lápiz, leí '+local+'. La cifra coincidía hasta en el último rasgo.'],
      ['¿Quién da cuerda al reloj del corredor?', 'Mateo guardaba dos llaves distintas. Ningún mecanismo transmitía la hora de una esfera a otra.'],
      ['¿Qué marcaría el corredor diecisiete minutos después?', 'Giré la rueda de cartón de Guillermo. La aguja pequeña apuntó a las '+momento+'.'],
      ['¿Copiamos las '+local+' sin más?', 'Mariane me hizo escribir «corredor» junto a la cifra. Dejé otra línea para la torre.', '¿Adelanta o atrasa el reloj que imprimió la cifra?']
    ],
    examen:opciones([real,local,hora(instante+2*df),hora(instante-df)],real,90,'Compara la esfera que imprimió el talón con la hora oficial.','¿Qué hora daba la torre al emitirse el resguardo '+marca+'?')
  };
  const sellado={
    lam:2,titulo:'La firma de '+sello,nota:'Lacre con '+sello,
    relato:'La firma del resguardo es un sello con '+sello+'. Cada custodio usa un solo sello y nadie lo presta. En el registro aparecen, por este orden, '+nombres.join(', ')+'. En el mismo orden figuran '+nombres.map(x=>sellos[agentes.indexOf(x)]).join(', ')+'.',
    gemma:'Sé quién me lo entregó. Me falta saber quién lo firmó.',
    mini:'Había cuatro sellos y cinco curiosos. Yo era el que no tenía nada que sellar.',
    opciones:[
      ['¿Se distingue bien '+sello+'?', 'Froté con grafito el reverso de la hoja. El relieve de '+sello+' sobrevivía bajo la cera.'],
      ['¿Cómo se emparejan las dos listas?', 'Pusimos una tira debajo de la otra. La primera columna reunía a '+nombres[0]+' con '+sellos[agentes.indexOf(nombres[0])]+'.'],
      ['¿Hubo relevo durante la guardia?', 'Una misma mano trazó la línea de apertura y la de cierre. Los sellos siguieron en su sitio.'],
      ['¿Firmó quien trajo el resguardo?', 'El mensajero me mostró sus bolsillos vacíos y una cicatriz en el pico.', '¿Hace falta ser autor de una carta para llevarla en el pico?']
    ],
    examen:opciones(agentes,emisor,91,'Coloca las dos listas del registro una debajo de la otra.','¿A quién corresponde el sello con '+sello+'?')
  };
  const lugares={
    lam:5,titulo:directo?'El carro del correo':'La vuelta del cartero',nota:'Una ruta de cuatro paradas',
    relato:'El correo recorre en círculo '+estaciones.join(', ')+', y vuelve al principio. '+(directo?'Hoy sigue ese orden.':'Hoy va en sentido contrario.')+' Salió de '+origen+' y depositó el sobre al completar '+(directo?paso:4-paso)+' '+((directo?paso:4-paso)===1?'tramo.':'tramos.'),
    gemma:'Un tramo une dos paradas vecinas. El sobre contiene la pista de Miniyo.v2. ¿Dónde lo buscamos?',
    mini:'En un círculo se puede pasar la vida entera regresando sin decidirse nunca a volver.',
    opciones:[
      ['¿Qué parada figura en el matasellos de origen?', 'El dibujo del matasellos confirmó la salida desde '+origen+'.'],
      ['¿Se cuenta el punto de partida?', 'El cartero armó un circuito con cuatro monedas. Movió el dedo una vez antes de contar «uno».'],
      ['¿Qué se oía al entregar el sobre?', 'El pájaro imitó '+ruidos[b]+'. Mariane se volvió hacia el lugar de donde venía el sonido.'],
      ['¿Iremos a la parada más cercana a casa?', 'Miré la ruta desde la puerta del 4.3. El cartero jamás había pasado por allí.', '¿En qué parada comienza el recorrido del sobre?']
    ],
    examen:opciones(puestos,sitio,92,'Empieza en el origen y cuenta un tramo por cada cambio de parada. Revisa el sentido de la marcha.','¿Dónde dejó el correo el sobre de Miniyo.v2?')
  };
  lugares.relato=lugares.relato.replace('de el ','del ');
  // Each type has two independent puzzles. Their solutions drive the final
  // statement; the chosen questions can confirm a fact but never gate it.
  const pausa=3+r(50,8),fin=hora(instante+pausa);
  const musica={
    lam:0,titulo:'La partitura del relojero',nota:'El último compás · '+fin,
    relato:'Al imprimirse el resguardo '+marca+' sonó la primera nota de una canción. El relojero oyó '+(pausa+1)+' notas, separadas por un minuto exacto. Al sonar la última, la torre marcaba las '+fin+'.',
    gemma:'Intenté contar con las patas y siempre me sobra una nota. ¿Puedes llevar el compás?',
    mini:'Es fácil perder un minuto entre dos sonidos. Yo he perdido tardes enteras entre dos promesas.',
    opciones:[
      ['¿Cuántos huecos hay entre las '+(pausa+1)+' notas?', 'Tendí un hilo entre dos botones. Para unirlos me bastó un solo hilo. Mariane trajo los demás botones.'],
      ['¿Ponemos el último sonido a las '+fin+'?', 'Fijamos la última nota con una chincheta y extendimos la cinta del relojero hacia la izquierda.'],
      ['¿Qué se oyó junto al primer golpe?', 'El chasquido de la prensa. El papel salió al mismo tiempo que empezó la melodía.'],
      ['¿Descontamos '+(pausa+1)+' minutos completos?', 'Retrocedí una casilla por nota. Al final tuve que devolver la primera, que ya estaba bajo el dedo.', 'Si solo hubieran sonado dos notas, ¿cuántos minutos habrían pasado?']
    ],
    examen:opciones([real,hora(instante-1),fin,hora(instante+1)],real,93,'Cuenta los intervalos entre la primera y la última nota.','¿A qué hora comenzó la canción del resguardo '+marca+'?')
  };
  const focos=barajar(['dos destellos','tres destellos','cuatro destellos','cinco destellos'],azar(s,51));
  const codigoLuz=['dos destellos','tres destellos','cuatro destellos','cinco destellos'][nombres.indexOf(emisor)];
  const farol={
    lam:3,titulo:'El alfabeto de las ventanas',nota:'La señal · '+codigoLuz,
    relato:'El resguardo se firma con luz. La clave empieza con dos destellos para '+nombres[0]+'. Cada firmante usa uno más que el anterior. Siguen '+nombres.slice(1).join(', ')+'. En el cristal se grabaron '+focos[(focos.indexOf(codigoLuz)+1)%4]+' de la serie de prueba.',
    gemma:'El ensayo me distrajo. El cuervo vio '+codigoLuz+' en la firma verdadera. ¿Cómo leemos la señal?',
    mini:'Aprendí a escribir con la lámpara. La primera palabra que escribí fue «fuera».',
    opciones:[
      ['¿Cuántas luces corresponden a '+nombres[0]+'?', 'El libro del farero tiene dos alfileres en la primera página. En cada página siguiente añadió uno.'],
      ['¿Cuál es el orden de los cuatro puestos?', 'Colocamos las tarjetas en fila. La última, la de '+nombres[3]+', quedó junto a la ventana.'],
      ['¿Se repitieron los '+codigoLuz+'?', 'El cuervo asintió. Dos observadores dibujaron la misma señal en cuadernos distintos.'],
      ['¿Contamos también las luces de ensayo?', 'Al sumar las dos series, Mariane vio que el último destello caía fuera de la lista.', '¿Se firmó el recibo durante el ensayo?']
    ],
    examen:opciones(agentes,emisor,94,'Empieza con dos luces y añade una por cada nombre. Usa solo la firma.','¿Quién firmó con '+codigoLuz+'?')
  };
  const eco={
    lam:1,titulo:'La canción del sobre',nota:'Un mensajero con plumas',
    relato:'Al entregar el sobre, el cuervo oyó '+ruidos[b]+'. En el mapa de Mateo, '+puestos.map((x,i)=>x+' se reconoce por '+ruidos[i]).join(', ')+'.',
    gemma:'El cuervo imita todo lo que oye. Necesito saber qué ruido oyó en la última parada.',
    mini:'Cuando nadie me escucha, silbo. El cuervo me ha contestado hasta con la voz de Mateo.',
    opciones:[
      ['¿Qué símbolo del mapa representa '+ruidos[b]+'?', 'Encontré el dibujo junto a una curva del camino y lo calqué en el margen del resguardo.'],
      ['¿Qué estación recibió el envío '+marca+'?', 'El sobre llevaba una sola marca de entrega. La comparamos con el dibujo del mapa.'],
      ['¿Puede repetir el cuervo el último sonido?', 'Mariane cerró los ojos. De nuevo escuchamos '+ruidos[b]+'.'],
      ['¿Aceptamos la primera parada que se nos ocurra?', 'Probamos con '+puestos[(b+1)%4]+'. El cuervo negó con la cabeza e imitó '+ruidos[(b+1)%4]+'.', 'El pájaro oyó algo concreto. ¿Encaja con el lugar elegido?']
    ],
    examen:opciones(puestos,sitio,95,'Relaciona el sonido que imitó el cuervo con la leyenda del mapa.','¿Dónde oyó el cuervo '+ruidos[b]+' al entregarse el sobre?')
  };
  const mix=r(81,8);
  const pruebas=[mix&1?musica:reloj,mix&2?farol:sellado,mix&4?eco:lugares];
  const veredicto='El resguardo '+marca+' se emitió a las '+real+' de la torre. '+(mix&1?'Entre las notas transcurrieron '+pausa+' minutos.':'El reloj del corredor '+signo+' '+Math.abs(df)+' minutos.')+' '+(mix&2?'La señal de '+codigoLuz:'El sello con '+sello)+' identifica a '+emisor+'. El sobre llegó hasta '+sitio+'.';
  return {caso,titulo,detalle,pruebas,marca,veredicto,sitio,emisor,ambiente:clima[r(19,5)]};
}

// Each voice opens a different lead. Its consequence survives in the next scene.
const entradas=[
 ['La lupa de Guillermo','buscamos una marca al trasluz','En el archivo, Guillermo nos acercó una lupa.','¿Qué se oculta entre las fibras?','Al trasluz surgió una línea de números.'],
 ['Los hilos del jardín','seguimos el hilo de los recados','En la verja había un cordel que entraba por la ventana del 4.3.','¿Qué cuelga del cordel?','Tiramos hasta que una pinza de latón chocó con mi anillo.'],
 ['El rumor del seto','nos quedamos a escuchar','Del seto llegó el ruido de un papel que alguien desdoblaba.','¿Volverá a sonar el papel?','El cuervo abrió el pico. Esta vez cayeron dos mitades perfectamente dobladas.'],
 ['El truco del espejo','le dimos la vuelta a la primera hipótesis','Mariane se detuvo ante el espejo del vestíbulo. Una línea de tinta solo era legible en el reflejo.','¿Qué dice la línea invertida?','En el espejo se leía «Devuélvase al portador».']
];
function encuentro(ctx,i){
  const {ambiente,detalle,marca,caso}=ctx;
  const [titulo,rumbo,escena,preg,res]=entradas[i];
  return {
    titulo,lam:[4,1,2,3][i],nota:'Resguardo '+marca,
    relato:ambiente+', '+rumbo+'. '+escena+' Encontramos un resguardo del correo con el número '+marca+'. En un extremo había '+detalle+'.',
    gemma:'Ya vi esa misma señal al examinar '+caso.resto+'. ¿Qué nos une a su remitente?',
    mini:'Creí que el resguardo me permitiría rescatar mi secreto. Olvidé que cualquiera podía encontrarlo antes.',
    opciones:[
      ['¿Guardamos la muestra junto al número '+marca+'?', 'Envolví la muestra en papel de seda. Así podríamos volver a comparar las dos sin mezclarlas.'],
      ['¿A qué envío pertenece el número '+marca+'?', 'Mateo localizó el asiento. Solo un sobre llevaba ese número y había salido a nombre de Miniyo.v2.'],
      [preg,res+' Mariane sujetó el comprobante con la pata.'],
      ['¿Basta con encontrar '+detalle+' para identificar al remitente?', 'Me miré la manga. También allí se había quedado una señal al tocar el recibo.','Una marca pasa de mano en mano. ¿Cómo distinguir quién la dejó primero?']
    ]
  };
}
const puentes=[
 ['Guardé la prueba en el bolsillo interior.','Mariane acercó la nariz a mi cuaderno.','Una mancha de tinta señaló el siguiente renglón.'],
 ['Reconstruimos el trayecto con un cordel.','El siguiente eslabón estaba a la vista.','El cuervo volvió sobre sus pasos.'],
 ['Esperamos a que se apagara el último ruido.','El silencio nos regaló unos instantes.','Al levantar la vista, Mariane ya estaba escuchando.'],
 ['Dejé una interrogación en el margen.','Probamos a leer los hechos en sentido inverso.','Puck me pidió que guardara las dos versiones.']
];
function umbral(ctx,h){
  const {caso,detalle,marca,sitio,emisor}=ctx;
  return {
    lam:1,titulo:'El trato de la Marmota',nota:'El sobre '+marca,
    relato:'En la verja nos esperaba la Marmota con noticias de '+sitio+'. «Miniyo.v2 quiere saber si aún hay sitio en la escuela para quien se ha perdido a propósito».',
    gemma:['Me fío más de la muestra que de su sonrisa.','El recorrido explica el sobre. Todavía no explica la ausencia.','Oigo respirar a alguien al otro lado del seto.','Puede que estemos siguiendo a quien nos sigue.'][h.i]+' ¿Cómo contestamos?',
    mini:'La primera vez me extravié por accidente. La segunda ya sabía el camino de memoria.',
    opciones:[
      ['¿Mostramos el resguardo '+marca+'?','Le enseñé el resguardo y la muestra. La Marmota reconoció el rastro de '+detalle+' y me dio una hoja arrancada del diario.'],
      ['¿Trazamos la vuelta desde '+sitio+'?','Con una ramita dibujamos un camino hasta la puerta del colegio. Alguien añadió un desvío al jardín.'],
      ['¿Quién escucha detrás del seto?','Mariane se tumbó en la hierba. Al cabo de un rato apareció una mano diminuta entre las hojas.'],
      ['¿Ocultamos '+caso.resto+' para darle una coartada?','Ofrecí una excusa perfecta. Desde el seto una voz cansada contestó «De esas ya tengo demasiadas».','Si la excusa funciona, ¿quién tendrá que repetirla mañana?']
    ]
  };
}
function confesion(ctx,i){
  const {caso}=ctx;
  return {
    lam:3,titulo:['La hoja arrancada','El desvío','La voz del seto','Una excusa menos'][i],
    nota:'La declaración de Miniyo.v2',
    relato:['En la hoja había un dibujo a carboncillo.','El desvío terminaba en la mesa de trabajo de Miniyo.v2.','Apartamos las hojas con cuidado.','Rompí la excusa en cuatro pedazos.'][i]+' '+caso.secreto,
    gemma:'Ahora sabemos cómo '+caso.rescate+'. Me preocupa lo que contará al volver.',
    mini:'Lo que más vergüenza me daba era que mi aventura pareciese pequeña cuando la contara en voz alta.',
    opciones:[
      ['¿Conservamos '+caso.resto+' como prueba?', 'Entregué a Guillermo lo que había guardado en mi pañuelo. Nos pidió una declaración de primera mano.'],
      ['¿Podemos '+caso.rescate+' entre todos?', 'Repartimos el trabajo. La Marmota prestó las herramientas y Mariane se quedó de guardia.'],
      ['¿Escuchamos su versión sin interrumpir?', 'Miniyo.v2 contó la historia sin levantar los ojos. Al acabar pidió permiso para repetir el principio.'],
      ['¿Publicamos la versión que más nos conviene?', 'Puse mi versión sobre la mesa. Miniyo.v2 sacó la suya. En las dos faltaba la misma mañana de clase.','¿Qué diría el único testigo que todavía no ha firmado?']
    ]
  };
}
function cierre(ctx,i){
  const {caso}=ctx;
  return {
    lam:[4,5,2,0][i],titulo:['El inventario','El taller abierto','La segunda versión','El margen en blanco'][i],nota:'Al otro lado de la verja',
    relato:['Guillermo abrió el libro de objetos perdidos.','Guardamos las herramientas antes de que abrieran la escuela.','La maestra acercó una silla y esperó a que Miniyo.v2 se decidiera a empezar.','Colocamos las dos declaraciones una al lado de la otra.'][i]+' '+caso.final,
    gemma:'Ya podemos cerrar el expediente '+ctx.marca+'. ¿Qué quedará de esta noche cuando nadie recuerde nuestros nombres?',
    mini:'La Marmota me ha propuesto salir a ver mundo otra vez. Le he dicho que sí. Hemos quedado a la salida de clase.',
    opciones:[
      ['¿Qué guardará el archivo del caso '+ctx.marca+'?', 'Dejé en una caja '+caso.resto+'. Bajo la tapa, Mariane estampó su huella junto a mi nombre.'],
      ['¿Dibujamos el regreso desde '+ctx.sitio+'?', 'Hicimos un mapa que se lee en ambos sentidos. Miniyo.v2 lo dobló y lo puso dentro de su cuaderno.'],
      ['¿Dejamos que Mariane dicte el final?', '«Todavía se oye el jardín», dijo. Apagué la lámpara para escuchar mejor.'],
      ['¿Qué habría ocurrido sin '+caso.resto+'?', 'Escribí esa pregunta en la guarda del libro. A la mañana siguiente alguien había comenzado otro capítulo.']
    ]
  };
}
// Keep a route open to the last rank. The same invariant applies even if
// the next few guards have to hold their positions.
function hayVia(pos,guardia){
  let fila=[pos];
  for(let y=Number(pos[1]);y<8;y++){
    fila=[...new Set(fila.flatMap(p=>subir(p,guardia)))];
    if(!fila.length)return false;
  }
  return true;
}
export function aventura(s,clave=''){
  if(!Number.isInteger(s)||s<0||s>0xffffffff||typeof clave!=='string'||!/^[1-4]{0,8}$/.test(clave))throw Error('Expediente incorrecto.');
  const ctx=componer(s),{caso,titulo,veredicto}=ctx;
  const hojas=[],cuenta=[0,0,0,0],examen=[],restan=[...ctx.pruebas];
  let pie=0,tab={pos:salida(s),guardia:[...inicio]},ruta=s,pag;
  for(let n=0;n<=clave.length&&n<8;n++){
    const ant=hojas.at(-1),i=ant?.i;
    if(n===0)pag={...caso,titulo:caso.nota,relato:caso.inicio,nota:ctx.ambiente+'…'};
    if(n===1)pag=encuentro(ctx,i);
    if(n>=2&&n<=4){
      const k=(azar(s,22+n)+i)%restan.length;
      const pista=restan.splice(k,1)[0];
      examen.push(pista.examen);
      pag={...pista,relato:puentes[i][azar(ruta,21)%3]+' '+pista.relato};
    }
    if(n===5)pag=umbral(ctx,ant);
    if(n===6){
      if((azar(s,62)+hojas[0].i)%2){
        [caso.secreto,caso.rescate,caso.final]=giros[tema(s)];
      }
      pag=confesion(ctx,i);
    }
    if(n===7)pag=cierre(ctx,i);
    // Spanish noun contractions also apply when fragments meet at a seam.
    const unir=txt=>txt.replace(/\bde el /g,'del ').replace(/\ba el /g,'al ');
    pag={...pag,relato:unir(pag.relato),titulo:unir(pag.titulo),opciones:pag.opciones.map(fila=>fila.map(unir))};
    const orden=barajar([0,1,2,3],azar(ruta,101+n));
    const libres=n===7?[]:barajar(caminos(tab),azar(ruta,103+n));
    if(n<7&&!libres.length)throw Error('Falta un camino.');
    const destinos=orden.map((_,k)=>libres.length?libres[k%libres.length]:null);
    pag={...pag,orden,libres,destinos};
    if(n===clave.length)break;
    const tecla=Number(clave[n])-1,indice=orden[tecla],dest=destinos[tecla];
    const [pregunta,resultado]=pag.opciones[indice];
    if(++cuenta[indice]>=cuenta[pie])pie=indice;
    ruta=azar(ruta,1+indice+4*n);
    const origen=tab.pos;
    if(dest)tab=avanzar(tab,dest,ruta);
    hojas.push({n,i:indice,pag,pregunta,resultado,origen,dest,tab});
  }
  const fin=hojas.length===8;
  const carta=fin?'Todavía recuerdo '+caso.resto+' y la primera pregunta que me hiciste. “'+hojas[0].pregunta+'” '+voces[pie][2]+' '+['Guárdame un sitio en esa caja de recuerdos.','Esta vez seré yo quien lleve el mapa.','Gracias por escuchar hasta el final.','Cuando abras el próximo capítulo, avísame.'][hojas[7].i]:'';
  return {titulo,hojas,cuenta,pie,tab,pag:fin?null:pag,examen,veredicto,fin,carta};
}
