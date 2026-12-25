import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Compass,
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

interface CoreBookRow {
  id: string;
  title: string;
  subdomain: string;
  lang: string;
  url: string;
  verified_url: boolean;
  theme: string;
}

interface RagManifestResponse {
  ok?: boolean;
  version?: string;
  blocked_licenses?: string[];
  corpora?: {
    human_research?: { sources?: ManifestSourceRow[] };
    linux_foundation?: { sources?: ManifestSourceRow[] };
    core?: { sources?: ManifestSourceRow[]; catalog_books?: CoreBookRow[] };
  };
}

type TesterMode = 'qwen_triage' | 'qwen_formacion' | 'core_alawise';

const SAMPLE_QUERIES: Array<{
  label: string;
  mode: TesterMode;
  incCor?: 0 | 1;
  query: string;
  hint: string;
}> = [
  {
    label: 'Triaje · ACH y sesgos',
    mode: 'qwen_triage',
    incCor: 0,
    query: 'como aplicar ACH de Heuer y evitar sesgo de anclaje en triaje SEV-1',
    hint: 'Recupera protocolo ACH, ODNI ICD 203 y matriz de severidad',
  },
  {
    label: 'Formación · 5 dominios LFCS',
    mode: 'qwen_formacion',
    incCor: 0,
    query: 'cuales son los 5 dominios vigentes de LFCS tras retirar LFCE',
    hint: 'Recupera mapa LFCS (25/25/20/20/10) y comandos de laboratorio',
  },
  {
    label: 'Core Alawise · Tao of Programming',
    mode: 'core_alawise',
    incCor: 0,
    query: 'Que es la Ley del Menor Asombro segun The Tao of Programming en alawise.es',
    hint: 'Recupera core_alawise con atribución alawise.es/1-s y CC-BY-NC-SA-4.0',
  },
  {
    label: 'Formación + Contraste AlaWise (inc_cor=1)',
    mode: 'qwen_formacion',
    incCor: 1,
    query: 'OpenSSF cadena de suministro arquitectura ligera y cautela',
    hint: 'Devuelve chunks de linux_foundation + hasta 2 core_chunks separados desde core.db',
  },
  {
    label: 'SPDX · Cita literal CC-BY-ND-4.0',
    mode: 'qwen_formacion',
    incCor: 0,
    query: 'informes LF Research CC-BY-ND-4.0 verbatim cita literal',
    hint: 'Activa el bloque obligatorio verbatim_excerpt_only sin obra derivada',
  },
  {
    label: 'Aislamiento 3 bandas · Abstención',
    mode: 'core_alawise',
    incCor: 0,
    query: 'What is the exact systemd unit syntax for PrivateTmp in Fedora 45',
    hint: 'Demuestra abstención obligatoria al preguntar Linux dentro de core_alawise',
  },
];

