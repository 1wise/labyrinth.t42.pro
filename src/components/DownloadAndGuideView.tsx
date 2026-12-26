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
  Tag,
  Terminal,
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
import { DualRagEducationalSection } from './DualRagEducationalSection';

interface DownloadAndGuideViewProps {
  state: GameState;
  onStartNovice8: () => void;
  onStartSenior12: () => void;
  onJumpToView: (view: ActiveView) => void;
  onImportSession: (importedState: GameState) => void;
}

interface PublicPlatformInfo {
  version: string;
  excaliburDomain: string;
  ovhDomain: string;
  ovhActive: boolean;
  githubUrl: string;
  branch: string;
  webSubdir: string;
  webTreeUrl: string;
  foxGithubUrl: string;
}

const DEFAULT_INFO: PublicPlatformInfo = {
  version: 'Ei-go-1',
  excaliburDomain: 'labyrinth.t42.pro',
  ovhDomain: 'camelot.t42.pro',
  ovhActive: true,
  githubUrl: 'https://github.com/1wise/labyrinth.t42.pro',
  branch: 'main',
  webSubdir: '',
  webTreeUrl: 'https://github.com/1wise/labyrinth.t42.pro',
  foxGithubUrl: 'https://github.com/1wise/fox.t42.pro',
};

function isSafeGitBranch(val: string): boolean {
  const s = val.trim();
  return (
    /^[A-Za-z0-9][A-Za-z0-9._/-]{0,79}$/.test(s) &&
    !s.includes('..') &&
    !s.includes('//') &&
    !s.includes('@{') &&
    !s.endsWith('/') &&
    !s.endsWith('.') &&
    !s.endsWith('.lock')
  );
}

function isSafeGitTag(val: string): boolean {
  const s = val.trim();
  return (
    s === '' ||
    (/^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/.test(s) && !s.includes('..') && !s.endsWith('.'))
  );
}

