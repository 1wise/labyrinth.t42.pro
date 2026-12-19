import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Database,
  ExternalLink,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Terminal,
} from 'lucide-react';
import type { DualRagCitationPayload } from '../types/game';

interface ManifestSourceRow {
  id: string;
  subdomain: string;
  license_spdx: string;
  commercial_ok: boolean;
  allow_derivatives: boolean;
  citation_mode?: string;
  url?: string;
  urls?: string[];
  repo?: string;
  path?: string;
}

interface RagManifestResponse {
  ok?: boolean;
  version?: string;
  blocked_licenses?: string[];
  qwen_profiles?: {
    qwen_triage?: {
      corpus_id: string;
      top_k: number;
      temperature: number;
      top_p: number;
      top_k_sampling: number;
      presence_penalty: number;
      enable_thinking: boolean;
    };
    qwen_formacion?: {
      corpus_id: string;
      top_k: number;
      temperature: number;
      top_p: number;
      top_k_sampling: number;
      presence_penalty: number;
      enable_thinking: boolean;
    };
  };
  corpora?: {
    human_research?: { sources?: ManifestSourceRow[] };
    linux_foundation?: { sources?: ManifestSourceRow[] };
  };
}

const SAMPLE_QUERIES: Array<{
  label: string;
  mode: 'qwen_triage' | 'qwen_formacion';
  query: string;
  hint: string;
}> = [
  {
    label: 'Triaje · ACH y sesgos cognitivos',
    mode: 'qwen_triage',
    query: 'como aplicar ACH de Heuer y evitar sesgo de anclaje en triaje SEV-1',
    hint: 'Recupera protocolo ACH, ODNI ICD 203 y matriz de severidad',
  },
  {
    label: 'Formación · 5 dominios LFCS',
    mode: 'qwen_formacion',
    query: 'cuales son los 5 dominios vigentes de LFCS tras retirar LFCE',
    hint: 'Recupera mapa LFCS (25/25/20/20/10) y comandos de laboratorio',
  },
  {
    label: 'Prueba SPDX · Cita literal CC-BY-ND-4.0',
    mode: 'qwen_formacion',
    query: 'informes LF Research CC-BY-ND-4.0 verbatim cita literal',
    hint: 'Activa el bloque obligatorio verbatim_excerpt_only sin obra derivada',
  },
  {
    label: 'Prueba Aislamiento · Abstención cruzada',
    mode: 'qwen_triage',
    query: 'como configurar systemd nftables y kernel sysctl en Linux LFCS',
    hint: 'Demuestra abstención obligatoria al preguntar Linux dentro de qwen_triage',
  },
];

