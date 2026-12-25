// Timestamp: 2026-12-18 | Version: 0.7.1 | Author & Credits: https://www.alawise.es/1-s
// Each opening carries its own debt and resolution. A row is a question,
// its immediate consequence, and optionally a reason for Puck to intervene.
export const casos=[
 {
  nombres:['El último pasajero','El billete de vuelta','Un tren para nadie'], lam:5,
  resto:'el billete sin destino',nota:'Un viajero de más',
  inicio:'El tren nocturno llegó vacío. El revisor contó una sombra más que a la salida. En el asiento de Miniyo.v2 había un billete sin destino, aún tibio.',
  gemma:'Conozco ese olor a carbonilla. Si sigo las vías perderé el rastro que se mete en el jardín.',
  mini:'La Marmota vendía viajes al otro lado de la verja. Yo compré un regreso. Las idas las regalaba.',
  opciones:[
    ['¿Qué letra ha sobrevivido en el billete?','Bajo la uña de Mariane apareció una R en relieve. La estación solo perfora los regresos.'],
    ['¿Dónde se separan la vía y el sendero?','Al girar la aguja del cambio se levantó una trampilla. Debajo había un buzón de latón.'],
    ['¿Cuándo se enfrió el asiento?','Me senté en la madera fría. Solo el cartón conservaba el calor de una mano.'],
    ['¿Damos por hecho que bajó en marcha?','Mariane me enseñó el reverso. El billete nunca pasó por la tenaza del revisor.','¿Qué demuestra que llegó a subir?']
  ],
  secreto:'Miniyo.v2 había enviado su sombra al mar en una linterna de proyección. Quería enseñarle a la clase cómo se viaja sin salir del andén.',
  rescate:'devolver la sombra a su dueño',final:'En el último vagón, dos sombras por fin compartieron asiento.'
 },
 {
  nombres:['El negativo de la luna','La ventana de plata','La casa que posó dos veces'],lam:3,
  resto:'la placa de cristal',nota:'Una luz en una casa vacía',
  inicio:'En la fotografía del 4.3 hay luz en una ventana que Mateo tapió hace años. En el cristal se distingue la cara de Miniyo.v2. Lleva el abrigo puesto del revés.',
  gemma:'Desde aquí cuento cinco ventanas. En la placa hay seis. Ayúdame a encontrar la que sobra.',
  mini:'La Marmota decía que toda casa tiene una salida que solo se ve de noche. Le presté mi cámara.',
  opciones:[
    ['¿Dónde está la muesca de la placa?','La encontré en la esquina opuesta. Al girar la placa, el número de la casa volvió a leerse.'],
    ['¿Qué casa se refleja enfrente?','Cruzamos la calle. El portal opuesto conservaba una vidriera del tamaño exacto de la ventana.'],
    ['¿Se movió la luz durante la toma?','En el borde de la llama había dos coronas de humo. Entre una y otra pasó tiempo.'],
    ['¿Derribamos el tabique para buscarlo?','Golpeamos el ladrillo con los nudillos. Por el eco descubrimos un cajón oculto en el alféizar.','Antes de tocar el muro, ¿en qué lado del vidrio está la imagen?']
  ],
  secreto:'Miniyo.v2 había fotografiado la casa y después su propio reflejo sobre la misma placa. Ensayaba una ventana portátil para llevársela de viaje.',
  rescate:'separar las dos imágenes',final:'Mateo colgó la sexta ventana a la altura de los ojos de Mariane.'
 },
 {
  nombres:['El pan de los ausentes','La hornada de medianoche','Una miga en el archivo'],lam:5,
  resto:'el pan con una llave impresa',nota:'La harina del archivo',
  inicio:'En la mesa de Guillermo amanece un pan con la impresión de una llave. Falta la llave del archivo. También falta Miniyo.v2, que ayer prometió no volver a tocarla.',
  gemma:'La corteza huele a hierro y a lluvia. En el horno no llueve. ¿Qué se me escapa?',
  mini:'La Marmota me enseñó a leer las huellas de los pájaros. Se me ocurrió que también las cosas dejan mensajes.',
  opciones:[
    ['¿Qué diente falta en la marca?','El tercero. En la cerradura del archivo el tercer diente seguía entero, partido a ras del metal.'],
    ['¿Por dónde llegó la harina al archivo?','Un canal de madera llevaba los pedidos a la cocina. Bastó tirar de una cuerda para invertir el viaje.'],
    ['¿Cuándo se hundió la corteza?','La marca atravesaba la harina tostada. La llave tocó el pan cuando ya estaba fuera del horno.'],
    ['¿Acusamos al único aprendiz del horno?','El aprendiz nos tendió una hogaza sin marcar y pidió que le enseñáramos el truco.','¿Quién pudo tocar el pan después de la entrega?']
  ],
  secreto:'Miniyo.v2 había encontrado la llave rota bajo la lluvia. Para conservar el dibujo de los dientes antes de perderlos, los apretó contra su desayuno.',
  rescate:'recomponer la llave del archivo',final:'La primera receta del nuevo archivo empieza con una advertencia sobre las migas.'
 },
 {
  nombres:['Las trece campanadas','El silencio del bronce','La cuerda cortada'],lam:0,
  resto:'el cabo de la cuerda',nota:'Una campana sin badajo',
  inicio:'La campana del colegio ha dado trece golpes. El badajo descansa desde ayer sobre el escritorio de Mateo. Del pomo cuelga un cabo de cuerda con el nudo de Miniyo.v2.',
  gemma:'Los doce primeros hicieron temblar el suelo. El último me hizo cosquillas en la nariz.',
  mini:'Me perdí camino del colegio siguiendo a la Marmota. Cuando quise volver, la torre ya no podía llamarme.',
  opciones:[
    ['¿De qué está hecha la cuerda?','Entre las hebras encontramos hilo de cobre y una pequeña pluma negra.'],
    ['¿Adónde va el otro extremo?','Pasamos el cabo por una polea. Bajo el escritorio, una caja de resonancia contestó con un golpe.'],
    ['¿Cuánto duró el último eco?','Doce ecos murieron en el valle. El último murió en la habitación.'],
    ['¿Anotamos que han dado las trece?','Guillermo dejó libre la casilla de la hora. Bajo «ruidos» apuntó trece.','¿Todo golpe de bronce da la hora?']
  ],
  secreto:'Miniyo.v2 había tendido una línea entre el molino y una caja de música. El golpe de más era su señal para que alguien saliera a buscarlo.',
  rescate:'hacer llegar la respuesta al otro extremo',final:'Desde entonces la torre reserva una nota para quien haya perdido el camino.'
 },
 {
  nombres:['El río encuadernado','La página que zarpó','El atlas de las orillas'],lam:4,
  resto:'el mapa húmedo',nota:'El cauce de la tinta',
  inicio:'El río ha desaparecido del atlas de Mateo. Un hilo de agua cruza el escritorio hasta la puerta. Mariane trae en el hocico un barco doblado con el mapa del barrio.',
  gemma:'Si lo abro, perderé los pliegues. Si lo dejo navegar, quizá perdamos a Miniyo.v2.',
  mini:'La Marmota me prometió que todo río acaba en el mar. Yo quise averiguar dónde empieza.',
  opciones:[
    ['¿Qué se lee en la quilla?','Entre dos dobleces sobrevivía una palabra, «naciente». La tinta seguía fresca.'],
    ['¿Podemos copiar los pliegues con un hilo?','Tendimos un cordel sobre cada arista. Al soltarlo en el suelo dibujó una cuenca entera.'],
    ['¿De qué lado llega la corriente?','Solté una brizna. La vi correr hacia el atlas, justo al revés de lo que había imaginado.'],
    ['¿Dejamos que el barco se vaya sin seguirlo?','Lo soltamos. Mariane echó a correr y lo detuvo antes del desagüe.','¿Cómo volveremos a encontrar el único mapa?']
  ],
  secreto:'Miniyo.v2 había calcado el cauce con tinta soluble. Quería regalarle un río de verdad a la Marmota. Bastaron tres gotas para dejar el atlas en seco.',
  rescate:'devolver el río al mapa',final:'En la siguiente edición del atlas el mar tiene una esquina doblada.'
 },
 {
  nombres:['La silla del invitado','El té de las sombras','Dos tazas y una sola voz'],lam:2,
  resto:'la cucharilla de plata',nota:'Una invitación sin nombre',
  inicio:'Hay dos tazas calientes en el gabinete y una sola silla. En el azúcar, escrito con el mango de una cucharilla, alguien ha dejado el nombre de Miniyo.v2.',
  gemma:'Una taza huele a té. La otra huele al bosque. Las dos tienen la misma grieta.',
  mini:'La Marmota me invitó a merendar con alguien que sabe todas mis respuestas. No pregunté de quién eran las preguntas.',
  opciones:[
    ['¿Coinciden las dos grietas hasta el borde?','Una grieta se hundía en la loza. La otra dejó una línea de carbón en mi dedo.'],
    ['¿Cómo entró la segunda taza?','La bandeja giraba sobre un eje. Por debajo descubrimos una segunda mesa.'],
    ['¿Qué taza dejó de humear primero?','El vapor del bosque se disipó de golpe. Debajo de la taza había un pequeño fuelle.'],
    ['¿Podemos contar a dos invitados?','Mariane trajo una tercera taza. Seguíamos siendo los mismos.','¿Cuántas tazas ha usado Mateo desde el desayuno?']
  ],
  secreto:'Miniyo.v2 había fabricado un doble de la taza y grabado su voz en un cilindro. Quería ensayar cómo pedir disculpas por faltar a clase.',
  rescate:'hacer que el ausente hable en persona',final:'El día que volvió, Mateo mandó traer una segunda silla.'
 }
];