function isSafePosixPath(val: string): boolean {
  const s = val.trim();
  return /^(~\/|\/|\.\.?\/)?[A-Za-z0-9._/-]{1,160}$/.test(s) && !s.includes('..');
}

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

  const [releaseBranch, setReleaseBranch] = useState(`edicion/excalibur-${DEFAULT_INFO.version}`);
  const [releaseTag, setReleaseTag] = useState(`v${DEFAULT_INFO.version}`);
  const [localRepoDir, setLocalRepoDir] = useState('~/labyrinth.t42.pro');
  const [localZipPath, setLocalZipPath] = useState('~/Downloads/labyrinth.t42.pro-full.zip');
  const [userEditedRelease, setUserEditedRelease] = useState(false);
  const [isDownloadingScript, setIsDownloadingScript] = useState(false);
  const [scriptError, setScriptError] = useState<string | null>(null);
  const [scriptNotice, setScriptNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/platform-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || cancelled) return;
        const resolvedVersion = typeof data.version === 'string' && data.version.trim() ? data.version.trim() : DEFAULT_INFO.version;
        setPlatformInfo({
          version: resolvedVersion,
          excaliburDomain: data.excaliburWeb?.dominio || DEFAULT_INFO.excaliburDomain,
          ovhDomain: data.ovhBaremetal?.dominio || DEFAULT_INFO.ovhDomain,
          ovhActive: Boolean(data.ovhBaremetal?.activo),
          githubUrl: data.repositorio?.githubUrl || DEFAULT_INFO.githubUrl,
          branch: data.repositorio?.ramaPrincipal || DEFAULT_INFO.branch,
          webSubdir: data.repositorio?.subdirectorioWeb ?? '',
          webTreeUrl: data.repositorio?.urlEspacioWeb || DEFAULT_INFO.webTreeUrl,
          foxGithubUrl: data.foxPasarela?.githubUrl || DEFAULT_INFO.foxGithubUrl,
        });
        if (!userEditedRelease) {
          setReleaseBranch(`edicion/excalibur-${resolvedVersion}`);
          setReleaseTag(`v${resolvedVersion}`);
        }
      })
      .catch(() => {
        // Fallback to defaults silently
      });
    return () => {
      cancelled = true;
    };
  }, [userEditedRelease]);

  const branchValid = isSafeGitBranch(releaseBranch);
  const tagValid = isSafeGitTag(releaseTag);
  const repoDirValid = isSafePosixPath(localRepoDir);
  const zipPathValid = isSafePosixPath(localZipPath);
  const releaseConfigValid = branchValid && tagValid && repoDirValid && zipPathValid;

  const trimmedBranch = releaseBranch.trim() || `edicion/excalibur-${platformInfo.version}`;
  const trimmedTag = releaseTag.trim();
  const trimmedRepoDir = localRepoDir.trim() || '~/labyrinth.t42.pro';
  const trimmedZipPath = localZipPath.trim() || '~/Downloads/labyrinth.t42.pro-full.zip';

  const runScriptCommand = 'bash ~/Downloads/actualizar-labyrinth.sh';
  const cloneCommand = `git clone ${platformInfo.githubUrl}.git /opt/labyrinth.t42.pro && sudo bash /opt/labyrinth.t42.pro/deploy/excalibur/install-daemons.sh --all`;

  const oneShotTerminalSnippet = [
    `# Repuebla la RAIZ COMPLETA de ${trimmedRepoDir} (elimina archivos/web obsoletos, incorpora daemons systemd + Nginx + servicios live)`,
    `REPO_DIR="${trimmedRepoDir.replace(/^~\//, '$HOME/')}"`,
    `ZIP_PATH="${trimmedZipPath.replace(/^~\//, '$HOME/')}"`,
    `[ -d "$REPO_DIR/.git" ] || git clone ${platformInfo.githubUrl}.git "$REPO_DIR"`,
    `cd "$REPO_DIR" && git fetch --all --tags`,
    `git checkout -B ${trimmedBranch} origin/${platformInfo.branch} 2>/dev/null || git checkout -B ${trimmedBranch}`,
    `TMP_DIR="$(mktemp -d)" && unzip -q -o "$ZIP_PATH" -d "$TMP_DIR"`,
    `find . -mindepth 1 -maxdepth 1 ! -name ".git" ! -name ".env" ! -name "config.local.json" -exec rm -rf {} +`,
    `cp -a "$TMP_DIR/labyrinth.t42.pro/." . && rm -rf "$TMP_DIR"`,
    `git add -A && git status -s`,
    `git commit -m "release(excalibur): ${trimmedTag || `v${platformInfo.version}`} repoblacion completa de raiz, daemons systemd, Nginx, servicios live y RAG asimetrico"`,
    ...(trimmedTag ? [`git tag -a ${trimmedTag} -m "Release ${trimmedTag}" 2>/dev/null || true`] : []),
    `git push -u origin ${trimmedBranch}${trimmedTag ? ` && git push origin ${trimmedTag}` : ''}`,
  ].join('\n');

  const foxHandoffSnippet = [
    `// 1) Enlace directo desde fox.t42.pro/caza.html o libro.html (compatible con no-referrer):`,
    `https://${platformInfo.excaliburDomain}/?from=fox&clave=<DIGITOS_1_4>&sello=mano&receta=AUX-R2&auto=1`,
    ``,
    `// 2) En fox.t42.pro/jugar.html (iframe hacia labyrinth.t42.pro):`,
    `window.addEventListener('message', (ev) => {`,
    `  if (ev.origin !== 'https://${platformInfo.excaliburDomain}') return;`,
    `  if (ev.data?.type === 't42:labyrinth-ready') {`,
    `    ev.source.postMessage({`,
    `      type: 't42:fox-handoff',`,
    `      clave: copia?.clave || '',`,
    `      sello: ficha?.billete || '', // 'mano' | 'golpes' | 'freno'`,
    `      receta: 'AUX-R2',`,
    `      estacion: ficha?.destino || '',`,
    `      alias: copia?.alias || '',`,
    `      autoEnter: true`,
    `    }, 'https://${platformInfo.excaliburDomain}');`,
    `  }`,
    `});`,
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
      link.download = 'labyrinth.t42.pro-full.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setZipNotice(
        `Archivo labyrinth.t42.pro-full.zip descargado (${fileCount ?? '?'} ficheros en raíz completa · incluye app, RAG y deploy/excalibur/ con daemons systemd, Nginx, Caddyfile, logrotate y sysctl · ${
          distStatus === 'included' ? 'dist/ precompilado incluido' : 'código fuente listo para npm run build'
        }).`,
      );
    } catch (err) {
      setZipError(err instanceof Error ? err.message : 'Error inesperado al descargar el ZIP.');
    } finally {
      setIsDownloadingZip(false);
    }
  };

  const handleDownloadReleaseScript = async () => {
    if (isDownloadingScript) return;
    if (!releaseConfigValid) {
      setScriptError('Revisa los campos de rama, etiqueta o rutas antes de generar el script.');
      return;
    }
    setIsDownloadingScript(true);
    setScriptError(null);
    setScriptNotice(null);
    try {
      const params = new URLSearchParams({
        branch: trimmedBranch,
        tag: trimmedTag,
        repoDir: trimmedRepoDir,
        zipPath: trimmedZipPath,
      });
      const res = await fetch(`/api/download/git-release-script?${params.toString()}`);
      if (!res.ok) {
        let message = 'No se pudo generar el script de publicación.';
        try {
          const errJson = (await res.json()) as { error?: string };
          if (errJson?.error) message = errJson.error;
        } catch {
          // ignore non-JSON body
        }
        throw new Error(message);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'actualizar-labyrinth.sh';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setScriptNotice(
        `Script actualizar-labyrinth.sh descargado para la nueva rama «${trimmedBranch}»${
          trimmedTag ? ` y etiqueta «${trimmedTag}»` : ''
        }. Ejecuta en tu terminal: bash ~/Downloads/actualizar-labyrinth.sh`,
      );
    } catch (err) {
      setScriptError(err instanceof Error ? err.message : 'Error inesperado al descargar el script.');
    } finally {
      setIsDownloadingScript(false);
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

  const handleDownloadExcaliburLocalScript = () => {
    const scriptContent = [
      '#!/usr/bin/env bash',
      '# Excalibur · Modo 100% local (sin GEMINI_API_KEY, timeout 5 min)',
      'set -euo pipefail',
      '',
      'APP_DIR="${1:-}"',
      'if [[ -z "$APP_DIR" ]]; then',
      '  for candidate in "$(pwd)" "$(pwd)/web" "/opt/labyrinth.t42.pro/web" "/opt/labyrinth.t42.pro" "$HOME/labyrinth.t42.pro/web" "$HOME/labyrinth.t42.pro"; do',
      '    if [[ -f "$candidate/server.ts" || -f "$candidate/package.json" ]]; then',
      '      APP_DIR="$candidate"',
      '      break',
      '    fi',
      '  done',
      'fi',
      '',
      'if [[ -z "$APP_DIR" || ! -d "$APP_DIR" ]]; then',
      '  echo "ERROR: Indica la carpeta del proyecto, ej.: bash $0 /opt/labyrinth.t42.pro/web" >&2',
      '  exit 1',
      'fi',
      '',
      'ENV_FILE="$APP_DIR/.env"',
      'echo "==> Carpeta detectada: $APP_DIR"',
      'touch "$ENV_FILE"',
      'cp -p "$ENV_FILE" "${ENV_FILE}.bak.$(date +%Y%m%d%H%M%S)"',
      'TMP_ENV="$(mktemp)"',
      'trap \'rm -f "$TMP_ENV"\' EXIT',
      'grep -vE \'^[[:space:]]*(export[[:space:]]+)?(GEMINI_API_KEY|ENABLE_GEMINI_API|DISABLE_GEMINI_API|LOCAL_LLM_TIMEOUT_MS)=\' "$ENV_FILE" > "$TMP_ENV" || true',
      '{',
      '  cat "$TMP_ENV"',
      '  echo ""',
      '  echo \'DISABLE_GEMINI_API="1"\'',
      '  echo \'LOCAL_LLM_TIMEOUT_MS="300000"\'',
      '} > "$ENV_FILE"',
      'chmod 600 "$ENV_FILE"',
      'echo "[OK] $ENV_FILE actualizado (sin GEMINI_API_KEY, DISABLE_GEMINI_API=1, timeout 300s)."',
      '',
      'if command -v systemctl >/dev/null 2>&1 && systemctl list-unit-files 2>/dev/null | grep -q \'^t42-lsdlaberinto\\.service\'; then',
      '  sudo systemctl restart t42-lsdlaberinto',
      '  echo "[OK] Servicio t42-lsdlaberinto reiniciado."',
      'elif command -v pm2 >/dev/null 2>&1 && pm2 list 2>/dev/null | grep -qi \'labyrinth\\|t42\'; then',
      '  pm2 restart all',
      '  echo "[OK] PM2 reiniciado."',
      'else',
      '  echo "[AVISO] Reinicia manualmente el servicio systemd t42-lsdlaberinto en Excalibur."',
      'fi',
      '',
      'sleep 2',
      'for url in "http://127.0.10.1:3000/api/health" "http://127.0.0.1:3000/api/health"; do',
      '  if curl -fsS "$url" >/dev/null 2>&1; then',
      '    curl -fsS "$url"; echo ""',
      '    break',
      '  fi',
      'done',
      '',
    ].join('\n');
    const blob = new Blob([scriptContent], { type: 'text/x-shellscript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'desactivar-gemini-excalibur.sh';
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
            <code className="text-[#E8E6E1]">{platformInfo.ovhDomain}</code> en Camelot (OVH BHS2 · 192.99.35.15), junto al desglose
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
            {isDownloadingZip ? 'Preparando repo completo (.zip)...' : 'Descargar repo completo (.zip)'}
          </button>
          <a
            href={platformInfo.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#37424D] bg-[#151A1E] px-4 py-2 text-xs font-medium text-[#E8E6E1] transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
          >
            <GitBranch className="h-4 w-4" aria-hidden="true" />
            Abrir GitHub (raíz completa)
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </header>

      {/* Section 1: GitHub Repository & Direct Downloads */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: GitHub Repository & New Version Release Assistant */}
        <div className="lg:col-span-7 rounded-xl border border-[#454d40] bg-[#1c231b] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#343c30] pb-3">
            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-[#e1be7a]" aria-hidden="true" />
              <h2 className="font-editorial text-xl font-semibold text-[#f3eddc]">
                Repoblar repositorio completo 1wise/labyrinth.t42.pro
              </h2>
            </div>
            <span className="font-terminal text-xs text-[#c6c8b6]">Raíz completa · Excalibur live</span>
          </div>

          <p className="text-sm leading-relaxed text-[#c6c8b6]">
            Repuebla <strong className="text-[#f3eddc]">toda la raíz</strong> de tu repositorio existente{' '}
            <code className="text-[#f3eddc]">1wise/labyrinth.t42.pro</code> eliminando los archivos obsoletos (incluido
            el antiguo <code className="text-[#f3eddc]">web/</code>) e incorporando la app completa, los RAGs en
            caliente y todo <code className="text-[#e1be7a]">deploy/excalibur/</code> (daemons{' '}
            <code className="text-[#f3eddc]">systemd</code> para los 6 LLMs locales, Nginx, Caddyfile, logrotate, sysctl
            y UFW, sin Docker). Conserva tus <code className="text-[#f3eddc]">.env</code> locales y mantiene aparte{' '}
            <code className="text-[#a7dca4]">1wise/fox.t42.pro</code>.
          </p>

          {/* Release Config Inputs */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-lg border border-[#3a4236] bg-[#141914] p-4">
            <label className="space-y-1">
              <span className="flex items-center gap-1.5 font-terminal text-[11px] text-[#e1be7a]">
                <GitBranch className="h-3 w-3" aria-hidden="true" />
                Nueva rama de versión
              </span>
              <input
                type="text"
                value={releaseBranch}
                onChange={(e) => {
                  setUserEditedRelease(true);
                  setReleaseBranch(e.target.value);
                  setScriptError(null);
                }}
                placeholder="edicion/excalibur-2.9.0"
                className={`w-full rounded-md border bg-[#192018] px-3 py-2 font-terminal text-xs text-[#f3eddc] focus:outline-none ${
                  branchValid ? 'border-[#454d40] focus:border-[#e1be7a]' : 'border-[#ffa698]'
                }`}
              />
              {!branchValid && (
                <span className="block font-terminal text-[10px] text-[#ffa698]">
                  Usa letras, números, puntos, guiones o barras (sin espacios ni «..»).
                </span>
              )}
            </label>

            <label className="space-y-1">
              <span className="flex items-center gap-1.5 font-terminal text-[11px] text-[#a7dca4]">
                <Tag className="h-3 w-3" aria-hidden="true" />
                Etiqueta Git (opcional)
              </span>
              <input
                type="text"
                value={releaseTag}
                onChange={(e) => {
                  setUserEditedRelease(true);
                  setReleaseTag(e.target.value);
                  setScriptError(null);
                }}
                placeholder="v2.9.0"
                className={`w-full rounded-md border bg-[#192018] px-3 py-2 font-terminal text-xs text-[#f3eddc] focus:outline-none ${
                  tagValid ? 'border-[#454d40] focus:border-[#a7dca4]' : 'border-[#ffa698]'
                }`}
              />
              {!tagValid && (
                <span className="block font-terminal text-[10px] text-[#ffa698]">
                  Formato sugerido: v2.9.0 (déjalo vacío para no crear tag).
                </span>
              )}
            </label>

            <label className="space-y-1">
              <span className="font-terminal text-[11px] text-[#c6c8b6]">Carpeta local del repositorio</span>
              <input
                type="text"
                value={localRepoDir}
                onChange={(e) => {
                  setLocalRepoDir(e.target.value);
                  setScriptError(null);
                }}
                placeholder="~/labyrinth.t42.pro"
                className={`w-full rounded-md border bg-[#192018] px-3 py-2 font-terminal text-xs text-[#f3eddc] focus:outline-none ${
                  repoDirValid ? 'border-[#454d40] focus:border-[#e1be7a]' : 'border-[#ffa698]'
                }`}
              />
            </label>

            <label className="space-y-1">
              <span className="font-terminal text-[11px] text-[#c6c8b6]">Ruta donde descargas el ZIP</span>
              <input
                type="text"
                value={localZipPath}
                onChange={(e) => {
                  setLocalZipPath(e.target.value);
                  setScriptError(null);
                }}
                placeholder="~/Downloads/labyrinth.t42.pro-full.zip"
                className={`w-full rounded-md border bg-[#192018] px-3 py-2 font-terminal text-xs text-[#f3eddc] focus:outline-none ${
                  zipPathValid ? 'border-[#454d40] focus:border-[#e1be7a]' : 'border-[#ffa698]'
                }`}
              />
            </label>
          </div>

          {/* 2-Step Action Bar */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadProjectZip}
              disabled={isDownloadingZip}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#e1be7a] px-4 py-2 text-xs font-semibold text-[#141914] transition-colors hover:bg-[#edd091] disabled:opacity-50"
            >
              <Archive className="h-4 w-4" aria-hidden="true" />
              {isDownloadingZip ? 'Empaquetando repo completo (.zip)...' : '1. Descargar repo completo (.zip)'}
            </button>

            <button
              type="button"
              onClick={handleDownloadReleaseScript}
              disabled={isDownloadingScript || !releaseConfigValid}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#a7dca4]/60 bg-[#19261a] px-4 py-2 text-xs font-semibold text-[#a7dca4] transition-colors hover:border-[#a7dca4] hover:bg-[#203221] disabled:opacity-50"
            >
              <Terminal className="h-4 w-4" aria-hidden="true" />
              {isDownloadingScript ? 'Generando script .sh...' : '2. Descargar actualizar-labyrinth.sh'}
            </button>
          </div>

          {scriptError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#ffa698]/45 bg-[#2a1d1b] p-3 text-xs text-[#ffa698]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{scriptError}</p>
            </div>
          )}

          {scriptNotice && (
            <div className="rounded-lg border border-[#a7dca4]/45 bg-[#19261a] p-3 text-xs text-[#a7dca4]">
              {scriptNotice}
            </div>
          )}

          <div className="space-y-3">
            <div className="rounded-lg border border-[#3a4236] bg-[#141914] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-terminal text-[11px] text-[#a7dca4]">
                  Ejecución recomendada en 1 comando (tras descargar el ZIP y actualizar-labyrinth.sh)
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('run_release_script', runScriptCommand)}
                  className="inline-flex items-center gap-1 font-terminal text-xs text-[#e1be7a] hover:underline whitespace-nowrap shrink-0"
                >
                  {copiedId === 'run_release_script' ? (
                    <Check className="h-3.5 w-3.5 text-[#a7dca4]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedId === 'run_release_script' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
              <pre className="mt-1.5 overflow-x-auto font-terminal text-xs text-[#f3eddc]">{runScriptCommand}</pre>
            </div>

            <div className="rounded-lg border border-[#3a4236] bg-[#141914] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-terminal text-[11px] text-[#c6c8b6]">
                  Alternativa sin descargar el .sh: pegar directo en tu terminal (nueva rama {trimmedBranch})
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('git_init_push', oneShotTerminalSnippet)}
                  className="inline-flex items-center gap-1 font-terminal text-xs text-[#e1be7a] hover:underline whitespace-nowrap shrink-0"
                >
                  {copiedId === 'git_init_push' ? (
                    <Check className="h-3.5 w-3.5 text-[#a7dca4]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedId === 'git_init_push' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
              <pre className="mt-1.5 overflow-x-auto font-terminal text-[11px] leading-relaxed text-[#f3eddc]">
                {oneShotTerminalSnippet}
              </pre>
            </div>

            <div className="rounded-lg border border-[#3a4236] bg-[#141914] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-terminal text-[11px] text-[#c6c8b6]">Clonar e instalar daemons + Nginx en Excalibur live</span>
                <button
                  type="button"
                  onClick={() => handleCopy('git_clone', cloneCommand)}
                  className="inline-flex items-center gap-1 font-terminal text-xs text-[#e1be7a] hover:underline whitespace-nowrap shrink-0"
                >
                  {copiedId === 'git_clone' ? (
                    <Check className="h-3.5 w-3.5 text-[#a7dca4]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedId === 'git_clone' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
              <pre className="mt-1.5 overflow-x-auto font-terminal text-xs text-[#f3eddc]">{cloneCommand}</pre>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[#e1be7a]/35 bg-[#141914] p-4 space-y-1.5">
              <p className="font-terminal text-[11px] text-[#e1be7a]">Plataforma 1 · Activa ahora</p>
              <p className="text-sm font-semibold text-[#f3eddc]">Excalibur · Web Simplificada</p>
              <p className="text-xs leading-relaxed text-[#c6c8b6]">
                Dominio <code className="text-[#f3eddc]">{platformInfo.excaliburDomain}</code> en{' '}
                <code className="text-[#f3eddc]">127.0.10.1:3000</code>. Ideal para el{' '}
                <strong className="text-[#f3eddc]">Modo Novicio (8+ años)</strong> y aulas sin instalaciones locales.
              </p>
            </div>
            <div className="rounded-lg border border-[#3a4236] bg-[#141914] p-4 space-y-1.5">
              <p className="font-terminal text-[11px] text-[#a7dca4]">
                Plataforma 2 · {platformInfo.ovhActive ? 'Activa en Camelot' : 'Camelot · En despliegue'}
              </p>
              <p className="text-sm font-semibold text-[#f3eddc]">Camelot · Bare-Metal (OVH BHS2 · 192.99.35.15)</p>
              <p className="text-xs leading-relaxed text-[#c6c8b6]">
                Servidor <code className="text-[#f3eddc]">camelot.1wise.es</code> (Fedora 45 testing, KVM/QEMU sobre SSD
                sin Docker, <code className="text-[#f3eddc]">{platformInfo.ovhDomain}</code> y{' '}
                <code className="text-[#f3eddc]">fox.malapinta.es</code>) para el{' '}
                <strong className="text-[#f3eddc]">Modo Senior (12+ años)</strong>.
              </p>
            </div>
          </div>
        </div>

        {/* Right: Direct Resource Downloads */}
        <div className="lg:col-span-5 rounded-xl border border-[#454d40] bg-[#1c231b] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 text-[#e1be7a]" aria-hidden="true" />
            <h2 className="font-editorial text-xl font-semibold text-[#f3eddc]">Descargas directas</h2>
          </div>

          {zipError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#ffa698]/45 bg-[#2a1d1b] p-3 text-xs text-[#ffa698]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{zipError}</p>
            </div>
          )}

          {zipNotice && (
            <div className="rounded-lg border border-[#a7dca4]/45 bg-[#19261a] p-3 text-xs text-[#a7dca4]">
              {zipNotice}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleDownloadProjectZip}
              disabled={isDownloadingZip}
              className="flex w-full items-start justify-between gap-3 rounded-lg border border-[#e1be7a]/60 bg-[#e1be7a]/10 p-3.5 text-left transition-colors hover:border-[#e1be7a] disabled:opacity-55"
            >
              <div className="flex items-start gap-3">
                <Archive className="mt-0.5 h-4 w-4 shrink-0 text-[#e1be7a]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-[#f3eddc]">
                    {isDownloadingZip
                      ? 'Empaquetando labyrinth.t42.pro-full.zip...'
                      : `Repositorio completo raíz (v${platformInfo.version} · app + RAG + daemons + Nginx)`}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#c6c8b6]">
                    Repuebla la raíz completa: <code className="text-[#f3eddc]">server.ts</code>,{' '}
                    <code className="text-[#f3eddc]">src/</code>, <code className="text-[#f3eddc]">rag/</code> y todo{' '}
                    <code className="text-[#f3eddc]">deploy/excalibur/</code> (unidades systemd, Nginx, Caddyfile,
                    logrotate, sysctl y UFW). Excluye secretos (<code className="text-[#f3eddc]">.env</code>) y{' '}
                    <code className="text-[#f3eddc]">node_modules</code>.
                  </p>
                </div>
              </div>
              <span className="font-terminal text-[11px] font-semibold text-[#e1be7a] shrink-0">.zip</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadReleaseScript}
              disabled={isDownloadingScript || !releaseConfigValid}
              className="flex w-full items-start justify-between gap-3 rounded-lg border border-[#a7dca4]/50 bg-[#19261a] p-3.5 text-left transition-colors hover:border-[#a7dca4] disabled:opacity-55"
            >
              <div className="flex items-start gap-3">
                <Terminal className="mt-0.5 h-4 w-4 shrink-0 text-[#a7dca4]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-[#f3eddc]">
                    {isDownloadingScript
                      ? 'Generando actualizar-labyrinth.sh...'
                      : `Script de repoblación completa (${trimmedBranch})`}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#c6c8b6]">
                    Limpia lo obsoleto en <code className="text-[#f3eddc]">{trimmedRepoDir}</code> (conservando{' '}
                    <code className="text-[#f3eddc]">.git</code> y <code className="text-[#f3eddc]">.env</code>),
                    repuebla la raíz entera con daemons + Nginx y hace push a GitHub.
                  </p>
                </div>
              </div>
              <span className="font-terminal text-[11px] font-semibold text-[#a7dca4] shrink-0">.sh</span>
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

            <button
              type="button"
              onClick={handleDownloadExcaliburLocalScript}
              className="flex w-full items-start justify-between gap-3 rounded-lg border border-[#a7dca4]/50 bg-[#19261a] p-3.5 text-left transition-colors hover:border-[#a7dca4]"
            >
              <div className="flex items-start gap-3">
                <Terminal className="mt-0.5 h-4 w-4 shrink-0 text-[#a7dca4]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-[#f3eddc]">
                    Script Excalibur 100% local (sin Gemini API)
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#c6c8b6]">
                    Quita <code className="text-[#f3eddc]">GEMINI_API_KEY</code> del <code className="text-[#f3eddc]">.env</code>,
                    activa <code className="text-[#f3eddc]">DISABLE_GEMINI_API=1</code> y timeout de 5 min, y reinicia el servicio.
                  </p>
                </div>
              </div>
              <span className="font-terminal text-[11px] font-semibold text-[#a7dca4] shrink-0">.sh</span>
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
                    Configuración central de Excalibur (127.0.10.1), Camelot (192.99.35.15 · OVH BHS2) y GitHub.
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

      {/* Technical Coordination: fox.t42.pro <-> labyrinth.t42.pro */}
      <section className="rounded-xl border border-[#52B788]/35 bg-[#151A1E] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-terminal text-[11px] text-[#52B788]">
              Protocolo t42-fox-handoff-v1 · Endpoint /api/fox-handoff/spec
            </p>
            <h2 className="mt-1 font-editorial text-xl font-semibold text-[#E8E6E1]">
              Coordinación técnica entre fox.t42.pro y {platformInfo.excaliburDomain}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="/api/fox-handoff/spec"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-terminal text-xs text-[#939DA7] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
            >
              Ver contrato JSON
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => handleCopy('fox_handoff', foxHandoffSnippet)}
              className="inline-flex items-center gap-1 font-terminal text-xs text-[#E5A93C] hover:underline whitespace-nowrap shrink-0"
            >
              {copiedId === 'fox_handoff' ? (
                <Check className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {copiedId === 'fox_handoff' ? 'Copiado' : 'Copiar snippet'}
            </button>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-[#B6BEC6]">
          <code className="text-[#E5A93C]">fox.t42.pro</code> y{' '}
          <code className="text-[#E8E6E1]">{platformInfo.excaliburDomain}</code> viven en{' '}
          <strong className="text-[#E8E6E1]">repositorios Git independientes</strong> (
          <a
            href={platformInfo.foxGithubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#E5A93C] hover:underline"
          >
            {platformInfo.foxGithubUrl.replace(/^https?:\/\//, '')}
          </a>{' '}
          y{' '}
          <a
            href={platformInfo.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#52B788] hover:underline"
          >
            {platformInfo.githubUrl.replace(/^https?:\/\//, '')}
          </a>
          ) y se coordinan sin acoplar código mediante <code className="text-[#E8E6E1]">t42-fox-handoff-v1</code>:
          clave portable <code className="text-[#E8E6E1]">[1-4]+</code>, clave demo{' '}
          <code className="text-[#E8E6E1]">1423142 3142</code>, billete de La Marmota +{' '}
          <code className="text-[#E8E6E1]">AUX-R2</code>, parámetros URL o{' '}
          <code className="text-[#E8E6E1]">postMessage</code> desde{' '}
          <code className="text-[#E8E6E1]">fox.t42.pro/jugar.html</code> con{' '}
          <code className="text-[#E8E6E1]">referrerpolicy=&quot;no-referrer&quot;</code>.
        </p>

        <pre className="overflow-x-auto rounded-lg border border-[#262E35] bg-[#0B0E11] p-4 font-terminal text-[11px] leading-relaxed text-[#D4D8DC]">
          {foxHandoffSnippet}
        </pre>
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
                <span className="font-terminal text-[11px] text-[#939DA7]">Camelot · Bare-Metal (OVH BHS2)</span>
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

        {/* Part D: Dual-RAG Guidelines, SPDX Legal Gate & Interactive Explorer */}
        <DualRagEducationalSection />
      </section>
    </main>
  );
}
