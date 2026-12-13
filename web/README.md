# t42.pro · Tea for Two (Proyecto AlaWise)

> **t42 · Tea for Two**
> *«Hay tiempo para una taza de té antes de decidir.»*

**t42** es una mesa compartida donde personas y diferentes inteligencias artificiales pueden conversar, estudiar un asunto, contrastar sus razonamientos —incluso aprovechando el valor pedagógico del desacuerdo entre IAs— y concederse tiempo antes de tomar una decisión. En t42 pueden convivir mesas de estudio, gabinetes de consulta, laboratorios técnicos, debates filosóficos, cazas del tesoro y laberintos.

### La filosofía del té y las cinco gemas de AlaWise

| Gema | Durante la conversación |
| --- | --- |
| **Dogma** | Conocer las escuelas y los principios heredados. |
| **Ética** | Examinar las responsabilidades y consecuencias. |
| **Moral** | Contrastar las convicciones individuales. |
| **Libertad** | Preservar la independencia de criterio. |
| **AlaWise** | Integrar las cuatro anteriores con sabiduría y cautela. |

**LSDLaberinto** es una de las primeras aplicaciones de **t42** y plantea una paradoja deliberada: Cronista genera constantemente situaciones de urgencia que invitan a precipitarse, y el equipo aprende a administrar esa presión sin perder la capacidad de reflexionar.

---

## Arquitectura por subdominios bajo `t42.pro`

El dominio raíz **`t42.pro`** engloba varios proyectos hermanos que comparten la filosofía del té:

| Subdominio | Proyecto | Plataforma / Servidor |
| --- | --- | --- |
| **`labyrinth.t42.pro`** | **El Laberinto** · Tres sagas (caza iPXE, `/subroot`, Escritorio de Mateo) + Mesa Tea for Two (Cronistas vs. Angelitos) | **Excalibur** (`excalibur_web` · `127.0.10.1:3000`, 8+ años) |
| **`pxe.t42.pro`** | Vestíbulo de equipos de AUX | Excalibur · servicio Python independiente, disponible en el repositorio completo |
| **`go.t42.pro`** | **Plataforma de Go** (también en `go.1wise.es`) integrada bajo la filosofía del té | **Excalibur** (`127.0.9.1`, servicio independiente) |
| **`baremetal.t42.pro`** | **Cátedra Seniors Bare-Metal** · Arranque PXE real `/t42.ipxe` por HTTP plano + SSH `2222` | **VPS OVH Francia** (`ovh_baremetal`, 12+ años, próxima fase) |
| **`*.t42.pro`** | Nuevos gabinetes de consulta, mesas de estudio y laboratorios técnicos afines | Escalable por subdominios |

---

## Web y laboratorio de OVH

1. **Plataforma 1 · Excalibur (`excalibur_web` · `labyrinth.t42.pro`) — Versión Web Simplificada (Beta · 8+ años en Modo Novicio)**
   Despliegue inicial sobre **Excalibur** (`127.0.10.1:3000`, subdominio `labyrinth.t42.pro`). Todo el recorrido funciona en navegador sin instalar nada: caza del tesoro interactiva `t42.ipxe` con sus dos daemons en vivo (`aux-pasarela-d` y `cronista-espejo-d`), emulador de VM Alpine Virt (512 MB), terminal `ash` con aliases secuestrados en `/subroot`, Cuaderno de pruebas, Fase III en Fedora, Mesa Tea for Two (Cronistas vs. Angelitos) y Guía Logopédica y Técnico-Científica.
2. **Plataforma 2 · VPS OVH Francia (`ovh_baremetal` · `baremetal.t42.pro`) — Cátedra Bare-Metal (Próxima fase · 12+ años en Modo Senior)**
   Despliegue reservado para la futura VPS en **OVH Francia**: arranque de red real `t42.ipxe` por HTTP plano (`:80`, compatible con ROMs PXE BIOS/UEFI y QEMU/VirtualBox) y pasarela **SSH en puerto 2222** hacia un contenedor de laboratorio. El aislamiento por equipo está pendiente.

---

## Probar el módulo web

Desde el directorio con `package.json` (`web/` en Git, `labyrinth.t42.pro/` en el ZIP), usar Node.js 24 y npm.

```bash
npm ci
npm run lint
npm run build
HOST=127.0.10.1 APP_URL=http://127.0.10.1:3000 NODE_ENV=production npm start
```

Abrir [la web local](http://127.0.10.1:3000) y consultar [el diagnóstico](http://127.0.10.1:3000/api/health). Para editar con Vite, detener el proceso anterior y usar `HOST=127.0.10.1 APP_URL=http://127.0.10.1:3000 npm run dev`. Express atiende las API. La vista previa estática de Vite por sí sola carece de esos servicios.

## Dónde se edita cada parte

| Ruta | Contenido |
|---|---|
| `src/App.tsx` y `src/components/` | Pantallas, emulador, mesa, cuaderno y diagnóstico de la beta |
| `src/data/` | Expediente, relatos, gemas, catálogo, fases y generador de guiones iPXE |
| `src/engine/` | Sistema de archivos ficticio, intérprete de comandos y estructura de la obra |
| `server.ts` | Express, sesiones de la caza, fichas, adaptadores de IA y descargas |
| `src/server/projectZip.ts` y `export.json` | Fuentes autorizadas para el ZIP y selección de recursos compilados |
| `deploy/` | [Excalibur](deploy/excalibur/README.md), [laboratorio OVH](deploy/ovh-baremetal/README.md) y portada independiente de t42.pro |

## Configuración

Al arrancar, el servidor combina `config.json`, `catalog.json` y `config.local.json` en ese orden para los bloques definidos en `loadConfigFile`. Las variables de entorno admitidas prevalecen. La plantilla `config.json` se descarga públicamente. Los ajustes privados van fuera de Git.

- `HOST` y `PORT` fijan la escucha. Usar loopback en el anfitrión. En Docker, el mapeo del contenedor limita la exposición.
- `APP_URL` fija el origen público. `T42_IPXE_URL` permite configurarlo específicamente para los guiones iPXE de Express. Apuntar al mismo motor para conservar el expediente.
- `T42_PLATFORM_MODE` selecciona `excalibur_web` u `ovh_baremetal`. El indicador de modo no verifica la disponibilidad de una VM.
- La web y sus pruebas HTTP arrancan sin claves. Las respuestas en vivo requieren proveedores configurados en el servidor. `/api/ai/providers` indica la presencia de configuración, sin validar saldo, modelo ni conectividad. Antes de habilitar gasto, establecer control de acceso y cuotas. Evitar datos personales en las pruebas.

## Distribución

La exportación ZIP contiene el módulo web. Para desarrollar el vestíbulo Python o instalar el conjunto, clonar el [repositorio completo](https://github.com/1wise/labyrinth.t42.pro). Revisar [las pruebas de juego](BETA_TESTING.md) antes de publicar. La exportación se guarda en memoria al primer uso en producción. Reiniciar la web después de una actualización.
