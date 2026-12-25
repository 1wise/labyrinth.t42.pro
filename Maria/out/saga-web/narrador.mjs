// Timestamp: 2026-12-21 | Version: 0.7.4 | Author & Credits: https://www.alawise.es/1-s
// Puck writes the frame story. F7 owns every observation, choice and move.
import {tema,aventura} from './aventura.mjs';
export const modeloLocal='gpt-oss-20b';

// These paired opening and closing motifs are authored passages, not live inference.
// The six cases and the reader's decisions determine the thread of the story.
const marcos=[
  [
    ['El tren me cobró medio pasaje. Debió de tomarme por un niño. Mariane opina que fue por viajar doblado dentro de un libro.',
     'En la estación pedí la otra mitad de mi pasaje. Me dieron el sitio junto a la ventana y todo el paisaje de vuelta.'],
    ['Al silbar la locomotora se me escapó el principio del cuento. Corrí por el andén gritando «¡Había una vez!» hasta que alguien me contestó.',
     'Desde el último vagón me llegó por fin el resto de la frase. «Y habrá otra», dijo una voz.']
  ],[
    ['A la luna le gusta salir en las fotografías. A mí me toca sujetarle la escalera. Esta noche me pidió que mirara hacia otro lado.',
     'Cuando volví a mirar, la luna se había llevado la escalera. Tendré que bajar por el margen de esta página.'],
    ['El fotógrafo me pidió que me quedara quieto. Le dejé mi sombrero en la silla y fui a ver qué hacía Mariane.',
     'En el retrato, mi sombrero salió muy favorecido. He encargado dos copias para los días en que no esté.']
  ],[
    ['El panadero me fiaba los bollos a cambio de historias. Hoy, al llegar al horno, me presentó una cuenta de tres capítulos y un desenlace.',
     'El panadero tachó mi deuda con el dedo enharinado. Al dorso de la cuenta había escrito «Mañana, otro».'],
    ['Mariane me había encargado el desayuno. Volví con una historia a medio cocer y tuve el buen juicio de dejarla enfriar en el alféizar.',
     'Mariane partió la historia en dos. La mitad que me tocó estaba todavía caliente.']
  ],[
    ['En el colegio me confiaron la hora del recreo. La guardé tan bien que, cuando vinieron a buscarla, ya era de noche.',
     'Devolví el recreo al colegio. Los niños, por unanimidad, acordaron celebrarlo dos veces.'],
    ['Prometí a la torre una canción de cuna. Apenas abrí la boca, el pueblo entero asomó la cabeza por la ventana.',
     'La torre se durmió antes del último verso. Lo dejé debajo de su almohada por si mañana pregunta cómo termina.']
  ],[
    ['Mi oficio en los atlas consiste en sujetar las orillas mientras se seca la tinta. Aquella mañana llegué tarde al trabajo.',
     'He pedido vacaciones. El cartógrafo me las ha concedido a condición de que no me aleje de la costa.'],
    ['Alguien me había dibujado una barca en la palma de la mano. Cerré el puño para que no se me fuera sin Mariane.',
     'Abrí la mano. La barca seguía allí, con dos asientos y una pequeña marca de zarpa en el timón.']
  ],[
    ['De las meriendas de Mateo prefiero los silencios. Se sirven con una pizca de limón y siempre hay quien pide otro.',
     'Al despedirnos pedí el último silencio para el camino. Mariane y yo lo compartimos hasta la verja.'],
    ['Me invitaron a tomar el té de las cinco. Llegué a las cuatro para ver cómo se las arreglaban las cinco para entrar todas a la vez.',
     'Las cinco salieron de puntillas. Una se volvió a darme las gracias por haber guardado el secreto.']
  ]
];
const hilos=[
  ['Mariane me quitó la pluma. «Deja sitio para lo que aún falta», dijo, y me devolvió el cuaderno abierto por la mitad.',
   'Fui a abrirle paso a Mariane. Ya estaba al otro lado, esperando a que yo descubriese por dónde había pasado.',
   'Hice ademán de darle cuerda al reloj. Mariane puso una pata sobre mi muñeca y escuchamos juntos.',
   'Me puse la capa del revés para representar al contrario. Mariane sostuvo que así me sentaba mejor.'],
  ['En el margen dibujé un bolsillo. Hay detalles que se pierden cuando se los deja sueltos en la página.',
   'Tendí un hilo de una frase a la siguiente. Al tirar de él, el libro dio un paso.',
   'Mi pluma suele adelantarse a los hechos. Esta vez le puse un cascabel.',
   'Ensayé dos versiones de la misma reverencia. A la segunda, Mariane quiso saber a quién saludaba.'],
  ['Acerqué la lámpara al papel. Mi sombra se inclinó a leer por encima de mi hombro.',
   'Mariane y yo nos cambiamos de sitio. Por una vez me tocaba a mí seguir el rastro de quien lo seguía.',
   'Dejé que la tinta se secara antes de pasar la hoja. Es lo más cerca que he estado de la paciencia.',
   'Me ofrecí a defender la conjetura más atrevida. Mariane me concedió la palabra y se sentó a esperar las razones.'],
  ['La zorra olfateó mi borrador. Tiene un olfato excelente para los adjetivos que sobran.',
   'Cosí dos páginas por el lomo. Mariane las abrió despacio para ver si el hilo aguantaba.',
   'El jardín contuvo el aliento. Por pura cortesía hice lo mismo.',
   'Mi mejor argumento hizo una pirueta y cayó de espaldas. Le sacudí el polvo antes de seguir.'],
  ['Releí lo escrito en voz baja. Mariane, que lee con las orejas, corrigió una coma.',
   'Al volver sobre nuestros pasos reconocí mi propia letra en el barro.',
   'El viento quiso pasar la página antes de tiempo. Mariane la sujetó con la punta del hocico.',
   'Le presté mi voz a la duda. La muy desagradecida empezó por discutir conmigo.'],
  ['El papel ya no cabía en mi bolsillo. Tuve que ensanchar el bolsillo con un pliegue de la noche.',
   'Mariane señaló el camino andado. Desde allí se veía la costura que une el principio de una historia con su final.',
   'De haber cerrado el libro un instante antes, me habría perdido la expresión de Mariane.',
   'La versión que yo prefería pidió otra oportunidad. Le reservé un asiento entre el público.'],
  ['Mojé la pluma para firmar. Mariane me recordó que aquella historia tenía otra mano.',
   'Llegué a la verja por el lado de las bisagras. Siempre he querido saber cómo ve una puerta a quien la abre.',
   'Antes de bajar el telón dejé pasar un instante más. A veces es el que mejor se recuerda.',
   'Mi otro final seguía esperando entre bastidores. Le di una silla y le prometí una función distinta.']
];
export function edicion(s,c){
  const d=aventura(s,c), marco=marcos[tema(s)][Math.floor(s/6)%2];
  const texto=!c?marco[0]:d.fin?marco[1]:hilos[c.length-1][d.hojas.at(-1).i];
  return {texto,origen:'edicion',modelo:null};
}

