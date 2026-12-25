// Timestamp: 2026-12-17 | Version: 0.4.2 | Author & Credits: https://www.alawise.es/1-s
// Keep destinations fixed. The book, alias and key stay in this tab.
const puertas = {
  kamala: ['Kamala', 'https://www.kamala.pro/es/arts/labyrinth-walking/'],
  aux: ['AUX', 'https://aux.1-s.es/recipes.html'],
  alawise: ['AlaWise', 'https://www.alawise.es/edipo-rey/'],
  t42: ['T42', 'https://t42.pro/#mesas'],
  jeeves: ['Ask Jeeves', 'https://ask-jeeves.pro/#banco']
};

// The incoming fragment only selects a dedication. All readers get the
// same opening and keep their existing choices when they return.
const entradas = {
  kamala: 'El cuervo dio dos vueltas al olmo. A la tercera le pregunté si volvía o si aún se estaba yendo.',
  aux: 'Antes de arrancar, la máquina preguntó quién se quedaba de guardia. Nadie tocó una tecla.',
  alawise: 'El cuervo había leído la fábula. Esta vez se guardó el queso en el bolsillo.',
  t42: 'Puse dos tazas en la mesa. El zorro apartó una para hacer sitio al domingo.',
  jeeves: 'Pedí dos versiones del cuento. Las dos empezaban por «Yo estaba allí».'
};

// Match the order of t42d/folios.txt. These questions never affect scoring.
const notas = [
  ['alawise', '¿En qué momento un testigo pasa a formar parte del caso?'],
  ['kamala', 'Si desaparece la estación, ¿dónde termina el viaje?'],
  ['aux', '¿Qué pieza hace falta para que arranque la campana?'],
  ['kamala', '¿Se puede pasar por un lugar sin haber llegado a él?'],
  ['jeeves', 'Pide dos relatos de un día perdido. ¿Qué detalle inventan los dos?'],
  ['t42', '¿A quién invitarías a viajar con un billete en blanco?'],
  ['jeeves', 'Dos relojes discrepan. ¿Qué preguntaría cada cronista antes de dar la hora?'],
  ['alawise', '¿Cuánto cambia una historia cuando el testigo conoce el final?'],
  ['t42', 'Si solo hay una silla, ¿a quién le toca escuchar de pie?'],
  ['kamala', '¿En qué punto del recorrido deja el salto de ser una sorpresa?'],
  ['jeeves', 'Dos hornos, una chimenea. Pide dos explicaciones que puedan comprobarse.'],
  ['kamala', '¿Cuánto dura «ahora» cuando se espera al otro lado de la puerta?'],
  ['alawise', '¿Qué ocurre cuando quien investiga encuentra su propio nombre?'],
  ['aux', '¿Qué paso de la receta se ha repetido?'],
  ['jeeves', 'Pide dos lecturas del mismo gesto. ¿En qué se apoyan?'],
  ['t42', '¿Quién decide a quién corresponde la cabecera?'],
  ['alawise', '¿Quién puede responder por una carta que sigue cerrada?'],
  ['kamala', '¿Dos caminos de vuelta llevan a la misma casa?'],
  ['aux', '¿Cuál es el primer paso que se puede repetir desde cero?'],
  ['t42', '¿A quién regalarías el primer minuto libre?'],
  ['jeeves', 'Pide a dos cronistas que distingan una copia de dos testimonios.'],
  ['aux', '¿Qué necesita Alpine para arrancar por su cuenta?'],
  ['t42', '¿Quién guardaría el aviso y quién comprobaría la hora?'],
  ['aux', '¿Qué tendría que viajar con el taller para poder abrirlo mañana?'],
  ['alawise', '¿Qué se atreve a afirmar un testigo cuando los demás callan?'],
  ['t42', '¿Quién se quedaría a la mesa para que el otro pudiera irse?'],
  ['kamala', 'Al volver al mismo sitio, ¿sigue siendo «aquí»?'],
  ['t42', '¿Qué turno cederías para que pudieran reunirse los cuatro?'],
  ['aux', '¿Qué cambiaría al elegir Fedora en el libro de recetas?'],
  ['alawise', '¿Qué obligación termina cuando se devuelve una llave?'],
  ['jeeves', 'Pide dos finales para un domingo libre. ¿En cuál descansa Mateo?'],
  ['kamala', 'Al volver a la primera página, ¿qué se lee de otra manera?']
];

export function nota(n, origen = '') {
  const [destino, pregunta] = notas[n];
  const desde = n === 0 && Object.hasOwn(entradas, origen);
  const ruta = desde ? origen : destino;
  const [nombre, url] = puertas[ruta];
  return {nombre, url, desde, texto: desde ? entradas[ruta] : pregunta};
}
