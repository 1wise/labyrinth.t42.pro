# Verificación y diagnóstico

## Pruebas repetibles

Desde la raíz, ejecutar `make install-web` una vez y después `make check`. Se necesitan Node.js 24, npm, Python con SQLite y GNU Make. Las pruebas HTTP se ejecutan en loopback sin consumir APIs de pago. Los procesos y bases de prueba se eliminan al finalizar.

| Comando | Qué comprueba |
|---|---|
| `python3 -m unittest discover -s t42d -v` | Siete pruebas de dúos, cuartetos, alias de entrada, aislamiento, reserva simultánea, validación del origen y separación de expedientes |
| `make web` | TypeScript y compilación de Vite con sus imágenes |
| `python3 -m unittest discover -s tests -v` | Cuatro pruebas sobre la web compilada y t42d. Salud y configuración, ZIP sin archivos privados de prueba, visitantes anónimos independientes y recorrido hasta la receta |
| `systemd-analyze verify deploy/excalibur/t42d.service web/deploy/excalibur/t42-lsdlaberinto.service` | Validación estática de las unidades. El arranque requiere una máquina con systemd y la instalación prevista |

El recorrido integrado abre servidores en dos puertos temporales. Crea un equipo, recupera B17 y sigue las URLs generadas hasta el catálogo. Comprueba una respuesta rechazada, una aceptada y la imposibilidad de reproducir esa aceptación en otra sesión sin el acuse. Lee la instrucción de arranque como texto. No descarga ni ejecuta el kernel.

## Pruebas manuales pendientes antes de publicar

- [ ] En una VM con iPXE, confirmar HTTPS, certificados, menú, `read` y `PARAM_CMD`. Entrar por AUX y crear un dúo. Reservar el sector I y empezar en solitario.
- [ ] En una segunda VM, introducir la invitación, elegir el sector II y confirmar. Comprobar que el líder ve la plaza ocupada después de actualizar.
- [ ] Volver a mirar el expediente. Contrastar 07:36, 07:39 y 07:42. Probar primero P22 y después B17. Comprobar que ambos llegan a la misma ficha.
- [ ] Cancelar antes del arranque y volver a AUX. Reabrir el vestíbulo sin reiniciar la VM y revisar la plaza. Al terminar, salir explícitamente de cada equipo.
- [ ] En una VM desechable, confirmar disponibilidad y procedencia de la receta Alpine de la beta, memoria necesaria y compatibilidad del firmware antes de autorizar el arranque.
- [ ] Completar [el recorrido de Ei](../web/BETA_TESTING.md) en el navegador. Revisar el informe local antes de compartirlo. Los proveedores en vivo se validan por separado con control de gasto.
- [ ] Comprobar en Excalibur permisos, unidades, certificados, proxy y SELinux. Verificar restauración de una copia de SQLite en laboratorio.

## Si vuelve el error de Excalibur

```bash
git rev-parse --show-toplevel
git status --short --branch
git log -1 --oneline
git ls-tree -r --name-only HEAD | grep -E '(^|/)(t42d.py|test_t42d.py|server.ts)$'
```

En esta integración deben aparecer `t42d/t42d.py`, `t42d/test_t42d.py` y `web/server.ts`. En `ca25f92` solo aparece `labyrinth.t42.pro/server.ts`. Desde una carpeta equivocada volver con `cd "$(git rev-parse --show-toplevel)"`. Si faltan las rutas del árbol de Git, seguir la [guía del servidor](../deploy/excalibur/README.md) para seleccionar la revisión correcta.

| Síntoma | Comprobación inicial |
|---|---|
| `Start directory is not importable: 't42d'` | Revisar directorio de trabajo y commit antes de cambiar Python |
| `ERESOLVE` | Revisar `web/package-lock.json` y usar `npm ci` en `web/` con Node 24 |
| La web devuelve HTML donde se espera una API | Revisar el proceso Express y la ruta. `vite preview` solo sirve los recursos del cliente |
| Falta la opción de pedir T-02 | Confirmar que el equipo ya resolvió B17, el participante está listo y `--web-origin` está activo |
| Código de equipo rechazado | Verificar ocho caracteres hexadecimales, capacidad y caducidad del grupo |
| La VM no puede continuar | Comprobar desde la red del invitado la resolución de ambos nombres y el soporte TLS. El loopback del invitado pertenece a la VM |
