# LSDLaberinto · labyrinth.t42.pro

Primera experiencia narrativa de este repositorio. La plataforma t42 reúne proyectos donde personas y distintas IA pueden tomarse tiempo para contrastar ideas antes de decidir.

| Dominio | Función | Directorio |
|---|---|---|
| t42.pro | Plataforma general | Independiente |
| go.t42.pro | Proyecto Go | Independiente |
| labyrinth.t42.pro | Aplicación web de LSDLaberinto | web/ |
| pxe.t42.pro | Vestíbulo y caza del tesoro por iPXE | t42d/ |

## Para Ei

1. Incorporar la exportación de AI Studio en [web/](web/README.md).
2. Mantener la entrada de AUX en `https://pxe.t42.pro/t42.ipxe`. La ruta `https://pxe.t42.pro/labyrinth.ipxe` da acceso al mismo prototipo.
3. Revisar el [contrato de integración](docs/integracion.md) antes de conectar la web con el estado de los equipos.

El [daemon](t42d/README.md) se prueba de forma independiente. Desde la raíz ejecutar `python3 -m unittest discover -s t42d -v`. Los dominios indican el destino previsto. Este repositorio no configura DNS ni despliega servicios.