// Build a strict projection. No visitor fields, clocks, roles, model output,
// clues from another branch, future options or answer keys can enter it.
export function encargo(s,c){
  const d=aventura(s,c),h=d.hojas.at(-1);
  const escena={titulo:d.titulo,folio:c.length+1,inicio:aventura(s).pag.relato};
  if(h)escena.anterior={pregunta:h.pregunta,resultado:h.resultado};
  if(c&&!d.fin)escena.escena=d.pag.relato;
  const momento=!c?'Abre el libro antes de la primera elección.':d.fin?
    'Cierra la historia con un eco de la apertura.':'Enlaza la última decisión y el folio que está a punto de leerse.';
  const pregunta=['Eres Puck, narrador y cómplice de Mariane en La caza del zorro.',
    momento,'Escribe un párrafo original en castellano de 25 a 55 palabras, en primera persona, con picardía teatral y elegancia de época, para todas las edades.',
    'Inventa solo lo que le ocurre al narrador. No añadas pistas, nombres, cifras, respuestas ni acciones del lector. Evita spoilers. Sin encabezado, instrucciones, razonamiento ni marcas.',
    'Devuelve únicamente el pasaje literario.',JSON.stringify(escena)].join('\n');
  return {modelo:modeloLocal,pregunta,contexto:'',hilo:[],salida:200};
}
export function validarTexto(txt){
  if(typeof txt!=='string')throw Error('Sin narración');
  const limpio=txt.replace(/<think>[\s\S]*?<\/think>/gi,'').replace(/\s+/g,' ').trim();
  if(limpio.length<15||limpio.length>540||/[<>]|(?:https?:|www\.|\d|\b(?:analysis|reasoning|tokens|Pinocho|Gepetto|Geppetto)\b)/i.test(limpio.replaceAll('Miniyo.v2','Miniyo')))throw Error('Pasaje no apto');
  return limpio;
}
export async function generar(s,c,signal,peticion=fetch){
  const res=await peticion('/api/fox/consultar',{method:'POST',credentials:'same-origin',redirect:'error',
    headers:{'Content-Type':'application/json','X-Jeeves':'1'},cache:'no-store',body:JSON.stringify(encargo(s,c)),signal});
  if(!res.ok)throw Error('Pasarela no disponible');
  const data=await res.json();
  const modelo=data.modelo??data.model??null;
  if(modelo!==null&&(typeof modelo!=='string'||!/^([a-z0-9_.-]+\/)?gpt[-_]oss[-_]20b([.\w-]*)$/i.test(modelo)))throw Error('Modelo inesperado');
  return {texto:validarTexto(data.respuesta),origen:'pasarela',modelo};
}
// Only the narrative layer reads these strings. Never interpolate them into prompts or HTML.
export function leerPluma(pluma,r){
  const limpio={};
  for(const [p,v] of Object.entries(pluma??{})){
    if(!/^[1-4]{0,8}$/.test(p)||!r.rutas.some(x=>x.startsWith(p))||!v)continue;
    if(v.origen==='original'){limpio[p]={origen:'original',texto:'',modelo:null};continue;}
    try{
      const texto=validarTexto(v.texto);
      const modelo=typeof v.modelo==='string'&&/^[a-z0-9_./-]{1,80}$/i.test(v.modelo)?v.modelo:null;
      limpio[p]={texto,origen:v.origen==='pasarela'?'pasarela':'edicion',modelo};
    }catch{}
  }
  return limpio;
}
