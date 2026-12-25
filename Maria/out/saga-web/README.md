# La saga del Laberinto · edición web 1.2.1
25 de diciembre de 2026 · OpenMinds 1wise · https://www.alawise.es/1-s

Esta distribución contiene la portada, Fox Hounds, el libro, tablero, expediciones, Mama Office y el despacho 1.2. Es una distribución web estática, no una actualización del daemon iPXE, del servicio Node ni de Nginx. Contiene fuentes originales y casos ficticios; el informe exportado omite las direcciones internas de los servicios de IA.

## Prueba local
Descomprimir en una carpeta nueva. Con Python 3:
```sh
python3 -m http.server --bind 127.0.0.1 8080
```
Abrir http://127.0.0.1:8080/ en el navegador. El juego base no necesita cuenta o IA.

## Excalibur
Obtener el paquete o el árbol estático desde la rama editorial:
```sh
git fetch origin edicion/saga-web-1.2.1
git show FETCH_HEAD:Maria/out/releases/la-saga-web-1.2.1.zip > la-saga-web-1.2.1.zip
git show FETCH_HEAD:Maria/out/releases/SHA256SUMS > SHA256SUMS
sha256sum -c SHA256SUMS
mkdir -p ~/services/saga-web-1.2.1
unzip la-saga-web-1.2.1.zip -d ~/services/saga-web-1.2.1
```
El contenido se puede servir en un directorio de pruebas. Revisar las rutas, permisos y configuración de Nginx/SELinux antes de cambiar el sitio activo. No ejecutar un despliegue de servicios ni reemplazar el árbol de Labyrinth 2.9.2 con esta distribución estática.

## Fuentes y permisos
CCN-CERT permanece en modo consulta. No se incluyen boletines, claves ni datos reales de jugadores. El generador sin IA usa casos ficticios. Cada instalación gestiona sus propios permisos, adaptadores y servicios. No se concede una licencia nueva a materiales de terceros.
