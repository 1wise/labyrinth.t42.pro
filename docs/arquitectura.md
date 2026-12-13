# Arquitectura y contrato de La Pasarela

## Dos entradas a la misma historia

`t42.pro` reúne proyectos de estudio y juego. `go.t42.pro` y `go.1wise.es` comparten el servicio independiente de Go en `127.0.9.1`. Esta integración reserva `pxe.t42.pro` para los equipos y `labyrinth.t42.pro` para el juego y las recetas. El kit `baremetal.t42.pro` queda como propuesta independiente de Ei para un laboratorio futuro.

```mermaid
flowchart TD
  A["AUX · menú iPXE"] --> P["pxe.t42.pro · t42d"]
  P --> S[("SQLite · equipo y plazas")]
  P -->|B17 y solicitud de R17| E["labyrinth.t42.pro · Express"]
  B["Navegador"] --> E
  B --> J["React · cuaderno y subroot"]
  E --> R["Memoria · expediente y recetas"]
  E --> I["Proveedores de IA configurados"]
  R --> C["Elección de receta en iPXE"]
  C --> D["Volver a AUX"]
  C --> F["Arranque opcional en la VM"]
```

La línea entre los dos servicios representa una petición del cliente iPXE. Python devuelve una instrucción `chain`. El cliente la sigue y contacta con Express. No se comparte un disco ni se consulta la base de datos de un servicio desde el otro.

## Contrato HTTP

| Anfitrión | Método y ruta | Respuesta |
|---|---|---|
| pxe | GET `/t42.ipxe` o `/labyrinth.ipxe` | Guion con menú y estado personal para la sesión de arranque |
| pxe | POST a esas rutas | Formulario `sid`, `op` y, al unirse, `codigo`. Guion de la pantalla siguiente |
| labyrinth | GET `/t42.ipxe` o `/menu.ipxe` | Guion de investigación con `step`, `session` y, si procede, `receta` |
| labyrinth | GET `/api/health` y `/api/platform-config` | Salud del proceso y parámetros publicados |
| labyrinth | GET `/api/daemons/status?session=…` | Estado de un expediente en memoria |
| labyrinth | POST `/api/daemons/step` | JSON con `sessionId`, `step` y `receta` opcional. Devuelve estado y vista previa |
| labyrinth | GET `/api/ai/providers` | Configuración de los personajes |
| labyrinth | POST `/api/ai/tea-table`, `/api/ai/sabotage` y `/api/ai/confront` | Interacciones narrativas, sujetas a configuración de IA y consumo |
| labyrinth | GET `/api/download/config-template` y `/api/download/project-zip` | Plantilla pública y módulo web exportable |

`aux-pasarela-d` y `cronista-espejo-d` son funciones del mismo proceso Express. Solo hacen falta dos servicios systemd para la instalación conjunta. No hay API JSON de gestión de equipos en esta versión.

## Qué comparte cada equipo

1. El primer jugador crea dos o cuatro plazas y puede iniciar en solitario. La elección de sector y el estado de listo se guardan en SQLite.
2. Tras recuperar B17, un participante listo puede elegir `ficha`. Python crea una referencia aleatoria de 128 bits estable para el equipo. La guarda en `expedientes` con borrado en cascada.
3. El guion abre `https://labyrinth.t42.pro/t42.ipxe?step=acuse_r17&session=…`. Solo viaja el identificador narrativo. Se omiten el `sid` personal, la invitación, los proveedores y las claves.
4. Express registra R17 y emite la ficha T-02. Los siguientes guiones mantienen la misma referencia para elegir receta. La respuesta correcta ofrece volver a AUX o iniciar Alpine. Seleccionar volver conserva el menú padre si AUX llamó con `chain`.
5. El navegador mantiene su propia sesión. El traspaso no importa el cuaderno, los roles, las preferencias de IA ni las voces en el navegador.

## Persistencia y límites

| Estado | Vida útil | Recuperación |
|---|---|---|
| `t42_sid` del jugador | Ajuste de la instancia iPXE | Volver desde AUX durante el mismo arranque |
| Plazas, fases y referencia del equipo | SQLite, seis horas desde la última actividad de ese equipo en Python | Se conserva al reiniciar el proceso. Salir del último puesto elimina el grupo |
| Sesión sin equipo | Hasta quince minutos desde su creación | La limpieza ocurre con la petición siguiente |
| Expediente de Express | Memoria del proceso, con cupo y caducidad de `config.json` | Repetir `ficha` desde Python después de un reinicio |
| Progreso de React | Estado del cliente | Exportación e importación manual desde el panel de beta |

No hay sincronización continua. Actualizar el equipo requiere una acción. La actividad en Express no renueva el plazo de Python. Para esta beta se usa una sola instancia de cada servicio. Escalar Express exige compartir el estado o mantener afinidad de sesión.

## Antes de un concurso

El enlace es una transición de juego. La ruta web admite entrada directa y los códigos de resolución son reproducibles. Abrir un guion, obtener un sello o completar una receta no concede acceso SSH. Para un premio real faltan validación independiente, canje de un solo uso, recuperación de participantes, control de costes y aislamiento por equipo. El laboratorio de OVH contiene una única plantilla de contenedor. Mantenerlo separado de los servicios del concurso.
