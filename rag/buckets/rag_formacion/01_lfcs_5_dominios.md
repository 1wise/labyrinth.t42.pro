---
bucket: rag_formacion
corpus_id: linux_foundation
subdomain: studio_formacion
source_id: lf_studio_formacion_local
source_url: https://www.alawise.es/1-s#lfcs_5_dominios
license_spdx: CC-BY-4.0
commercial_ok: true
allow_derivatives: true
citation_mode: standard
level: intermediate
lang: es
---

# Módulo LFCS · Mapa Oficial de los 5 Dominios Vigentes

## Taxonomía activa LFCS (LFCE retirada el 1 de mayo de 2022)

La certificación **LFCE** fue retirada el 1 de mayo de 2022. La referencia activa de administración Linux agnóstica de distribución es **LFCS**, estructurada en cinco dominios prácticos:

1. **Operations Deployment (25%):** Arranque, `systemd`, gestión de servicios, paquetes, procesos, planificación (`systemd.timer`/`cron`) y parámetros del kernel (`sysctl`).
2. **Networking (25%):** Configuración de interfaces (`ip`), enrutamiento, cortafuegos (`nftables`), resolución DNS, túneles seguros (WireGuard/SSH) y captura de tráfico (`tcpdump`).
3. **Storage (20%):** Particionado, LVM, sistemas de archivos (`ext4`/`xfs`/`btrfs`), montajes persistentes (`/etc/fstab`) y diagnóstico de E/S.
4. **Essential Commands (20%):** Flujo en terminal POSIX, redirecciones, expresiones regulares, archivado (`tar`), permisos y búsqueda (`find`, `grep`, `awk`).
5. **Users and Groups (10%):** Gestión de cuentas, privilegios mínimos (`sudo`), límites (`ulimit`/cgroups) y controles obligatorios (SELinux/AppArmor).

## Práctica guiada y verificación rápida en laboratorio

```bash
systemctl --failed
ip -br addr && ip route
lsblk -f
```

## Compuerta legal SPDX en formación Linux

- **PROHIBIDO** raspar o ingestar cursos cerrados de `training.linuxfoundation.org` (`LFS101`, `LFS207`, `LFS307`, exámenes LF) por licencia propietaria (`LicenseRef-LF-Education-Proprietary`).
- Usar únicamente documentación abierta auditada: Linux Kernel docs (`GPL-2.0-only`), OpenSSF (`CC-BY-4.0` / `Apache-2.0`), CNCF curricula/glossary (`CC-BY-4.0`), OpenTelemetry, eBPF y Prometheus.
