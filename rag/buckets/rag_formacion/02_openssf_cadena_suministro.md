---
bucket: rag_formacion
corpus_id: linux_foundation
subdomain: openssf_sec
source_id: lf_openssf_best_practices
source_url: https://github.com/ossf/wg-best-practices-os-developers
license_spdx: CC-BY-4.0
commercial_ok: true
allow_derivatives: true
citation_mode: standard
level: intermediate
lang: es
---

# Módulo OpenSSF · Endurecimiento Práctico y Cadena de Suministro

## Concepto clave (OpenSSF Best Practices y OSPS Baseline)

Siguiendo las guías abiertas de **OpenSSF** (`CC-BY-4.0`) y el **OSPS Security Baseline** (`Apache-2.0`), la defensa empieza en el repositorio y el compilador antes del despliegue en producción:

- Activar autenticación multifactor (FIDO2/YubiKey) en repositorios y acceso SSH.
- Aplicar ventana de enfriamiento (*cooldown*) antes de adoptar versiones recién publicadas de dependencias de terceros.
- Generar SBOM (SPDX / CycloneDX) y verificar firmas de artefactos (Sigstore / SHA-256).
- Mantener la compuerta de licencias SPDX automatizada en CI para evitar incorporar código propietario o derivados prohibidos (`CC-BY-ND-4.0`).

## Práctica guiada y verificación rápida

1. Verificar firmas SHA-256 de cualquier ISO o modelo GGUF antes de montarlo en Excalibur o producción.
2. Comprobar que toda fuente recuperada por el RAG declara `license_spdx` válido y respeta `allow_derivatives` y `commercial_ok`.
3. Mantener el aislamiento físico entre `linux_foundation` (`qwen_formacion`) y `human_research` (`qwen_triage`) con cero fugas entre dominios.
