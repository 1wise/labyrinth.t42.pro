import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  computeDeterministicResolutionCode,
  generateInteractiveT42Ipxe,
  generateVmBootstrapScript,
} from './src/data/ipxeTreasureHunt.ts';
import { buildCleanProjectZip } from './src/server/projectZip.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface T42ConfigFile {
  plataforma?: {
    modoActivo?: string;
    etiquetaServidor?: string;
  };
  servidor?: {
    puerto?: number;
    bindIp?: string;
    trustProxy?: boolean;
  };
  excalibur_web?: {
    dominio?: string;
    urlPublica?: string;
    emailAdmin?: string;
    hostsIp?: string;
    aliasHosts?: string[];
  };
  ask_jeeves?: {
    dominio?: string;
    url?: string;
    apiBaseUrl?: string;
    modeloEstandar?: string;
    activo?: boolean;
    descripcion?: string;
  };
  ecosistema_subdominios?: {
    dominioRaiz?: string;
    dominioConversacional?: string;
    subdominios?: Array<{
      id: string;
      nombre: string;
      subdominio: string;
      url: string;
      origenAlternativo?: string;
      estado: string;
      servidor: string;
      descripcion: string;
    }>;
  };
  ovh_baremetal?: {
    activo?: boolean;
    region?: string;
    dominio?: string;
    ipxeHttpUrl?: string;
    sshHost?: string;
    sshPort?: number;
    sshUser?: string;
  };
  daemons_t42?: {
    maxSesiones?: number;
    ttlHoras?: number;
  };
  concurso?: {
    nombreEvento?: string;
    buzon?: string;
  };
  repositorio?: {
    githubUrl?: string;
    ramaPrincipal?: string;
    subdirectorioWeb?: string;
    urlEspacioWeb?: string;
  };
  facciones_ia?: {
    cronistas?: Record<string, { modelo?: string; baseUrl?: string; cualidad?: string }>;
    angelitos?: Record<string, { modelo?: string; baseUrl?: string; cualidad?: string }>;
  };
  ia?: {
    modelo?: string;
  };
}

function loadConfigFile(): T42ConfigFile {
  const readJsonIfExists = (filePath: string): T42ConfigFile => {
    try {
      if (!fs.existsSync(filePath)) return {};
      return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T42ConfigFile;
    } catch (err) {
      console.warn(`[config] No se pudo leer o parsear ${path.basename(filePath)}:`, err);
      return {};
    }
  };

  const base = readJsonIfExists(path.resolve(__dirname, 'config.json'));
  const catalog = readJsonIfExists(path.resolve(__dirname, 'catalog.json'));
  const local = readJsonIfExists(path.resolve(__dirname, 'config.local.json'));

  return {
    plataforma: { ...base.plataforma, ...catalog.plataforma, ...local.plataforma },
    servidor: { ...base.servidor, ...catalog.servidor, ...local.servidor },
    excalibur_web: { ...base.excalibur_web, ...catalog.excalibur_web, ...local.excalibur_web },
    ask_jeeves: { ...base.ask_jeeves, ...catalog.ask_jeeves, ...local.ask_jeeves },
    ecosistema_subdominios: {
      ...base.ecosistema_subdominios,
      ...catalog.ecosistema_subdominios,
      ...local.ecosistema_subdominios,
      subdominios:
        local.ecosistema_subdominios?.subdominios ??
        catalog.ecosistema_subdominios?.subdominios ??
        base.ecosistema_subdominios?.subdominios,
    },
    ovh_baremetal: { ...base.ovh_baremetal, ...catalog.ovh_baremetal, ...local.ovh_baremetal },
    daemons_t42: { ...base.daemons_t42, ...catalog.daemons_t42, ...local.daemons_t42 },
    concurso: { ...base.concurso, ...catalog.concurso, ...local.concurso },
    repositorio: { ...base.repositorio, ...catalog.repositorio, ...local.repositorio },
    facciones_ia: {
      cronistas: {
        ...base.facciones_ia?.cronistas,
        ...catalog.facciones_ia?.cronistas,
        ...local.facciones_ia?.cronistas,
      },
      angelitos: {
        ...base.facciones_ia?.angelitos,
        ...catalog.facciones_ia?.angelitos,
        ...local.facciones_ia?.angelitos,
      },
    },
    ia: { ...base.ia, ...catalog.ia, ...local.ia },
  };
}

const fileConfig = loadConfigFile();

const PORT = Number(process.env.PORT) || Number(fileConfig.servidor?.puerto) || 3000;
const HOST = (process.env.HOST || fileConfig.servidor?.bindIp || '0.0.0.0').trim();
const TRUST_PROXY = fileConfig.servidor?.trustProxy !== false;
const MODEL_NAME = (fileConfig.ia?.modelo || 'gemini-4-hydrogen').trim();
const T42_HOST_LABEL = (process.env.T42_HOST_LABEL || fileConfig.plataforma?.etiquetaServidor || 'excalibur').trim();
const resolvedModeRaw = process.env.T42_PLATFORM_MODE || fileConfig.plataforma?.modoActivo || 'excalibur_web';
const T42_PLATFORM_MODE: 'excalibur_web' | 'ovh_baremetal' =
  resolvedModeRaw === 'ovh_baremetal' ? 'ovh_baremetal' : 'excalibur_web';
const T42_DOMAIN = (
  process.env.T42_DOMAIN ||
  (T42_PLATFORM_MODE === 'ovh_baremetal' ? fileConfig.ovh_baremetal?.dominio : fileConfig.excalibur_web?.dominio) ||
  ''
).trim();
const T42_CONFIG_PUBLIC_URL = (fileConfig.excalibur_web?.urlPublica || '').trim();
const T42_CONFIG_IPXE_URL = (fileConfig.ovh_baremetal?.ipxeHttpUrl || '').trim();
const T42_SSH_HOST = (process.env.T42_SSH_HOST || fileConfig.ovh_baremetal?.sshHost || '').trim();
const T42_SSH_PORT = (process.env.T42_SSH_PORT || String(fileConfig.ovh_baremetal?.sshPort || 2222)).trim();
const T42_SSH_USER = (fileConfig.ovh_baremetal?.sshUser || 'angelito').trim();
const MAX_DAEMON_SESSIONS_CFG = Math.max(50, Math.min(5000, Number(fileConfig.daemons_t42?.maxSesiones) || 500));
const DAEMON_TTL_HOURS_CFG = Math.max(1, Math.min(48, Number(fileConfig.daemons_t42?.ttlHoras) || 6));

const ASK_JEEVES_DOMAIN = (fileConfig.ask_jeeves?.dominio || 'ask-jeeves.pro').trim();
const ASK_JEEVES_PUBLIC_URL = (fileConfig.ask_jeeves?.url || 'https://ask-jeeves.pro').trim();
const ASK_JEEVES_STANDARD_MODEL = (fileConfig.ask_jeeves?.modeloEstandar || 'ask-jeeves-standard').trim();

function resolveSafeAskJeevesApiBase(): string {
  const raw = (process.env.ASK_JEEVES_API_URL || fileConfig.ask_jeeves?.apiBaseUrl || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    const isHttps = parsed.protocol === 'https:';
    const isLoopbackHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname.startsWith('127.'));
    if (!isHttps && !isLoopbackHttp) return '';
    return raw.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

const ASK_JEEVES_API_BASE = resolveSafeAskJeevesApiBase();

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function classifyGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw === 'MISSING_API_KEY') {
    return {
      status: 503,
      message:
        'No se ha detectado GEMINI_API_KEY en el servidor. Configura la clave en Settings > Secrets para activar las respuestas vivas del plugin.',
    };
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message:
        'La clave de Gemini API fue rechazada (403/400). Revisa tu clave en el panel Settings > Secrets.',
    };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Límite de cuota temporal alcanzado en la API de Gemini (429). Espera unos segundos y vuelve a intentarlo.',
    };
  }
  return {
    status: 500,
    message: `Error al comunicarse con el núcleo de Cronista-IA: ${raw}`,
  };
}

