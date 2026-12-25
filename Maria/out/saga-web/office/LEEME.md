# Mama Office 1.1 · Guardia de los angelitos

Edición local en castellano del 21 de diciembre de 2026. Se abre **Mama-Office.html** directamente en el navegador. No requiere servidor, cuenta, IA, red ni instalación. Esta carpeta contiene la aplicación, el motor y materiales de edición. No incluye boletines del CCN, alertas del SAT ni una autorización oficial.

## Primera partida

1. Abrir **Central** y elegir una ficha de la Guardia de la Finca. Las seis fichas iniciales son ficticias.
2. Pulsar **Generar historia**. Cada edición se conserva en **Expedientes** y el recorrido en **Mis partidas**. Las dos entradas muestran piezas distintas. El cuaderno permite cotejar lo ya visto. **Ausencia** detiene el tiempo activo.
3. Para probar otra versión, volver a la ficha y pulsar **Generar otra historia**. Abrir una edición ya escrita permite jugar de nuevo ese mismo árbol.
4. En la pantalla de cierre se puede descargar la crónica, crear una continuación con el motor de Ei o generar otra versión desde la ficha vigente si continúa activa.

Si la versión anterior estaba en otra carpeta, otro navegador o un sitio web, exportar la colección desde allí e importarla en esta edición. El guardado depende del navegador y de la ruta. Las diez historias de origen, incluida *La campana que no sonó*, ya están dentro. El importador conserva las partidas previas y detecta conflictos de edición. La copia de la colección guarda los árboles y las partidas. **Exportar central** guarda por separado cada catálogo propio. Conservar ambas copias antes de borrar el almacenamiento del navegador.

## Otra central en dos minutos

En **Central → Nueva central**, registrar un nombre corto, un código estable, el territorio y la modalidad. Ejemplos de códigos territoriales son AD y ES. El territorio identifica la procedencia. No selecciona automáticamente las leyes aplicables. Añadir fichas, revisar las altas y confirmar solo si el uso está permitido. La casilla registra una declaración del editor, sin autenticar licencias ni sustituir una revisión jurídica.

Para ensayar una actualización, abrir **Importar central** con ejemplo-r1.json y, después de guardar, importar ejemplo-r2.json. Ambas son simulaciones. La segunda revisión presenta un alta, un cambio y una baja. Cancelar deja el catálogo anterior intacto. Confirmar sustituye solo la central elegida. El id y el territorio se mantienen, la revisión aumenta y las ausencias se tratan como bajas. Las partidas existentes retienen la ficha antigua. No se modifica el archivo de origen.

La central acepta archivos JSON UTF-8 de hasta 1,5 MB con un máximo de 3000 fichas. La cabecera coincide con perfil.json y se añade la lista avisos. Cada fila contiene únicamente estos campos.

| Campo | Contenido |
|---|---|
| id | Código público o ficticio, único en la central. Hasta 40 caracteres en mayúsculas, cifras, espacios interiores y signos . / _ - |
| fecha | Día natural en formato AAAA-MM-DD |
| tema | acceso, integridad, cambio, mensajes, continuidad o tiempo |
| prioridad | baja, media, alta o critica |

La modalidad **propia** identifica material original. **autorizada** exige indicar la referencia del permiso que cubre la adaptación. **consulta** permite mantener fichas de referencia autorizadas para su almacenamiento y desactiva el generador. No introducir partes íntegros, nombres personales, datos de menores, credenciales, rutas internas o detalles confidenciales. El nombre, código, fecha, territorio, tema, prioridad, revisión y referencia del permiso viajan en el caso guardado. Mantener los documentos de autorización fuera del juego. El navegador guarda datos locales sin cifrado adicional.

## CCN-CERT

La central española se entrega vacía, en consulta. Contiene direcciones de referencia y un modelo de solicitud. La carta personalizada se entrega aparte. No hay conexión con ningún servicio ni se importan automáticamente páginas web. La configuración de consulta se mantiene hasta que el responsable aporte una revisión distinta.

- [Aviso legal, apartado de propiedad intelectual](https://www.ccn-cert.cni.es/es/aviso-legal.html)
- [Avisos públicos](https://www.ccn-cert.cni.es/es/seguridad-al-dia/avisos-ccn-cert)
- [Alertas públicas](https://www.ccn-cert.cni.es/es/seguridad-al-dia/alertas-ccn-cert.html)

Si se recibe permiso, revisar su alcance, territorio, vigencia, atribución y límites de circulación. Si solo ampara la consulta, mantener ese modo. Si cubre la adaptación y el almacenamiento de las fichas, usar **Editar esta central** o la estructura de ccn-consulta.json con una revisión mayor, modalidad autorizada, referencia concreta y fichas permitidas. Revisar por separado la difusión y la licencia de los resultados. Una modalidad nueva no retira archivos anteriores ni impide copiarlos. El alcance del permiso y su vigencia se gestionan fuera de la aplicación. No se asigna automáticamente una licencia abierta al juego ni a materiales de terceros.

## Adaptador de datos local

La interfaz basta para editar a mano. Como alternativa, adaptar.py convierte una exportación autorizada en CSV o una tabla local SQLite al formato de la central. Requiere Python 3.10 o superior y su biblioteca estándar. Editar una copia de perfil.json. Las columnas siguen el ejemplo avisos.csv. Para SQLite, preparar una tabla de publicación **avisos_t42** con las cuatro columnas de texto id, fecha, tema y prioridad. El adaptador abre la base en modo de solo lectura y selecciona esas cuatro columnas. Usar ficheros de confianza y una copia de publicación sin datos sensibles. No hay detección automática de categorías ni conexión a sistemas operativos.

```sh
python3 adaptar.py perfil.json avisos.csv nueva-central.json
python3 adaptar.py perfil.json avisos.sqlite otra-central.json
```

Elegir la orden correspondiente. Las salidas deben ser nuevas. El navegador valida de nuevo el JSON antes de aceptarlo.

## Motor y pruebas

central.js compone árboles t42-story-tree-v1. El tema selecciona dos escenarios literarios alternos. La semilla modifica ambiente, marcas, horas, orden de decisiones, serie que se coteja y resultado observado. La prioridad determina la movilización de la guardia. El semáforo pertenece al motor de saturación de la fase 2. El juego puede reutilizar pasajes y estructuras. La edición completa queda fijada al generarse.

El error de contar ecos se registra en la defensa y se puede rectificar. Las otras desviaciones abren nuevas comprobaciones. El reloj y la defensa se evalúan por separado. Para ver el origen de un relato, desplegar **Ficha de procedencia** en el cuaderno.

La carpeta incluye la base anterior para reproducir la edición. Desde esta carpeta, con Python y Node.js 22 o superior, se puede reconstruir y verificar el HTML.

```sh
python3 montar.py base-1.0.html Mama-Office.html
node pruebas.cjs
```

Las pruebas recorren 768 partidas con las dos entradas, cotejo, corrección, tiempo de ausencia, guardado y restauración. El código no contiene claves ni activa servicios externos.
