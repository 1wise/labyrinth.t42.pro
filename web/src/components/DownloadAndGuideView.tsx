import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  GitBranch,
  GraduationCap,
  HeartHandshake,
  MessageSquareText,
  Server,
} from 'lucide-react';
import {
  LOGOPEDIC_ACCOMMODATIONS,
  LOGOPEDIC_PILLARS,
  TECHNICAL_SCIENCE_UNITS,
  generateLogopedicGuideMarkdown,
  type AgeTrackFilter,
} from '../data/logopedicGuide';
import type { ActiveView, GameState } from '../types/game';
import { BetaHubSection } from './BetaHubSection';

interface DownloadAndGuideViewProps {
  state: GameState;
  onStartNovice8: () => void;
  onStartSenior12: () => void;
  onJumpToView: (view: ActiveView) => void;
  onImportSession: (importedState: GameState) => void;
}

interface PublicPlatformInfo {
  excaliburDomain: string;
  ovhDomain: string;
  ovhActive: boolean;
  githubUrl: string;
  branch: string;
  webSubdir: string;
  webTreeUrl: string;
}

const DEFAULT_INFO: PublicPlatformInfo = {
  excaliburDomain: 'labyrinth.t42.pro',
  ovhDomain: 'baremetal.t42.pro',
  ovhActive: false,
  githubUrl: 'https://github.com/1wise/labyrinth.t42.pro',
  branch: 'integration/labyrinth-t42d',
  webSubdir: 'web',
  webTreeUrl: 'https://github.com/1wise/labyrinth.t42.pro/tree/integration/labyrinth-t42d/web',
};

