# Camelot · Puerta de AUX / iPXE
25 de diciembre de 2026 · 0.1.0 · OpenMinds / 1wise · https://www.alawise.es/1-s

**Estado:** complemento de integración, no un despliegue ejecutado. El manual de referencia es [CAMELOT(8)](https://github.com/1wise/labyrinth.t42.pro/blob/c28066f1093b747e11b7406fca3b43dac12b0846/deploy/camelot/CAMELOT.8.md). El repositorio documenta Camelot como bastión público nativo, con Labyrinth y Fox independientes, y Excalibur como taller de modelos conectado por WireGuard. Ambas aplicaciones conservan su modo IA-less.

## Qué incluye
- `camelot.ipxe`: menú opcional de encaminamiento hacia los nombres que documenta el repositorio. Modificar las dos variables de URL si los vhosts definitivos difieren. No hay arranque automático ni escritura de disco.
- `zorro.ipxe` y `gemma.ipxe`: las dos ediciones iPXE originales que ya están en el Site; no sustituyen el tablero web 0.7.4 ni exportan su telemetría completa.
- `SHA256SUMS`: sumas de los tres scripts.

## Preparar la integración
1. Confirmar DNS, HTTPS y que Camelot sirve el menú `/t42.ipxe` en el vhost de Labyrinth.
2. Verificar `/zorro.ipxe` y `/gemma.ipxe` en el vhost independiente de Fox. Tras clonar Fox, su directorio web es `web/public/zorro/`; no publicar la raíz Git. La plantilla de Camelot requiere adaptar su raíz o publicar esos estáticos en un directorio independiente.
3. Desde una máquina de administración autorizada, comprobar que las respuestas son el guion esperado (primera línea `#!ipxe`), no una redirección a HTML, un login ni un error. Validar el certificado, la compatibilidad TLS de la ROM y las sumas.
4. Incorporar `camelot.ipxe` al catálogo AUX como una entrada opcional, tras probarlo en una VM. Validar también la alternativa web y el regreso a AUX.
5. No modificar el arranque del host Camelot, la pasarela actual, ni los servicios de Excalibur al instalar este complemento. La VM de entrenamiento debe permanecer aislada; no abrir servicios de modelos o SSH de laboratorio a Internet.

## Repositorios
- Labyrinth: https://github.com/1wise/labyrinth.t42.pro/tree/edicion/excalibur-2.9.2/deploy/camelot
- Fox 0.7.4: https://github.com/1wise/fox.t42.pro/tree/edicion/fase1-cronometro
- AUX: https://aux.1-s.es/

La URL `https://pxe.t42.pro/t42.ipxe` figura también en la documentación de formación pero su relación actual con Camelot no se ha comprobado. Las rutas del menú son propuestas documentadas, no una prueba de disponibilidad del servidor. El script no contiene credenciales ni llama a servicios de IA.
