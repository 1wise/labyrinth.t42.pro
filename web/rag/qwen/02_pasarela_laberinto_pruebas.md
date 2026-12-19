# Los Tres Pilares Jugables · Pasarela, Laberinto y Pruebas

## Pilar 1 · La Pasarela (Fase I · Expediente B17 / R17 / P22 / T-02)

La Pasarela es la antecámara editorial donde el equipo aprende a no confundir una fachada corregida con el documento original:

- **B17 (07:36)**: borrador original del expediente. Contiene el pie real: menciona revisar mañana el equipo y cerrar la ventana/persiana de arriba antes de abrir la puerta.
- **R17 (07:39)**: acuse de recepción técnica. Demuestra que se recibió el paquete original B17 tres minutos después, pero **no demuestra** que nadie leyera ni aprobara la versión posterior P22.
- **P22 (07:42)**: publicación corregida y suavizada en tablón. Cambia «mañana» por «el lunes» y borra la advertencia de la puerta de arriba. Quien solo lee la superficie cae en el sesgo de la segunda mirada.
- **T-02 y receta AUX**: contrapone **AUX-R1** (imagen pesada con ruido y servicios innecesarios) frente a **AUX-R2** (Alpine Virt minimalista en RAM con `musl/ash`, limpia y verificable).

## Pilar 2 · El Laberinto (`/subroot` en Alpine `bebe`)

Al cruzar la pasarela desde `fox.t42.pro` (con la clave del Tomo I o el billete de La Marmota), el equipo despierta en `/subroot` dentro de `bebe`:

- **Trampa de `.ashrc`**: el alias de `ls` oculta ficheros de trazas y deforma la lectura hasta que el usuario audita con `alias`, `\ls -la` o `unalias ls`.
- **Guardias · Dormía (`parte_0000_cron.txt`)**: pulsos exactos a las `00:00:00 UTC` sin TTY humana; prueban un `cron` automático, no vigilancia viva.
- **Guardias · Despertaba (`bitacora_ausencia_red.txt` y `compilador_bios_alawise.log`)**: documenta el corte del viernes 18:10 hacia `cari` y el ruido de compilación BIOS que alcanzó la biblioteca de AlaWise.
- **El parte de ausencia**: mezcla engañosa de dos notas separadas por el corte de red (`«Sigo aquí»` en `bebe` el viernes 19:00 y `«He vuelto a buscarla»` en `cari` el sábado 07:12), pegadas artificialmente el domingo a las 06:40 por un lote de copia unidireccional.
- **Dar el pie**: elegir `Al_recibir_el_pie_completo` provoca que el espejo complete la frase por inercia; elegir `Al_recibir_el_pie_cedo_el_turno` desbloquea las tres pruebas independientes.
- **Archivos vivos**: `folio_vivo.txt` y `escena_recreada.txt` mutan en cada reinvención para reflejar el perfil y las dudas del participante.

## Pilar 3 · Las Pruebas (Cuaderno, F31 / A31 / R31 y Frontera `bebe -> cari`)

- **F31**: cabecera de origen en `cari` con firma de integridad verificable.
- **A31**: registro de clasificación local en `bebe` (ordena por hora de llegada del lote diferido, no por fecha de autoría).
- **R31**: acuse cruzado + pregunta de autoinclusión (obliga al participante a reconocer qué supuso sin comprobar).
- **Cuaderno de contrastación**: ordenar las 4 tarjetas cronológicas reales (Viernes 18:10 corte → Viernes 19:00 `bebe` → Sábado 07:12 `cari` → Domingo 06:40 índice espejo).
- **Cierre reversible**: ninguna prueba puede destruirse (`rm`, `mv`, `chmod`, `kill` dañan la integridad y alimentan el delirio).
