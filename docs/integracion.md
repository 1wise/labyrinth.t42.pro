# Integración con Ei · t42d 0.1.1

El proyecto web corresponde a labyrinth.t42.pro. El daemon se sirve desde pxe.t42.pro. El portal general y Go tienen ciclos de publicación independientes.

| Ruta en pxe.t42.pro | Estado |
|---|---|
| /t42.ipxe | GET y POST del vestíbulo |
| /labyrinth.ipxe | Alias del vestíbulo para la caza actual |
| /api/v1/teams | Propuesta pendiente |
| /api/v1/sessions | Propuesta pendiente |
| /api/v1/providers | Propuesta pendiente |

Los dos accesos iPXE utilizan las mismas sesiones y el mismo estado SQLite. El siguiente envío de cada menú vuelve a /t42.ipxe. La caza comienza al confirmar las plazas e iniciar el equipo. Al añadir una segunda experiencia habrá que separar la selección de juego del vestíbulo compartido.

La interfaz web aún no comparte sesiones con iPXE. Acordar el intercambio de sesión antes de integrar los clientes. El código de equipo solo sirve para incorporarse a una partida. Mantener las claves de modelos fuera del repositorio y del menú de arranque.

Las pruebas de laboratorio y el protocolo de formularios están en [t42d](../t42d/README.md).
