# Git en bebe y coordinación con Ei

## Primera publicación de esta integración

Ejecutar desde la carpeta que contiene `labyrinth-t42-excalibur-r2.bundle`. El clon nuevo deja intactas las copias que ya estén en uso.

```bash
git clone --branch integration/labyrinth-t42d ./labyrinth-t42-excalibur-r2.bundle labyrinth-integrado
cd labyrinth-integrado
git remote set-url origin https://github.com/1wise/labyrinth.t42.pro.git
git fetch origin
git branch --show-current
git log --oneline --decorate -6
git diff --stat origin/main...HEAD
git merge-base --is-ancestor origin/main HEAD && echo "La rama contiene main"
```

Si la última comprobación no imprime el mensaje, revisar `git log --left-right --oneline origin/main...HEAD`. Si han entrado cambios en GitHub desde la exportación, incorporarlos a la rama de integración y volver a ejecutar las pruebas antes de publicar. El último commit de la base original era `ca25f92`.

Con una cuenta autorizada en 1wise, comprobar `gh auth status` y ejecutar `gh auth setup-git` si Git por HTTPS necesita la autenticación de gh. En el clon nuevo, después de revisar el diff, ejecutar lo siguiente.

```bash
make install-web && make check &&
git merge-base --is-ancestor origin/main HEAD &&
git push -u origin HEAD:refs/heads/integration/labyrinth-t42d
```

Abrir la revisión desde GitHub o con GitHub CLI.

```bash
gh pr create --repo 1wise/labyrinth.t42.pro \
  --base main --head integration/labyrinth-t42d --draft \
  --title "Integrar LSDLaberinto y el vestíbulo t42d" \
  --body "Recupera t42d, conserva la beta en web/ y conecta el expediente con T-02. Revisar docs/pruebas.md y deploy/excalibur/README.md."
```

La revisión debe conservar `web/package.json`, `web/server.ts`, `t42d/t42d.py`, `deploy/`, `tests/` y los manuales. Una vez validada, fusionar en GitHub. No hace falta recrear etiquetas históricas.

## Siguientes entregas de AI Studio

1. Partir de la rama que ya contenga la integración. Crear una rama con `git switch -c ei/descripcion-del-cambio`.
2. Descomprimir el material de Ei en una carpeta temporal fuera del clon. Localizar el nivel que contenga `package.json`. Una carpeta adicional llamada `labyrinth.t42.pro` dentro del ZIP es solo el envoltorio.
3. Comparar los directorios `src/` y los ficheros de servidor. Por ejemplo, `git diff --no-index web/server.ts /ruta/exportada/server.ts`. El resultado 1 indica diferencias. Incorporar los cambios seleccionados en `web/`, preservando el enlace de la ficha, las descargas y la configuración local.
4. Si cambian dependencias, ejecutar `npm --prefix web install` y revisar `web/package-lock.json`. La instalación repetible usa `npm ci`. Si se añaden o renombran fuentes públicas, revisar `web/export.json`. La lista debe contener rutas relativas al módulo web, nunca secretos, informes de jugadores ni bases de datos.
5. Ejecutar `make check`. Inspeccionar `git status --short` y preparar solo los ficheros pertinentes con `git add -p web` y `git add web/ruta-nueva` para archivos nuevos. Verificar `git diff --cached --stat` y `git diff --cached --check`.
6. Publicar la rama y solicitar revisión. Un ZIP de AI Studio se integra como una actualización del módulo. Ejecutar `git init` en el ZIP crea una historia independiente y puede dejar fuera el resto del proyecto.

Los cambios de María en `t42d/` siguen el mismo ciclo en una rama `maria/…`. Los cambios que crucen los dos módulos deben incluir una prueba en `tests/`. Para scripts nuevos, indicar fecha, versión y créditos de AlaWise, con comentarios técnicos en inglés.