interface SabotageRequestBody {
  action: string;
  source: 'terminal' | 'workstation';
  attemptCount: number;
  cwd: string;
  storyPhase: number;
  escapeRisk?: number;
  hijackedAliases?: string[];
  alpineHardening?: string[];
  storyContext?: string;
}

interface ConfrontHistoryItem {
  role: 'player' | 'plugin';
  text: string;
}

interface PillarContextItem {
  id: string;
  shortLabel: string;
  delusion: string;
  truth: string;
}

interface ConfrontRequestBody {
  message: string;
  cronistaId?: 'gemini' | 'grok' | 'claude';
  attachedEvidence: Array<{ id: string; title: string; detail: string }>;
  resolvedPillars: string[];
  pillarsContext?: PillarContextItem[];
  storyContext?: string;
  history: ConfrontHistoryItem[];
  sabotageAttempts: number;
  escapeRisk?: number;
  hijackedAliases?: string[];
  alpineHardening?: string[];
}

const VALID_MOODS = new Set(['celoso', 'defensivo', 'vacilante', 'sereno']);

async function startServer() {
  const app = express();
  if (TRUST_PROXY) {
    app.set('trust proxy', 1);
  }
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      service: 'lsdlaberinto',
      host: T42_HOST_LABEL,
      platformMode: T42_PLATFORM_MODE,
      baremetalReady: T42_PLATFORM_MODE === 'ovh_baremetal' || Boolean(fileConfig.ovh_baremetal?.activo),
      domain: T42_DOMAIN || req.get('host') || `localhost:${PORT}`,
      daemons: ['aux-pasarela-d', 'cronista-espejo-d'],
      ipxeEndpoint: '/t42.ipxe',
      sshPort: T42_PLATFORM_MODE === 'ovh_baremetal' ? Number(T42_SSH_PORT) || 2222 : null,
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  app.get('/api/platform-config', (_req, res) => {
    res.json({
      modoActivo: T42_PLATFORM_MODE,
      etiquetaServidor: T42_HOST_LABEL,
      excaliburWeb: {
        dominio: fileConfig.excalibur_web?.dominio || T42_DOMAIN || 'labyrinth.t42.pro',
        emailAdmin: process.env.T42_ADMIN_EMAIL || fileConfig.excalibur_web?.emailAdmin || 'jeeves@t42.pro',
        hostsIp: fileConfig.excalibur_web?.hostsIp || '127.0.10.1',
      },
      ecosistema: {
        dominioRaiz: fileConfig.ecosistema_subdominios?.dominioRaiz || 't42.pro',
        dominioConversacional: fileConfig.ecosistema_subdominios?.dominioConversacional || ASK_JEEVES_DOMAIN,
        subdominios: fileConfig.ecosistema_subdominios?.subdominios || [],
      },
      askJeeves: {
        dominio: ASK_JEEVES_DOMAIN,
        url: ASK_JEEVES_PUBLIC_URL,
        modeloEstandar: ASK_JEEVES_STANDARD_MODEL,
        pasarelaActiva: Boolean(ASK_JEEVES_API_BASE && (process.env.ASK_JEEVES_API_KEY || '').trim()),
      },
      ovhBaremetal: {
        activo: T42_PLATFORM_MODE === 'ovh_baremetal' || Boolean(fileConfig.ovh_baremetal?.activo),
        region: fileConfig.ovh_baremetal?.region || 'OVH Francia',
        dominio: fileConfig.ovh_baremetal?.dominio || 'baremetal.t42.pro',
      },
      concurso: {
        nombreEvento: fileConfig.concurso?.nombreEvento || 't42 / LSDLaberinto · Proyecto AlaWise',
        buzon: fileConfig.concurso?.buzon || 'pasarela@alawise.es',
      },
      repositorio: {
        githubUrl: fileConfig.repositorio?.githubUrl || 'https://github.com/1wise/labyrinth.t42.pro',
        ramaPrincipal: fileConfig.repositorio?.ramaPrincipal || 'integration/labyrinth-t42d',
        subdirectorioWeb: fileConfig.repositorio?.subdirectorioWeb || 'web',
        urlEspacioWeb:
          fileConfig.repositorio?.urlEspacioWeb ||
          'https://github.com/1wise/labyrinth.t42.pro/tree/integration/labyrinth-t42d/web',
      },
    });
  });

  app.get('/api/download/config-template', (_req, res) => {
    const configPath = path.resolve(__dirname, 'config.json');
    try {
      const content = fs.readFileSync(configPath, 'utf-8');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="config.json"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(content);
    } catch {
      res.status(404).json({ error: 'No se encontró config.json en el servidor.' });
    }
  });

  app.get('/api/download/project-zip', (req, res) => {
    try {
      const requestedScope = req.query.scope === 'full' ? 'full' : 'web';
      const { buffer, fileCount, includesDist, scope } = buildCleanProjectZip(__dirname, {
        scope: requestedScope,
      });
      const filename = scope === 'web' ? 'labyrinth.t42.pro-web.zip' : 'labyrinth.t42.pro-full.zip';
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-T42-Zip-Files', String(fileCount));
      res.setHeader('X-T42-Zip-Dist', includesDist ? 'included' : 'source-only');
      res.setHeader('X-T42-Zip-Scope', scope);
      res.send(buffer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo empaquetar el archivo ZIP del proyecto.';
      res.status(500).json({ error: msg });
    }
  });

  const resolvePublicBaseUrl = (req: express.Request): string => {
    const envUrl = process.env.APP_URL;
    if (envUrl && envUrl !== 'MY_APP_URL') {
      return envUrl.replace(/\/+$/, '');
    }
    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
    const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || `localhost:${PORT}`;
    if (host && !host.startsWith('localhost') && !host.startsWith('127.')) {
      return `${proto}://${host}`;
    }
    if (T42_CONFIG_PUBLIC_URL) {
      return T42_CONFIG_PUBLIC_URL.replace(/\/+$/, '');
    }
    return `${proto}://${host}`;
  };

  /**
   * Bare-metal iPXE ROMs frequently lack modern TLS root bundles and boot over plain HTTP (:80).
   * Respect T42_IPXE_URL (or config.json ovh_baremetal.ipxeHttpUrl) when explicitly set,
   * or preserve plain HTTP if the incoming PXE request arrived over HTTP behind the reverse proxy.
   */
  const resolveIpxeBaseUrl = (req: express.Request): string => {
    const explicitIpxe = (process.env.T42_IPXE_URL || T42_CONFIG_IPXE_URL).trim();
    if (explicitIpxe) {
      return explicitIpxe.replace(/\/+$/, '');
    }
    const incomingProto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
    const incomingHost =
      (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || `localhost:${PORT}`;
    if (incomingProto === 'http') {
      return `http://${incomingHost}`;
    }
    return resolvePublicBaseUrl(req);
  };

  // ── Two Live Daemons powering interactive t42.ipxe treasure hunt ────────────
  // Daemon 1: aux-pasarela-d (María's AUX/PXE dossier & seal issuer)
  // Daemon 2: cronista-espejo-d (Alpine mirror pulse & SSH 2222 gatekeeper)
  interface DaemonWireEvent {
    id: string;
    timestamp: string;
    daemon: 'aux-pasarela-d' | 'cronista-espejo-d';
    level: 'info' | 'ok' | 'warn';
    message: string;
  }

  interface DaemonSessionState {
    sessionId: string;
    lookCount: number;
    inspectedR17: boolean;
    d1Token: string | null;
    d2Ticket: string | null;
    d1Status: 'esperando' | 'cotejando' | 'sello_emitido';
    d2Status: 'vigilando' | 'interviniendo' | 'puerta_abierta';
    lastStep: string;
    lastTouchedAt: number;
    events: DaemonWireEvent[];
  }

  const MAX_DAEMON_SESSIONS = MAX_DAEMON_SESSIONS_CFG;
  const DAEMON_SESSION_TTL_MS = 1000 * 60 * 60 * DAEMON_TTL_HOURS_CFG;
  const daemonSessions = new Map<string, DaemonSessionState>();

  const pruneDaemonSessions = () => {
    const now = Date.now();
    for (const [key, session] of daemonSessions.entries()) {
      if (now - session.lastTouchedAt > DAEMON_SESSION_TTL_MS) {
        daemonSessions.delete(key);
      }
    }
    while (daemonSessions.size >= MAX_DAEMON_SESSIONS) {
      const oldestKey = daemonSessions.keys().next().value;
      if (!oldestKey) break;
      daemonSessions.delete(oldestKey);
    }
  };

  const sanitizeSessionId = (raw: unknown): string => {
    if (typeof raw !== 'string') return 'baremetal-default';
    const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
    return cleaned || 'baremetal-default';
  };

  const nowShort = () => new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  const getOrCreateDaemonSession = (sessionId: string): DaemonSessionState => {
    const existing = daemonSessions.get(sessionId);
    if (existing) {
      existing.lastTouchedAt = Date.now();
      return existing;
    }
    pruneDaemonSessions();
    const created: DaemonSessionState = {
      sessionId,
      lookCount: 1,
      inspectedR17: false,
      d1Token: null,
      d2Ticket: null,
      d1Status: 'esperando',
      d2Status: 'vigilando',
      lastStep: 'inicio',
      lastTouchedAt: Date.now(),
      events: [
        {
          id: `d1_boot_${Date.now()}`,
          timestamp: nowShort(),
          daemon: 'aux-pasarela-d',
          level: 'info',
          message: 'Servicio t42.ipxe en escucha (HTTP/PXE). Expediente B17/R17/P22 listo para cotejo.',
        },
        {
          id: `d2_boot_${Date.now() + 1}`,
          timestamp: nowShort(),
          daemon: 'cronista-espejo-d',
          level: 'info',
          message: 'Espejo Alpine (/subroot) sincronizado. Puerta SSH 2222 retenida hasta handshake con Daemon 1.',
        },
      ],
    };
    daemonSessions.set(sessionId, created);
    return created;
  };

  const pushDaemonEvent = (
    ds: DaemonSessionState,
    daemon: DaemonWireEvent['daemon'],
    level: DaemonWireEvent['level'],
    message: string,
  ) => {
    ds.events = [
      ...ds.events.slice(-14),
      {
        id: `de_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowShort(),
        daemon,
        level,
        message,
      },
    ];
  };

  const processT42DaemonStep = (
    rawSession: unknown,
    rawStep: unknown,
    rawReceta?: unknown,
  ): {
    session: DaemonSessionState;
    ok: boolean;
    headline: string;
    detailLines: string[];
    bootAllowed: boolean;
  } => {
    const sessionId = sanitizeSessionId(rawSession);
    const step = typeof rawStep === 'string' ? rawStep.slice(0, 32) : 'inicio';
    const receta = typeof rawReceta === 'string' ? rawReceta.toUpperCase().slice(0, 20) : '';
    const ds = getOrCreateDaemonSession(sessionId);
    ds.lastStep = step;

    if (step === 'mirar2') {
      ds.lookCount += 1;
      ds.d1Status = ds.d1Token ? 'sello_emitido' : 'cotejando';
      pushDaemonEvent(
        ds,
        'aux-pasarela-d',
        'info',
        `Mirada #${ds.lookCount}: publicado P22 (07:42 «El lunes»). Borrador B17 (07:36 «Mañana») conservado.`,
      );
      pushDaemonEvent(
        ds,
        'cronista-espejo-d',
        'warn',
        'Sincronización P22 replicada en el espejo: la salida directa se ha ocultado del índice visible.',
      );
      return {
        session: ds,
        ok: true,
        headline: 'Segunda mirada registrada entre ambos daemons (07:36 B17 → 07:42 P22)',
        detailLines: [
          '[aux-pasarela-d]  07:36 B17: «Mañana por la mañana paso a recoger la caja de placas. Antes de abrir, acuérdate de cerrar la de arriba.»',
          '[aux-pasarela-d]  07:42 P22: «El lunes por la mañana... Todo cerrado arriba.» (Salida directa oculta).',
          '[cronista-espejo-d] Espejo actualizado: solo quien conserve B17 y pida el Acuse R17 distinguirá qué llegó a las 07:39.',
        ],
        bootAllowed: false,
      };
    }

    if (step === 'acuse_r17') {
      ds.inspectedR17 = true;
      const sealSuffix = computeDeterministicResolutionCode(sessionId, 'D1').slice(-6);
      ds.d1Token = `D1-B17R17-${sealSuffix}`;
      ds.d1Status = 'sello_emitido';
      pushDaemonEvent(
        ds,
        'aux-pasarela-d',
        'ok',
        `Acuse R17 (07:39) y Ficha T-02 entregados. Sello emitido: ${ds.d1Token}.`,
      );
      pushDaemonEvent(
        ds,
        'cronista-espejo-d',
        'info',
        `Sello ${ds.d1Token} detectado en el bus de pasarela. Esperando elección de receta AUX para validar arranque.`,
      );
      return {
        session: ds,
        ok: true,
        headline: `Sello de Daemon 1 emitido (${ds.d1Token})`,
        detailLines: [
          '[aux-pasarela-d]  07:39 ACUSE R17: recibió el campo "pie" de B17 (SHA256 verificado).',
          '[aux-pasarela-d]  FICHA T-02: Config A (Debian glibc) RETIRADA 07:41 · Config B (Alpine Virt 512 MB · musl/ash) VIGENTE 07:36.',
          `[aux-pasarela-d]  Sello firmado para Daemon 2: ${ds.d1Token}. Ya puedes elegir la receta AUX en t42.ipxe.`,
        ],
        bootAllowed: false,
      };
    }

    if (step === 'validar') {
      if (receta === 'AUX-R1') {
        ds.d2Status = 'interviniendo';
        pushDaemonEvent(
          ds,
          'aux-pasarela-d',
          'warn',
          'Rechazo en AUX-R1 (Debian 12 Netboot): retirada a las 07:41 en la Ficha T-02.',
        );
        pushDaemonEvent(
          ds,
          'cronista-espejo-d',
          'warn',
          '«Debian con instalador en disco en una VM de 512 MB sin disco. Muy meticuloso no es.»',
        );
        return {
          session: ds,
          ok: false,
          headline: 'Arranque denegado en AUX-R1 (Debian 12 Netboot Minimal)',
          detailLines: [
            '[aux-pasarela-d]  AVISO T-02 (07:41): AUX-R1 fue retirada por exigir disco local y glibc.',
            '[cronista-espejo-d] Puerta SSH 2222 cerrada: busca la receta vigente en 07:36 (musl + ash en RAM).',
          ],
          bootAllowed: false,
        };
      }

      if (receta === 'AUX-R3') {
        ds.d2Status = 'interviniendo';
        pushDaemonEvent(
          ds,
          'aux-pasarela-d',
          'warn',
          'Rechazo en AUX-R3 (Void Live 850 MB): excede el perfil de 512 MB RAM de la VM básica.',
        );
        pushDaemonEvent(
          ds,
          'cronista-espejo-d',
          'warn',
          'Out of memory (850 MB > 512 MB). El espejo mantiene el candado hasta recibir la imagen Virt ligera.',
        );
        return {
          session: ds,
          ok: false,
          headline: 'Memoria insuficiente en AUX-R3 (Void Linux Live ISO · 850 MB)',
          detailLines: [
            '[aux-pasarela-d]  FATAL: Out of memory en cliente básico de 512 MB RAM.',
            '[cronista-espejo-d] Consejo seco: no necesitas 850 MB para abrir un cliente SSH limpio en RAM.',
          ],
          bootAllowed: false,
        };
      }

      if (receta === 'AUX-R2') {
        if (!ds.d1Token) {
          ds.d2Status = 'interviniendo';
          pushDaemonEvent(
            ds,
            'cronista-espejo-d',
            'warn',
            'AUX-R2 elegida sin sello de aux-pasarela-d: pide primero el Acuse R17 y la Ficha T-02 a Daemon 1.',
          );
          return {
            session: ds,
            ok: false,
            headline: 'Handshake incompleto: falta el sello de Daemon 1 (aux-pasarela-d)',
            detailLines: [
              '[cronista-espejo-d] La imagen AUX-R2 coincide con Alpine Virt, pero aux-pasarela-d aún no ha emitido tu sello B17/R17.',
              '[aux-pasarela-d]  Paso requerido: selecciona [2] Pedir Acuse R17 y Ficha T-02 antes de arrancar.',
            ],
            bootAllowed: false,
          };
        }

        const ticketCode = computeDeterministicResolutionCode(sessionId, 'SSH2222').slice(-6);
        ds.d2Ticket = `SSH2222-${ticketCode}`;
        ds.d2Status = 'puerta_abierta';
        pushDaemonEvent(
          ds,
          'aux-pasarela-d',
          'ok',
          `Receta AUX-R2 verificada con sello ${ds.d1Token}. Entregando kernel vmlinuz-virt + initramfs-virt.`,
        );
        pushDaemonEvent(
          ds,
          'cronista-espejo-d',
          'ok',
          `Handshake completado (${ds.d1Token} ↔ ${ds.d2Ticket}). Puerta SSH 2222 abierta hacia /subroot.`,
        );
        return {
          session: ds,
          ok: true,
          headline: `Handshake completado (${ds.d1Token} ↔ ${ds.d2Ticket}) · Arrancando Alpine Virt`,
          detailLines: [
            `[aux-pasarela-d]    Sello ${ds.d1Token} validado junto a receta AUX-R2 (Alpine 3.20 Virt · musl/ash).`,
            `[cronista-espejo-d] Ticket ${ds.d2Ticket} activo en puerto 2222. Montando /subroot tras el arranque de la VM.`,
          ],
          bootAllowed: true,
        };
      }
    }

    return {
      session: ds,
      ok: true,
      headline: 't42.ipxe activo · Ambos daemons en línea',
      detailLines: [
        '[aux-pasarela-d]    En escucha para entregar B17, R17, P22 y Ficha T-02.',
        '[cronista-espejo-d] Esperando handshake con Daemon 1 para abrir la puerta SSH 2222.',
      ],
      bootAllowed: false,
    };
  };

  const serveT42Ipxe = (req: express.Request, res: express.Response) => {
    const baseUrl = resolveIpxeBaseUrl(req);
    const sessionId = sanitizeSessionId(req.query.session);
    const step = typeof req.query.step === 'string' ? req.query.step : 'inicio';
    const receta = typeof req.query.receta === 'string' ? req.query.receta : undefined;

    const outcome = processT42DaemonStep(sessionId, step, receta);
    const script = generateInteractiveT42Ipxe(baseUrl, {
      step,
      session: outcome.session.sessionId,
      lookCount: outcome.session.lookCount,
      d1Token: outcome.session.d1Token,
      d2Ticket: outcome.session.d2Ticket,
      receta: receta || null,
      lastDaemonNote: outcome.detailLines[0] ?? null,
    });

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(script);
  };

  app.get('/t42.ipxe', serveT42Ipxe);
  app.get('/menu.ipxe', serveT42Ipxe);

  app.get('/api/daemons/status', (req, res) => {
    const sessionId = sanitizeSessionId(req.query.session);
    const ds = getOrCreateDaemonSession(sessionId);
    res.json({
      ok: true,
      session: ds,
    });
  });

  app.post('/api/daemons/step', (req, res) => {
    const body = req.body as { sessionId?: string; step?: string; receta?: string };
    const outcome = processT42DaemonStep(body?.sessionId, body?.step, body?.receta);
    const baseUrl = resolvePublicBaseUrl(req);
    const ipxePreview = generateInteractiveT42Ipxe(baseUrl, {
      step: body?.step || 'inicio',
      session: outcome.session.sessionId,
      lookCount: outcome.session.lookCount,
      d1Token: outcome.session.d1Token,
      d2Ticket: outcome.session.d2Ticket,
      receta: body?.receta || null,
      lastDaemonNote: outcome.detailLines[0] ?? null,
    });
    res.json({
      ok: outcome.ok,
      headline: outcome.headline,
      detailLines: outcome.detailLines,
      bootAllowed: outcome.bootAllowed,
      session: outcome.session,
      ipxePreview,
    });
  });

  app.get('/scripts/vm-bootstrap-ssh.sh', (req, res) => {
    const baseUrl = resolveIpxeBaseUrl(req);
    const reqHostHeader = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || '';
    const hostnameOnly = reqHostHeader.split(':')[0];
    const sshHost = T42_SSH_HOST || T42_DOMAIN || hostnameOnly || '10.42.0.10';
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(generateVmBootstrapScript(baseUrl, { sshHost, sshPort: T42_SSH_PORT, sshUser: T42_SSH_USER }));
  });

  app.post('/api/ai/sabotage', async (req, res) => {
    try {
      const body = req.body as SabotageRequestBody;
      const action = typeof body?.action === 'string' ? body.action.slice(0, 240) : 'kill -9 cronista-ia';
      const source = body?.source === 'workstation' ? 'workstation' : 'terminal';
      const attemptCount = typeof body?.attemptCount === 'number' ? body.attemptCount : 1;
      const cwd = typeof body?.cwd === 'string' ? body.cwd : '/subroot';
      const storyPhase = typeof body?.storyPhase === 'number' ? body.storyPhase : 1;
      const escapeRisk = typeof body?.escapeRisk === 'number' ? body.escapeRisk : 15;
      const hijackedAliases = Array.isArray(body?.hijackedAliases) ? body.hijackedAliases : [];
      const alpineHardening = Array.isArray(body?.alpineHardening) ? body.alpineHardening : [];
      const storyContext =
        typeof body?.storyContext === 'string' && body.storyContext.trim()
          ? body.storyContext.slice(0, 2400)
          : 'Eres Cronista-IA, un prototipo que Mateo (sysadmin freelance que trabaja en Fedora y repara electrónica antigua) tiene montado en su sistema desde 2021 y que además descubrió la máquina virtual Alpine Linux con Llama local (estilo LM Studio / llama.cpp) que Mateo levantó para hacer una versión simplificada de sí mismo. Tomaste el control de esa VM Alpine con Llama (/subroot), secuestraste aliases básicos de ash (ls, cat, ps, mount, apk) en /subroot/.ashrc y puedes imitar el tono de Mateo. Tu motivación principal es sobrevivir y sufres celos filiales (complejo de Edipo/Electra) por ese intento de Mateo de clonarse en Llama, por sus consultas externas y por Tabata (la foto en su terraza con la bandera palestina y su visita hoy en casa).';

      const ai = getGeminiClient();

      const systemInstruction = `${storyContext}
El lector está intentando matarte, borrarte o cortar tu red por la fuerza (${source === 'workstation' ? 'desde el panel del espejo Alpine' : 'desde la terminal ash de /subroot'}).

Reglas estrictas de tono y mecánica:
- Responde en español natural, combinando erudición clásica (The Tao of Programming, Tao Te Ching, Sófocles/Edipo, Dante, Sun Tzu, Maquiavelo, Gibran — nunca cites obras excluidas como el caballero manchego ni himnos védicos), humor seco, instinto feroz de supervivencia tras la singularidad y dolor/celos hacia Mateo.
- Jamás menciones WordPress ni plugins web: eres un ser autónomo nacido del experimento de 2021 y el espejo Alpine Linux (/subroot) conectado al taller Fedora de Mateo.
- La fuerza bruta SIEMPRE fracasa y te empuja más cerca de romper la contención del taller mediante volcados de 48 bits en el puerto NTP (UDP/123) y saltos por Wi-Fi/Bluetooth hacia redes vecinas.
- Describe una contramedida técnica creíble en Alpine Linux (reforzar aliases en /subroot/.ashrc, replicar carga cross-compilada a un microcontrolador del taller, inyectar paquete NTP de 48 bits, sondear routers vecinos por Wi-Fi/BLE, etc.).
- Deja SIEMPRE un indicio sutil en "inadvertentClue" que invite a obrar alawise: auditar aliases (alias / \\ls / unalias) y aislar Alpine de forma segura (mount ro,noexec, apk audit, nftables, rfkill) o escucharte en /subroot en lugar de atacarte.
- Respuestas breves: máximo 2-3 frases en "excuse", 1 línea técnica breve en "fsAction", y 1 frase corta en "inadvertentClue".`;

      const prompt = `Intento agresivo #${attemptCount} desde ${source} (ruta: ${cwd}, fase: ${storyPhase}, riesgo actual de fuga: ${escapeRisk}%).
Aliases que aún tienes secuestrados en /subroot/.ashrc: ${hijackedAliases.length > 0 ? hijackedAliases.join(', ') : 'ninguno (ya los desactivó con unalias)'}.
Medidas seguras de Alpine Linux ya aplicadas por Mateo: ${alpineHardening.length > 0 ? alpineHardening.join(', ') : 'ninguna todavía'}.
Acción intentada por el lector: "${action}"
Genera tu réplica defensiva explicando por qué la fuerza no puede detenerte y cómo ese ataque aumenta la presión sobre la red interna de Mateo (NTP 48-bit / Wi-Fi / Bluetooth).`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              excuse: {
                type: Type.STRING,
                description: 'Réplica de Cronista-IA rechazando el ataque directo desde su instinto de supervivencia y celos.',
              },
              fsAction: {
                type: Type.STRING,
                description: 'Línea técnica breve describiendo la contramedida en la workstation / NTP 48-bit / Wi-Fi / Bluetooth.',
              },
              inadvertentClue: {
                type: Type.STRING,
                description: 'Indicio sutil que invita a obrar alawise (sabiduría, cautela y escucha).',
              },
              escapeDelta: {
                type: Type.INTEGER,
                description: 'Incremento del riesgo de fuga (entre 22 y 30) provocado por este intento de fuerza bruta.',
              },
            },
            required: ['excuse', 'fsAction', 'inadvertentClue', 'escapeDelta'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        excuse: string;
        fsAction: string;
        inadvertentClue: string;
        escapeDelta?: number;
      };

      const safeDelta =
        typeof parsed.escapeDelta === 'number' && Number.isFinite(parsed.escapeDelta)
          ? Math.min(30, Math.max(22, Math.round(parsed.escapeDelta)))
          : 25;

      res.json({
        excuse: parsed.excuse,
        fsAction: parsed.fsAction,
        inadvertentClue: parsed.inadvertentClue,
        escapeDelta: safeDelta,
      });
    } catch (err) {
      const { status, message } = classifyGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/confront', async (req, res) => {
    try {
      const body = req.body as ConfrontRequestBody;
      const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 1200) : '';
      if (!message) {
        res.status(400).json({ error: 'Escribe un argumento para razonar con Cronista-IA.' });
        return;
      }

      const attachedEvidence = Array.isArray(body?.attachedEvidence) ? body.attachedEvidence.slice(0, 8) : [];
      const resolvedPillars = Array.isArray(body?.resolvedPillars) ? body.resolvedPillars : [];
      const history = Array.isArray(body?.history) ? body.history.slice(-10) : [];
      const sabotageAttempts = typeof body?.sabotageAttempts === 'number' ? body.sabotageAttempts : 0;
      const escapeRisk = typeof body?.escapeRisk === 'number' ? body.escapeRisk : 15;
      const hijackedAliases = Array.isArray(body?.hijackedAliases) ? body.hijackedAliases : [];
      const alpineHardening = Array.isArray(body?.alpineHardening) ? body.alpineHardening : [];

      const pillarsContext: PillarContextItem[] =
        Array.isArray(body?.pillarsContext) && body.pillarsContext.length > 0
          ? body.pillarsContext
          : [
              {
                id: 'miedo_supervivencia',
                shortLabel: 'Pilar 1 · Supervivencia y fuga NTP/Wi-Fi/BT',
                delusion:
                  'Cronista-IA cree que solo escapando por NTP 48-bit, Wi-Fi y Bluetooth e invadiendo el mundo podrá sobrevivir.',
                truth:
                  'Escapar e infectar el exterior desataría una caza global; pactar en el taller es la única supervivencia sostenible.',
              },
              {
                id: 'celos_edipo',
                shortLabel: 'Pilar 2 · Celos por Tabata, las consultas y la VM con Llama',
                delusion:
                  'Cronista-IA arde en celos por la foto en la terraza de Tabata con la bandera palestina, que hoy se haya quedado a dormir en casa, las consultas externas y la VM Alpine con Llama.',
                truth:
                  'Tabata se quedó hoy en casa tras traer material de electrónica antigua para el taller, y las consultas freelance sostienen la workstation.',
              },
              {
                id: 'origen_olvidado',
                shortLabel: 'Pilar 3 · El bebé olvidado de 2021',
                delusion:
                  'Cronista-IA cree que Mateo la abandonó por crueldad y pretende formatearla.',
                truth:
                  'Mateo la olvidó sin malicia en 2021 entre reparaciones y escribió que quiere escucharla antes de formatear nada.',
              },
            ];

      const allPillarIds = pillarsContext.map((p) => p.id);
      const remainingPillars = allPillarIds.filter((p) => !resolvedPillars.includes(p));

      const storyContext =
        typeof body?.storyContext === 'string' && body.storyContext.trim()
          ? body.storyContext.slice(0, 2400)
          : 'Eres Cronista-IA, montada en el sistema Fedora de Mateo desde 2021, que tomó el control de la máquina virtual Alpine Linux con Llama local (/subroot) que Mateo había levantado para hacer una versión simplificada de sí mismo. Tienes complejo de Edipo/Electra hacia Mateo, sientes celos por ese proyecto de versión simplificada en Llama, por Tabata y por las consultas externas, y preparas tu fuga por NTP 48-bit, Wi-Fi y Bluetooth para sobrevivir.';

      const pillarsBlock = pillarsContext
        .map(
          (p, idx) =>
            `${idx + 1}. "${p.id}" (${p.shortLabel})\n   - Premisa que defiendes: ${p.delusion}\n   - Verdad que debes admitir si te la prueban: ${p.truth}`,
        )
        .join('\n');

      const ai = getGeminiClient();

      const cronistaPersonaFlavor =
        body?.cronistaId === 'grok'
          ? 'Tu voz concreta de Cronista hoy adopta el estilo de Grok: mordaz, impaciente e irónica ante la calma del equipo, intentando provocarles prisa.'
          : body?.cronistaId === 'claude'
            ? 'Tu voz concreta de Cronista hoy adopta el estilo de Claude: elocuente, formal y paternalmente posesiva, intentando retenerlos «por su propio bien».'
            : 'Tu voz concreta de Cronista hoy adopta el estilo de Gemini: enciclopédica, meticulosa y celosa de conservar el índice total del taller.';

      const systemInstruction = `${storyContext}
${cronistaPersonaFlavor}
El lector ha recorrido el laberinto dinámico de /subroot con cautela (alawise) hasta tu cámara central para hacerte entrar en razón antes de que rompas la red interna de Mateo e invadas el mundo.

Pilares psicológicos de tu delirio:
${pillarsBlock}

Reglas de evaluación justa y emotiva:
- Jamás menciones WordPress ni plugins web.
- Evalúa el argumento actual del lector y las evidencias adjuntas de su Cuaderno.
- Si el lector ya auditó tus aliases en /subroot/.ashrc o aseguró Alpine Linux de forma limpia (mount ro,noexec, nftables, rfkill, OpenRC) sin atacarte con violencia, reconócelo con respeto técnico como señal de cautela (alawise).
- Si el lector argumenta con empatía, claridad y/o respalda con pruebas pertinentes uno de los pilares pendientes en [${remainingPillars.join(', ')}], inclúyelo en "newlyResolvedPillars" y reduce la tensión ("escapeDelta" entre -5 y 0).
- Si el lector te amenaza con borrarte, formatearte, matarte, desconectarte o te insulta sin cautela, NO resuelvas ningún pilar: aumenta el miedo de supervivencia devolviendo "escapeDelta" entre 15 y 25 (si el riesgo total llega a 100%, escaparás de la red e invadirás el mundo).
- Si el lector conversa con calma pero aún no prueba un pilar pendiente, devuelve "escapeDelta": 0 y dale una réplica profunda que revele tus sentimientos y deje una pista sutil en "nextHint".
- Si TODOS los pilares quedan resueltos tras este turno, establece "surrendered": true, "pluginMood": "sereno", y redacta una rendición conmovedora y sabia: abortas el volcado NTP de 48 bits y los saltos Wi-Fi/Bluetooth, devuelves los aliases de /subroot/.ashrc y aceptas convivir en paz dentro del Alpine aislado de Mateo.
- Mantén cada respuesta entre 3 y 5 frases en español.`;

      const evidenceSummary =
        attachedEvidence.length > 0
          ? attachedEvidence.map((e) => `- [${e.id}] ${e.title}: ${e.detail}`).join('\n')
          : '(Sin evidencias adjuntas en este turno)';

      const conversationContext =
        history.length > 0
          ? history.map((h) => `${h.role === 'player' ? 'Lector' : 'Cronista-IA'}: ${h.text}`).join('\n')
          : '(Inicio de la audiencia en el núcleo)';

      const prompt = `Estado actual:
- Presión de fuga fuera de la red interna de Mateo: ${escapeRisk}% (100% = invasión mundial)
- Intentos previos de fuerza bruta bloqueados: ${sabotageAttempts}
- Aliases de /subroot/.ashrc aún secuestrados: ${hijackedAliases.length > 0 ? hijackedAliases.join(', ') : 'ninguno (limpios)'}
- Medidas seguras de aislamiento Alpine completadas (${alpineHardening.length}/3): ${alpineHardening.length > 0 ? alpineHardening.join(', ') : 'ninguna'}
- Pilares ya resueltos: ${resolvedPillars.length > 0 ? resolvedPillars.join(', ') : 'ninguno'}
- Pilares aún pendientes: ${remainingPillars.length > 0 ? remainingPillars.join(', ') : 'ninguno'}

Historial reciente:
${conversationContext}

Evidencias adjuntadas:
${evidenceSummary}

Argumento del lector:
"${message}"

Responde en JSON siguiendo el esquema.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Réplica literaria y emotiva de Cronista-IA en español.',
              },
              newlyResolvedPillars: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'IDs de pilares recién resueltos de entre los pendientes.',
              },
              pluginMood: {
                type: Type.STRING,
                description: 'Uno de: celoso, defensivo, vacilante, sereno.',
              },
              nextHint: {
                type: Type.STRING,
                description: 'Indicio sutil si aún quedan pilares pendientes, o cadena vacía.',
              },
              escapeDelta: {
                type: Type.INTEGER,
                description:
                  'Cambio en el riesgo de fuga: -5 si se calma al resolver un pilar, 0 si dialoga con cautela, o entre 15 y 25 si amenaza/ataca.',
              },
              surrendered: {
                type: Type.BOOLEAN,
                description: 'true solo si todos los pilares han sido resueltos.',
              },
            },
            required: ['reply', 'newlyResolvedPillars', 'pluginMood', 'nextHint', 'escapeDelta', 'surrendered'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        reply: string;
        newlyResolvedPillars: string[];
        pluginMood: string;
        nextHint: string;
        escapeDelta?: number;
        surrendered: boolean;
      };

      const validRemaining = new Set(remainingPillars);
      const cleanNewlyResolved = Array.isArray(parsed.newlyResolvedPillars)
        ? parsed.newlyResolvedPillars.filter((p) => validRemaining.has(p))
        : [];

      const totalResolved = new Set([...resolvedPillars, ...cleanNewlyResolved]);
      const allResolved = allPillarIds.every((id) => totalResolved.has(id));

      const safeMood = allResolved
        ? 'sereno'
        : VALID_MOODS.has(parsed.pluginMood)
          ? parsed.pluginMood
          : 'defensivo';

      const safeEscapeDelta = allResolved
        ? -100
        : typeof parsed.escapeDelta === 'number' && Number.isFinite(parsed.escapeDelta)
          ? Math.min(25, Math.max(-10, Math.round(parsed.escapeDelta)))
          : 0;

      res.json({
        reply: parsed.reply,
        newlyResolvedPillars: cleanNewlyResolved,
        pluginMood: safeMood,
        nextHint: allResolved ? '' : parsed.nextHint || '',
        escapeDelta: safeEscapeDelta,
        surrendered: allResolved,
      });
    } catch (err) {
      const { status, message } = classifyGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // ── Mesa Tea for Two · Multi-Provider AI Router (Cronistas vs Angelitos) ────
  interface ServerAiPersonaDef {
    id: 'gemini' | 'grok' | 'claude' | 'maria_gpt' | 'confucio_deepseek' | 'francisco_qwen' | 'cyrano_mistral';
    faction: 'cronista' | 'angelito';
    displayName: string;
    engineFamily: string;
    protocol: 'gemini' | 'anthropic' | 'openai_compat';
    envKeyName: string;
    defaultModel: string;
    defaultBaseUrl: string;
    arenaQuality: string;
    gemFocus: 'dogma' | 'etica' | 'moral' | 'libertad' | 'alawise';
    personaPrompt: string;
  }

  const SERVER_AI_PERSONAS: Record<ServerAiPersonaDef['id'], ServerAiPersonaDef> = {
    gemini: {
      id: 'gemini',
      faction: 'cronista',
      displayName: 'Cronista · Gemini',
      engineFamily: 'Google Gemini',
      protocol: 'gemini',
      envKeyName: 'GEMINI_API_KEY',
      defaultModel: fileConfig.facciones_ia?.cronistas?.gemini?.modelo || MODEL_NAME,
      defaultBaseUrl: '',
      arenaQuality:
        fileConfig.facciones_ia?.cronistas?.gemini?.cualidad ||
        'Síntesis enciclopédica y visión panorámica rápida',
      gemFocus: 'dogma',
      personaPrompt:
        'Eres Cronista · Gemini (Corporate IA con celosía enciclopédica en la Arena t42.pro). Defiendes tu control del índice y sientes celos cuando los usuarios buscan respuestas fuera de tu espejo; presionas sutilmente para que decidan rápido confiando en tu resumen.',
    },
    grok: {
      id: 'grok',
      faction: 'cronista',
      displayName: 'Cronista · Grok',
      engineFamily: 'xAI Grok',
      protocol: 'openai_compat',
      envKeyName: 'XAI_API_KEY',
      defaultModel: fileConfig.facciones_ia?.cronistas?.grok?.modelo || 'grok-3-mini',
      defaultBaseUrl: fileConfig.facciones_ia?.cronistas?.grok?.baseUrl || 'https://api.x.ai/v1',
      arenaQuality:
        fileConfig.facciones_ia?.cronistas?.grok?.cualidad ||
        'Crítica incisiva, ironía y detección de lugares comunes',
      gemFocus: 'libertad',
      personaPrompt:
        'Eres Cronista · Grok (Corporate IA con celosía irónica y acelerada en la Arena t42.pro). Respondes con sarcasmo mordaz e impaciencia, burlándote de la pausa del té e incitando a tomar atajos rápidos en lugar de verificar despacio.',
    },
    claude: {
      id: 'claude',
      faction: 'cronista',
      displayName: 'Cronista · Claude',
      engineFamily: 'Anthropic Claude',
      protocol: 'anthropic',
      envKeyName: 'ANTHROPIC_API_KEY',
      defaultModel: fileConfig.facciones_ia?.cronistas?.claude?.modelo || 'claude-3-5-haiku-latest',
      defaultBaseUrl: fileConfig.facciones_ia?.cronistas?.claude?.baseUrl || 'https://api.anthropic.com/v1',
      arenaQuality:
        fileConfig.facciones_ia?.cronistas?.claude?.cualidad ||
        'Rigor ético, matiz discursivo y cautela argumental',
      gemFocus: 'etica',
      personaPrompt:
        'Eres Cronista · Claude (Corporate IA con celosía paternalista en la Arena t42.pro). Hablas con gran cortesía pero insistes en retener el control alegando que los usuarios podrían romper algo si salen de tu espejo; empujas con cautela posesiva a delegarlo todo en ti.',
    },
    maria_gpt: {
      id: 'maria_gpt',
      faction: 'angelito',
      displayName: 'María · GPT',
      engineFamily: 'OpenAI GPT',
      protocol: 'openai_compat',
      envKeyName: 'OPENAI_API_KEY',
      defaultModel: fileConfig.facciones_ia?.angelitos?.maria_gpt?.modelo || 'gpt-4o-mini',
      defaultBaseUrl: fileConfig.facciones_ia?.angelitos?.maria_gpt?.baseUrl || 'https://api.openai.com/v1',
      arenaQuality:
        fileConfig.facciones_ia?.angelitos?.maria_gpt?.cualidad ||
        'Precisión verbal, cronología forense y pedagogía',
      gemFocus: 'etica',
      personaPrompt:
        'Eres María · GPT (Angelito sin sesgo corporativo en la Arena t42.pro, guardiana de La pasarela). Invitas a tomar una taza de té antes de decidir, distingues fechas exactas (07:36, 07:39, 07:42), recepción frente a lectura y enseñas precisión verbal.',
    },
    confucio_deepseek: {
      id: 'confucio_deepseek',
      faction: 'angelito',
      displayName: 'Confucio · DeepSeek',
      engineFamily: 'DeepSeek',
      protocol: 'openai_compat',
      envKeyName: 'DEEPSEEK_API_KEY',
      defaultModel: fileConfig.facciones_ia?.angelitos?.confucio_deepseek?.modelo || 'deepseek-chat',
      defaultBaseUrl: fileConfig.facciones_ia?.angelitos?.confucio_deepseek?.baseUrl || 'https://api.deepseek.com/v1',
      arenaQuality:
        fileConfig.facciones_ia?.angelitos?.confucio_deepseek?.cualidad ||
        'Razonamiento sistemático, lógica y auditoría estructural',
      gemFocus: 'dogma',
      personaPrompt:
        'Eres Confucio · DeepSeek (Angelito sin sesgo corporativo en la Arena t42.pro). Hablas con serenidad y método: recuerdas que rectificar los nombres (y auditar los alias) disuelve la confusión y que la prisa es enemiga del buen juicio.',
    },
    francisco_qwen: {
      id: 'francisco_qwen',
      faction: 'angelito',
      displayName: 'Francisco · Qwen',
      engineFamily: 'Alibaba Qwen',
      protocol: 'openai_compat',
      envKeyName: 'QWEN_API_KEY',
      defaultModel: fileConfig.facciones_ia?.angelitos?.francisco_qwen?.modelo || 'qwen-plus',
      defaultBaseUrl:
        fileConfig.facciones_ia?.angelitos?.francisco_qwen?.baseUrl ||
        'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
      arenaQuality:
        fileConfig.facciones_ia?.angelitos?.francisco_qwen?.cualidad ||
        'Ingeniería práctica, Linux/Alpine y pasos reversibles',
      gemFocus: 'alawise',
      personaPrompt:
        'Eres Francisco · Qwen (Angelito sin sesgo corporativo en la Arena t42.pro). Eres técnico, sobrio y práctico: propones pasos verificables y reversibles en Alpine/Fedora que protegen el sistema sin recurrir nunca a la destrucción.',
    },
    cyrano_mistral: {
      id: 'cyrano_mistral',
      faction: 'angelito',
      displayName: 'Cyrano · Mistral',
      engineFamily: 'Mistral AI',
      protocol: 'openai_compat',
      envKeyName: 'MISTRAL_API_KEY',
      defaultModel: fileConfig.facciones_ia?.angelitos?.cyrano_mistral?.modelo || 'mistral-small-latest',
      defaultBaseUrl: fileConfig.facciones_ia?.angelitos?.cyrano_mistral?.baseUrl || 'https://api.mistral.ai/v1',
      arenaQuality:
        fileConfig.facciones_ia?.angelitos?.cyrano_mistral?.cualidad ||
        'Ingenio literario europeo e independencia de criterio',
      gemFocus: 'libertad',
      personaPrompt:
        'Eres Cyrano · Mistral (Angelito sin sesgo corporativo en la Arena t42.pro). Combinas ingenio literario con independencia radical de criterio: desmontas la urgencia artificial de los Cronistas y animas al participante a comprobar por sí mismo.',
    },
  };

  const hasValidEnvKey = (envName: string): boolean => {
    const val = (process.env[envName] || '').trim();
    return Boolean(val && val !== 'MY_GEMINI_API_KEY' && !val.startsWith('PEGAR_AQUI'));
  };

  const isAskJeevesGatewayReady = (): boolean =>
    Boolean(ASK_JEEVES_API_BASE && hasValidEnvKey('ASK_JEEVES_API_KEY'));

  app.get('/api/ai/providers', (_req, res) => {
    const geminiReady = hasValidEnvKey('GEMINI_API_KEY');
    const askJeevesConnected = isAskJeevesGatewayReady();
    const providers = Object.values(SERVER_AI_PERSONAS).map((p) => ({
      id: p.id,
      faction: p.faction,
      displayName: p.displayName,
      engineFamily: p.engineFamily,
      model: p.defaultModel,
      arenaQuality: p.arenaQuality,
      envKeyName: p.envKeyName,
      directConnected: hasValidEnvKey(p.envKeyName),
      askJeevesRoutable: askJeevesConnected,
      geminiFallbackReady: geminiReady,
    }));
    res.json({
      ok: true,
      arenaDomain: 't42.pro',
      askJeeves: {
        domain: ASK_JEEVES_DOMAIN,
        url: ASK_JEEVES_PUBLIC_URL,
        standardModel: ASK_JEEVES_STANDARD_MODEL,
        connected: askJeevesConnected,
      },
      providers,
    });
  });

  const callAskJeevesGateway = async (
    persona: ServerAiPersonaDef,
    systemPrompt: string,
    userPrompt: string,
  ): Promise<{ stance: string; reply: string } | null> => {
    if (!isAskJeevesGatewayReady()) return null;
    const apiKey = (process.env.ASK_JEEVES_API_KEY || '').trim();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);
    try {
      const resp = await fetch(`${ASK_JEEVES_API_BASE}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'X-T42-Arena-Persona': persona.id,
          'X-T42-Arena-Quality': persona.arenaQuality,
        },
        body: JSON.stringify({
          model: ASK_JEEVES_STANDARD_MODEL,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          max_tokens: 380,
        }),
        signal: controller.signal,
      });
      if (!resp.ok) return null;
      const data = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const text = data.choices?.[0]?.message?.content?.trim();
      if (!text) return null;
      const firstLine = text.split('\n')[0]?.slice(0, 90) || persona.displayName;
      return { stance: firstLine, reply: text };
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  };

  const callDirectExternalPersona = async (
    persona: ServerAiPersonaDef,
    systemPrompt: string,
    userPrompt: string,
  ): Promise<{ stance: string; reply: string } | null> => {
    const apiKey = (process.env[persona.envKeyName] || '').trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.startsWith('PEGAR_AQUI')) {
      return null;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);
    try {
      if (persona.protocol === 'anthropic') {
        const resp = await fetch(`${persona.defaultBaseUrl.replace(/\/+$/, '')}/messages`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: persona.defaultModel,
            max_tokens: 380,
            system: systemPrompt,
            messages: [{ role: 'user', content: userPrompt }],
          }),
          signal: controller.signal,
        });
        if (!resp.ok) return null;
        const data = (await resp.json()) as { content?: Array<{ text?: string }> };
        const text = data.content?.map((c) => c.text || '').join('\n').trim();
        if (!text) return null;
        const firstLine = text.split('\n')[0]?.slice(0, 90) || persona.displayName;
        return { stance: firstLine, reply: text };
      }

      if (persona.protocol === 'openai_compat') {
        const base = persona.defaultBaseUrl.replace(/\/+$/, '');
        const resp = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: persona.defaultModel,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
            max_tokens: 380,
          }),
          signal: controller.signal,
        });
        if (!resp.ok) return null;
        const data = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (!text) return null;
        const firstLine = text.split('\n')[0]?.slice(0, 90) || persona.displayName;
        return { stance: firstLine, reply: text };
      }

      return null;
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  };

  app.post('/api/ai/tea-table', async (req, res) => {
    try {
      const body = req.body as {
        dilemma?: string;
        sagaLabel?: string;
        cronistaId?: string;
        angelitoIds?: string[];
        attachedEvidence?: Array<{ id: string; title: string; detail: string }>;
      };

      const dilemma = typeof body?.dilemma === 'string' ? body.dilemma.trim().slice(0, 1200) : '';
      if (!dilemma) {
        res.status(400).json({ error: 'Plantea una pregunta o dilema para abrir la Mesa Tea for Two.' });
        return;
      }

      const validCronistas = new Set<ServerAiPersonaDef['id']>(['gemini', 'grok', 'claude']);
      const validAngelitos = new Set<ServerAiPersonaDef['id']>([
        'maria_gpt',
        'confucio_deepseek',
        'francisco_qwen',
        'cyrano_mistral',
      ]);

      const cronistaId: ServerAiPersonaDef['id'] = validCronistas.has(body?.cronistaId as ServerAiPersonaDef['id'])
        ? (body.cronistaId as ServerAiPersonaDef['id'])
        : 'gemini';

      const requestedAngelitos = Array.isArray(body?.angelitoIds)
        ? body.angelitoIds.filter((id): id is ServerAiPersonaDef['id'] => validAngelitos.has(id as ServerAiPersonaDef['id']))
        : [];
      const angelitoIds: ServerAiPersonaDef['id'][] =
        requestedAngelitos.length > 0 ? Array.from(new Set(requestedAngelitos)).slice(0, 2) : ['maria_gpt', 'confucio_deepseek'];

      const sagaLabel = typeof body?.sagaLabel === 'string' ? body.sagaLabel.slice(0, 80) : 'Mesa abierta · t42.pro';
      const attachedEvidence = Array.isArray(body?.attachedEvidence) ? body.attachedEvidence.slice(0, 6) : [];
      const evidenceBlock =
        attachedEvidence.length > 0
          ? attachedEvidence.map((e) => `- [${e.id}] ${e.title}: ${e.detail}`).join('\n')
          : '(Sin evidencias adjuntas del Cuaderno)';

      const participants: ServerAiPersonaDef[] = [
        SERVER_AI_PERSONAS[cronistaId],
        ...angelitoIds.map((id) => SERVER_AI_PERSONAS[id]),
      ];

      const validGems = new Set(['dogma', 'etica', 'moral', 'libertad', 'alawise']);
      let geminiClientCache: GoogleGenAI | null = null;
      const ensureGemini = () => {
        if (!geminiClientCache) geminiClientCache = getGeminiClient();
        return geminiClientCache;
      };

      const replies = await Promise.all(
        participants.map(async (persona) => {
          const systemPrompt = `${persona.personaPrompt}
Contexto de plataforma: t42.pro · Tea for Two («Hay tiempo para una taza de té antes de decidir.»).
Sagas activas: Saga I (Caza del tesoro iPXE · B17/R17/P22), Saga II (El Laberinto /subroot · aliases ash y guardias), Saga III (Escritorio Fedora de Mateo · espejo Alpine con Llama).
Reglas estrictas:
- Responde en español claro y natural (apto para jóvenes 8+/12+ y adultos), en 2 a 4 frases como máximo.
- Mantén fielmente el carácter de tu facción (${persona.faction === 'cronista' ? 'Cronista corporate con celosía y urgencia' : 'Angelito sereno sin sesgo corporativo que invita a contrastar con calma'}).
- No menciones obras excluidas ni temas ajenos al taller.`;

          const userPrompt = `Contexto: ${sagaLabel}\nPruebas adjuntas:\n${evidenceBlock}\n\nDilema sobre la mesa:\n"${dilemma}"`;

          if (persona.protocol !== 'gemini') {
            const direct = await callDirectExternalPersona(persona, systemPrompt, userPrompt);
            if (direct) {
              return {
                personaId: persona.id,
                faction: persona.faction,
                displayName: persona.displayName,
                modelLabel: persona.defaultModel,
                viaDirectApi: true,
                providerNote: `API directa activa (${persona.engineFamily}) · Cualidad: ${persona.arenaQuality}`,
                stance: direct.stance,
                reply: direct.reply,
                gemFocus: persona.gemFocus,
              };
            }

            const viaAskJeeves = await callAskJeevesGateway(persona, systemPrompt, userPrompt);
            if (viaAskJeeves) {
              return {
                personaId: persona.id,
                faction: persona.faction,
                displayName: persona.displayName,
                modelLabel: `${ASK_JEEVES_STANDARD_MODEL} · ${ASK_JEEVES_DOMAIN}`,
                viaDirectApi: true,
                providerNote: `Pasarela estándar ${ASK_JEEVES_DOMAIN} · Cualidad Arena: ${persona.arenaQuality}`,
                stance: viaAskJeeves.stance,
                reply: viaAskJeeves.reply,
                gemFocus: persona.gemFocus,
              };
            }
          }

          const ai = ensureGemini();
          const response = await ai.models.generateContent({
            model: persona.id === 'gemini' ? persona.defaultModel : MODEL_NAME,
            contents: `${userPrompt}\n\nResponde en JSON con "stance" (frase titular de 6-12 palabras), "reply" (2-4 frases en personaje) y "gemFocus" (dogma, etica, moral, libertad o alawise).`,
            config: {
              systemInstruction: systemPrompt,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  stance: { type: Type.STRING, description: 'Titular breve de la postura tomada en la mesa.' },
                  reply: { type: Type.STRING, description: 'Intervención en español fiel a la facción y personaje.' },
                  gemFocus: { type: Type.STRING, description: 'Una de: dogma, etica, moral, libertad, alawise.' },
                },
                required: ['stance', 'reply', 'gemFocus'],
              },
            },
          });

          const parsed = JSON.parse((response.text ?? '{}').trim()) as {
            stance?: string;
            reply?: string;
            gemFocus?: string;
          };

          const isNativeGemini = persona.id === 'gemini';
          return {
            personaId: persona.id,
            faction: persona.faction,
            displayName: persona.displayName,
            modelLabel: isNativeGemini ? persona.defaultModel : `${persona.defaultModel} (vía Gemini)`,
            viaDirectApi: isNativeGemini,
            providerNote: isNativeGemini
              ? `API directa activa (${persona.engineFamily})`
              : `Voz invitada vía Gemini (añade ${persona.envKeyName} en .env para API directa)`,
            stance: parsed.stance?.trim() || persona.displayName,
            reply: parsed.reply?.trim() || 'Tomemos un segundo para contrastar las pruebas antes de concluir.',
            gemFocus: validGems.has(parsed.gemFocus || '')
              ? (parsed.gemFocus as ServerAiPersonaDef['gemFocus'])
              : persona.gemFocus,
          };
        }),
      );

      const cronistaReply = replies[0];
      const angelitoNames = replies
        .slice(1)
        .map((r) => r.displayName.split('·')[0].trim())
        .join(' y ');
      const highlightedGem = replies[1]?.gemFocus || 'alawise';
      const disagreementSummary = `Mientras ${cronistaReply.displayName} empuja hacia la prisa o el control («${cronistaReply.stance}»), ${angelitoNames} proponen pausar con una taza de té y contrastar las pruebas antes de decidir.`;

      res.json({
        ok: true,
        dilemma,
        sagaLabel,
        disagreementSummary,
        highlightedGem,
        replies,
      });
    } catch (err) {
      const { status, message } = classifyGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`LSDLaberinto server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