export function DownloadAndGuideView({
  state,
  onStartNovice8,
  onStartSenior12,
  onJumpToView,
  onImportSession,
}: DownloadAndGuideViewProps) {
  const [ageFilter, setAgeFilter] = useState<AgeTrackFilter>('ambos');
  const [platformInfo, setPlatformInfo] = useState<PublicPlatformInfo>(DEFAULT_INFO);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);
  const [zipNotice, setZipNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/platform-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || cancelled) return;
        setPlatformInfo({
          excaliburDomain: data.excaliburWeb?.dominio || DEFAULT_INFO.excaliburDomain,
          ovhDomain: data.ovhBaremetal?.dominio || DEFAULT_INFO.ovhDomain,
          ovhActive: Boolean(data.ovhBaremetal?.activo),
          githubUrl: data.repositorio?.githubUrl || DEFAULT_INFO.githubUrl,
          branch: data.repositorio?.ramaPrincipal || DEFAULT_INFO.branch,
          webSubdir: data.repositorio?.subdirectorioWeb || DEFAULT_INFO.webSubdir,
          webTreeUrl: data.repositorio?.urlEspacioWeb || DEFAULT_INFO.webTreeUrl,
        });
      })
      .catch(() => {
        // Fallback to defaults silently
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const cloneCommand = `git clone -b ${platformInfo.branch} ${platformInfo.githubUrl}.git`;
  const gitInitPushSnippet = [
    `# Ejecutar desde la raíz de tu repo clonado (NO toca deploy/ ni otros directorios)`,
    `git checkout ${platformInfo.branch} && git pull origin ${platformInfo.branch}`,
    `unzip -o labyrinth.t42.pro-web.zip`,
    `git status`,
    `git add ${platformInfo.webSubdir}/`,
    `git commit -m "web: actualizar Arena IA t42.pro y pasarela ask-jeeves.pro"`,
    `git push origin ${platformInfo.branch}`,
  ].join('\n');

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadProjectZip = async () => {
    if (isDownloadingZip) return;
    setIsDownloadingZip(true);
    setZipError(null);
    setZipNotice(null);
    try {
      const res = await fetch('/api/download/project-zip');
      if (!res.ok) {
        let message = 'No se pudo generar el archivo ZIP del proyecto.';
        try {
          const errJson = (await res.json()) as { error?: string };
          if (errJson?.error) message = errJson.error;
        } catch {
          // ignore non-JSON body
        }
        throw new Error(message);
      }
      const fileCount = res.headers.get('X-T42-Zip-Files');
      const distStatus = res.headers.get('X-T42-Zip-Dist');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'labyrinth.t42.pro-web.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setZipNotice(
        `Archivo labyrinth.t42.pro-web.zip descargado (${fileCount ?? '?'} ficheros bajo web/ · ${
          distStatus === 'included' ? 'incluye web/dist/ precompilado' : 'solo código fuente'
        } · sin tocar deploy/ ni la raíz del repo).`,
      );
    } catch (err) {
      setZipError(err instanceof Error ? err.message : 'Error inesperado al descargar el ZIP.');
    } finally {
      setIsDownloadingZip(false);
    }
  };

  const handleDownloadGuideMd = () => {
    const markdown = generateLogopedicGuideMarkdown(platformInfo.githubUrl, platformInfo.excaliburDomain);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'guia-logopedica-y-ciencias-t42.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const showNovice = ageFilter === 'ambos' || ageFilter === 'novice_8';
  const showSenior = ageFilter === 'ambos' || ageFilter === 'senior_12';

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 space-y-10">
      {/* Page Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262E35] pb-6">
        <div className="max-w-[68ch]">
          <p className="font-terminal text-xs text-[#E5A93C]">
            labyrinth.t42.pro · Familia t42.pro (junto a go.t42.pro / go.1wise.es) · «Hay tiempo para una taza de té antes de decidir.»
          </p>
          <h1 className="mt-2 font-editorial text-3xl font-semibold text-[#E8E6E1] sm:text-4xl">
            Descarga, GitHub y mapa educativo por edades
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#B6BEC6]">
            Material abierto de <strong className="text-[#E8E6E1]">t42 · Tea for Two</strong> para familias, docentes,
            logopedas y mentores técnicos. Reúne el código fuente para desplegar{' '}
            <code className="text-[#E8E6E1]">{platformInfo.excaliburDomain}</code> en Excalibur y{' '}
            <code className="text-[#E8E6E1]">{platformInfo.ovhDomain}</code> en OVH Francia, junto al desglose
            logopédico y científico adaptado a{' '}
            <strong className="text-[#E5A93C]">Modo Novicio (desde 8 años)</strong> y{' '}
            <strong className="text-[#52B788]">Modo Senior (desde 12 años)</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadProjectZip}
            disabled={isDownloadingZip}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0E1113] transition-colors hover:bg-[#EEB955] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Archive className="h-4 w-4" aria-hidden="true" />
            {isDownloadingZip ? 'Preparando paquete web/ (.zip)...' : 'Descargar paquete web/ (.zip)'}
          </button>
          <a
            href={platformInfo.webTreeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#37424D] bg-[#151A1E] px-4 py-2 text-xs font-medium text-[#E8E6E1] transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
          >
            <GitBranch className="h-4 w-4" aria-hidden="true" />
            Abrir GitHub ({platformInfo.branch}/{platformInfo.webSubdir})
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </header>

      {/* Section 1: GitHub Repository & Direct Downloads */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: GitHub Repository & Two-Platform Deploy Summary */}
        <div className="lg:col-span-7 rounded-xl border border-[#262E35] bg-[#151A1E] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
              <h2 className="font-editorial text-xl font-semibold text-[#E8E6E1]">
                Espacio web reservado: 1wise/labyrinth.t42.pro/{platformInfo.webSubdir}
              </h2>
            </div>
            <span className="font-terminal text-xs text-[#939DA7]">Rama: {platformInfo.branch}</span>
          </div>

          <p className="text-sm leading-relaxed text-[#B6BEC6]">
            El paquete ZIP empaqueta exclusivamente el subdirectorio{' '}
            <code className="text-[#E5A93C]">{platformInfo.webSubdir}/</code> (app React/Vite, servidor Express,{' '}
            <code className="text-[#E8E6E1]">t42.ipxe</code> y Arena IA + pasarela{' '}
            <code className="text-[#52B788]">ask-jeeves.pro</code>), respetando intactos la raíz del repositorio,{' '}
            <code className="text-[#E8E6E1]">labyrinth-t42d</code> y vuestra documentación de despliegue.
          </p>

          <div className="space-y-3">
            <div className="rounded-lg border border-[#262E35] bg-[#0B0E11] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-terminal text-[11px] text-[#939DA7]">
                  Actualizar SOLO {platformInfo.webSubdir}/ en {platformInfo.branch} sin pisar la estructura
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('git_init_push', gitInitPushSnippet)}
                  className="inline-flex items-center gap-1 font-terminal text-xs text-[#E5A93C] hover:underline whitespace-nowrap shrink-0"
                >
                  {copiedId === 'git_init_push' ? (
                    <Check className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedId === 'git_init_push' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
              <pre className="mt-1.5 overflow-x-auto font-terminal text-[11px] leading-relaxed text-[#E8E6E1]">
                {gitInitPushSnippet}
              </pre>
            </div>

            <div className="rounded-lg border border-[#262E35] bg-[#0B0E11] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-terminal text-[11px] text-[#939DA7]">Clonar repositorio en Excalibur u OVH</span>
                <button
                  type="button"
                  onClick={() => handleCopy('git_clone', cloneCommand)}
                  className="inline-flex items-center gap-1 font-terminal text-xs text-[#E5A93C] hover:underline whitespace-nowrap shrink-0"
                >
                  {copiedId === 'git_clone' ? (
                    <Check className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedId === 'git_clone' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
              <pre className="mt-1.5 overflow-x-auto font-terminal text-xs text-[#E8E6E1]">{cloneCommand}</pre>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[#E5A93C]/35 bg-[#111519] p-4 space-y-1.5">
              <p className="font-terminal text-[11px] text-[#E5A93C]">Plataforma 1 · Activa ahora</p>
              <p className="text-sm font-semibold text-[#E8E6E1]">Excalibur · Web Simplificada</p>
              <p className="text-xs leading-relaxed text-[#939DA7]">
                Dominio <code className="text-[#E8E6E1]">{platformInfo.excaliburDomain}</code> en{' '}
                <code className="text-[#E8E6E1]">127.0.10.1:3000</code>. Ideal para el{' '}
                <strong className="text-[#E8E6E1]">Modo Novicio (8+ años)</strong> y aulas sin instalaciones locales.
              </p>
            </div>
            <div className="rounded-lg border border-[#262E35] bg-[#111519] p-4 space-y-1.5">
              <p className="font-terminal text-[11px] text-[#52B788]">
                Plataforma 2 · {platformInfo.ovhActive ? 'Activa' : 'Próxima fase'}
              </p>
              <p className="text-sm font-semibold text-[#E8E6E1]">VPS OVH Francia · Bare-Metal</p>
              <p className="text-xs leading-relaxed text-[#939DA7]">
                Dominio <code className="text-[#E8E6E1]">{platformInfo.ovhDomain}</code> con arranque{' '}
                <code className="text-[#E8E6E1]">t42.ipxe</code> real y SSH 2222 para el{' '}
                <strong className="text-[#E8E6E1]">Modo Senior (12+ años)</strong>.
              </p>
            </div>
          </div>
        </div>

        {/* Right: Direct Resource Downloads */}
        <div className="lg:col-span-5 rounded-xl border border-[#262E35] bg-[#151A1E] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
            <h2 className="font-editorial text-xl font-semibold text-[#E8E6E1]">Descargas directas</h2>
          </div>

          {zipError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#D96B52]/40 bg-[#D96B52]/10 p-3 text-xs text-[#F1C5B9]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D96B52]" aria-hidden="true" />
              <p>{zipError}</p>
            </div>
          )}

          {zipNotice && (
            <div className="rounded-lg border border-[#52B788]/40 bg-[#52B788]/10 p-3 text-xs text-[#A7E0C3]">
              {zipNotice}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleDownloadProjectZip}
              disabled={isDownloadingZip}
              className="flex w-full items-start justify-between gap-3 rounded-lg border border-[#E5A93C]/60 bg-[#E5A93C]/10 p-3.5 text-left transition-colors hover:border-[#E5A93C] disabled:opacity-55"
            >
              <div className="flex items-start gap-3">
                <Archive className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A93C]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-[#E8E6E1]">
                    {isDownloadingZip
                      ? 'Empaquetando labyrinth.t42.pro-web.zip...'
                      : 'Paquete exclusivo web/ (rama integration/labyrinth-t42d)'}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#C8CFD6]">
                    Descomprime solo dentro de <code className="text-[#E8E6E1]">web/</code> (código fuente,{' '}
                    <code className="text-[#E8E6E1]">web/dist/</code> precompilado y{' '}
                    <code className="text-[#E8E6E1]">web/config.json</code>). Excluye{' '}
                    <code className="text-[#E8E6E1]">deploy/</code>, <code className="text-[#E8E6E1]">.env</code> y{' '}
                    <code className="text-[#E8E6E1]">node_modules</code> para no pisar la estructura del repo.
                  </p>
                </div>
              </div>
              <span className="font-terminal text-[11px] font-semibold text-[#E5A93C] shrink-0">.zip</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadGuideMd}
              className="flex w-full items-start justify-between gap-3 rounded-lg border border-[#262E35] bg-[#111519] p-3.5 text-left transition-colors hover:border-[#E5A93C]/70"
            >
              <div className="flex items-start gap-3">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A93C]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-[#E8E6E1]">Guía Logopédica y Curricular (8+ y 12+)</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#939DA7]">
                    Documento Markdown imprimible para familias, docentes y logopedas.
                  </p>
                </div>
              </div>
              <span className="font-terminal text-[11px] text-[#939DA7] shrink-0">.md</span>
            </button>

            <a
              href="/api/download/config-template"
              download="config.json"
              className="flex w-full items-start justify-between gap-3 rounded-lg border border-[#262E35] bg-[#111519] p-3.5 text-left transition-colors hover:border-[#E5A93C]/70"
            >
              <div className="flex items-start gap-3">
                <FileCode2 className="mt-0.5 h-4 w-4 shrink-0 text-[#52B788]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-[#E8E6E1]">Plantilla config.json comentada</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#939DA7]">
                    Configuración central de Excalibur (127.0.10.1), OVH Francia y GitHub.
                  </p>
                </div>
              </div>
              <span className="font-terminal text-[11px] text-[#939DA7] shrink-0">.json</span>
            </a>

            <a
              href="/t42.ipxe"
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-start justify-between gap-3 rounded-lg border border-[#262E35] bg-[#111519] p-3.5 text-left transition-colors hover:border-[#E5A93C]/70"
            >
              <div className="flex items-start gap-3">
                <Server className="mt-0.5 h-4 w-4 shrink-0 text-[#8ECAE6]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-[#E8E6E1]">Menú vivo /t42.ipxe (2 daemons)</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#939DA7]">
                    Script iPXE interactivo para pruebas en QEMU, VirtualBox o PXE.
                  </p>
                </div>
              </div>
              <span className="font-terminal text-[11px] text-[#939DA7] shrink-0">.ipxe</span>
            </a>

            <a
              href="/scripts/vm-bootstrap-ssh.sh"
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-start justify-between gap-3 rounded-lg border border-[#262E35] bg-[#111519] p-3.5 text-left transition-colors hover:border-[#E5A93C]/70"
            >
              <div className="flex items-start gap-3">
                <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-[#C8CFD6]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-[#E8E6E1]">Script /scripts/vm-bootstrap-ssh.sh</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#939DA7]">
                    Instala openssh-client en Alpine Virt y conecta por puerto 2222.
                  </p>
                </div>
              </div>
              <span className="font-terminal text-[11px] text-[#939DA7] shrink-0">.sh</span>
            </a>
          </div>
        </div>
      </section>

      {/* Beta Testing Hub & 4 Angelito Phases */}
      <BetaHubSection
        state={state}
        onJumpToView={onJumpToView}
        onImportSession={onImportSession}
      />

      {/* Age Track Filter Bar */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#262E35] pb-4">
          <div className="flex items-center gap-2.5">
            <GraduationCap className="h-5 w-5 text-[#E5A93C]" aria-hidden="true" />
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#E8E6E1]">
                Guía Logopédica y de Ciencias Técnicas por edad
              </h2>
              <p className="text-xs text-[#939DA7]">
                Filtra el itinerario pedagógico entre niños y adolescentes desde 8 años (Novicio) y desde 12 años (Senior).
              </p>
            </div>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#262E35] bg-[#151A1E] p-1">
            {(
              [
                { id: 'ambos', label: 'Comparativa (8+ y 12+)' },
                { id: 'novice_8', label: 'Modo Novicio · 8+ años' },
                { id: 'senior_12', label: 'Modo Senior · 12+ años' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAgeFilter(opt.id)}
                className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  ageFilter === opt.id ? 'bg-[#E5A93C] text-[#0E1113]' : 'text-[#939DA7] hover:text-[#E8E6E1]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Age Profile Summary Strip */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {showNovice && (
            <div className="rounded-xl border border-[#E5A93C]/40 bg-[#151A1E] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-terminal text-xs font-semibold text-[#E5A93C]">
                  MODO NOVICIO · A PARTIR DE 8 AÑOS
                </span>
                <span className="font-terminal text-[11px] text-[#939DA7]">Excalibur · Emulador Web</span>
              </div>
              <p className="text-sm leading-relaxed text-[#D4D8DC]">
                Pensado para lectores a partir de 8 años (3.º de Primaria en adelante) y adolescentes que se inician en
                tecnología. Prioriza la lectura comprensiva paso a paso, el modo Libro clicable acompañado de comandos
                visibles, el autocompletado <code className="text-[#E5A93C]">[Tab]</code> para reducir carga de escritura
                y el razonamiento guiado sin presión de reloj.
              </p>
              <button
                type="button"
                onClick={onStartNovice8}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-1.5 text-xs font-semibold text-[#0E1113] transition-colors hover:bg-[#EEB955] whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Probar Modo Novicio (8+ años)
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {showSenior && (
            <div className="rounded-xl border border-[#52B788]/40 bg-[#151A1E] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-terminal text-xs font-semibold text-[#52B788]">
                  MODO SENIOR · A PARTIR DE 12 AÑOS
                </span>
                <span className="font-terminal text-[11px] text-[#939DA7]">VPS OVH Francia · Bare-Metal</span>
              </div>
              <p className="text-sm leading-relaxed text-[#D4D8DC]">
                Orientado a adolescentes desde 12 años (ESO, Bachillerato, FP y clubes de informática). Introduce la
                precisión documental, los comandos reales de BusyBox <code className="text-[#E8E6E1]">ash</code>,
                auditoría de aliases y paquetes, arranque <code className="text-[#E5A93C]">t42.ipxe</code> en QEMU/PXE,
                endurecimiento de Alpine Linux y verificación crítica frente a modelos Llama locales.
              </p>
              <button
                type="button"
                onClick={onStartSenior12}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#52B788]/55 bg-[#14201A] px-4 py-1.5 text-xs font-semibold text-[#8CD4B0] transition-colors hover:border-[#52B788] hover:text-[#E8E6E1] whitespace-nowrap shrink-0"
              >
                <Server className="h-3.5 w-3.5" aria-hidden="true" />
                Explorar Modo Senior (12+ años)
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Part A: Logopedic & Language Dimensions */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquareText className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
            <h3 className="font-editorial text-xl font-semibold text-[#E8E6E1]">
              1. Dimensión logopédica: lenguaje, lectura crítica y pragmática
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {LOGOPEDIC_PILLARS.map((pillar) => (
              <article
                key={pillar.id}
                className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-3.5 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div>
                    <h4 className="text-sm font-semibold text-[#E8E6E1]">{pillar.area}</h4>
                    <p className="mt-1 font-terminal text-[11px] text-[#939DA7]">{pillar.inGameAnchor}</p>
                  </div>

                  {showNovice && (
                    <div className="rounded-lg border border-[#E5A93C]/25 bg-[#111519] p-3 text-xs leading-relaxed">
                      <p className="font-terminal text-[11px] font-semibold text-[#E5A93C]">Novicio (8+ años)</p>
                      <p className="mt-1 text-[#C8CFD6]">{pillar.novice8Objective}</p>
                    </div>
                  )}

                  {showSenior && (
                    <div className="rounded-lg border border-[#52B788]/25 bg-[#111519] p-3 text-xs leading-relaxed">
                      <p className="font-terminal text-[11px] font-semibold text-[#52B788]">Senior (12+ años)</p>
                      <p className="mt-1 text-[#C8CFD6]">{pillar.senior12Objective}</p>
                    </div>
                  )}
                </div>

                <p className="border-t border-[#222A31] pt-3 text-xs leading-relaxed text-[#939DA7]">
                  <strong className="text-[#E8E6E1]">Aporte logopédico:</strong> {pillar.logopedicSupport}
                </p>
              </article>
            ))}
          </div>
        </div>

        {/* Part B: Technical Sciences & Computing Curriculum */}
        <div className="space-y-4 pt-2">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#52B788]" aria-hidden="true" />
            <h3 className="font-editorial text-xl font-semibold text-[#E8E6E1]">
              2. Ciencias técnicas e informáticas que aborda el proyecto
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {TECHNICAL_SCIENCE_UNITS.map((unit) => (
              <article
                key={unit.id}
                className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-3.5 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#E8E6E1]">{unit.discipline}</h4>
                    <span className="font-terminal text-[11px] text-[#E5A93C]">{unit.phase}</span>
                  </div>

                  {showNovice && (
                    <div className="text-xs leading-relaxed text-[#C8CFD6]">
                      <span className="font-terminal text-[11px] font-semibold text-[#E5A93C]">8+ Novicio · </span>
                      {unit.novice8Approach}
                    </div>
                  )}

                  {showSenior && (
                    <div className="text-xs leading-relaxed text-[#C8CFD6]">
                      <span className="font-terminal text-[11px] font-semibold text-[#52B788]">12+ Senior · </span>
                      {unit.senior12Approach}
                    </div>
                  )}
                </div>

                <div className="border-t border-[#222A31] pt-3 space-y-1.5 text-xs">
                  <p className="font-terminal text-[11px] text-[#939DA7]">
                    Vocabulario clave: <span className="text-[#E8E6E1]">{unit.keyVocabulary.join(' · ')}</span>
                  </p>
                  <p className="text-[#939DA7]">
                    <strong className="text-[#C8CFD6]">Aplicación real:</strong> {unit.realWorldTransfer}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Part C: Accommodations for Families, Teachers & Speech Therapists */}
        <div className="space-y-4 pt-2">
          <div className="flex items-center gap-2">
            <HeartHandshake className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
            <h3 className="font-editorial text-xl font-semibold text-[#E8E6E1]">
              3. Pautas para acompañamiento en casa, aula y gabinete logopédico
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {LOGOPEDIC_ACCOMMODATIONS.map((acc) => (
              <div key={acc.id} className="rounded-xl border border-[#262E35] bg-[#111519] p-5 space-y-2">
                <h4 className="text-sm font-semibold text-[#E8E6E1]">{acc.title}</h4>
                <p className="text-xs leading-relaxed text-[#B6BEC6]">{acc.detail}</p>
                <p className="font-terminal text-[11px] text-[#52B788] pt-1">{acc.recommendedFor}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
