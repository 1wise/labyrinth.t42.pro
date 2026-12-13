# Historial de integración

## En revisión · beta 2 de trabajo

- Se conserva el contenido web de `ca25f92` bajo `web/` con las fotos, relatos, fases, guía educativa, portal y kits de despliegue.
- Se recupera el vestíbulo de `38a3826` y se amplía a `t42d 0.2.0`. La tabla adicional `expedientes` se crea al arrancar y admite equipos anteriores. No requiere borrar SQLite.
- El equipo que reconoce B17 puede continuar con R17 y las recetas de Ei. La entrada anónima de Express genera identificadores distintos. Cancelar el menú principal devuelve el control al llamador y la receta pide confirmación antes de arrancar.
- Se unifica la instalación de la web con Node 24 y npm. Se corrige la incompatibilidad entre esbuild y Vite, se añade el archivo de bloqueo y se completa la imagen web con el módulo que genera el ZIP.
- La pantalla de descargas distingue la aplicación web del repositorio completo. Se limita la exportación a archivos revisados y recursos compilados.
- Se incorporan unidades systemd, configuración de nginx, comprobaciones de instalación y pruebas conjuntas. El perfil SSH experimental de OVH queda en loopback.

## Referencias anteriores

| Referencia | Contenido |
|---|---|
| `v1.0-beta.1` · `ca25f92` | Importación de Ei en `labyrinth.t42.pro/`. Esta versión carecía de `t42d/` en la raíz. |
| `t42d-v0.1.1` · `38a3826` | Alias `/labyrinth.ipxe` y dominios iniciales |
| `t42d-v0.1.0` · `c6d7ce2` | Primer vestíbulo con pruebas HTTP |
