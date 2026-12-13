# LSDLaberinto · t42

> Hay tiempo para una taza de té antes de decidir.

A las 07:39 un sistema acusó recibo de un pie de foto. La publicación apareció tres minutos después. ¿Qué recibió y qué llegó a leer Mateo? La primera pista abre dos recorridos. En el navegador se puede investigar el caso en solitario. Desde el menú de AUX se puede formar un equipo y decidir juntos qué receta arrancar.

Esta integración reúne la beta web de Ei (`v1.0-beta.1`) y el vestíbulo de María (base `t42d-v0.1.1`). Se conserva el historial anterior. La rama de revisión es `integration/labyrinth-t42d`. El estado es de laboratorio.

## Por dónde empezar

| Objetivo | Guía |
|---|---|
| Incorporar la entrega desde un bundle y publicar una rama | [Git en bebe](CONTRIBUTING.md) |
| Instalar ambos servicios sobre Fedora, systemd y nginx | [Excalibur](deploy/excalibur/README.md) |
| Probar la web y entender la historia | [Aplicación de Ei](web/README.md) · [recorrido de la beta](web/BETA_TESTING.md) |
| Crear dúos y cuartetos desde AUX | [Vestíbulo t42d](t42d/README.md) |
| Entender los datos y las responsabilidades de cada proceso | [Arquitectura](docs/arquitectura.md) |
| Comprobar una entrega o investigar un fallo | [Pruebas](docs/pruebas.md) · [cambios](CHANGELOG.md) |

## Primera prueba local

Desde la raíz, con Python 3.10 o superior con SQLite, Node.js 24, npm y GNU Make.

```bash
make install-web
make check
```

Para verificar solo Python basta con `python3 -m unittest discover -s t42d -v`. No se requieren cuentas de IA. Las pruebas usan datos temporales y servidores en loopback.

En una primera terminal, desde la raíz, iniciar la web ya compilada.

```bash
cd web
HOST=127.0.10.1 PORT=3000 APP_URL=http://127.0.10.1:3000 NODE_ENV=production npm start
```

En otra terminal, desde la raíz, iniciar el vestíbulo.

```bash
python3 t42d/t42d.py --db ./t42.sqlite3 --web-origin http://127.0.10.1:3000
```

Abrir [la web](http://127.0.10.1:3000). Para ver los guiones de arranque usar `curl --noproxy 127.0.10.1 -fsS http://127.0.10.1:8042/t42.ipxe` y `curl --noproxy 127.0.10.1 -fsS http://127.0.10.1:3000/t42.ipxe`. Son dos respuestas distintas. El primer servidor forma equipos y el segundo gestiona las recetas. Una VM necesita direcciones alcanzables desde el invitado. Los ejemplos en loopback sirven para comprobar el anfitrión.

## Qué contiene el repositorio

| Carpeta | Responsabilidad |
|---|---|
| `web/` | Aplicación de AI Studio con React, Vite, Express, recursos e instrucciones de Ei |
| `web/deploy/` | Kit autónomo de la web, portal de t42.pro y prototipo opcional de OVH |
| `t42d/` | Daemon Python y pruebas de plazas, equipos y continuidad |
| `deploy/excalibur/` | Instalación conjunta, unidad del vestíbulo y proxy de pxe.t42.pro |
| `tests/` | Pruebas HTTP entre los dos servicios reales |
| `docs/` | Contratos, alcance de las pruebas y diagnóstico |

## Qué queda fuera de esta beta

La entrega entre servicios comparte un expediente de la caza. La sesión del navegador, las conversaciones de IA y la partida completa en `/subroot` conservan sus propios estados. El premio, la autenticación del concurso y la asignación de máquinas por equipo están pendientes. Los sellos son elementos narrativos. El arranque en firmware, el uso real de proveedores y el despliegue público requieren validación específica.

La web se distribuye también como ZIP. Para conservar el historial, el vestíbulo y la documentación operativa, usar Git. Las futuras exportaciones de AI Studio se revisan dentro de `web/`.