export function DualRagEducationalSection() {
  const [manifest, setManifest] = useState<RagManifestResponse | null>(null);
  const [ragMode, setRagMode] = useState<TesterMode>('core_alawise');
  const [comFlt, setComFlt] = useState<0 | 1>(1);
  const [incCor, setIncCor] = useState<0 | 1>(0);
  const [queryText, setQueryText] = useState('¿Cuáles son los cinco ejes dialécticos de AlaWise y qué significa cautela?');
  const [queryResult, setQueryResult] = useState<DualRagCitationPayload | null>(null);
  const [isQuerying, setIsQuerying] = useState(false);
  const [showCatalogTab, setShowCatalogTab] = useState<'human_research' | 'linux_foundation' | 'core'>('core');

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
    nextMode: TesterMode = ragMode,
    nextQuery: string = queryText,
    nextComFlt: 0 | 1 = comFlt,
    nextIncCor: 0 | 1 = incCor,
  ) => {
    const trimmed = nextQuery.trim();
    if (!trimmed) return;
    setIsQuerying(true);
    try {
      const qs = new URLSearchParams({
        rag_mod: nextMode,
        qry_txt: trimmed,
        com_flt: String(nextComFlt),
        inc_cor: String(nextMode === 'core_alawise' ? 0 : nextIncCor),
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
    void runLiveQuery(ragMode, queryText, comFlt, incCor);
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
  const coreBooks = manifest?.corpora?.core?.catalog_books ?? [];

  return (
    <section
      aria-labelledby="dual-rag-edu-title"
      className="space-y-6 rounded-2xl border border-[#454d40] bg-[#182017] p-6 sm:p-7"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#343c30] pb-4">
        <div className="max-w-3xl space-y-1.5">
          <p className="font-terminal text-xs text-[#e1be7a]">
            Arquitectura 3-RAG · Directrices 1wise / AlaWise ({manifest?.version || '2026.12.1'}) · Compuerta Legal SPDX
          </p>
          <h2 id="dual-rag-edu-title" className="font-editorial text-2xl font-semibold text-[#f3eddc]">
            4. Directrices de Triaje Humano, Formación Linux y Biblioteca Core Alawise (Mariane · Gemma 3 12B)
          </h2>
          <p className="text-sm leading-relaxed text-[#c6c8b6]">
            En <code className="text-[#f3eddc]">labyrinth.t42.pro</code>, Mariane (Gemma 3 12B en{' '}
            <code className="text-[#f3eddc]">:17001</code>) opera con{' '}
            <strong className="text-[#f3eddc]">tres corpus físicamente aislados</strong> (<code>human_research</code>,{' '}
            <code>linux_foundation</code> y <code>core</code>), compuerta legal{' '}
            <strong className="text-[#a7dca4]">SPDX</strong>, perfiles de muestreo calibrados,{' '}
            <strong className="text-[#8ecae6]">contraste transversal opcional (<code>inc_cor=1</code>)</strong> sin
            mezclar bases de datos y <strong className="text-[#e1be7a]">abstención obligatoria</strong> ante consultas
            cruzadas o sin evidencia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-terminal text-[11px]">
          <span className="rounded-md border border-[#e1be7a]/50 bg-[#252216] px-2.5 py-1 text-[#e1be7a]">
            mariane_triage · human_research
          </span>
          <span className="rounded-md border border-[#a7dca4]/50 bg-[#17261a] px-2.5 py-1 text-[#a7dca4]">
            mariane_formacion · linux_foundation
          </span>
          <span className="rounded-md border border-[#8ecae6]/50 bg-[#15222b] px-2.5 py-1 text-[#8ecae6]">
            core_alawise · core (29 obras)
          </span>
        </div>
      </div>

      {/* Pedagogical Pillar Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Card 1: Human Research & Triage */}
        <article className="rounded-xl border border-[#3a4236] bg-[#141914] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#e1be7a]">
              <Scale className="h-4 w-4 shrink-0" aria-hidden="true" />
              <h3 className="font-editorial text-lg font-semibold text-[#f3eddc]">
                A. Triaje e Investigación Humana (<code>mariane_triage</code>)
              </h3>
            </div>
            <span className="font-terminal text-[10px] text-[#c6c8b6]">T=0.7 · top_p=0.8 · think=false</span>
          </div>
          <p className="text-xs leading-relaxed text-[#c6c8b6]">
            Entrena el juicio crítico bajo presión y conecta con{' '}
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
              SEV-1 (Rojo · 5 min · contener y preservar evidencia), SEV-2 (Amarillo · 30 min · ACH), SEV-3 (Verde ·
              240 min · postmortem sin culpa).
            </li>
            <li>
              <strong className="text-[#e1be7a]">ACH (Richards Heuer) y sesgos cognitivos:</strong> formular ≥3
              hipótesis excluyentes y buscar <em>refutar</em>; vigilar anclaje, confirmación y fatiga (<em>NASA-TLX</em>).
            </li>
          </ul>
        </article>

        {/* Card 2: Linux Foundation & Bare-Metal Training */}
        <article className="rounded-xl border border-[#3a4236] bg-[#141914] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#a7dca4]">
              <Terminal className="h-4 w-4 shrink-0" aria-hidden="true" />
              <h3 className="font-editorial text-lg font-semibold text-[#f3eddc]">
                B. Formación Linux y Bare-Metal (<code>mariane_formacion</code>)
              </h3>
            </div>
            <span className="font-terminal text-[10px] text-[#c6c8b6]">T=0.6 · top_p=0.95 · think=true</span>
          </div>
          <p className="text-xs leading-relaxed text-[#c6c8b6]">
            Estructura cada práctica técnica en{' '}
            <strong className="text-[#f3eddc]">Concepto clave → Práctica guiada → Verificación rápida</strong>:
          </p>
          <ul className="space-y-1.5 text-xs text-[#dfdfd0] list-disc pl-4">
            <li>
              <strong className="text-[#a7dca4]">LFCS vigente (5 dominios; LFCE retirada el 1 de mayo de 2022):</strong>{' '}
              Operations Deployment (25%), Networking (25%), Storage (20%), Essential Commands (20%) y Users &amp; Groups (10%).
            </li>
            <li>
              <strong className="text-[#a7dca4]">OpenSSF y cadena de suministro:</strong> MFA FIDO2, enfriamiento (
              <em>cooldown</em>) en dependencias, SBOM (SPDX/CycloneDX) y firmas SHA-256 / Sigstore.
            </li>
            <li>
              <strong className="text-[#a7dca4]">Bare-Metal iPXE offline:</strong>{' '}
              <code className="text-[#f3eddc]">pxe.t42.pro/t42.ipxe</code> y tríada loopback en Excalibur:{' '}
              <code className="text-[#e1be7a]">:17001</code> Gemma 3 12B (Mariane),{' '}
              <code className="text-[#e1be7a]">:17003</code> DeepSeek R1 7B (Miniyo.v2) y{' '}
              <code className="text-[#e1be7a]">:17005</code> GPT-OSS 20B (Puck).
            </li>
          </ul>
        </article>

        {/* Card 3: Core Alawise Library */}
        <article className="rounded-xl border border-[#2f4554] bg-[#131d24] p-5 space-y-3 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#8ecae6]">
              <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
              <h3 className="font-editorial text-lg font-semibold text-[#f3eddc]">
                C. Núcleo Dialéctico <code>core</code> — Biblioteca Clásica <code>alawise.es</code> (<code>core_alawise</code>)
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-terminal text-[10px]">
              <span className="rounded bg-[#1d313d] px-2 py-0.5 text-[#8ecae6]">CC-BY-NC-SA-4.0</span>
              <span className="text-[#c6c8b6]">T=0.65 · top_p=0.90 · think=true · RRF 1.15/0.85</span>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-[#d3e2ea]">
            Núcleo filosófico, literario y estratégico de <strong className="text-[#f3eddc]">Alawise: Otra forma de decir cautela</strong>{' '}
            (<em>OpenMinds Reasoning Core</em>, CopyLeft 2011 ·{' '}
            <a
              href="https://www.alawise.es/1-s"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#8ecae6] underline underline-offset-2"
            >
              https://www.alawise.es/1-s
            </a>
            ), con <strong className="text-[#f3eddc]">29 obras multilingües</strong> (ES, EN, IT, FR, LA, FI) en su propio
            índice aislado <code>core.db</code>:
          </p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs text-[#dfdfd0]">
            <div className="rounded-lg border border-[#283c49] bg-[#10181e] p-3 space-y-1">
              <p className="font-terminal text-[11px] font-semibold text-[#8ecae6]">Los 5 ejes de AlaWise</p>
              <p className="leading-relaxed">
                <strong>Dogma</strong> (refutación), <strong>Ética</strong> (responsabilidad),{' '}
                <strong>Moralidad</strong> (consecuencias reales), <strong>Libertad</strong> (autonomía sin cajas negras)
                y <strong>AlaWise / Cautela</strong> (equilibrio y humildad).
              </p>
            </div>
            <div className="rounded-lg border border-[#283c49] bg-[#10181e] p-3 space-y-1">
              <p className="font-terminal text-[11px] font-semibold text-[#8ecae6]">Estrategia y Tao de Sistemas</p>
              <p className="leading-relaxed">
                <em>Sun Tzu</em>, <em>Maquiavelo</em>, <em>Hammurabi</em>, <em>Tao Te Ching</em> (ES/EN),{' '}
                <em>The Tao of Programming</em> (<strong>Ley del Menor Asombro</strong> y arquitectura ligera) y{' '}
                <em>The Masters of Destiny / I Ching</em>.
              </p>
            </div>
            <div className="rounded-lg border border-[#283c49] bg-[#10181e] p-3 space-y-1">
              <p className="font-terminal text-[11px] font-semibold text-[#8ecae6]">Modo aislado + Contraste inc_cor=1</p>
              <p className="leading-relaxed">
                Funciona aislado (<code>rag_crp=core</code>) o como capa transversal opcional (<code>inc_cor=1</code>) en
                Triaje y Formación adjuntando hasta 2 <code>core_chunks</code> separados sin fusionar archivos{' '}
                <code>.db</code>.
              </p>
            </div>
          </div>
        </article>

        {/* Card 4: SPDX Legal Gate & Verbatim-Only Rule */}
        <article className="rounded-xl border border-[#3a4236] bg-[#141914] p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#e1be7a]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h3 className="font-editorial text-lg font-semibold text-[#f3eddc]">
              D. Compuerta Legal SPDX, Filtro Comercial y Cita Literal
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
              . Prohibido raspar cursos cerrados de <code className="text-[#f3eddc]">training.linuxfoundation.org</code>.
            </li>
            <li>
              <strong className="text-[#e1be7a]">Filtro comercial por defecto (<code>com_flt=1</code>):</strong> oculta
              fuentes no comerciales externas (<code>CC-BY-NC-SA-3.0-IGO</code> WHO IITT y{' '}
              <code>LicenseRef-NIST-Academic-Only</code>) salvo solicitud expresa (<code>com_flt=0</code>); el fondo
              propio de <code>alawise.es</code> (<code>owner_1wise: true</code>) conserva siempre su atribución{' '}
              <code>CC-BY-NC-SA-4.0</code>.
            </li>
            <li>
              <strong className="text-[#a7dca4]">Modo estricto <code>verbatim_excerpt_only</code> (<code>CC-BY-ND-4.0</code>):</strong>{' '}
              los 7 informes de <em>Linux Foundation Research 2025–2026</em> se reproducen literalmente en{' '}
              <code>&lt;blockquote&gt;</code> sin reescritura derivada.
            </li>
          </ul>
        </article>

        {/* Card 5: 3-Way Isolation & Mariane Sampling Discipline */}
        <article className="rounded-xl border border-[#3a4236] bg-[#141914] p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#8ecae6]">
            <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h3 className="font-editorial text-lg font-semibold text-[#f3eddc]">
              E. Aislamiento a 3 Bandas, Abstención y Muestreo Mariane
            </h3>
          </div>
          <ul className="space-y-1.5 text-xs text-[#dfdfd0] list-disc pl-4">
            <li>
              <strong className="text-[#8ecae6]">Cero fugas entre los 3 dominios:</strong> <code>human_research</code>,{' '}
              <code>linux_foundation</code> y <code>core</code> validan 6 sondas adversarias de aislamiento (
              <code>isolation_adversarial.jsonl</code>) y se abstienen explícitamente sugiriendo conmutar de modo.
            </li>
            <li>
              <strong className="text-[#e1be7a]">Nunca <code>temperature: 0.0</code> en Mariane (Gemma 3 12B):</strong> mínimo{' '}
              <code>0.1</code> en código; perfiles calibrados: Triaje (<code>0.7 / 0.8 / think=false</code>), Formación
              (<code>0.6 / 0.95 / think=true</code>) y Core Alawise (<code>0.65 / 0.90 / think=true</code>).
            </li>
            <li>
              <strong className="text-[#a7dca4]">Trazabilidad auditable:</strong> cada fragmento expone{' '}
              <code>heading_path</code>, <code>source_url</code>, <code>license_spdx</code> y atribución de origen.
            </li>
          </ul>
        </article>
      </div>

      {/* Interactive Live 3-Corpus RAG Tester (/api/rag/query) */}
      <div className="rounded-xl border border-[#454d40] bg-[#141914] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2b3329] pb-3">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[#e1be7a]" aria-hidden="true" />
            <h3 className="font-editorial text-lg font-semibold text-[#f3eddc]">
              Laboratorio interactivo 3-RAG en vivo (<code>/api/rag/query</code>)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap rounded-lg border border-[#454d40] bg-[#1c231b] p-0.5">
              <button
                type="button"
                onClick={() => setRagMode('qwen_triage')}
                className={`rounded-md px-2.5 py-1 font-terminal text-[11px] font-medium transition-colors ${
                  ragMode === 'qwen_triage' ? 'bg-[#e1be7a] text-[#141914]' : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                }`}
              >
                Mariane Triaje
              </button>
              <button
                type="button"
                onClick={() => setRagMode('qwen_formacion')}
                className={`rounded-md px-2.5 py-1 font-terminal text-[11px] font-medium transition-colors ${
                  ragMode === 'qwen_formacion' ? 'bg-[#a7dca4] text-[#141914]' : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                }`}
              >
                Mariane Formación
              </button>
              <button
                type="button"
                onClick={() => setRagMode('core_alawise')}
                className={`rounded-md px-2.5 py-1 font-terminal text-[11px] font-medium transition-colors ${
                  ragMode === 'core_alawise' ? 'bg-[#8ecae6] text-[#141914]' : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                }`}
              >
                Core (Biblioteca Alawise)
              </button>
            </div>

            {ragMode !== 'core_alawise' && (
              <button
                type="button"
                onClick={() => setIncCor((prev) => (prev === 1 ? 0 : 1))}
                title="Adjunta hasta 2 fragmentos aparte desde core.db (Biblioteca Alawise) sin mezclar índices"
                className={`rounded-md border px-2.5 py-1 font-terminal text-[11px] transition-colors ${
                  incCor === 1
                    ? 'border-[#8ecae6]/70 bg-[#15222b] text-[#8ecae6] font-semibold'
                    : 'border-[#3a4336] bg-[#1c231b] text-[#c6c8b6]'
                }`}
              >
                Contraste AlaWise (inc_cor={incCor})
              </button>
            )}

            <button
              type="button"
              onClick={() => setComFlt((prev) => (prev === 1 ? 0 : 1))}
              title="com_flt=1 oculta fuentes no comerciales externas; com_flt=0 las permite en uso educativo no comercial"
              className={`rounded-md border px-2.5 py-1 font-terminal text-[11px] transition-colors ${
                comFlt === 1
                  ? 'border-[#a7dca4]/55 bg-[#17261a] text-[#a7dca4]'
                  : 'border-[#e1be7a]/55 bg-[#252216] text-[#e1be7a]'
              }`}
            >
              com_flt={comFlt}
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
                const nextInc = sample.incCor ?? 0;
                setRagMode(sample.mode);
                setIncCor(nextInc);
                setQueryText(sample.query);
                void runLiveQuery(sample.mode, sample.query, comFlt, nextInc);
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
            placeholder="Consulta cualquier corpus aislado (ACH, LFCS, OpenSSF, Tao of Programming, Hammurabi, Quijote...)"
            aria-label="Consulta de prueba para el laboratorio 3-RAG"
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
                {queryResult.inc_cor ? ' · inc_cor=1' : ''}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {queryResult.sampling && (
                  <span>
                    Mariane: T={queryResult.sampling.temperature} · top_p={queryResult.sampling.top_p} · thinking=
                    {String(queryResult.sampling.enable_thinking)}
                  </span>
                )}
                {(queryResult.rag_crp === 'core' || queryResult.attribution) && (
                  <a
                    href="https://www.alawise.es/1-s"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded bg-[#15222b] px-2 py-0.5 text-[#8ecae6] hover:underline"
                  >
                    alawise.es/1-s · CC-BY-NC-SA-4.0
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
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
                      void runLiveQuery(target, queryText, comFlt, incCor);
                    }}
                    className="rounded-md bg-[#a7dca4] px-3 py-1 font-terminal text-[11px] font-semibold text-[#141914] hover:bg-[#bce8b9]"
                  >
                    Conmutar a {queryResult.suggestedSwitchMode} y repetir consulta
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-2.5">
                  {queryResult.chunks.map((chunk) => (
                    <div
                      key={chunk.id}
                      className="rounded-lg border border-[#343c30] bg-[#192018] p-3.5 space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[11px]">
                        <span className="font-semibold text-[#f3eddc]">{chunk.heading_path}</span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded px-2 py-0.5 ${
                              chunk.license_spdx === 'CC-BY-NC-SA-4.0'
                                ? 'bg-[#152834] text-[#8ecae6]'
                                : 'bg-[#253123] text-[#a7dca4]'
                            }`}
                          >
                            {chunk.license_spdx}
                          </span>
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

                {/* Transverse Alawise Core Chunks (inc_cor=1) */}
                {queryResult.core_chunks && queryResult.core_chunks.length > 0 && (
                  <div className="space-y-2 rounded-lg border border-[#2c404e] bg-[#121c23] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[11px]">
                      <span className="font-semibold text-[#8ecae6]">
                        Contraste transversal AlaWise (core.db · inc_cor=1 · sin mezclar índices)
                      </span>
                      <a
                        href="https://www.alawise.es/1-s"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#8ecae6] hover:underline"
                      >
                        https://www.alawise.es/1-s · CC-BY-NC-SA-4.0
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                    {queryResult.core_chunks.map((c) => (
                      <div key={c.id} className="rounded border border-[#243744] bg-[#16232c] p-3 space-y-1.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[11px]">
                          <span className="font-semibold text-[#f3eddc]">{c.heading_path}</span>
                          <span className="rounded bg-[#152834] px-2 py-0.5 text-[#8ecae6]">{c.license_spdx}</span>
                        </div>
                        <p className="leading-relaxed text-[#d3e2ea] whitespace-pre-line">{c.text}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Audited SPDX Catalog Table (3 tabs: human_research, linux_foundation, core 29 books) */}
      {manifest && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#a7dca4]" aria-hidden="true" />
              <h3 className="font-editorial text-lg font-semibold text-[#f3eddc]">
                Catálogo auditado de fuentes y libros (Manifiesto SPDX {manifest.version})
              </h3>
            </div>
            <div className="inline-flex flex-wrap rounded-lg border border-[#454d40] bg-[#141914] p-0.5 font-terminal text-[11px]">
              <button
                type="button"
                onClick={() => setShowCatalogTab('core')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  showCatalogTab === 'core'
                    ? 'bg-[#8ecae6] text-[#141914] font-semibold'
                    : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                }`}
              >
                core · alawise.es ({coreBooks.length} obras)
              </button>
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

          {showCatalogTab === 'core' ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2c404e] bg-[#131d24] px-3.5 py-2 font-terminal text-[11px] text-[#d3e2ea]">
                <span>
                  Biblioteca completa descubierta por WP REST API (<code>alawise.es/wp-json/wp/v2/pages</code>) + respaldo HTML directo.
                </span>
                <a
                  href="https://www.alawise.es/1-s"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#8ecae6] hover:underline"
                >
                  CopyLeft 2011 · alawise.es/1-s (CC-BY-NC-SA-4.0)
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
              <div className="overflow-x-auto rounded-xl border border-[#343c30] bg-[#141914]">
                <table className="w-full text-left font-terminal text-[11px]">
                  <thead className="border-b border-[#2b3329] bg-[#1c231b] text-[#8ecae6]">
                    <tr>
                      <th className="px-3 py-2">Obra</th>
                      <th className="px-3 py-2">Idioma</th>
                      <th className="px-3 py-2">Subdominio</th>
                      <th className="px-3 py-2">Eje temático</th>
                      <th className="px-3 py-2">Enlace</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#252c23] text-[#dfdfd0]">
                    {coreBooks.map((book) => (
                      <tr key={book.id} className="hover:bg-[#192018]">
                        <td className="px-3 py-2 font-semibold text-[#f3eddc]">{book.title}</td>
                        <td className="px-3 py-2 uppercase text-[#8ecae6]">{book.lang}</td>
                        <td className="px-3 py-2 text-[#c6c8b6]">{book.subdomain}</td>
                        <td className="px-3 py-2 text-[#dfdfd0]">{book.theme}</td>
                        <td className="px-3 py-2">
                          <a
                            href={book.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#8ecae6] hover:underline"
                          >
                            {book.verified_url ? 'alawise.es' : 'WP REST'}
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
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
          )}
        </div>
      )}
    </section>
  );
}
