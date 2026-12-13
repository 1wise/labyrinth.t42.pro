# t42d 0.1.0 · La pasarela

Prototipo local para integrar en el repositorio de LSDLaberinto. Un solo proceso lleva el vestíbulo y el primer acertijo. El daemon corre en el servidor. Cada acción del cliente solicita un menú nuevo. El equipo se actualiza al pulsar Actualizar, sin temporizador.

## Prueba local

Desde la raíz del repositorio con Python 3.10 o posterior y SQLite incluido

```sh
cd t42d
python3 -m unittest -v
python3 t42d.py --port 8042 --db t42.sqlite3
```

Desde otra terminal, consultar el primer menú con `curl http://127.0.0.1:8042/t42.ipxe`. La base de datos queda fuera de Git.

## Integración AUX

Publicar en el laboratorio mediante un proxy HTTPS accesible desde la VM. Conservar la ruta /t42.ipxe, GET y POST, sin caché ni registro de cuerpos. El servidor solo escucha en loopback. Sustituir t42.example por el host de pruebas. Añadir al menú padre la opción `item t42 t42 - La pasarela` y asociarla a esta etiqueta, adaptando la etiqueta de retorno al menú existente.

```ipxe
:t42
chain --autofree https://t42.example/t42.ipxe || goto menu
goto menu
```

Comprobar en la compilación de iPXE soporte de HTTPS, certificado de confianza, menú, read y PARAM_CMD. Documentación de [params](https://ipxe.org/cmd/params) y [chain](https://ipxe.org/cmd/chain).

## Contrato con Ei

GET /t42.ipxe entrega un guion iPXE. POST /t42.ipxe recibe application/x-www-form-urlencoded con sid, op y opcionalmente codigo. La respuesta es siempre un guion para solicitudes válidas. No existe aún API JSON para la interfaz web. Mantener una sola autoridad sobre las plazas y la fase al conectar ambas interfaces.

- duo o cuatro crea el grupo. unir recibe el código de ocho dígitos hexadecimales. El código invita al equipo, nunca acredita el premio.
- rol0 y rol1 agrupan Datos y Sistemas frente a Monitorización y Penetración en dúo. En cuarteto, rol0 a rol3 siguen ese mismo orden individual.
- listo confirma la plaza. iniciar requiere liderazgo y confirmación de todos los presentes. Se puede empezar en solitario. Las incorporaciones tardías eligen plaza, confirman y abren caso.
- cronista selecciona la preferencia común desde el puesto del líder. angel es individual. No hay llamadas a modelos. Las claves quedan fuera del protocolo.
- ver actualiza el equipo. salir libera la plaza y transfiere el liderazgo si procede. Volver a AUX conserva la sesión en t42_sid durante el mismo arranque. Tras reiniciar la VM se pierde esa variable. Una plaza abandonada sin salir puede quedar ocupada hasta que caduque el equipo tras seis horas de inactividad conjunta.

## Aceptación pendiente en VirtualBox

Arrancar dos VM con iPXE. Crear dúo en A, confirmar e iniciar. Volver a mirar y unir B con el código. Confirmar en B y escoger P22 para obtener la pista. Escoger B17 y actualizar A. Ambas deben ver la página recuperada. Volver a AUX y entrar de nuevo durante el mismo arranque para comprobar la recuperación del puesto.

La pista es un ejemplo de desarrollo con respuesta visible en el código. Falta definir la receta AUX, validar el arranque, emitir el premio y conectar la pasarela SSH. Antes de abrir el concurso hacen falta límites de tráfico, recuperación de plazas y un servicio HTTP preparado para producción.
