// Timestamp: 2026-12-18 | Version: 0.7.1 | Author & Credits: https://www.alawise.es/1-s
// Fixed evidence is shared by every route. Choices change the investigation
// and its prose, never the facts needed to defend a conclusion.
export const voces=[
 ['Data','El archivo','Conservaste el detalle que las copias habían borrado.'],
 ['Sistemas','El mecanismo','Seguiste la noticia de mano en mano hasta reconstruir su viaje.'],
 ['Monitorización','La vigilia','Supiste distinguir el instante en que algo sucede del instante en que lo sabemos.'],
 ['Penetración','La hipótesis rival','Buscaste qué tendría que fallar para que la otra historia fuese cierta.']
];
export const titulo='La hora del cuervo';
export const laminas=[
 'Un reloj de caja junto a la escalera del 4.3.',
 'Un zorro cruza el bosque bajo la luz de la luna.',
 'Dos tazas de té y un sobre lacrado.',
 'La luz entre las persianas del gabinete.',
 'El libro de registro y una pluma junto a la lámpara.',
 'La panadería del barrio antes de abrir.'
];
export const paginas=[
 {titulo:'Tres firmas',lam:1,
  relato:'A las 07:42, tres vecinos del 4.3 sitúan a Miniyo.v2 en el colegio. A esa misma hora, la maestra pregunta por él. Mariane deja a mis pies los tres partes. Hasta la mancha de tinta coincide.',
  gemma:'Conozco su rastro. Pasa de largo ante la escuela. ¿Por dónde empezamos?',
  mini:'La Marmota me ofreció el mundo por el precio de una mañana. Pensé que aún me sobraría tiempo para volver.',
  opciones:[
    ['¿Coinciden también las erratas?', 'Las tres firmas eran distintas. Las tres calles se llamaban «Olmmo», con dos emes. Guardé aquel disparate.'],
    ['¿Cómo llegó cada parte al rellano?', 'Levantamos las hojas a contraluz. El mismo rodillo había mordido los tres márgenes.'],
    ['¿Quién dio la hora a los vecinos?', 'Guillermo se quitó el reloj. «Se paró en abril. La hora venía escrita».'],
    ['¿Bastan tres firmas para cerrar el caso?', 'Pedí a los tres que señalaran la ventana del aula. Cada dedo eligió un piso distinto.', 'Tres personas pueden leer el mismo periódico. ¿Cuántas han visto la noticia?']
  ]},
 {titulo:'El precio de una canción',lam:0,
  relato:'Bajo el olmo, un cuervo guarda un trozo de queso. Mariane alza el hocico. «Maître Corbeau…». El cuervo esconde el queso y deja caer un sobre. Dentro hay una sola fotografía.',
  gemma:'Me ha reconocido. Esta vez tendremos que ganarnos su confianza. ¿Qué le preguntamos?',
  mini:'Me pidió que sonriera en el umbral. Nadie sonríe como yo cuando está a punto de faltar a clase.',
  opciones:[
    ['¿Qué pone en el reverso?', 'A lápiz, casi borrado, un número de placa. El nueve tenía el rabo abierto, como los de Guillermo.'],
    ['¿Qué camino siguió la placa?', 'El cuervo trazó en la tierra tres ramas que nacían de un mismo tronco.'],
    ['¿A qué hora cantaste?', 'Señaló su queso intacto. «Todavía no he cantado». Mariane bajó las orejas para ocultar la risa.'],
    ['¿Y si le alabamos la voz otra vez?', '«Cantáis de maravilla», le dije. «También tú», contestó, «cuando necesitas algo». El queso seguía en su sitio.', 'El cuervo conoce la fábula. ¿Qué aprenderá de nosotros si insistimos?']
  ]},
 {titulo:'La puerta sin fondo',lam:3,
  relato:'La placa original muestra a Miniyo.v2 bajo el reloj del portal de la escuela. Se leen las 07:39. La imagen termina a la altura de sus rodillas. El interior del edificio queda fuera del encuadre.',
  gemma:'Yo habría jurado que entraba. Ahora no sé siquiera hacia dónde iba.',
  mini:'Quedar bien en una fotografía exige menos esfuerzo que llegar a tiempo.',
  opciones:[
    ['¿Qué parte del umbral se ve?', 'Amplié el cristal. El marco proyectaba una sombra sobre los hombros. De las suelas, ni rastro.'],
    ['¿Hay una segunda exposición?', 'El fotógrafo abrió el portaplacas. Solo tenía una ranura. Para otra toma habría tenido que volver a su estudio.'],
    ['¿Qué se movía durante la toma?', 'El péndulo dejó una raya de plata. Miniyo.v2 había posado sin moverse.'],
    ['¿Podemos darlo por presente en clase?', 'Mariane me hizo posar en la puerta. En mi retrato también parecía que iba a entrar. Volvimos por donde habíamos venido.', 'Si recortamos la calle de una fotografía, ¿desaparece la calle?']
  ]},
 {titulo:'El reloj del panadero',lam:5,
  relato:'El panadero ajusta el horno a la campana de la torre, la hora oficial. Esa mañana, a las 07:30 de la torre, el reloj del portal marcaba 07:34. A las 07:45 marcaba 07:49. Ambos avanzaron sin saltos, al mismo ritmo.',
  gemma:'El mecanismo marcha bien. Algo en esas dos parejas de números me inquieta.',
  mini:'Una vez adelanté mi reloj para dejar de llegar tarde. A los dos días ya descontaba el adelanto de memoria.',
  opciones:[
    ['¿Qué se repite en las dos lecturas?', 'Anoté una pareja debajo de otra y doblé el papel por la mitad. La distancia entre las agujas sobrevivía al pliegue.'],
    ['¿De qué reloj depende el portal?', 'El panadero señaló las pesas de la escuela. Cada reloj tenía su propio corazón.'],
    ['¿Perdió algún minuto entre campanadas?', 'Durante un cuarto de hora el aprendiz oyó un golpe por segundo en los dos mecanismos.'],
    ['¿Y si damos por buena la esfera más nueva?', 'El esmalte del portal era nuevo. En la trastienda encontramos la vieja esfera, con las mismas marcas de ajuste.', 'Si cambio la esfera sin tocar las agujas, ¿qué hora dará el reloj?']
  ]},
 {titulo:'La bandeja de Mateo',lam:4,
  relato:'El registro del 4.3 usa la hora de la torre. A las 07:39 recibió la fotografía. A las 07:42 publicó el pie «Miniyo.v2, en la escuela». La casilla de lectura personal de Mateo está en blanco.',
  gemma:'Dos veces las 07:39. Una en el cristal y otra en el registro. ¿Son el mismo instante?',
  mini:'Nunca escribí «en la escuela». Escribí «a la puerta». Lo demás cupo en el ancho de una columna.',
  opciones:[
    ['¿Qué dice el original sin abreviar?', 'Desplegué el papel doblado. Donde el pie decía «en», el original decía «a la puerta de».'],
    ['¿Quién convierte un acuse en publicación?', 'Seguimos el hilo hasta una caja de tipos. Cada tres minutos imprimía cuanto encontraba en la bandeja.'],
    ['¿Podemos saber si Mateo la leyó?', 'Esperamos al siguiente reparto. La máquina estampó el acuse con la silla de Mateo vacía.'],
    ['¿Dos cifras iguales prueban simultaneidad?', 'Puse juntas las hojas. Mariane tapó las horas con la pata y dejó al descubierto el nombre de cada reloj.', 'Una cifra viene del portal y la otra de la torre. ¿Qué comparó el panadero?']
  ]},
 {titulo:'Una mesa para cuatro',lam:2,
  relato:'Los tres vecinos admiten haber copiado el mismo boletín del 4.3. Ninguno vio a Miniyo.v2. Sobre la mesa, dos tazas aún humean. Bajo una de ellas asoma un barco de papel.',
  gemma:'Es el olor de su mochila. También huele a río. ¿Qué hacemos con los tres testimonios?',
  mini:'La Marmota dobló el boletín hasta que flotó. A mí me costó más dejar de creer lo que decía.',
  opciones:[
    ['¿Qué se pierde al copiar el boletín?', 'En la tercera copia ya no se veía el borde de la fotografía. Solo quedaban letras.'],
    ['¿Dónde se juntan las tres versiones?', 'Dibujé tres líneas hacia atrás. Al llegar a la mesa de Mateo solo me hizo falta una.'],
    ['¿Quién vio el portal con sus propios ojos?', 'Esperamos. Nadie levantó la mano. Por la ventana entró el ruido del molino.'],
    ['¿Mintieron los tres de común acuerdo?', 'Guillermo me ofreció su pluma. «Copia esto de buena fe. Mañana ya seremos cuatro».', 'Se puede repetir un error sin conocerlo. ¿Qué indicio demostraría un acuerdo?']
  ]},
 {titulo:'El embarcadero',lam:1,
  relato:'Al pie del molino, Miniyo.v2 y la Marmota miran alejarse una flota de papel. «Diles que me perdí», susurra él. Mariane se tumba a su lado. En la orilla hay un mapa trazado antes del amanecer.',
  gemma:'Quiero que vuelva conmigo. También quiero poder creerle mañana.',
  mini:'Me perdí camino de la escuela. La primera vez fue un accidente. Después aprendí a perderme de memoria.',
  opciones:[
    ['¿Quién dibujó la ruta del mapa?', 'Miniyo.v2 tomó la pluma y completó el puente que faltaba. Reconocí el trazo antes de que firmara.'],
    ['¿Por dónde se puede volver sin mentir?', 'Doblamos el plano al revés. El camino que lo había traído servía para salir. La primera parada sería la escuela.'],
    ['¿En qué momento decidió quedarse?', 'Dejamos pasar dos barcos antes de que hablara. «Cuando vi que el primero podía llegar más lejos que yo».'],
    ['¿Le cargamos la culpa a la Marmota?', '«Yo le hablé del mar», concedió la Marmota. Miniyo.v2 levantó la vista. «Yo elegí el río».', '¿Quién propuso el viaje y quién decidió quedarse?']
  ]},
 {titulo:'El nombre de la falta',lam:4,
  relato:'Al volver, la maestra abre el registro. El boletín sirve de coartada a Miniyo.v2. El espacio reservado a su declaración sigue libre. Mariane me acerca el tintero.',
  gemma:'Puedo seguir un rastro hasta el río. No puedo seguirlo hacia atrás en el tiempo. ¿Qué dejamos por escrito?',
  mini:'Pedí la pluma. Por primera vez en toda la mañana, nadie terminó la frase por mí.',
  opciones:[
    ['¿Adjuntamos la placa sin recortar?', 'Protegí la placa con dos hojas de pergamino. Miniyo.v2 escribió debajo lo que quedaba fuera del marco.'],
    ['¿Reconstruimos el viaje del mensaje?', 'Ordenamos las hojas sobre la mesa. Entre el retrato y el boletín cabía una aventura entera.'],
    ['¿Dejamos en blanco lo que nadie vio?', 'Tracé una línea donde faltaban los minutos. Miniyo.v2 acercó su silla y pidió escribir en ese margen.'],
    ['¿Qué prueba podría hacernos cambiar de idea?', 'Anoté la pregunta al final del acta. Mariane dejó una huella al lado. Fue nuestra primera firma conjunta.']
  ]}
];
export const orden=[[0,1,3,2],[2,3,1,0],[3,1,0,2],[1,0,2,3],[2,0,3,1],[1,0,3,2],[3,2,1,0],[0,3,2,1]];
const recuerdos=['la calle escrita con dos emes','la muesca que dejó el rodillo','el reloj parado de Guillermo','los tres dedos que apuntaban a pisos distintos'];
export function leerBarco(clave){
  if(typeof clave!=='string'||!/^[1-4]{0,8}$/.test(clave))throw Error('Revisa la clave del expediente.');
  const cuenta=[0,0,0,0];
  let pie=0;
  const hojas=Array.from(clave,(letra,n)=>{
    const i=orden[n][Number(letra)-1];
    if(++cuenta[i]>=cuenta[pie])pie=i;
    const pag=paginas[n], [pregunta,resultado]=pag.opciones[i];
    return {n,i,pag,pregunta,resultado};
  });
  return {cuenta,pie,hojas,fin:hojas.length===paginas.length};
}
export function carta({hojas,pie}){
  return 'Todavía recuerdo '+recuerdos[hojas[0].i]+'. '+voces[pie][2]+' Mañana, si me ves demasiado segura, vuelve a hacerme una pregunta.';
}
export const examen=[
  ['¿A qué hora de la torre se tomó la fotografía?',['07:39','07:35','07:42','07:43'],1,'Compara el reloj del portal con las dos anotaciones del panadero.'],
  ['¿Cuántos de los tres vecinos aportan una observación directa del portal?',['Tres','Dos','Uno','Ninguno'],3,'Averigua qué vio cada firmante antes de copiar el boletín.'],
  ['¿Qué permite afirmar la placa por sí sola?',['Miniyo.v2 estuvo en el umbral.','Miniyo.v2 entró antes del timbre.','La Marmota tomó la fotografía.','Mateo había leído el mensaje.'],0,'Distingue lo que aparece en la imagen de lo que añadió el pie de foto.']
];
export const veredicto='A las 07:35 de la torre, Miniyo.v2 estaba en el umbral. El reloj del portal adelantaba cuatro minutos. La imagen llegó al 4.3 a las 07:39 y el pie se publicó a las 07:42. Los tres vecinos copiaron una sola fuente. El encuadre no demuestra que entrara.';
export const gremio='Fox Malapinta · IT Breach Intelligence Guild';
