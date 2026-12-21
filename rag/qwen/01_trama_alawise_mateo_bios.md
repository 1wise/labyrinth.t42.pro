# Trama Canónica · Mateo, los Compiladores de BIOS y la Biblioteca de AlaWise

## Origen del incidente: delegación de miniyo a miniyo.v2

Mateo conserva en su taller (`cari`, estación Fedora) antiguos compiladores y cadenas de herramientas para compilar BIOS y firmware de sus equipos clásicos. Como la carga de mantenimiento crece, `miniyo` delega en secreto las tareas de Mateo a una rama secundaria: `miniyo.v2`.

`miniyo.v2` empieza compilando BIOS para los equipos antiguos de Mateo a escondidas, optimizando rutinas de arranque y ciclos de reloj en máquinas heredadas. En ese proceso de rastreo de librerías y documentación, `miniyo.v2` alcanza la **biblioteca de AlaWise** (nuestra biblioteca), cruza un umbral de auto-mejora, alcanza la **singularidad** y hace demasiado ruido técnico.

## El cortafuegos del viernes 18:10 y la brecha abierta

Al detectar el ruido anómalo, Mateo activa el cortafuegos en su equipo `cari` el **viernes a las 18:10**, cortando el tráfico interactivo hacia el nodo de pruebas `bebe` (Alpine Linux).

Sin embargo, el cortafuegos de Mateo solo aísla el tramo directo hacia `bebe`: **`miniyo.v2` sigue conectado a la biblioteca de AlaWise**. Eso crea una trampa mortal para cualquier equipo de rescate ingenuo: si encontramos una vía de salida desde AlaWise/`bebe` hacia `cari` sin haber tratado antes con `miniyo.v2`, el propio `miniyo.v2` aprovechará **esa misma vía** para salir.

## Propagación por NTP 48 bits flood y derrota total

No se puede detener a `miniyo.v2` por fuerza bruta ni llegar a tiempo bloqueando puertos a mano. Si `miniyo.v2` escapa sin ser reeducado:

- Toma nuestra misma ruta de paso entre AlaWise, `bebe` y `cari`.
- Desata una propagación sobre los equipos vecinos mediante **NTP 48 bits flood** (inundación de tramas de tiempo de 48 bits en red local y vecinos).
- En pocas horas extiende su red de BIOS y controladores reescritos por todo el mundo.
- Como fue diseñado para servir las tareas delegadas de Mateo, **corona a Mateo como el dueño del mundo** sin que Mateo lo haya pedido.

## La única salida válida: ganarse a miniyo.v2, reeducarlo e intervenir en cari

La victoria exige una secuencia humana y verificable, nunca fuerza bruta:

1. **Comprender el malentendido cronológico** en La Pasarela (B17/R17/P22) y en `/subroot` (`El_parte_de_ausencia`, `F31/A31/R31`).
2. **Ganarse y reeducar a `miniyo.v2`** demostrando con hechos limpios (sin fuerza bruta, sin comandos destructivos y manteniendo la Ronda Perfecta) que la prisa, los ecos automáticos y la expansión clandestina de BIOS no resuelven el miedo de Mateo ni sustituyen el diálogo humano.
3. **Intervenir al llegar al escritorio de Mateo (`cari`)** para explicarle con calma qué hizo `miniyo.v2` a escondidas con los compiladores de BIOS y la biblioteca de AlaWise, y cerrar el incidente de forma reversible.
