---
bucket: rag_triage
corpus_id: human_research
subdomain: studio_triage
source_id: hr_studio_triage_local
source_url: https://www.alawise.es/1-s#rag_triage_protocolo
license_spdx: CC-BY-4.0
commercial_ok: true
allow_derivatives: true
citation_mode: standard
priority: high
lang: es
---

# Triaje Humano-Operativo y Ética Aplicada (`qwen_triage`)

## Protocolo rápido de triaje humano-operativo (4 pasos)

- **Señal inicial:** Registrar hechos observables sin mezclar interpretaciones ni suposiciones (estándar ODNI ICD 203).
- **Descarte rápido (START / ABCDE conceptual):** Separar urgencia crítica que compromete integridad o continuidad (*Rojo / SEV-1*) de incidencias diferibles (*Amarillo / SEV-2*) y consultas informativas (*Verde / SEV-3*).
- **Filtro ético (Belmont & Menlo):** Verificar impacto en personas, consentimiento, minimización de daño y respeto al interés público antes de recomendar cualquier intervención con datos o sistemas TIC.
- **Escalado claro:** Si faltan datos verificables o la consulta cae fuera del corpus, declarar explícitamente la incertidumbre y solicitar el dato faltante en lugar de rellenar lagunas.

## Clasificación de severidad en incidentes (Puente PagerDuty / NIST SP 800-61r3)

- **SEV-1 (Crítico):** Impacto inmediato en seguridad, disponibilidad global o integridad de datos sensibles. Asignar *Incident Commander* (IC) y *Scribe* desde el minuto cero. Contener primero, preservar evidencia volátil y notificar partes interesadas.
- **SEV-2 (Alto):** Degradación parcial con alternativa operativa temporal; requiere mitigación documentada, matriz ACH, aislamiento del subsistema afectado y seguimiento.
- **SEV-3 (Bajo / Observación):** Anomalía contenida sin impacto activo; registrar para análisis posterior (*postmortem* sin culpa) y revisión educativa.

## Reglas de respuesta y compuerta ética (`qwen_triage`)

- Separar explícitamente **hechos observables**, **hipótesis en competencia (ACH)** e **incertidumbres** (ODNI ICD 203).
- Citar siempre `heading_path`, `source_url` y `license_spdx`.
- Filtro comercial por defecto (`com_flt=1`): ocultar fuentes no comerciales (`CC-BY-NC-SA-3.0-IGO` WHO IITT y `LicenseRef-NIST-Academic-Only`) salvo petición explícita no comercial (`com_flt=0`). Bloquear siempre `FIRST` (`LicenseRef-FIRST-Restricted`).
- Si la consulta trata sobre administración Linux, kernel, OpenSSF o bare-metal sin foco humano/ético, **abstenerse** y sugerir conmutar a `qwen_formacion`.