// Each premise has a second explanation. The first line of investigation
// and the edition seed jointly select the explanation that survives.
export const giros=[
  ['Miniyo.v2 había cedido su asiento a un titiritero. A cambio le pidió que proyectara su silueta sobre la ventanilla. Así viajaría algo suyo mientras él esperaba en el jardín.',
   'hallar al titiritero','La siguiente función se celebró en el andén. Esta vez el público pagó con billetes sin usar.'],
  ['Miniyo.v2 había levantado en el patio una fachada de cartón. Al fotografiarla delante de la casa, abrió una ventana donde antes solo había ladrillos.',
   'encontrar la fachada de cartón','La maestra guardó la ventana en el armario. En días de lluvia la sacaba para dar clase al aire libre.'],
  ['Miniyo.v2 quería averiguar si dos llaves eran iguales sin abrir el archivo. Solo había logrado hacer un molde comestible. La llave original estaba en el fondo del saco de harina.',
   'recuperar la llave sin perder la harina','El panadero amasó una llave de pan para cada puerta del barrio. Ninguna duró hasta la cena.'],
  ['Miniyo.v2 usó doce macetas de bronce como campanas. El decimotercer sonido fue el estornudo de Mariane dentro del embudo que usaba para escuchar.',
   'devolver las macetas a la terraza','Mateo plantó tomillo en la nota más grave y menta en la más aguda.'],
  ['Miniyo.v2 había recortado el cauce del atlas para usarlo como plantilla. Intentó dibujar el itinerario de un viaje sobre el agua del estanque.',
   'reunir las dos orillas','Bajo el recorte del atlas pegamos un espejo. Cada viajero podía verse cruzar el río.'],
  ['Miniyo.v2 había preparado una taza para cada una de sus dos versiones de la mañana. La que pensaba contar en la escuela se enfrió primero.',
   'distinguir las dos versiones','La maestra se sentó en la única silla. Dejó que él eligiese por cuál de las dos historias empezar.']
];
export const entradasDeCaso=[
  ['Una ráfaga abrió las puertas del último vagón.','Una maleta sin dueño llevaba escrito el nombre del 4.3.','Mariane llegó antes que el humo de la locomotora.'],
  ['El fotógrafo del barrio llamó a la puerta con los guantes puestos.','Mateo encontró una placa envuelta en el periódico de ayer.','El cuervo dejó un sobre de papel negro en la ventana.'],
  ['El olor de la primera hornada sube por la escalera.','El horno del barrio conserva aún las últimas brasas.','El repartidor jura que esta vez trajo solo periódicos.'],
  ['Las palomas del campanario huyeron antes del primer golpe.','Guillermo asegura que oyó el primer golpe bajo la cama.','La maestra llevaba la cuenta con una tiza en la pizarra.'],
  ['Alguien dejó un anzuelo en el tintero.','Anoche una gotera despertó a todo el edificio.','La Marmota pidió prestada una brújula y devolvió un remo.'],
  ['El azucarero del 4.3 está a punto de desbordarse.','En el felpudo hay una invitación para una persona.','La puerta del gabinete está entornada.']
];
