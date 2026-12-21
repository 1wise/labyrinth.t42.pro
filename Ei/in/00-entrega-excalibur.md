# T42 · Entrega para Excalibur · 20 de diciembre de 2026

Resumen de despliegue del Brainstorm «Excalibur · Fase 2 & Go» y del informe de pasarela para Ei. Esta copia es para el repositorio público: no incluye el documento de trabajo íntegro, claves, premios ni material de jugadores.

## Punto de partida

| Entrega | Estado |
| --- | --- |
| Fox: ausencia, tiempo activo por visita y defensa perfecta | Implementado en [la rama de trabajo de Fox](https://github.com/1wise/fox.t42.pro/commit/497f6863ddc1a3140924a01c468a710cd4ee1c48). Pruebas locales y navegador simulado; sin verificación en Excalibur. |
| Fox: exportación | El HTML actual es un libro de lectura. El JSON de continuación ya usa `t42-fox-handoff-v2`, pero no incluye el nuevo contrato estructurado ni los tiempos. |
| Laberinto: árbol Gentoo → Alpine → AlaWise | Escrito y validado fuera del juego; no registrado ni probado en el recorrido jugable. Véase [entrega de María](../../Maria/out/estado-de-entrega.md). |
| Pasarela común, HTML jugable sin conexión, recursos locales | Diseño y criterios de aceptación; todavía no son un entregable listo para producción. |

## Lo que corresponde a Ei

1. Preparar la pasarela Fox → Laberinto. Mantener el lector del JSON actual y distinguir la versión del formato de la edición de historia/reglas. Un campo ausente no equivale a cero. Una importación fallida no cambia la partida en curso. No rehacer el reloj de Fox: corresponde a María.
2. Separar libro HTML de lectura, JSON de continuación y futuro HTML jugable autónomo. El estado canónico es de la partida: desenlace, decisiones, evidencias vistas, sala/jornada/revisión, tablero y ecos por origen. Para ritmo, como máximo un resumen de la ronda que se acuerde; no exportar la traza por visita, perfiles ni relatos personales. La prosa importada no es prueba ni entrada automática para un modelo.
3. Replicar el mismo contrato en los niveles siguientes. Verificar primero el recorrido sin IA y sin cuenta. Los adaptadores son opcionales: mostrar personaje, tarea y modelo real; local por defecto. Insert Coin exige elección expresa y muestra qué se envía, a quién y quién paga. No guardar claves en los archivos ni saltar a una API de pago por un fallo local. El umbral del 50 % no se activa hasta acordar su métrica.
4. Comprobar en un entorno de pruebas las rutas locales antes de fijarlas: el Brainstorm registra Mariane/Gemma, Miniyo.v2/DeepSeek, Puck/GPT-OSS e ilustración local con Stable Diffusion. Son el mapa de trabajo, no una comprobación del servicio en vivo. Reservar los renders para hitos o modo autor; mantener ilustración fija o SVG si no hay render.

## Antes de promover una revisión

- Fijar las revisiones de Fox y Laberinto. En una copia de prueba ejecutar `npm run lint`, `npm run build` y la validación del árbol nuevo cuando se registre; conservar los resultados y la revisión previa utilizable.
- Importar un libro antiguo y un JSON de prueba; rechazar el inválido sin perder estado. Verificar el futuro HTML en un navegador recién abierto, sin red ni caché, y confirmar que exporta/reimporta la misma partida.
- Probar ambas rutas de evidencia, reanudación, cambio libro/tablero, reorganización permitida y fallo de un modelo. La evidencia no vista no aparece y dos ecos del mismo origen cuentan una vez. El caso inverso debe dar el resultado inverso. Véase [matriz de pruebas](../../Avatar/out/matriz-de-aceptacion.md).
- Comprobar los recursos y el arranque en pruebas antes de tocar producción. Si falla la aceptación, no promover. Si falla después de una promoción autorizada, restaurar la revisión anterior y repetir la comprobación de servicio. Manual del repositorio: [deploy/excalibur](../../deploy/excalibur/README.md).

Esta entrega es documentación de preparación; no ejecuta despliegues ni modifica servicios.