export function DualRagEducationalSection() {
  const [manifest, setManifest] = useState<RagManifestResponse | null>(null);
  const [ragMode, setRagMode] = useState<'qwen_triage' | 'qwen_formacion'>('qwen_triage');
  const [comFlt, setComFlt] = useState<0 | 1>(1);
  const [queryText, setQueryText] = useState('protocolo triaje Belmont Menlo SEV-1 y ACH');
  const [queryResult, setQueryResult] = useState<DualRagCitationPayload | null>(null);
  const [isQuerying, setIsQuerying] = useState(false);
  const [showCatalogTab, setShowCatalogTab] = useState<'human_research' | 'linux_foundation'>('human_research');

  useEffect(() => {
    let active = true;
    fetch('/api/rag/manifest')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: RagManifestResponse | null) => {
        if (active && data?.ok) {
          setManifest(data);
        }
      })
      .catch(() => {
        // Non-blocking educational metadata load
      });
    return () => {
      active = false;
    };
  }, []);

  const runLiveQuery = async (
    nextMode: 'qwen_triage' | 'qwen_formacion' = ragMode,
    nextQuery: string = queryText,
    nextComFlt: 0 | 1 = comFlt,
  ) => {
    const trimmed = nextQuery.trim();
    if (!trimmed) return;
    setIsQuerying(true);
    try {
      const qs = new URLSearchParams({
        rag_mod: nextMode,
        qry_txt: trimmed,
        com_flt: String(nextComFlt),
      });
      const res = await fetch(`/api/rag/query?${qs.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as DualRagCitationPayload;
        setQueryResult(data);
      }
    } catch {
      // Keep previous state cleanly
    } finally {
      setIsQuerying(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runLiveQuery(ragMode, queryText, comFlt);
  };

  const blockedLicenses = manifest?.blocked_licenses ?? [
    'All-Rights-Reserved',
    'LicenseRef-LF-Education-Proprietary',
    'LicenseRef-FIRST-Restricted',
  ];
  const catalogSources =
    showCatalogTab === 'human_research'
      ? manifest?.corpora?.human_research?.sources ?? []
      : manifest?.corpora?.linux_foundation?.sources ?? [];

  return (
    <section
      aria-labelledby="dual-rag-edu-title"
      className="space-y-6 rounded-2xl border border-[#454d40] bg-[#182017] p-6 sm:p-7"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#343c30] pb-4">
        <div className="max-w-3xl space-y-1.5">
          <p className="font-terminal text-xs text-[#e1be7a]">
            Arquitectura Dual-RAG · Directrices 1wise / AlaWise ({manifest?.version || '2026.12'}) · Compuerta Legal SPDX
          </p>
          <h2 id="dual-rag-edu-title" className="font-editorial text-2xl font-semibold text-[#f3eddc]">
            4. Directrices de Investigación Humana, Formación Linux y Ética RAG (Qwen3)
          </h2>
          <p className="text-sm leading-relaxed text-[#c6c8b6]">
            En <code className="text-[#f3eddc]">labyrinth.t42.pro</code>, Qwen no mezcla fuentes al azar: opera con{' '}
            <strong className="text-[#f3eddc]">dos corpus físicamente aislados</strong>, compuerta legal{' '}
            <strong className="text-[#a7dca4]">SPDX</strong>, perfiles de muestreo calibrados y{' '}
            <strong className="text-[#e1be7a]">abstención obligatoria</strong> cuando no existe evidencia verificable.
            Esta sección explica los principios para docentes, mentores y alumnado.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-terminal text-[11px]">
          <span className="rounded-md border border-[#e1be7a]/50 bg-[#252216] px-2.5 py-1 text-[#e1be7a]">
            qwen_triage · human_research
          </span>
          <span className="rounded-md border border-[#a7dca4]/50 bg-[#17261a] px-2.5 py-1 text-[#a7dca4]">
            qwen_formacion · linux_foundation
          </span>
        </div>
      </div>

      {/* 4 Pedagogical Pillar Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Card 1: Human Research & Triage */}
        <article className="rounded-xl border border-[#3a4236] bg-[#141914] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#e1be7a]">
              <Scale className="h-4 w-4 shrink-0" aria-hidden="true" />
              <h3 className="font-editorial text-lg font-semibold text-[#f3eddc]">
                A. Triaje e Investigación Humana (<code>qwen_triage</code>)
              </h3>
            </div>
            <span className="font-terminal text-[10px] text-[#c6c8b6]">T=0.7 · top_p=0.8 · think=false</span>
          </div>
          <p className="text-xs leading-relaxed text-[#c6c8b6]">
            Entrena el juicio crítico bajo presión y conecta directamente con la mecánica de{' '}
            <strong className="text-[#f3eddc]">La Pasarela (B17/R17/P22)</strong> y la reeducación de{' '}
            <code className="text-[#e1be7a]">miniyo.v2</code>:
          </p>
          <ul className="space-y-1.5 text-xs text-[#dfdfd0] list-disc pl-4">
            <li>
              <strong className="text-[#e1be7a]">Protocolo en 4 pasos:</strong> hechos observables sin suposiciones (
              <em>ODNI ICD 203</em>), descarte rápido (<em>START / ABCDE</em>), filtro ético (
              <em>Belmont &amp; Menlo</em>: consentimiento y minimización de daño) y escalado declarando incertidumbre.
            </li>
            <li>
              <strong className="text-[#e1be7a]">Matriz SEV-1 / SEV-2 / SEV-3 (PagerDuty &amp; NIST SP 800-61r3):</strong>{' '}
              SEV-1 (Rojo · 5 min · IC + Scribe · contener y preservar evidencia volátil), SEV-2 (Amarillo · 30 min ·
              matriz ACH), SEV-3 (Verde · 240 min · observación y postmortem sin culpa).
            </li>
            <li>
              <strong className="text-[#e1be7a]">ACH (Richards Heuer) y sesgos cognitivos:</strong> formular ≥3
              hipótesis excluyentes y buscar <em>refutar</em> en vez de confirmar; vigilar sesgo de anclaje,
              confirmación y carga cognitiva (<em>NASA-TLX / NIST SP 1270</em>).
            </li>
          </ul>
        </article>

        {/* Card 2: Linux Foundation & Bare-Metal Training */}
        <article className="rounded-xl border border-[#3a4236] bg-[#141914] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#a7dca4]">
              <Terminal className="h-4 w-4 shrink-0" aria-hidden="true" />
              <h3 className="font-editorial text-lg font-semibold text-[#f3eddc]">
                B. Formación Linux y Bare-Metal (<code>qwen_formacion</code>)
              </h3>
            </div>
            <span className="font-terminal text-[10px] text-[#c6c8b6]">T=0.6 · top_p=0.95 · think=true</span>
          </div>
          <p className="text-xs leading-relaxed text-[#c6c8b6]">
            Estructura cada respuesta técnica en{' '}
            <strong className="text-[#f3eddc]">Concepto clave → Práctica guiada (comandos exactos) → Verificación rápida</strong>:
          </p>
          <ul className="space-y-1.5 text-xs text-[#dfdfd0] list-disc pl-4">
            <li>
              <strong className="text-[#a7dca4]">LFCS vigente (5 dominios; LFCE retirada el 1 de mayo de 2022):</strong>{' '}
              Operations Deployment (25%), Networking (25%), Storage (20%), Essential Commands (20%) y Users &amp; Groups (10%).
            </li>
            <li>
              <strong className="text-[#a7dca4]">OpenSSF y cadena de suministro:</strong> MFA FIDO2/YubiKey, ventana de
              enfriamiento (<em>cooldown</em>) en dependencias, generación de SBOM (SPDX/CycloneDX) y verificación de
              firmas SHA-256 / Sigstore antes de montar ISOs o modelos GGUF.
            </li>
            <li>
              <strong className="text-[#a7dca4]">Bare-Metal iPXE offline:</strong> integración con{' '}
              <code className="text-[#f3eddc]">pxe.t42.pro/t42.ipxe</code> y servicios loopback{' '}
              <code className="text-[#f3eddc]">llama-server</code> (<code className="text-[#e1be7a]">:17005</code>{' '}
              Qwen3-Embedding-0.6B con <code>--pooling last</code> y <code className="text-[#e1be7a]">:17006</code>{' '}
              bge-reranker-v2-m3 con <code>--pooling rank</code>).
            </li>
          </ul>
        </article>

        {/* Card 3: SPDX Legal Gate & Verbatim-Only Rule */}
        <article className="rounded-xl border border-[#3a4236] bg-[#141914] p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#e1be7a]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h3 className="font-editorial text-lg font-semibold text-[#f3eddc]">
              C. Compuerta Legal SPDX, Filtro Comercial y Cita Literal
            </h3>
          </div>
          <ul className="space-y-1.5 text-xs text-[#dfdfd0] list-disc pl-4">
            <li>
              <strong className="text-[#ffa698]">Licencias bloqueadas en código:</strong>{' '}
              {blockedLicenses.map((lic, idx) => (
                <span key={lic}>
                  <code className="text-[#ffd2c9]">{lic}</code>
                  {idx < blockedLicenses.length - 1 ? ', ' : ''}
                </span>
              ))}
              . Queda prohibido raspar o ingestar cursos cerrados de{' '}
              <code className="text-[#f3eddc]">training.linuxfoundation.org</code> (LFS101/207/307) o material FIRST restringido.
            </li>
            <li>
              <strong className="text-[#e1be7a]">Filtro comercial por defecto (<code>com_flt=1</code>):</strong> oculta
              automáticamente fuentes no comerciales o académicas (<code>CC-BY-NC-SA-3.0-IGO</code> WHO IITT y{' '}
              <code>LicenseRef-NIST-Academic-Only</code>) salvo petición explícita educativa no comercial (<code>com_flt=0</code>).
            </li>
            <li>
              <strong className="text-[#a7dca4]">Modo estricto <code>verbatim_excerpt_only</code> (<code>CC-BY-ND-4.0</code>):</strong>{' '}
              los 7 informes de <em>Linux Foundation Research 2025–2026</em> no permiten obra derivada; la app fuerza
              renderizado como cita literal en <code>&lt;blockquote&gt;</code> con atribución exacta.
            </li>
          </ul>
        </article>

        {/* Card 4: Isolation, Abstention & Qwen3 Sampling Discipline */}
        <article className="rounded-xl border border-[#3a4236] bg-[#141914] p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#8ecae6]">
            <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h3 className="font-editorial text-lg font-semibold text-[#f3eddc]">
              D. Aislamiento Físico, Abstención y Muestreo Qwen3
            </h3>
          </div>
          <ul className="space-y-1.5 text-xs text-[#dfdfd0] list-disc pl-4">
            <li>
              <strong className="text-[#8ecae6]">Cero fugas entre dominios:</strong> <code>human_research</code> y{' '}
              <code>linux_foundation</code> viven en carpetas e índices separados. Si preguntas sobre <code>systemd</code>{' '}
              en <code>qwen_triage</code> (o sobre <em>Belmont/ACH</em> en <code>qwen_formacion</code>), el motor se{' '}
              <strong>abstiene explícitamente</strong> y sugiere conmutar de modo.
            </li>
            <li>
              <strong className="text-[#e1be7a]">Nunca <code>temperature: 0.0</code> en Qwen3:</strong> el muestreo
              codicioso en Qwen3 degrada la calidad y induce bucles repetitivos; el backend aplica mínimo <code>0.1</code>{' '}
              y perfiles calibrados (<code>0.7 / top_p 0.8</code> sin pensamiento en Triaje; <code>0.6 / top_p 0.95</code>{' '}
              con <code>enable_thinking: true</code> en Formación).
            </li>
            <li>
              <strong className="text-[#a7dca4]">Trazabilidad en cada respuesta:</strong> todo fragmento recuperado
              muestra <code>heading_path</code>, <code>source_url</code> y <code>license_spdx</code> para auditar de
              dónde sale cada afirmación.
            </li>
          </ul>
        </article>
      </div>

      {/* Interactive Live Dual-RAG Tester (/api/rag/query) */}
      <div className="rounded-xl border border-[#454d40] bg-[#141914] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2b3329] pb-3">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[#e1be7a]" aria-hidden="true" />
            <h3 className="font-editorial text-lg font-semibold text-[#f3eddc]">
              Laboratorio interactivo Dual-RAG en vivo (<code>/api/rag/query</code>)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-[#454d40] bg-[#1c231b] p-0.5">
              <button
                type="button"
                onClick={() => setRagMode('qwen_triage')}
                className={`rounded-md px-2.5 py-1 font-terminal text-[11px] font-medium transition-colors ${
                  ragMode === 'qwen_triage' ? 'bg-[#e1be7a] text-[#141914]' : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                }`}
              >
                Qwen Triaje (Human Research)
              </button>
              <button
                type="button"
                onClick={() => setRagMode('qwen_formacion')}
                className={`rounded-md px-2.5 py-1 font-terminal text-[11px] font-medium transition-colors ${
                  ragMode === 'qwen_formacion' ? 'bg-[#a7dca4] text-[#141914]' : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                }`}
              >
                Qwen Formación (Linux Foundation)
              </button>
            </div>

            <button
              type="button"
              onClick={() => setComFlt((prev) => (prev === 1 ? 0 : 1))}
              title="com_flt=1 oculta fuentes no comerciales/académicas; com_flt=0 las permite en uso educativo no comercial"
              className={`rounded-md border px-2.5 py-1 font-terminal text-[11px] transition-colors ${
                comFlt === 1
                  ? 'border-[#a7dca4]/55 bg-[#17261a] text-[#a7dca4]'
                  : 'border-[#e1be7a]/55 bg-[#252216] text-[#e1be7a]'
              }`}
            >
              com_flt={comFlt} ({comFlt === 1 ? 'Comercial OK' : 'Incl. NC/Acad.'})
            </button>
          </div>
        </div>

        {/* Preset test chips */}
        <div className="flex flex-wrap gap-2">
          {SAMPLE_QUERIES.map((sample) => (
            <button
              key={sample.label}
              type="button"
              title={sample.hint}
              onClick={() => {
                setRagMode(sample.mode);
                setQueryText(sample.query);
                void runLiveQuery(sample.mode, sample.query, comFlt);
              }}
              className="rounded-md border border-[#3a4336] bg-[#1c231b] px-2.5 py-1 font-terminal text-[11px] text-[#dfdfd0] transition-colors hover:border-[#e1be7a] hover:text-[#e1be7a]"
            >
              {sample.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Consulta el corpus aislado (ej.: ACH sesgo anclaje, LFCS networking, OpenSSF SBOM...)"
            aria-label="Consulta de prueba para el laboratorio Dual-RAG"
            className="min-w-[240px] flex-1 rounded-lg border border-[#454d40] bg-[#1c231b] px-3 py-2 text-xs text-[#f3eddc] placeholder:text-[#8c9180] focus:border-[#e1be7a] focus:outline-none"
          />
          <button
            type="submit"
            disabled={isQuerying || !queryText.trim()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#e1be7a] px-4 py-1.5 font-terminal text-xs font-semibold text-[#141914] transition-colors hover:bg-[#edd096] disabled:opacity-50"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            {isQuerying ? 'Consultando...' : 'Probar consulta'}
          </button>
        </form>

        {/* Live Query Result */}
        {queryResult && (
          <div className="space-y-3 border-t border-[#2b3329] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[11px] text-[#c6c8b6]">
              <span>
                Modo: <strong className="text-[#e1be7a]">{queryResult.rag_mod}</strong> · Corpus:{' '}
                <strong className="text-[#f3eddc]">{queryResult.rag_crp}</strong> · com_flt={queryResult.com_flt}
              </span>
              {queryResult.sampling && (
                <span>
                  Qwen3: T={queryResult.sampling.temperature} · top_p={queryResult.sampling.top_p} · thinking=
                  {String(queryResult.sampling.enable_thinking)}
                </span>
              )}
            </div>

            {queryResult.shouldAbstain ? (
              <div className="rounded-lg border border-[#e1be7a]/55 bg-[#252014] p-3.5 space-y-2 text-xs">
                <div className="flex items-start gap-2 text-[#e1be7a]">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <p className="leading-relaxed">
                    <strong>Abstención obligatoria activada:</strong> {queryResult.abstentionReason}
                  </p>
                </div>
                {queryResult.suggestedSwitchMode && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = queryResult.suggestedSwitchMode!;
                      setRagMode(target);
                      void runLiveQuery(target, queryText, comFlt);
                    }}
                    className="rounded-md bg-[#a7dca4] px-3 py-1 font-terminal text-[11px] font-semibold text-[#141914] hover:bg-[#bce8b9]"
                  >
                    Conmutar a {queryResult.suggestedSwitchMode} y repetir consulta
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {queryResult.chunks.map((chunk) => (
                  <div
                    key={chunk.id}
                    className="rounded-lg border border-[#343c30] bg-[#192018] p-3.5 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[11px]">
                      <span className="font-semibold text-[#f3eddc]">{chunk.heading_path}</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-[#253123] px-2 py-0.5 text-[#a7dca4]">{chunk.license_spdx}</span>
                        {chunk.verbatim_required && (
                          <span className="rounded bg-[#342614] px-2 py-0.5 text-[#e1be7a]">
                            verbatim_excerpt_only
                          </span>
                        )}
                      </div>
                    </div>

                    {chunk.verbatim_required ? (
                      <blockquote className="border-l-2 border-[#e1be7a] bg-[#141914] pl-3 py-2 text-xs italic leading-relaxed text-[#f3eddc]">
                        {chunk.text}
                      </blockquote>
                    ) : (
                      <p className="leading-relaxed text-[#dfdfd0] whitespace-pre-line">{chunk.text}</p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[10px] text-[#9fa392]">
                      <span>
                        Subdominio: {chunk.subdomain} · Archivo: {chunk.source_file}
                      </span>
                      {chunk.source_url && (
                        <a
                          href={chunk.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#8ecae6] hover:underline"
                        >
                          {chunk.source_url.replace(/^https?:\/\//, '').slice(0, 56)}
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Audited SPDX Catalog Table */}
      {manifest && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#a7dca4]" aria-hidden="true" />
              <h3 className="font-editorial text-lg font-semibold text-[#f3eddc]">
                Catálogo auditado de fuentes primarias (Manifiesto SPDX {manifest.version})
              </h3>
            </div>
            <div className="inline-flex rounded-lg border border-[#454d40] bg-[#141914] p-0.5 font-terminal text-[11px]">
              <button
                type="button"
                onClick={() => setShowCatalogTab('human_research')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  showCatalogTab === 'human_research'
                    ? 'bg-[#e1be7a] text-[#141914] font-semibold'
                    : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                }`}
              >
                human_research ({manifest.corpora?.human_research?.sources?.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setShowCatalogTab('linux_foundation')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  showCatalogTab === 'linux_foundation'
                    ? 'bg-[#a7dca4] text-[#141914] font-semibold'
                    : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                }`}
              >
                linux_foundation ({manifest.corpora?.linux_foundation?.sources?.length || 0})
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#343c30] bg-[#141914]">
            <table className="w-full text-left font-terminal text-[11px]">
              <thead className="border-b border-[#2b3329] bg-[#1c231b] text-[#e1be7a]">
                <tr>
                  <th className="px-3 py-2">ID</th>
                  <th className="px-3 py-2">Subdominio</th>
                  <th className="px-3 py-2">Licencia SPDX</th>
                  <th className="px-3 py-2">Comercial</th>
                  <th className="px-3 py-2">Modo Cita</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#252c23] text-[#dfdfd0]">
                {catalogSources.map((src) => (
                  <tr key={src.id} className="hover:bg-[#192018]">
                    <td className="px-3 py-2 font-semibold text-[#f3eddc]">{src.id}</td>
                    <td className="px-3 py-2 text-[#c6c8b6]">{src.subdomain}</td>
                    <td className="px-3 py-2 text-[#a7dca4]">{src.license_spdx}</td>
                    <td className="px-3 py-2">
                      {src.commercial_ok ? (
                        <span className="inline-flex items-center gap-1 text-[#a7dca4]">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Sí
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#ffa698]">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          No (com_flt=0)
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-[#e1be7a]">{src.citation_mode || 'standard'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
