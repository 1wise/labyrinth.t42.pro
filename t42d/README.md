# t42d 0.2.0 · Vestíbulo de AUX

El servicio Python genera menús iPXE desde SQLite. Cada selección vuelve a consultar el estado. Así el equipo puede deliberar sin mantener una conexión abierta.

## Ejecución independiente

Desde la raíz del repositorio.

```bash
python3 -m unittest discover -s t42d -v
python3 t42d/t42d.py --port 8042 --db ./t42.sqlite3
```

El servidor escucha en `127.0.10.1`. Consultar `curl --noproxy 127.0.10.1 -fsS http://127.0.10.1:8042/t42.ipxe`. En modo independiente el ensayo termina al reconocer B17. Para continuar hacia Ei, añadir `--web-origin https://labyrinth.t42.pro` al arranque. Para pruebas locales se admite `--web-origin http://127.0.10.1:3000`. Usar solo el origen, sin ruta ni barra final.

## Desde AUX

Una vez validados DNS, certificados y soporte de HTTPS, menús, `read` y `PARAM_CMD`, añadir al menú padre `item t42 t42 - La Pasarela`. Adaptar la etiqueta de retorno `menu` al nombre que use AUX. El primer `chain` conserva al llamador.

```ipxe
:t42
chain --autofree https://pxe.t42.pro/t42.ipxe || goto menu
goto menu
```

Los guiones siguientes reemplazan la pantalla en curso. Las acciones se transmiten en el cuerpo de un POST de hasta 512 bytes. Consultar las referencias de [params](https://ipxe.org/cmd/params) y [chain](https://ipxe.org/cmd/chain).

## Reparto de tareas

| Sector | Dúo | Cuarteto |
|---|---|---|
| I | `rol0` · Datos y Sistemas | `rol0` · Datos, `rol1` · Sistemas |
| II | `rol1` · Monitorización y Penetración | `rol2` · Monitorización, `rol3` · Penetración |

Los perfiles son responsabilidades de juego. Cada participante ocupa una plaza. La transacción SQLite y la restricción única por equipo y plaza resuelven solicitudes simultáneas.

| Operación | Efecto |
|---|---|
| `duo`, `cuatro`, `unir` | Crear un grupo o usar la invitación de ocho caracteres hexadecimales |
| `rol0` a `rol3`, `listo` | Reservar una plaza y confirmar. Cambiar de plaza requiere confirmar de nuevo |
| `cronista`, `angel` | Preferencia común del líder e individual de cada jugador. Sin llamadas a IA |
| `iniciar` | El líder empieza con los presentes si todos han confirmado |
| `ver`, `caso` | Actualizar el equipo o abrir su expediente. Una incorporación tardía debe elegir plaza y confirmar |
| `mirar`, `p22`, `b17` | Reconstruir la secuencia de horas, pedir una pista o resolver el caso |
| `ficha` | Pasar a las recetas de Ei cuando el equipo ha recuperado B17 y existe un origen configurado |
| `salir` | Liberar la plaza. Si sale el líder, pasa al miembro más antiguo restante |

Volver a AUX mantiene la plaza. Para abandonar la partida elegir **Dejar equipo** antes de reiniciar la VM. Si el invitado desaparece sin salir, la plaza puede quedar ocupada mientras el resto del equipo mantenga actividad. Para revisar los plazos y los datos intercambiados consultar [arquitectura](../docs/arquitectura.md).
