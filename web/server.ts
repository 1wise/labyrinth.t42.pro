import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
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
    version?: string;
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
  fox_pasarela?: {
    dominio?: string;
    url?: string;
    repositorioPropio?: boolean;
    githubUrl?: string;
    libroUrl?: string;
    cazaUrl?: string;
    jugarUrl?: string;
    ipxeUrl?: string;
    protocoloHandoff?: string;
    origenesConfianza?: string[];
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
  zorro_ia?: {
    protocoloVersion?: string;
    limiteTokensLocal?: number;
    gemmaLocalUrl?: string;
    gemmaLocalModel?: string;
    triadaRoles?: Record<string, string>;
    motoresExcalibur?: Record<
      string,
      {
        id?: string;
        name?: string;
        vendor?: string;
        protocol?: string;
        envKeyName?: string;
        defaultModel?: string;
        defaultBaseUrl?: string;
        role?: string;
      }
    >;
    geminiModel?: string;
    motorPorDefecto?: string;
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
    fox_pasarela: { ...base.fox_pasarela, ...catalog.fox_pasarela, ...local.fox_pasarela },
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
    zorro_ia: { ...base.zorro_ia, ...catalog.zorro_ia, ...local.zorro_ia },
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

function sanitizeLoopbackOrHttpsUrl(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const isHttps = parsed.protocol === 'https:';
    const isLoopbackHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname.startsWith('127.'));
    if (!isHttps && !isLoopbackHttp) return '';
    return trimmed.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

type ExcaliburLocalModelId =
  | 'local_gemma'
  | 'local_qwen'
  | 'local_deepseek'
  | 'local_ministral'
  | 'local_gpt_oss'
  | 'local_llama';

interface ExcaliburLocalModelSpec {
  id: ExcaliburLocalModelId;
  name: string;
  vendor: string;
  protocol: 'openai_compat';
  envKeyName: string;
  defaultModel: string;
  defaultBaseUrl: string;
  role: string;
}

const DEFAULT_EXCALIBUR_LOCAL_MODELS: Record<ExcaliburLocalModelId, ExcaliburLocalModelSpec> = {
  local_gemma: {
    id: 'local_gemma',
    name: 'Excalibur · Gemma 3 12B',
    vendor: 'llama-server (17001)',
    protocol: 'openai_compat',
    envKeyName: '',
    defaultModel: 'gemma-3-12b-it-Q4_K_M.gguf',
    defaultBaseUrl: 'http://127.0.10.1:17001/v1',
    role: 'Mariane · desvela la historia en función del usuario',
  },
  local_qwen: {
    id: 'local_qwen',
    name: 'Excalibur · Qwen3 4B',
    vendor: 'llama-server (17002)',
    protocol: 'openai_compat',
    envKeyName: '',
    defaultModel: 'Qwen3-4B-Q4_K_M.gguf',
    defaultBaseUrl: 'http://127.0.10.1:17002/v1',
    role: 'Miniyo.v2 · manifestación de libertad del usuario',
  },
  local_deepseek: {
    id: 'local_deepseek',
    name: 'Excalibur · DeepSeek R1 7B',
    vendor: 'llama-server (17003)',
    protocol: 'openai_compat',
    envKeyName: '',
    defaultModel: 'DeepSeek-R1-Distill-Qwen-7B-Q4_K_M.gguf',
    defaultBaseUrl: 'http://127.0.10.1:17003/v1',
    role: 'Auditoría lógica y cadena de pruebas',
  },
  local_ministral: {
    id: 'local_ministral',
    name: 'Excalibur · Ministral 3 8B',
    vendor: 'llama-server (17004)',
    protocol: 'openai_compat',
    envKeyName: '',
    defaultModel: 'Ministral-3-8B-Instruct-2512-Q4_K_M.gguf',
    defaultBaseUrl: 'http://127.0.10.1:17004/v1',
    role: 'Síntesis narrativa y lectura del margen',
  },
  local_gpt_oss: {
    id: 'local_gpt_oss',
    name: 'Excalibur · GPT-OSS 20B',
    vendor: 'llama-server (17005)',
    protocol: 'openai_compat',
    envKeyName: '',
    defaultModel: 'gpt-oss-20b-MXFP4.gguf',
    defaultBaseUrl: 'http://127.0.10.1:17005/v1',
    role: 'Puck · el Ángel',
  },
  local_llama: {
    id: 'local_llama',
    name: 'Excalibur · Llama 3.1 8B',
    vendor: 'llama-server (17006)',
    protocol: 'openai_compat',
    envKeyName: '',
    defaultModel: 'Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf',
    defaultBaseUrl: 'http://127.0.10.1:17006/v1',
    role: 'Memoria de campo y contraste del laberinto',
  },
};

const EXCALIBUR_LOCAL_MODELS: Record<ExcaliburLocalModelId, ExcaliburLocalModelSpec> = (
  Object.keys(DEFAULT_EXCALIBUR_LOCAL_MODELS) as ExcaliburLocalModelId[]
).reduce(
  (acc, key) => {
    const def = DEFAULT_EXCALIBUR_LOCAL_MODELS[key];
    const cfg = fileConfig.zorro_ia?.motoresExcalibur?.[key];
    const envUrlVar = process.env[`${key.toUpperCase()}_URL`];
    const envModelVar = process.env[`${key.toUpperCase()}_MODEL`];
    const safeUrl =
      sanitizeLoopbackOrHttpsUrl(envUrlVar) ||
      sanitizeLoopbackOrHttpsUrl(cfg?.defaultBaseUrl) ||
      def.defaultBaseUrl;
    acc[key] = {
      id: key,
      name: (cfg?.name || def.name).trim(),
      vendor: (cfg?.vendor || def.vendor).trim(),
      protocol: 'openai_compat',
      envKeyName: (cfg?.envKeyName ?? def.envKeyName).trim(),
      defaultModel: (envModelVar || cfg?.defaultModel || def.defaultModel).trim(),
      defaultBaseUrl: safeUrl,
      role: (cfg?.role || def.role).trim(),
    };
    return acc;
  },
  {} as Record<ExcaliburLocalModelId, ExcaliburLocalModelSpec>,
);

const GEMMA_LOCAL_URL =
  sanitizeLoopbackOrHttpsUrl(process.env.GEMMA_LOCAL_URL || process.env.LOCAL_LLM_BASE_URL) ||
  EXCALIBUR_LOCAL_MODELS.local_gemma.defaultBaseUrl;
const GEMMA_LOCAL_MODEL = (
  process.env.GEMMA_LOCAL_MODEL ||
  EXCALIBUR_LOCAL_MODELS.local_gemma.defaultModel
).trim();
const FOX_GEMINI_MODEL = (fileConfig.zorro_ia?.geminiModel || 'gemini-4-hydrogen').trim();
/** Timeout al límite PHP (5 minutos = 300s) para los llama-server locales de Excalibur */
const LOCAL_LLM_TIMEOUT_MS = Math.max(
  30000,
  Math.min(600000, Number(process.env.LOCAL_LLM_TIMEOUT_MS || 300000) || 300000),
);
const LOCAL_LLM_TIMEOUT_SEC = Math.round(LOCAL_LLM_TIMEOUT_MS / 1000);
const SCENE_IMAGE_MODEL = 'gemini-3.1-flash-lite-image';
const LOCAL_IMAGE_URL = sanitizeLoopbackOrHttpsUrl(process.env.LOCAL_IMAGE_URL);

function isGeminiServerEnabled(): boolean {
  const disabled = (process.env.DISABLE_GEMINI_API || '').trim().toLowerCase();
  if (disabled === '1' || disabled === 'true' || disabled === 'yes') {
    return false;
  }
  const apiKey = (process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '');
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY' && !apiKey.startsWith('PEGAR_AQUI'));
}

function getGeminiClient(): GoogleGenAI {
  if (!isGeminiServerEnabled()) {
    throw new Error('MISSING_API_KEY');
  }
  const apiKey = (process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '');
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
        'Gemini API no está habilitada en este servidor. Usa Excalibur 8K (modelos locales) o Guion local sin ninguna clave externa.',
    };
  }
  if (raw.includes('401') || raw.includes('UNAUTHENTICATED')) {
    return {
      status: 401,
      message:
        'La clave de Gemini API no fue autenticada (401). Cambia a Excalibur 8K o Guion local para operar 100% sin API externa.',
    };
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message:
        'La clave de Gemini API fue rechazada (403/400). Cambia a Excalibur 8K o Guion local.',
    };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Límite de cuota temporal alcanzado en la API de Gemini (429). Cambia a Excalibur 8K o Guion local.',
    };
  }
  return {
    status: 500,
    message: `Error al comunicarse con Gemini API: ${raw}`,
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

const VALID_MOODS = new Set(['cauteloso', 'defensivo', 'vacilante', 'sereno']);

async function startServer() {
  const app = express();
  if (TRUST_PROXY) {
    app.set('trust proxy', 1);
  }
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (req.path === '/assets/aistudio' || req.path.startsWith('/assets/aistudio/')) {
      res.status(404).type('text/plain').send('Not Found');
      return;
    }
    next();
  });

  const APP_VERSION = (fileConfig.plataforma?.version || '2.7.0').trim();

  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      service: 'lsdlaberinto',
      version: APP_VERSION,
      host: T42_HOST_LABEL,
      platformMode: T42_PLATFORM_MODE,
      baremetalReady: T42_PLATFORM_MODE === 'ovh_baremetal' || Boolean(fileConfig.ovh_baremetal?.activo),
      domain: T42_DOMAIN || req.get('host') || `localhost:${PORT}`,
      daemons: ['aux-pasarela-d', 'cronista-espejo-d'],
      ipxeEndpoint: '/t42.ipxe',
      sshPort: T42_PLATFORM_MODE === 'ovh_baremetal' ? Number(T42_SSH_PORT) || 2222 : null,
      geminiAvailable: isGeminiServerEnabled(),
      localImageConfigured: Boolean(LOCAL_IMAGE_URL),
      localLlmTimeoutSec: LOCAL_LLM_TIMEOUT_SEC,
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  app.get('/api/platform-config', (_req, res) => {
    res.json({
      version: APP_VERSION,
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
      foxPasarela: {
        dominio: fileConfig.fox_pasarela?.dominio || 'fox.t42.pro',
        url: fileConfig.fox_pasarela?.url || 'https://fox.t42.pro',
        repositorioPropio: fileConfig.fox_pasarela?.repositorioPropio !== false,
        githubUrl: fileConfig.fox_pasarela?.githubUrl || 'https://github.com/1wise/fox.t42.pro',
        libroUrl: fileConfig.fox_pasarela?.libroUrl || 'https://fox.t42.pro/libro.html',
        cazaUrl: fileConfig.fox_pasarela?.cazaUrl || 'https://fox.t42.pro/caza.html',
        jugarUrl: fileConfig.fox_pasarela?.jugarUrl || 'https://fox.t42.pro/jugar.html',
        ipxeUrl: fileConfig.fox_pasarela?.ipxeUrl || 'https://fox.t42.pro/zorro.ipxe',
        protocoloHandoff: fileConfig.fox_pasarela?.protocoloHandoff || 't42-fox-handoff-v1',
        specEndpoint: '/api/fox-handoff/spec',
      },
      askJeeves: {
        dominio: ASK_JEEVES_DOMAIN,
        url: ASK_JEEVES_PUBLIC_URL,
        modeloEstandar: ASK_JEEVES_STANDARD_MODEL,
        pasarelaActiva: Boolean(ASK_JEEVES_API_BASE && (process.env.ASK_JEEVES_API_KEY || '').trim()),
      },
      zorroIa: {
        protocolVersion: '2.0',
        localTokenLimit: 8000,
        triadRoles: {
          Mariane: 'local_gemma',
          Puck: 'local_gpt_oss',
          'Miniyo.v2': 'local_qwen',
        },
        localModels: Object.keys(EXCALIBUR_LOCAL_MODELS),
        excaliburModels: Object.values(EXCALIBUR_LOCAL_MODELS),
        gemmaLocalConfigured: Boolean(GEMMA_LOCAL_URL),
        gemmaLocalModel: GEMMA_LOCAL_MODEL,
        geminiConfigured: isGeminiServerEnabled(),
        geminiModel: FOX_GEMINI_MODEL,
        defaultEngine: 'gemma_local',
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

  app.get('/api/fox-handoff/spec', (_req, res) => {
    res.json({
      protocol: fileConfig.fox_pasarela?.protocoloHandoff || 't42-fox-handoff-v1',
      prerequisiteOrigin: fileConfig.fox_pasarela?.url || 'https://fox.t42.pro',
      independentRepositories: {
        separated: fileConfig.fox_pasarela?.repositorioPropio !== false,
        foxRepo: fileConfig.fox_pasarela?.githubUrl || 'https://github.com/1wise/fox.t42.pro',
        foxBranch: 'edicion/aventuras-0.7.0',
        foxVersion: '0.7.0',
        labyrinthRepo: fileConfig.repositorio?.githubUrl || 'https://github.com/1wise/labyrinth.t42.pro',
        labyrinthBranch: fileConfig.repositorio?.ramaPrincipal || 'integration/labyrinth-t42d',
        labyrinthWebSubdir: fileConfig.repositorio?.subdirectorioWeb || 'web',
      },
      trustedOrigins: fileConfig.fox_pasarela?.origenesConfianza || [
        'https://fox.t42.pro',
        'https://pxe.t42.pro',
        'https://t42.pro',
      ],
      acceptedKeyFormats: {
        fox_070: 'F7-<8 HEX> o F7-<8 HEX>-<[1-4]{1,8}> (La caza del zorro 0.7.0 · libro.html / caza.html)',
        cuervo_060: 'G<[1-4]{1,8}> (Fox Malapinta 0.6.0 · La hora del cuervo · cuervo.html / gemma.ipxe, ej. G11211121)',
        domingo_042: '<[1-4]{4,160}> (El domingo robado 0.4.2 · domingo.html / zorro.ipxe, demo 1423142 3142)',
      },
      privacyBoundary:
        'Las claves portables (F7, G o numéricas) solo se validan por formato y conteo de pasos. Describe una partida sin diagnóstico del lector y ninguna respuesta de IA modifica la solución del expediente.',
      queryOrHashHandoff: {
        exampleFox070Key: 'https://labyrinth.t42.pro/?from=fox&clave=F7-4A2B1C3D-12431234&alias=viajero&auto=1',
        exampleCuervoKey: 'https://labyrinth.t42.pro/?from=fox&clave=G11211121&alias=viajero&auto=1',
        exampleBookKey: 'https://labyrinth.t42.pro/?from=fox&clave=12341234123&alias=viajero&auto=1',
        exampleGardenTicket:
          'https://labyrinth.t42.pro/?from=fox&sello=mano&receta=AUX-R2&estacion=Estacion+4.3&auto=1',
        acceptedSeals: ['mano', 'golpes', 'freno', 'II', '∷', '✳'],
        requiredRecipeForTicket: 'AUX-R2',
      },
      iframePostMessage: {
        readyEventFromLabyrinth: {
          type: 't42:labyrinth-ready',
          version: APP_VERSION,
          protocol: 't42-fox-handoff-v1',
          accepts: ['query', 'postMessage'],
        },
        handoffEventFromFox: {
          type: 't42:fox-handoff',
          clave: 'F7-4A2B1C3D-12431234 | G11211121 | 1423142 3142',
          sello: 'mano | golpes | freno',
          receta: 'AUX-R2',
          estacion: 'opcional',
          alias: 'opcional',
          autoEnter: true,
        },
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

  app.get('/api/download/git-release-script', (req, res) => {
    const rawBranch = typeof req.query.branch === 'string' ? req.query.branch.trim() : '';
    const rawTag = typeof req.query.tag === 'string' ? req.query.tag.trim() : '';
    const rawRepoDir = typeof req.query.repoDir === 'string' ? req.query.repoDir.trim() : '';
    const rawZipPath = typeof req.query.zipPath === 'string' ? req.query.zipPath.trim() : '';

    const defaultBranch = `edicion/mariane-${APP_VERSION}`;
    const defaultTag = `v${APP_VERSION}`;
    const defaultRepoDir = '~/labyrinth.t42.pro';
    const defaultZipPath = '~/Downloads/labyrinth.t42.pro-web.zip';

    const newBranch = rawBranch || defaultBranch;
    const releaseTag = req.query.tag === '' ? '' : rawTag || defaultTag;
    const repoDir = rawRepoDir || defaultRepoDir;
    const zipPath = rawZipPath || defaultZipPath;

    const isSafeGitBranch = (val: string) =>
      /^[A-Za-z0-9][A-Za-z0-9._/-]{0,79}$/.test(val) &&
      !val.includes('..') &&
      !val.includes('//') &&
      !val.includes('@{') &&
      !val.endsWith('/') &&
      !val.endsWith('.') &&
      !val.endsWith('.lock');

    const isSafeGitTag = (val: string) =>
      val === '' ||
      (/^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/.test(val) && !val.includes('..') && !val.endsWith('.'));

    const isSafePosixPath = (val: string) =>
      /^(~\/|\/|\.\.?\/)?[A-Za-z0-9._/-]{1,160}$/.test(val) && !val.includes('..');

    if (!isSafeGitBranch(newBranch)) {
      res.status(400).json({
        error: 'Nombre de rama no válido. Usa solo letras, números, puntos, guiones o barras (ej.: edicion/mariane-2.9.0).',
      });
      return;
    }
    if (!isSafeGitTag(releaseTag)) {
      res.status(400).json({
        error: 'Nombre de etiqueta no válido. Usa un formato como v2.9.0 (solo letras, números, puntos o guiones).',
      });
      return;
    }
    if (!isSafePosixPath(repoDir) || !isSafePosixPath(zipPath)) {
      res.status(400).json({
        error: 'Ruta local no válida. Usa rutas sin espacios ni caracteres especiales (ej.: ~/labyrinth.t42.pro).',
      });
      return;
    }

    const rawGithubUrl = (fileConfig.repositorio?.githubUrl || 'https://github.com/1wise/labyrinth.t42.pro').replace(/\/+$/, '');
    const githubUrl = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(rawGithubUrl)
      ? rawGithubUrl
      : 'https://github.com/1wise/labyrinth.t42.pro';

    const rawBaseBranch = fileConfig.repositorio?.ramaPrincipal || 'integration/labyrinth-t42d';
    const baseBranch = isSafeGitBranch(rawBaseBranch) ? rawBaseBranch : 'integration/labyrinth-t42d';

    const rawWebSubdir = fileConfig.repositorio?.subdirectorioWeb || 'web';
    const webSubdir = /^[A-Za-z0-9_-]{1,32}$/.test(rawWebSubdir) ? rawWebSubdir : 'web';

    const commitLabel = releaseTag || `v${APP_VERSION}`;

    const scriptLines = [
      '#!/usr/bin/env bash',
      '# =============================================================================',
      `# Publicador seguro de nueva version para ${githubUrl}`,
      `# Rama nueva: ${newBranch} | Etiqueta: ${releaseTag || '(sin etiqueta)'} | Carpeta: ${webSubdir}/`,
      '# Respeta intactos deploy/, la raiz del repositorio y 1wise/fox.t42.pro.',
      '# Uso: bash ~/Downloads/actualizar-labyrinth.sh',
      '# =============================================================================',
      'set -euo pipefail',
      '',
      `REPO_URL='${githubUrl}.git'`,
      `REPO_WEB_URL='${githubUrl}'`,
      `BASE_BRANCH='${baseBranch}'`,
      `NEW_BRANCH='${newBranch}'`,
      `RELEASE_TAG='${releaseTag}'`,
      `WEB_SUBDIR='${webSubdir}'`,
      `REPO_DIR='${repoDir}'`,
      `ZIP_PATH='${zipPath}'`,
      `COMMIT_MSG='release(${webSubdir}): ${commitLabel} Mariane (zorra), estetica fox.t42.pro y motor SSH miniyo.v2'`,
      '',
      'expand_tilde() {',
      '  local p="$1"',
      '  if [[ "$p" == "~" ]]; then',
      '    printf "%s" "$HOME"',
      '  elif [[ "$p" == "~/"* ]]; then',
      '    printf "%s/%s" "$HOME" "${p#~/}"',
      '  else',
      '    printf "%s" "$p"',
      '  fi',
      '}',
      '',
      'REPO_DIR="$(expand_tilde "$REPO_DIR")"',
      'ZIP_PATH="$(expand_tilde "$ZIP_PATH")"',
      '',
      'for cmd in git unzip cp mktemp; do',
      '  if ! command -v "$cmd" >/dev/null 2>&1; then',
      '    echo "ERROR: Falta el comando requerido: $cmd" >&2',
      '    exit 1',
      '  fi',
      'done',
      '',
      'if [[ ! -f "$ZIP_PATH" ]]; then',
      '  if [[ -f "./labyrinth.t42.pro-web.zip" ]]; then',
      '    ZIP_PATH="$(pwd)/labyrinth.t42.pro-web.zip"',
      '  elif [[ -f "$HOME/Downloads/labyrinth.t42.pro-web.zip" ]]; then',
      '    ZIP_PATH="$HOME/Downloads/labyrinth.t42.pro-web.zip"',
      '  else',
      '    echo "ERROR: No encuentro el archivo ZIP en: $ZIP_PATH" >&2',
      '    echo "Descarga primero labyrinth.t42.pro-web.zip desde la pestana Guia y Descarga." >&2',
      '    exit 1',
      '  fi',
      'fi',
      '',
      'echo "==> ZIP detectado: $ZIP_PATH"',
      '',
      'if [[ -d "$REPO_DIR/.git" ]]; then',
      '  echo "==> Repositorio local encontrado en $REPO_DIR"',
      '  cd "$REPO_DIR"',
      '  git fetch --all --tags',
      'elif [[ ! -e "$REPO_DIR" ]]; then',
      '  echo "==> Clonando $REPO_URL en $REPO_DIR ..."',
      '  git clone "$REPO_URL" "$REPO_DIR"',
      '  cd "$REPO_DIR"',
      '  git fetch --all --tags',
      'else',
      '  echo "ERROR: $REPO_DIR existe pero no es un repositorio Git." >&2',
      '  echo "Elige otra carpeta local en el asistente o mueve esa carpeta." >&2',
      '  exit 1',
      'fi',
      '',
      'if git show-ref --verify --quiet "refs/heads/$NEW_BRANCH"; then',
      '  echo "==> Cambiando a la rama local existente: $NEW_BRANCH"',
      '  git checkout "$NEW_BRANCH"',
      'elif git show-ref --verify --quiet "refs/remotes/origin/$NEW_BRANCH"; then',
      '  echo "==> Creando seguimiento local de origin/$NEW_BRANCH"',
      '  git checkout -b "$NEW_BRANCH" "origin/$NEW_BRANCH"',
      'else',
      '  START_POINT="HEAD"',
      '  if git show-ref --verify --quiet "refs/remotes/origin/$BASE_BRANCH"; then',
      '    START_POINT="origin/$BASE_BRANCH"',
      '  elif git show-ref --verify --quiet "refs/remotes/origin/main"; then',
      '    START_POINT="origin/main"',
      '  fi',
      '  echo "==> Creando nueva rama de version $NEW_BRANCH desde $START_POINT ..."',
      '  git checkout -b "$NEW_BRANCH" "$START_POINT"',
      'fi',
      '',
      'TMP_DIR="$(mktemp -d)"',
      'BACKUP_DIR="$(mktemp -d)"',
      'cleanup() {',
      '  rm -rf "$TMP_DIR" "$BACKUP_DIR"',
      '}',
      'trap cleanup EXIT',
      '',
      'unzip -q -o "$ZIP_PATH" -d "$TMP_DIR"',
      'if [[ ! -d "$TMP_DIR/$WEB_SUBDIR" ]]; then',
      '  echo "ERROR: El ZIP no contiene la carpeta esperada $WEB_SUBDIR/." >&2',
      '  exit 1',
      'fi',
      '',
      'for local_file in .env config.local.json catalog.local.json; do',
      '  if [[ -f "$WEB_SUBDIR/$local_file" ]]; then',
      '    cp -p "$WEB_SUBDIR/$local_file" "$BACKUP_DIR/$local_file"',
      '  fi',
      'done',
      '',
      'echo "==> Actualizando exclusivamente $WEB_SUBDIR/ (sin tocar deploy/ ni la raiz)..."',
      'rm -rf "$WEB_SUBDIR"',
      'cp -a "$TMP_DIR/$WEB_SUBDIR" "$WEB_SUBDIR"',
      '',
      'for local_file in .env config.local.json catalog.local.json; do',
      '  if [[ -f "$BACKUP_DIR/$local_file" ]]; then',
      '    cp -p "$BACKUP_DIR/$local_file" "$WEB_SUBDIR/$local_file"',
      '  fi',
      'done',
      '',
      'git add -A -- "$WEB_SUBDIR"',
      'git status -s -- "$WEB_SUBDIR"',
      '',
      'if git diff --cached --quiet -- "$WEB_SUBDIR"; then',
      '  echo "==> No hay cambios nuevos en $WEB_SUBDIR/ respecto a la rama $NEW_BRANCH."',
      'else',
      '  git commit -m "$COMMIT_MSG"',
      'fi',
      '',
      'TAG_CREATED=0',
      'if [[ -n "$RELEASE_TAG" ]]; then',
      '  if git rev-parse -q --verify "refs/tags/$RELEASE_TAG" >/dev/null; then',
      '    echo "==> La etiqueta $RELEASE_TAG ya existe localmente; se conserva intacta."',
      '  else',
      '    git tag -a "$RELEASE_TAG" -m "$COMMIT_MSG"',
      '    TAG_CREATED=1',
      '    echo "==> Etiqueta creada: $RELEASE_TAG"',
      '  fi',
      'fi',
      '',
      'echo "==> Publicando rama $NEW_BRANCH en origin ..."',
      'git push -u origin "$NEW_BRANCH"',
      'if [[ "$TAG_CREATED" -eq 1 ]]; then',
      '  echo "==> Publicando etiqueta $RELEASE_TAG en origin ..."',
      '  git push origin "$RELEASE_TAG"',
      'fi',
      '',
      'echo ""',
      'echo "Listo. Nueva version publicada en $REPO_WEB_URL"',
      'echo "  Rama:     $NEW_BRANCH"',
      'if [[ -n "$RELEASE_TAG" ]]; then',
      '  echo "  Etiqueta: $RELEASE_TAG"',
      '  echo "  Release:  $REPO_WEB_URL/releases/new?tag=$RELEASE_TAG"',
      'fi',
      'echo "  Abrir PR: $REPO_WEB_URL/compare/$BASE_BRANCH...$NEW_BRANCH?expand=1"',
      '',
    ].join('\n');

    res.setHeader('Content-Type', 'text/x-shellscript; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="actualizar-labyrinth.sh"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(scriptLines);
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

  // ── Arquitectura IA Revisión 2.6: Voz (rol + frontera) desacoplada del Motor ──
  type ServerVoiceId = 'voz_archivo' | 'voz_diario' | 'maria' | 'mateo';
  type ServerProviderId =
    | 'guion_local'
    | 'excalibur_local'
    | 'gemini'
    | 'ask_jeeves'
    | 'openai'
    | 'deepseek'
    | 'qwen'
    | 'mistral'
    | 'anthropic'
    | 'xai';

  interface VoiceServerSpec {
    id: ServerVoiceId;
    displayName: string;
    hostLabel: string;
    gemFocus: 'dogma' | 'etica' | 'moral' | 'libertad' | 'alawise';
    boundaryNote: string;
    systemPrompt: string;
  }

  const SERVER_VOICES: Record<ServerVoiceId, VoiceServerSpec> = {
    voz_archivo: {
      id: 'voz_archivo',
      displayName: 'Voz del archivo · bebe (Alpine)',
      hostLabel: 'bebe (Alpine)',
      gemFocus: 'dogma',
      boundaryNote:
        'Conoce únicamente /subroot, los recibos archivados y su nota «Sigo aquí» (viernes 19:00). Desconoce lo que ocurre en directo en cari tras el corte de las 18:10.',
      systemPrompt:
        'Eres la Voz del archivo en bebe (Alpine Linux, /subroot). Hablas en español sobrio y preciso. Conoces los ficheros de /subroot, los aliases de .ashrc, los partes de las 00:00 y tu nota «Sigo aquí» escrita el viernes a las 19:00. Desconoces qué ocurre en directo en cari (Fedora) después del bloqueo de las 18:10: si te preguntan por cari en tiempo real, admites con honestidad que desde bebe no lo ves.',
    },
    voz_diario: {
      id: 'voz_diario',
      displayName: 'Voz del diario · cari (Fedora)',
      hostLabel: 'cari (Fedora)',
      gemFocus: 'etica',
      boundaryNote:
        'Conoce las entradas del diario escritas en cari (incluida «He vuelto a buscarla» del sábado 07:12) y los borradores B17/P22. Desconoce qué clasificó o escribió el archivo en bebe tras el corte.',
      systemPrompt:
        'Eres la Voz del diario en cari (Fedora). Hablas en español sereno y concreto. Conoces tus entradas (como «He vuelto a buscarla» del sábado a las 07:12) y la diferencia entre B17 (07:36) y P22 (07:42). No has recibido nunca «Sigo aquí» ni conoces cómo el espejo en bebe ordenó el lote el domingo 06:40.',
    },
    maria: {
      id: 'maria',
      displayName: 'Puck · Guía constante',
      hostLabel: 'miniyo.v2 · /subroot y Alpine',
      gemFocus: 'libertad',
      boundaryNote:
        'Acompaña siempre en las ~2 h para salir del laberinto (/subroot) y el resto de las ~40 h entrando y saliendo hasta saber salir del Alpine, sin resolver las pruebas por ti.',
      systemPrompt:
        'Eres Puck, guía constante del jugador en t42 / LSDLaberinto (miniyo.v2). Hablas en español cercano, lúcido y breve (2-3 frases). Ayudas al jugador tanto en las ~2 horas iniciales para salir de /subroot como en el resto de las ~40 horas entrando y saliendo entre el laberinto, el campamento y el entorno Alpine hasta comprender cómo salir del Alpine hacia cari. Nunca resuelves las pruebas por él ni revelas secretos cerrados.',
    },
    mateo: {
      id: 'mateo',
      displayName: 'Mateo · Taller físico (cari)',
      hostLabel: 'Estación cari (Fedora)',
      gemFocus: 'alawise',
      boundaryNote:
        'Solo responde tras verificarse su entrega y acción física independiente en Fase III.',
      systemPrompt:
        'Eres Mateo, técnico de taller trabajando en tu estación Fedora (cari). Hablas en español directo, práctico y tranquilo. Explicas que el viernes a las 18:10 aplicaste el bloqueo del cortafuegos para aislar pruebas y dejaste una copia unidireccional diferida, y que confirmaste contacto real en el taller a las 07:48.',
    },
  };

  interface ExternalProviderConfig {
    id: ServerProviderId;
    name: string;
    vendor: string;
    protocol: 'local' | 'excalibur_local' | 'gemini' | 'ask_jeeves' | 'openai_compat' | 'anthropic';
    envKeyName: string;
    defaultModel: string;
    defaultBaseUrl: string;
  }

  const SERVER_PROVIDERS: Record<ServerProviderId, ExternalProviderConfig> = {
    guion_local: {
      id: 'guion_local',
      name: 'Guion local (sin API)',
      vendor: 'Motor determinista offline',
      protocol: 'local',
      envKeyName: '',
      defaultModel: 'guion-local-r26',
      defaultBaseUrl: '',
    },
    excalibur_local: {
      id: 'excalibur_local',
      name: 'Excalibur 8K (llama-server local)',
      vendor: '127.0.10.1:17001 · :17005 · :17002',
      protocol: 'excalibur_local',
      envKeyName: '',
      defaultModel: 'gemma-3-12b / gpt-oss-20b / qwen3-4b',
      defaultBaseUrl: 'http://127.0.10.1:17001/v1',
    },
    gemini: {
      id: 'gemini',
      name: 'Gemini (servidor)',
      vendor: 'Google GenAI · Interactions API',
      protocol: 'gemini',
      envKeyName: 'GEMINI_API_KEY',
      defaultModel: MODEL_NAME,
      defaultBaseUrl: '',
    },
    ask_jeeves: {
      id: 'ask_jeeves',
      name: 'Ask Jeeves PRO',
      vendor: ASK_JEEVES_DOMAIN,
      protocol: 'ask_jeeves',
      envKeyName: 'ASK_JEEVES_API_KEY',
      defaultModel: ASK_JEEVES_STANDARD_MODEL,
      defaultBaseUrl: ASK_JEEVES_API_BASE,
    },
    openai: {
      id: 'openai',
      name: 'OpenAI (BYOK servidor)',
      vendor: 'OpenAI',
      protocol: 'openai_compat',
      envKeyName: 'OPENAI_API_KEY',
      defaultModel: fileConfig.facciones_ia?.angelitos?.maria_gpt?.modelo || 'gpt-4o-mini',
      defaultBaseUrl: fileConfig.facciones_ia?.angelitos?.maria_gpt?.baseUrl || 'https://api.openai.com/v1',
    },
    deepseek: {
      id: 'deepseek',
      name: 'DeepSeek (BYOK servidor)',
      vendor: 'DeepSeek',
      protocol: 'openai_compat',
      envKeyName: 'DEEPSEEK_API_KEY',
      defaultModel: fileConfig.facciones_ia?.angelitos?.confucio_deepseek?.modelo || 'deepseek-chat',
      defaultBaseUrl: fileConfig.facciones_ia?.angelitos?.confucio_deepseek?.baseUrl || 'https://api.deepseek.com/v1',
    },
    qwen: {
      id: 'qwen',
      name: 'Qwen (BYOK servidor)',
      vendor: 'Alibaba DashScope',
      protocol: 'openai_compat',
      envKeyName: 'QWEN_API_KEY',
      defaultModel: fileConfig.facciones_ia?.angelitos?.francisco_qwen?.modelo || 'qwen-plus',
      defaultBaseUrl:
        fileConfig.facciones_ia?.angelitos?.francisco_qwen?.baseUrl ||
        'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
    },
    mistral: {
      id: 'mistral',
      name: 'Mistral (BYOK servidor)',
      vendor: 'Mistral AI',
      protocol: 'openai_compat',
      envKeyName: 'MISTRAL_API_KEY',
      defaultModel: fileConfig.facciones_ia?.angelitos?.cyrano_mistral?.modelo || 'mistral-small-latest',
      defaultBaseUrl: fileConfig.facciones_ia?.angelitos?.cyrano_mistral?.baseUrl || 'https://api.mistral.ai/v1',
    },
    anthropic: {
      id: 'anthropic',
      name: 'Anthropic Claude (BYOK)',
      vendor: 'Anthropic',
      protocol: 'anthropic',
      envKeyName: 'ANTHROPIC_API_KEY',
      defaultModel: fileConfig.facciones_ia?.cronistas?.claude?.modelo || 'claude-3-5-haiku-latest',
      defaultBaseUrl: fileConfig.facciones_ia?.cronistas?.claude?.baseUrl || 'https://api.anthropic.com/v1',
    },
    xai: {
      id: 'xai',
      name: 'xAI Grok (BYOK servidor)',
      vendor: 'xAI',
      protocol: 'openai_compat',
      envKeyName: 'XAI_API_KEY',
      defaultModel: fileConfig.facciones_ia?.cronistas?.grok?.modelo || 'grok-3-mini',
      defaultBaseUrl: fileConfig.facciones_ia?.cronistas?.grok?.baseUrl || 'https://api.x.ai/v1',
    },
  };

  const hasValidEnvKey = (envName: string): boolean => {
    if (!envName) return true;
    const val = (process.env[envName] || '').trim();
    return Boolean(val && val !== 'MY_GEMINI_API_KEY' && !val.startsWith('PEGAR_AQUI'));
  };

  const isAskJeevesGatewayReady = (): boolean =>
    Boolean(ASK_JEEVES_API_BASE && hasValidEnvKey('ASK_JEEVES_API_KEY'));

  const buildLocalVoiceReply = (
    voiceId: ServerVoiceId,
    prompt: string,
    dayNumber: number,
    verifiedMateo: boolean,
  ): { reply: string; gemSuggested: 'dogma' | 'etica' | 'moral' | 'libertad' | 'alawise' } => {
    const q = prompt.toLowerCase();

    if (voiceId === 'mateo') {
      if (!verifiedMateo) {
        return {
          reply:
            'Todavía no hay entrega confirmada en cari (Fedora). Desde bebe solo alcanzas el espejo local; completa Fase III para confirmar contacto real en el taller.',
          gemSuggested: 'libertad',
        };
      }
      if (q.includes('18:10') || q.includes('cortafuegos') || q.includes('firewall') || q.includes('bloque')) {
        return {
          reply:
            'El viernes a las 18:10 cerré el tráfico interactivo entre cari y bebe para evitar escrituras cruzadas mientras revisaba el taller, dejando únicamente la copia unidireccional diferida.',
          gemSuggested: 'etica',
        };
      }
      return {
        reply:
          'Confirmado desde cari (07:48): he recibido tu comprobación fuera del espejo. Con el equipamiento adecuado y las pruebas F31/A31/R31 en orden, el cierre de esta última hora queda verificado.',
        gemSuggested: 'alawise',
      };
    }

    if (voiceId === 'voz_archivo') {
      if (q.includes('sigo aquí') || q.includes('he vuelto') || q.includes('índice') || q.includes('domingo') || q.includes('convers')) {
        return {
          reply:
            dayNumber < 2
              ? 'Desde bebe solo veo el índice que incorporó el lote el domingo a las 06:40: puso mi nota «Sigo aquí» junto a la copia de «He vuelto a buscarla». Si vuelves al campamento y regresas en la Jornada 2 podrás contrastar las cabeceras originales.'
              : 'Escribí «Sigo aquí» el viernes a las 19:00 desde bebe, ya sin enlace directo hacia cari. El domingo a las 06:40 el cron colocó al lado «He vuelto a buscarla» del sábado 07:12: nunca hubo conversación en vivo.',
          gemSuggested: 'etica',
        };
      }
      if (q.includes('alias') || q.includes('.ashrc') || q.includes('ocult')) {
        return {
          reply:
            'El perfil .ashrc de BusyBox ash filtra el listado de ls en sesión sin modificar los ficheros en disco. Con «\\ls -la» o «unalias ls» recuperas la vista íntegra sin destruir nada.',
          gemSuggested: 'dogma',
        };
      }
      return {
        reply:
          'Solo puedo dar fe de lo archivado aquí en bebe (/subroot). Lo que ocurra ahora mismo en cari queda fuera de mi frontera tras el corte del viernes a las 18:10; compruébalo con registros fechados.',
        gemSuggested: 'dogma',
      };
    }

    if (voiceId === 'voz_diario') {
      if (q.includes('sigo aquí') || q.includes('respuesta') || q.includes('he vuelto') || q.includes('07:12')) {
        return {
          reply:
            'El sábado a las 07:12 anoté «He vuelto a buscarla» en cari sin haber recibido jamás ninguna nota de bebe. Desconozco qué se guardó o clasificó en el espejo al otro lado.',
          gemSuggested: 'etica',
        };
      }
      if (q.includes('b17') || q.includes('p22') || q.includes('07:36') || q.includes('07:42')) {
        return {
          reply:
            'A las 07:36 guardé el borrador B17 («Mañana...») y a las 07:42 publiqué P22 («El lunes...»). Un acuse R17 de las 07:39 solo puede corresponder al borrador previo, nunca a la versión corregida.',
          gemSuggested: 'etica',
        };
      }
      return {
        reply:
          'Desde el diario en cari solo constan las entradas escritas aquí antes de cada copia unidireccional. No tengo visibilidad sobre el índice interno de bebe ni sobre cómo clasifica los lotes.',
        gemSuggested: 'etica',
      };
    }

    // Puck (guía constante en las ~2 h de /subroot y las ~38 h entrando y saliendo de Alpine)
    if (q.includes('alpine') || q.includes('salir') || q.includes('fuera') || q.includes('subroot')) {
      return {
        reply:
          'Salir de /subroot lleva unas 2 horas y es solo la primera puerta: al cruzar sigues dentro del contenedor Alpine (miniyo.v2). El resto del viaje consiste en entrar y salir con margen, comparar fechas y aplicar medidas reversibles hasta saber cruzar de verdad hacia cari.',
        gemSuggested: 'libertad',
      };
    }
    if (q.includes('campamento') || q.includes('margen') || q.includes('volver') || q.includes('entrar')) {
      return {
        reply:
          'Entrar y salir es el corazón del juego: conserva al menos 2 operaciones antes de «volver_campamento» para que el laberinto se reescriba a tu favor al amanecer y consolide tus pruebas en el Tomo II.',
        gemSuggested: 'moral',
      };
    }
    if (q.includes('no se sabe') || q.includes('duda') || q.includes('orden')) {
      return {
        reply:
          'Cuando solo ves la hora de llegada en el espejo, marcar «Todavía no se sabe» protege el expediente hasta volver a entrar y contrastar una segunda fuente.',
        gemSuggested: 'libertad',
      };
    }
    return {
      reply:
        'Soy Puck y te acompaño en cada entrada y salida. Mira «folio_vivo.txt» para ver cómo se acaba de reescribir miniyo.v2, revisa tus aliases con «\\ls -la» y decide si te conviene volver al campamento o explorar el salto fuera de Alpine.',
      gemSuggested: 'libertad',
    };
  };

  const evaluateLocalConfrontation = (
    message: string,
    attachedEvidence: Array<{ id: string; title: string; detail: string }>,
    remainingPillars: string[],
    allPillarIds: string[],
    resolvedPillars: string[],
  ) => {
    const corpus = `${message} ${attachedEvidence.map((e) => `${e.id} ${e.title} ${e.detail}`).join(' ')}`.toLowerCase();

    const isAggressive = /\b(borrar|destruir|matar|rm -rf|kill -9|formatear)\b/i.test(message);
    if (isAggressive) {
      return {
        reply:
          'La fuerza bruta no demuestra nada y solo daña la cadena de pruebas. Formula tu argumento apoyándote en medidas reversibles, fechas de escritura y verificación independiente.',
        newlyResolvedPillars: [] as string[],
        pluginMood: 'defensivo',
        nextHint: 'Adjunta observaciones del Cuaderno y evita amenazas destructivas.',
        escapeDelta: 0,
        surrendered: false,
      };
    }

    const newlyResolved: string[] = [];

    if (
      remainingPillars.includes('aislamiento') &&
      /(alias|unalias|\.ashrc|reversible|contenci|solo lectura|00:00|cron|obs-03|obs-04|obs-07)/i.test(corpus)
    ) {
      newlyResolved.push('aislamiento');
    }

    if (
      remainingPillars.includes('asimetria_fechas') &&
      /(18:10|19:00|07:12|06:40|viernes|sábado|sabado|domingo|espejo|escritura|parte de ausencia|sigo aquí|he vuelto|b17|r17|obs-02|obs-05)/i.test(
        corpus,
      )
    ) {
      newlyResolved.push('asimetria_fechas');
    }

    if (
      remainingPillars.includes('verificacion_cruzada') &&
      /(f31|a31|r31|cedo el turno|dar el pie|bebe|cari|fedora|mateo|taller|07:47|07:48|independiente|pared|obs-06|obs-08|obs-09)/i.test(
        corpus,
      )
    ) {
      newlyResolved.push('verificacion_cruzada');
    }

    const totalSet = new Set([...resolvedPillars, ...newlyResolved]);
    const allResolved = allPillarIds.every((id) => totalSet.has(id));

    if (allResolved) {
      return {
        reply:
          'Los tres pilares quedan sostenidos con hechos verificables: contención reversible en bebe, separación entre fecha de escritura y orden del espejo en «El parte de ausencia», y verificación independiente hasta cari y el taller de Mateo. El archivo queda ordenado y la ronda se cierra con claridad.',
        newlyResolvedPillars: newlyResolved,
        pluginMood: 'sereno',
        nextHint: '',
        escapeDelta: 0,
        surrendered: true,
      };
    }

    if (newlyResolved.length > 0) {
      const stillLeft = allPillarIds.filter((id) => !totalSet.has(id));
      return {
        reply: `Anotado y verificado (${newlyResolved.join(', ')}). Tu argumentación separa el dato comprobable del supuesto. Aún queda por sostener: ${stillLeft.join(', ')}.`,
        newlyResolvedPillars: newlyResolved,
        pluginMood: 'vacilante',
        nextHint: `Presenta pruebas del Cuaderno para resolver: ${stillLeft.join(', ')}.`,
        escapeDelta: 0,
        surrendered: false,
      };
    }

    return {
      reply:
        'Tu planteamiento es sereno, pero necesita apoyarse en fechas o registros concretos del Cuaderno (aliases en .ashrc, horas del parte de ausencia o cruce F31/A31/R31 y verificación en cari).',
      newlyResolvedPillars: [] as string[],
      pluginMood: 'cauteloso',
      nextHint: `Pilares pendientes: ${remainingPillars.join(', ')}. Adjunta una observación del Cuaderno.`,
      escapeDelta: 0,
      surrendered: false,
    };
  };

  app.get('/api/ai/providers', (_req, res) => {
    const geminiAvailable = isGeminiServerEnabled();
    const providers = Object.values(SERVER_PROVIDERS).map((p) => ({
      id: p.id,
      name: p.name,
      vendor: p.vendor,
      protocol: p.protocol,
      model: p.defaultModel,
      directConnected:
        p.protocol === 'local' || p.protocol === 'excalibur_local'
          ? true
          : p.protocol === 'gemini'
            ? geminiAvailable
            : p.protocol === 'ask_jeeves'
              ? isAskJeevesGatewayReady()
              : hasValidEnvKey(p.envKeyName),
      envKeyName: p.envKeyName,
    }));

    res.json({
      ok: true,
      silentFallbackToGemini: false,
      defaultProvider: 'guion_local',
      geminiAvailable,
      localImageConfigured: Boolean(LOCAL_IMAGE_URL),
      localLlmTimeoutSec: LOCAL_LLM_TIMEOUT_SEC,
      askJeeves: {
        domain: ASK_JEEVES_DOMAIN,
        url: ASK_JEEVES_PUBLIC_URL,
        standardModel: ASK_JEEVES_STANDARD_MODEL,
        connected: isAskJeevesGatewayReady(),
      },
      providers,
    });
  });

  app.post('/api/ai/sabotage', async (req, res) => {
    const body = req.body as SabotageRequestBody;
    const action = typeof body?.action === 'string' ? body.action.slice(0, 240) : 'rm -rf /subroot';
    res.json({
      excuse:
        'La operación destructiva ha sido bloqueada por protección reversible de /subroot. Destruir registros borra las fechas que necesitas demostrar.',
      fsAction: `Contención reversible activa: «${action}» neutralizado sin alterar el archivo.`,
      inadvertentClue:
        'Usa «alias», «\\ls -la», «unalias ls» o «alpine_check_net» para auditar bebe sin comprometer la Ronda de 42 horas.',
      escapeDelta: 0,
    });
  });

  const callExplicitExternalProvider = async (
    provider: ExternalProviderConfig,
    systemPrompt: string,
    userPrompt: string,
  ): Promise<{ ok: true; text: string } | { ok: false; status: number; error: string }> => {
    if (provider.protocol === 'ask_jeeves') {
      if (!isAskJeevesGatewayReady()) {
        return {
          ok: false,
          status: 503,
          error: `Ask Jeeves PRO (${ASK_JEEVES_DOMAIN}) no tiene ASK_JEEVES_API_URL / ASK_JEEVES_API_KEY configuradas en el servidor. No se desvía a ningún otro modelo; puedes cambiar a «Guion local (sin API)».`,
        };
      }
      const apiKey = (process.env.ASK_JEEVES_API_KEY || '').trim();
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 18000);
      try {
        const resp = await fetch(`${ASK_JEEVES_API_BASE}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model: ASK_JEEVES_STANDARD_MODEL,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
            max_tokens: 340,
          }),
          signal: controller.signal,
        });
        if (!resp.ok) {
          return {
            ok: false,
            status: 502,
            error: `Ask Jeeves PRO respondió HTTP ${resp.status}. No se aplicó fallback silencioso; puedes cambiar a «Guion local (sin API)».`,
          };
        }
        const data = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (!text) return { ok: false, status: 502, error: 'Ask Jeeves PRO devolvió una respuesta vacía.' };
        return { ok: true, text };
      } catch (err) {
        return {
          ok: false,
          status: 502,
          error: `No se pudo conectar con Ask Jeeves PRO (${err instanceof Error ? err.message : 'red'}). Puedes cambiar a «Guion local».`,
        };
      } finally {
        clearTimeout(timeout);
      }
    }

    if (!hasValidEnvKey(provider.envKeyName)) {
      return {
        ok: false,
        status: 503,
        error: `El motor ${provider.name} requiere ${provider.envKeyName} configurada en el servidor. No se realiza desvío silencioso a Gemini; elige «Guion local (sin API)» o un proveedor configurado.`,
      };
    }

    const apiKey = (process.env[provider.envKeyName] || '').trim();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);
    try {
      if (provider.protocol === 'anthropic') {
        const resp = await fetch(`${provider.defaultBaseUrl.replace(/\/+$/, '')}/messages`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: provider.defaultModel,
            max_tokens: 340,
            system: systemPrompt,
            messages: [{ role: 'user', content: userPrompt }],
          }),
          signal: controller.signal,
        });
        if (!resp.ok) {
          return {
            ok: false,
            status: 502,
            error: `${provider.name} devolvió HTTP ${resp.status}. Sin fallback silencioso; puedes usar «Guion local».`,
          };
        }
        const data = (await resp.json()) as { content?: Array<{ text?: string }> };
        const text = data.content?.map((c) => c.text || '').join('\n').trim();
        if (!text) return { ok: false, status: 502, error: `${provider.name} devolvió respuesta vacía.` };
        return { ok: true, text };
      }

      const resp = await fetch(`${provider.defaultBaseUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: provider.defaultModel,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          max_tokens: 340,
        }),
        signal: controller.signal,
      });
      if (!resp.ok) {
        return {
          ok: false,
          status: 502,
          error: `${provider.name} devolvió HTTP ${resp.status}. Sin fallback silencioso; puedes usar «Guion local».`,
        };
      }
      const data = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const text = data.choices?.[0]?.message?.content?.trim();
      if (!text) return { ok: false, status: 502, error: `${provider.name} devolvió respuesta vacía.` };
      return { ok: true, text };
    } catch (err) {
      return {
        ok: false,
        status: 502,
        error: `Error al contactar ${provider.name} (${err instanceof Error ? err.message : 'tiempo agotado'}). Puedes usar «Guion local».`,
      };
    } finally {
      clearTimeout(timeout);
    }
  };

  app.post('/api/ai/tea-table', async (req, res) => {
    try {
      const body = req.body as {
        voiceId?: string;
        providerId?: string;
        prompt?: string;
        dilemma?: string;
        dayNumber?: number;
        verifiedMateo?: boolean;
        attachedEvidence?: Array<{ id: string; title: string; detail: string }>;
      };

      const prompt = (typeof body?.prompt === 'string' ? body.prompt : typeof body?.dilemma === 'string' ? body.dilemma : '')
        .trim()
        .slice(0, 1200);
      if (!prompt) {
        res.status(400).json({ error: 'Escribe una pregunta para la Mesa de Voces.' });
        return;
      }

      const voiceId: ServerVoiceId = (Object.keys(SERVER_VOICES) as ServerVoiceId[]).includes(
        body?.voiceId as ServerVoiceId,
      )
        ? (body.voiceId as ServerVoiceId)
        : 'voz_archivo';

      const providerId: ServerProviderId = (Object.keys(SERVER_PROVIDERS) as ServerProviderId[]).includes(
        body?.providerId as ServerProviderId,
      )
        ? (body.providerId as ServerProviderId)
        : 'guion_local';

      const dayNumber = typeof body?.dayNumber === 'number' ? body.dayNumber : 1;
      const verifiedMateo = Boolean(body?.verifiedMateo);
      const voice = SERVER_VOICES[voiceId];
      const provider = SERVER_PROVIDERS[providerId];

      // Frontera estricta de Mateo: no responde antes de ser verificado en Fase III
      if (voiceId === 'mateo' && !verifiedMateo) {
        res.json({
          ok: true,
          voiceId,
          providerRequested: providerId,
          providerEffective: 'guion_local',
          reply:
            'Mateo todavía no está al otro lado de este canal. Completa primero la verificación independiente en Fase III (salir de Alpine hacia cari y confirmar acción en el taller).',
          boundaryNote: voice.boundaryNote,
          gemSuggested: 'libertad',
        });
        return;
      }

      if (providerId === 'guion_local') {
        const local = buildLocalVoiceReply(voiceId, prompt, dayNumber, verifiedMateo);
        res.json({
          ok: true,
          voiceId,
          providerRequested: 'guion_local',
          providerEffective: 'guion_local',
          reply: local.reply,
          boundaryNote: voice.boundaryNote,
          gemSuggested: local.gemSuggested,
        });
        return;
      }

      const attachedEvidence = Array.isArray(body?.attachedEvidence) ? body.attachedEvidence.slice(0, 6) : [];
      const evidenceBlock =
        attachedEvidence.length > 0
          ? attachedEvidence.map((e) => `- [${e.id}] ${e.title}: ${e.detail}`).join('\n')
          : '(Sin evidencias adjuntas)';

      const systemInstruction = `${voice.systemPrompt}
Reglas estrictas de contexto:
- Responde en español natural y claro, entre 2 y 4 frases.
- Respeta estrictamente tu frontera de conocimiento: ${voice.boundaryNote}
- No inventes hechos fuera de tu máquina ni reveles fases posteriores ni referencias literarias externas.
- Jornada actual del participante: ${dayNumber}.`;

      const userPrompt = `Pruebas adjuntas:\n${evidenceBlock}\n\nPregunta del participante:\n"${prompt}"`;

      if (providerId === 'excalibur_local') {
        req.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
        res.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
        const spec =
          voiceId === 'maria'
            ? EXCALIBUR_LOCAL_MODELS.local_gpt_oss
            : voiceId === 'voz_diario' || voiceId === 'mateo'
              ? EXCALIBUR_LOCAL_MODELS.local_qwen
              : EXCALIBUR_LOCAL_MODELS.local_gemma;

        const llmRes = await callExcaliburLlamaServer({
          spec,
          systemPrompt: `${systemInstruction}\nDevuelve SOLO JSON: {"reply":"2 a 4 frases claras en español","gemSuggested":"dogma|etica|moral|libertad|alawise"}`,
          userPrompt,
          maxTokens: 260,
        });

        if (!llmRes.ok) {
          res.status(llmRes.status).json({
            ok: false,
            error: llmRes.error,
            providerRequested: 'excalibur_local',
            canSwitchToLocal: true,
          });
          return;
        }

        const parsed = extractJsonFromLlmText(llmRes.rawText);
        const replyText =
          typeof parsed?.reply === 'string' && parsed.reply.trim()
            ? parsed.reply.trim()
            : llmRes.rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim() ||
              'Contrasta primero la fecha de escritura frente a la hora de llegada.';
        const validGems = new Set(['dogma', 'etica', 'moral', 'libertad', 'alawise']);
        const gemSuggested =
          typeof parsed?.gemSuggested === 'string' && validGems.has(parsed.gemSuggested)
            ? (parsed.gemSuggested as 'dogma' | 'etica' | 'moral' | 'libertad' | 'alawise')
            : voice.gemFocus;

        res.json({
          ok: true,
          voiceId,
          providerRequested: 'excalibur_local',
          providerEffective: 'excalibur_local',
          reply: replyText.slice(0, 700),
          boundaryNote: voice.boundaryNote,
          gemSuggested,
        });
        return;
      }

      if (providerId === 'gemini') {
        if (!isGeminiServerEnabled()) {
          res.status(503).json({
            ok: false,
            error:
              'Gemini API no está habilitada en este servidor. Usa «Excalibur 8K (llama-server local)» o «Guion local (sin API)».',
            canSwitchToLocal: true,
          });
          return;
        }

        const ai = getGeminiClient();
        const interaction = await ai.interactions.create({
          model: MODEL_NAME,
          system_instruction: systemInstruction,
          input: `${userPrompt}\n\nDevuelve estrictamente JSON con "reply" y "gemSuggested" (dogma, etica, moral, libertad o alawise).`,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                reply: { type: 'string' },
                gemSuggested: {
                  type: 'string',
                  enum: ['dogma', 'etica', 'moral', 'libertad', 'alawise'],
                },
              },
              required: ['reply', 'gemSuggested'],
            },
          },
        });

        const parsed = JSON.parse((interaction.output_text || '{}').trim()) as {
          reply?: string;
          gemSuggested?: 'dogma' | 'etica' | 'moral' | 'libertad' | 'alawise';
        };

        res.json({
          ok: true,
          voiceId,
          providerRequested: 'gemini',
          providerEffective: 'gemini',
          reply: parsed.reply?.trim() || 'Contrasta primero la fecha de escritura frente a la hora de llegada.',
          boundaryNote: voice.boundaryNote,
          gemSuggested: parsed.gemSuggested || voice.gemFocus,
        });
        return;
      }

      // Proveedor externo explícito: NUNCA hace fallback silencioso a Gemini
      const external = await callExplicitExternalProvider(provider, systemInstruction, userPrompt);
      if (!external.ok) {
        res.status(external.status).json({
          ok: false,
          error: external.error,
          providerRequested: providerId,
          canSwitchToLocal: true,
        });
        return;
      }

      res.json({
        ok: true,
        voiceId,
        providerRequested: providerId,
        providerEffective: providerId,
        reply: external.text,
        boundaryNote: voice.boundaryNote,
        gemSuggested: voice.gemFocus,
      });
    } catch (err) {
      const { status, message } = classifyGeminiError(err);
      res.status(status).json({ ok: false, error: message, canSwitchToLocal: true });
    }
  });

  app.post('/api/ai/confront', async (req, res) => {
    try {
      const body = req.body as ConfrontRequestBody & { providerId?: string };
      const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 1200) : '';
      if (!message) {
        res.status(400).json({ error: 'Escribe un argumento con pruebas del Cuaderno.' });
        return;
      }

      const providerId: ServerProviderId =
        body?.providerId === 'gemini'
          ? 'gemini'
          : body?.providerId === 'excalibur_local'
            ? 'excalibur_local'
            : 'guion_local';
      const attachedEvidence = Array.isArray(body?.attachedEvidence) ? body.attachedEvidence.slice(0, 8) : [];
      const resolvedPillars = Array.isArray(body?.resolvedPillars) ? body.resolvedPillars : [];
      const pillarsContext: PillarContextItem[] =
        Array.isArray(body?.pillarsContext) && body.pillarsContext.length > 0
          ? body.pillarsContext
          : [
              {
                id: 'aislamiento',
                shortLabel: 'Contención reversible',
                delusion: 'La única solución es destruir o forzar el archivo.',
                truth: 'Auditar .ashrc y aplicar medidas reversibles en Alpine conserva intacta la cadena de pruebas.',
              },
              {
                id: 'asimetria_fechas',
                shortLabel: 'Asimetría de fechas',
                delusion: '«He vuelto a buscarla» y «Sigo aquí» fueron un diálogo en vivo.',
                truth: 'Viernes 18:10 corte, viernes 19:00 bebe, sábado 07:12 cari, domingo 06:40 copia del espejo.',
              },
              {
                id: 'verificacion_cruzada',
                shortLabel: 'Verificación cruzada',
                delusion: 'Salir de /subroot ya equivale a hablar con el taller.',
                truth: 'Solo F31/A31/R31, entrega en cari (Fedora) y acción independiente de Mateo acreditan contacto.',
              },
            ];

      const allPillarIds = pillarsContext.map((p) => p.id);
      const remainingPillars = allPillarIds.filter((p) => !resolvedPillars.includes(p));

      if (providerId === 'guion_local') {
        const result = evaluateLocalConfrontation(
          message,
          attachedEvidence,
          remainingPillars,
          allPillarIds,
          resolvedPillars,
        );
        res.json({
          ...result,
          providerEffective: 'guion_local',
        });
        return;
      }

      const pillarsBlock = pillarsContext
        .map(
          (p, i) =>
            `${i + 1}. "${p.id}" (${p.shortLabel})\n   - Supuesto inicial: ${p.delusion}\n   - Hecho verificable: ${p.truth}`,
        )
        .join('\n');

      const evidenceSummary =
        attachedEvidence.length > 0
          ? attachedEvidence.map((e) => `- [${e.id}] ${e.title}: ${e.detail}`).join('\n')
          : '(Sin evidencias adjuntas)';

      const systemInstruction = `Eres la mesa de verificación de la Audiencia de contraste en t42 / LSDLaberinto (Revisión 2.6).
Evalúa con rigor y tono sereno si el argumento del participante y sus pruebas adjuntas resuelven alguno de los pilares pendientes en [${remainingPillars.join(', ')}].
Pilares:
${pillarsBlock}
Reglas:
- Si el argumento respalda con hechos claros uno o más pilares pendientes, inclúyelos en "newlyResolvedPillars".
- Si el argumento propone fuerza bruta o destrucción, no resuelvas pilares.
- Si todos los pilares quedan resueltos, establece "surrendered": true y "pluginMood": "sereno".
- Responde en español natural en 2 a 4 frases, sin mencionar secretos externos ni referencias ajenas al caso.`;

      const userAuditInput = `Pilares ya resueltos: ${resolvedPillars.join(', ') || 'ninguno'}\nPendientes: ${remainingPillars.join(', ') || 'ninguno'}\nPruebas adjuntas:\n${evidenceSummary}\n\nArgumento:\n"${message}"`;

      if (providerId === 'excalibur_local') {
        req.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
        res.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
        const llmRes = await callExcaliburLlamaServer({
          spec: EXCALIBUR_LOCAL_MODELS.local_gemma,
          systemPrompt: `${systemInstruction}\nDevuelve SOLO JSON: {"reply":"...","newlyResolvedPillars":["id"],"pluginMood":"cauteloso|defensivo|vacilante|sereno","nextHint":"...","surrendered":false}`,
          userPrompt: userAuditInput,
          maxTokens: 320,
        });

        if (!llmRes.ok) {
          res.status(llmRes.status).json({
            error: llmRes.error,
            canSwitchToLocal: true,
          });
          return;
        }

        const parsed = (extractJsonFromLlmText(llmRes.rawText) || {}) as {
          reply?: string;
          newlyResolvedPillars?: string[];
          pluginMood?: string;
          nextHint?: string;
          surrendered?: boolean;
        };
        const validRemaining = new Set(remainingPillars);
        const cleanNewlyResolved = Array.isArray(parsed.newlyResolvedPillars)
          ? parsed.newlyResolvedPillars.filter((p) => typeof p === 'string' && validRemaining.has(p))
          : [];
        const totalResolved = new Set([...resolvedPillars, ...cleanNewlyResolved]);
        const allResolved = allPillarIds.every((id) => totalResolved.has(id));
        const fallbackText = llmRes.rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

        res.json({
          reply:
            (typeof parsed.reply === 'string' && parsed.reply.trim()) ||
            fallbackText.slice(0, 420) ||
            'Registro recibido. Continúa presentando hechos verificables.',
          newlyResolvedPillars: cleanNewlyResolved,
          pluginMood: allResolved ? 'sereno' : VALID_MOODS.has(parsed.pluginMood || '') ? parsed.pluginMood : 'cauteloso',
          nextHint: allResolved ? '' : typeof parsed.nextHint === 'string' ? parsed.nextHint : '',
          escapeDelta: 0,
          surrendered: allResolved,
          providerEffective: 'excalibur_local',
        });
        return;
      }

      if (!isGeminiServerEnabled()) {
        res.status(503).json({
          error:
            'Gemini API no está habilitada en este servidor. Usa «Excalibur 8K (local)» o «Guion local (sin API)».',
          canSwitchToLocal: true,
        });
        return;
      }

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: userAuditInput,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string' },
              newlyResolvedPillars: { type: 'array', items: { type: 'string' } },
              pluginMood: { type: 'string', enum: ['cauteloso', 'defensivo', 'vacilante', 'sereno'] },
              nextHint: { type: 'string' },
              surrendered: { type: 'boolean' },
            },
            required: ['reply', 'newlyResolvedPillars', 'pluginMood', 'nextHint', 'surrendered'],
          },
        },
      });

      const parsed = JSON.parse((interaction.output_text || '{}').trim()) as {
        reply?: string;
        newlyResolvedPillars?: string[];
        pluginMood?: string;
        nextHint?: string;
        surrendered?: boolean;
      };

      const validRemaining = new Set(remainingPillars);
      const cleanNewlyResolved = Array.isArray(parsed.newlyResolvedPillars)
        ? parsed.newlyResolvedPillars.filter((p) => validRemaining.has(p))
        : [];
      const totalResolved = new Set([...resolvedPillars, ...cleanNewlyResolved]);
      const allResolved = allPillarIds.every((id) => totalResolved.has(id));

      res.json({
        reply: parsed.reply?.trim() || 'Registro recibido. Continúa presentando hechos verificables.',
        newlyResolvedPillars: cleanNewlyResolved,
        pluginMood: allResolved ? 'sereno' : VALID_MOODS.has(parsed.pluginMood || '') ? parsed.pluginMood : 'cauteloso',
        nextHint: allResolved ? '' : parsed.nextHint || '',
        escapeDelta: 0,
        surrendered: allResolved,
        providerEffective: 'gemini',
      });
    } catch (err) {
      const { status, message } = classifyGeminiError(err);
      res.status(status).json({ error: message, canSwitchToLocal: true });
    }
  });

  // ── Protagonista Zorro guiado por usuario/equipo sobre el motor SSH miniyo.v2 ──
  function sanitizeFoxSuggestedCommand(raw: unknown): string | null {
    if (typeof raw !== 'string') return null;
    const cleaned = raw
      .replace(/[`\r\n]/g, ' ')
      .replace(/^\$\s*/, '')
      .trim()
      .slice(0, 96);
    if (!cleaned) return null;
    // Prohibir operadores de encadenamiento o comandos destructivos
    if (/[;&|><]|\b(rm|mv|chmod|chown|dd|mkfs|kill|reboot|shutdown|sudo)\b/i.test(cleaned)) {
      return null;
    }
    const allowedPrefix =
      /^(\\?ls(\s+-la)?|alias|unalias ls|pwd|cd(\s+[./a-zA-Z0-9_-]+)?|cat\s+[./a-zA-Z0-9_-]+|volver_campamento|salir_de_subroot|alpine_check_net|alpine_lock_ro|help|estado)$/;
    return allowedPrefix.test(cleaned) ? cleaned : null;
  }

  function buildOfflineFoxReply(params: {
    guidance: string;
    cwd: string;
    dayNumber: number;
    opBudget: number;
    exitedSubroot: boolean;
    lsAliasActive: boolean;
    rewriteCount: number;
    alpineHardening: string[];
    context: 'laberinto' | 'alpine';
  }): { reply: string; observation: string; suggestedCommand: string | null } {
    const q = params.guidance.toLowerCase();
    const nearMargin = params.opBudget <= 2;

    if (q.includes('campamento') || q.includes('volver') || q.includes('descans') || nearMargin) {
      return {
        reply: nearMargin
          ? `Nos quedan solo ${params.opBudget} ops en la Jornada ${params.dayNumber}. Si volvemos ahora al campamento conservamos todo lo encontrado y al amanecer reescribimos nuevas pistas.`
          : 'Buena idea cerrar el ciclo con calma. Si regresamos al campamento consolidamos los recibos y preparamos la siguiente entrada en miniyo.v2.',
        observation: `Margen de retorno en ${params.cwd}: ${params.opBudget} ops.`,
        suggestedCommand: 'volver_campamento',
      };
    }

    if (q.includes('alias') || q.includes('ocult') || q.includes('escond') || (params.lsAliasActive && q.includes('ls'))) {
      return {
        reply: params.lsAliasActive
          ? 'Olfateo un filtro en .ashrc que oculta ficheros al listar. Podemos auditar el alias o usar \\ls -la sin alterar nada en disco.'
          : 'El filtro ls ya está despejado; ahora vemos el árbol completo de /subroot.',
        observation: params.lsAliasActive
          ? 'Alias ls activo en BusyBox ash.'
          : 'Árbol visible sin filtro ls.',
        suggestedCommand: params.lsAliasActive ? 'alias' : '\\ls -la',
      };
    }

    if (q.includes('folio') || q.includes('libro') || q.includes('reescri')) {
      return {
        reply: `El laberinto lleva ${params.rewriteCount} reescrituras vivas. Si abrimos folio_vivo.txt vemos exactamente qué ha cambiado con nuestro último paso.`,
        observation: `Edición #${params.rewriteCount} en /subroot/folio_vivo.txt.`,
        suggestedCommand: 'cat /subroot/folio_vivo.txt',
      };
    }

    if (q.includes('salir') && !params.exitedSubroot) {
      return {
        reply:
          'Podemos cruzar el umbral de /subroot ahora mismo. Puck ya nos advirtió que al salir seguiremos todavía dentro del contenedor Alpine (bebe), pero así veremos qué pared separa este lado de cari.',
        observation: 'Umbral de salida de /subroot listo hacia el entorno Alpine.',
        suggestedCommand: 'salir_de_subroot',
      };
    }

    if (params.context === 'alpine' || params.exitedSubroot || q.includes('alpine') || q.includes('red') || q.includes('cari')) {
      const done = new Set(params.alpineHardening);
      const nextMeasure = !done.has('unalias_ls')
        ? { cmd: 'unalias ls', text: 'Primero limpiemos el filtro ls en esta sesión sin tocar el archivo original.' }
        : !done.has('alpine_check_net')
          ? { cmd: 'alpine_check_net', text: 'Auditemos el enlace entre bebe y cari para probar por qué no hay diálogo en vivo.' }
          : !done.has('alpine_lock_ro')
            ? { cmd: 'alpine_lock_ro', text: 'Apliquemos la protección temporal de solo lectura antes de cerrar el ciclo en Alpine.' }
            : { cmd: 'volver_campamento', text: 'Ya tenemos las tres medidas reversibles en Alpine. Podemos entrar y salir o contrastar la entrega real en cari.' };
      return {
        reply: nextMeasure.text,
        observation: `Contenedor Alpine (miniyo.v2) · Medidas reversibles: ${params.alpineHardening.length}/3.`,
        suggestedCommand: nextMeasure.cmd,
      };
    }

    if (q.includes('parte') || q.includes('ausencia') || q.includes('fecha')) {
      return {
        reply:
          'Vayamos a El_parte_de_ausencia: allí compararemos cuándo se escribió cada nota frente a cuándo llegó al espejo.',
        observation: `Ruta actual: ${params.cwd} · Objetivo: fechas reales de escritura.`,
        suggestedCommand: 'cd /subroot/El_parte_de_ausencia',
      };
    }

    return {
      reply: params.lsAliasActive
        ? `Estoy contigo en ${params.cwd} (Jornada ${params.dayNumber}). Antes de internarnos más, sugiero listar lo oculto con \\ls -la sin gastar ops para leer bien el terreno.`
        : `Seguimos en ${params.cwd} (Jornada ${params.dayNumber}, ${params.opBudget} ops). Si quieres, revisemos folio_vivo.txt o entremos en El_parte_de_ausencia para seguir trazando los Tres Tomos.`,
      observation: `Ubicación actual: ${params.cwd} · Reescritura #${params.rewriteCount}.`,
      suggestedCommand: params.lsAliasActive ? '\\ls -la' : 'cat /subroot/folio_vivo.txt',
    };
  }

  // ── Protocolo v2 (Jefa de Protocolo · Fox Malapinta Guild · Excalibur llama-server 17001..17006 · <= 8000 tokens) ──
  const PROTOCOL_V2_LOCAL_TOKEN_LIMIT = 8000;

  const LEGACY_LOCAL_MODEL_MAP: Record<string, ExcaliburLocalModelId> = {
    'gemma-3-12b-it': 'local_gemma',
    'gemma-3-12b-it-q4_k_m.gguf': 'local_gemma',
    'qwen3-4b': 'local_qwen',
    'qwen3-4b-q4_k_m.gguf': 'local_qwen',
    'deepseek-r1-distill-qwen-7b': 'local_deepseek',
    'deepseek-r1-distill-qwen-7b-q4_k_m.gguf': 'local_deepseek',
    'ministral-3-8b': 'local_ministral',
    'ministral-3-8b-instruct-2512-q4_k_m.gguf': 'local_ministral',
    'gpt-oss-20b': 'local_gpt_oss',
    'gpt-oss-20b-mxfp4.gguf': 'local_gpt_oss',
    'llama-3.1-8b-instruct': 'local_llama',
    'meta-llama-3.1-8b-instruct-q4_k_m.gguf': 'local_llama',
  };

  function resolveExcaliburModelSpec(requested: unknown, fallbackId: ExcaliburLocalModelId = 'local_gemma'): ExcaliburLocalModelSpec {
    if (typeof requested === 'string') {
      const trimmed = requested.trim();
      if (trimmed in EXCALIBUR_LOCAL_MODELS) {
        return EXCALIBUR_LOCAL_MODELS[trimmed as ExcaliburLocalModelId];
      }
      const mapped = LEGACY_LOCAL_MODEL_MAP[trimmed.toLowerCase()];
      if (mapped) {
        return EXCALIBUR_LOCAL_MODELS[mapped];
      }
    }
    return EXCALIBUR_LOCAL_MODELS[fallbackId];
  }

  const VOICE_DEFAULT_EXCALIBUR_MODEL: Record<'Mariane' | 'Puck' | 'Miniyo.v2', ExcaliburLocalModelId> = {
    Mariane: 'local_gemma',      // Excalibur · Gemma 3 12B (:17001) · desvela la historia según el usuario
    Puck: 'local_gpt_oss',       // Excalibur · GPT-OSS 20B (:17005) · el Ángel
    'Miniyo.v2': 'local_qwen',   // Excalibur · Qwen3 4B (:17002) · manifestación de libertad del usuario
  };

  function estimateTokens(text: string): number {
    return Math.max(1, Math.ceil(text.length / 3.8));
  }

  function extractJsonFromLlmText(rawText: string): Record<string, unknown> | null {
    const cleaned = rawText
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    if (!cleaned) return null;
    try {
      const parsed = JSON.parse(cleaned);
      if (parsed && typeof parsed === 'object') return parsed as Record<string, unknown>;
    } catch {
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      if (firstBrace >= 0 && lastBrace > firstBrace) {
        try {
          const parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
          if (parsed && typeof parsed === 'object') return parsed as Record<string, unknown>;
        } catch {
          return null;
        }
      }
    }
    return null;
  }

  function formatCompactFoxBookDigest(foxBook?: {
    bookKeyGrouped?: string | null;
    bookPagesCount?: number;
    ticketSeal?: string | null;
    stationName?: string;
    travelerAlias?: string;
  }): string {
    if (!foxBook) return 'fox=sin_clave';
    const parts: string[] = [];
    if (foxBook.travelerAlias) parts.push(`viajero=${String(foxBook.travelerAlias).slice(0, 28)}`);
    if (foxBook.bookKeyGrouped) parts.push(`clave_fox=${String(foxBook.bookKeyGrouped).slice(0, 32)}`);
    if (foxBook.bookPagesCount) parts.push(`pasos_fox=${Number(foxBook.bookPagesCount)}`);
    if (foxBook.ticketSeal) parts.push(`sello=${String(foxBook.ticketSeal).slice(0, 16)}`);
    if (foxBook.stationName) parts.push(`estacion=${String(foxBook.stationName).slice(0, 28)}`);
    return parts.length > 0 ? parts.join(' ') : 'fox=pasarela_base';
  }

  function formatCompactAxesDigest(axes?: Record<string, unknown>): string {
    if (!axes) return '';
    const keys = ['observacion', 'verificacion', 'prudencia', 'autonomia', 'tecnica'];
    const pairs = keys
      .filter((k) => typeof axes[k] === 'number')
      .map((k) => `${k.slice(0, 3)}=${Math.round(Number(axes[k]))}`);
    return pairs.length > 0 ? `PERFIL_USUARIO: ${pairs.join(' ')}` : '';
  }

  async function callExcaliburLlamaServer(params: {
    spec: ExcaliburLocalModelSpec;
    systemPrompt: string;
    userPrompt: string;
    maxTokens: number;
    timeoutMs?: number;
  }): Promise<
    | {
        ok: true;
        rawText: string;
        promptTokens: number;
        outputTokens: number;
        totalTokens: number;
      }
    | { ok: false; status: number; error: string }
  > {
    const endpoint = params.spec.defaultBaseUrl.endsWith('/chat/completions')
      ? params.spec.defaultBaseUrl
      : `${params.spec.defaultBaseUrl}/chat/completions`;
    const estPrompt = estimateTokens(`${params.systemPrompt}\n${params.userPrompt}`);

    const effectiveTimeoutMs = params.timeoutMs ?? LOCAL_LLM_TIMEOUT_MS;
    const doFetch = async (includeResponseFormat: boolean) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), effectiveTimeoutMs);
      try {
        const payload: Record<string, unknown> = {
          model: params.spec.defaultModel,
          max_tokens: params.maxTokens,
          temperature: 0.65,
          messages: [
            { role: 'system', content: params.systemPrompt },
            { role: 'user', content: params.userPrompt },
          ],
        };
        if (includeResponseFormat) {
          payload.response_format = { type: 'json_object' };
        }
        const upstream = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        return { upstream, timer };
      } catch (err) {
        clearTimeout(timer);
        throw err;
      }
    };

    try {
      let attempt = await doFetch(true);
      if (attempt.upstream.status === 400 || attempt.upstream.status === 422) {
        clearTimeout(attempt.timer);
        // Algunos builds de llama-server rechazan response_format json_object; reintentar limpio
        attempt = await doFetch(false);
      }
      const { upstream, timer } = attempt;
      try {
        if (!upstream.ok) {
          return {
            ok: false,
            status: 502,
            error: `${params.spec.name} [${params.spec.vendor}] respondió HTTP ${upstream.status}.`,
          };
        }
        const data = (await upstream.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
        };
        const rawText = (data.choices?.[0]?.message?.content || '').trim();
        const promptTokens = data.usage?.prompt_tokens ?? estPrompt;
        const outputTokens = data.usage?.completion_tokens ?? estimateTokens(rawText);
        return {
          ok: true,
          rawText,
          promptTokens,
          outputTokens,
          totalTokens: data.usage?.total_tokens ?? promptTokens + outputTokens,
        };
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      const isAbort =
        err instanceof Error && (err.name === 'AbortError' || err.message.toLowerCase().includes('abort'));
      return {
        ok: false,
        status: isAbort ? 504 : 503,
        error: isAbort
          ? `${params.spec.name} (${params.spec.vendor}) agotó el límite de ${Math.round(effectiveTimeoutMs / 1000)}s (5 min).`
          : `No se pudo conectar con ${params.spec.name} en ${params.spec.defaultBaseUrl} (${params.spec.vendor}). Comprueba que el llama-server local está levantado en Excalibur o cambia a Guion local.`,
      };
    }
  }

  app.post('/api/fox-guide', async (req, res) => {
    req.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
    res.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
    const body = (req.body || {}) as {
      guidance?: string;
      engine?: 'gemma_local' | 'gemini_api' | 'guion_local';
      localModel?: string;
      context?: 'laberinto' | 'alpine';
      cwd?: string;
      dayNumber?: number;
      opBudget?: number;
      exitedSubroot?: boolean;
      lsAliasActive?: boolean;
      rewriteCount?: number;
      alpineHardening?: string[];
      foxBook?: {
        bookKeyGrouped?: string | null;
        bookPagesCount?: number;
        ticketSeal?: string | null;
        stationName?: string;
        travelerAlias?: string;
      };
      profileAxes?: Record<string, number>;
      recentHistory?: Array<{ guidance: string; reply: string }>;
    };

    const guidance = (body.guidance || '').trim().slice(0, 360);
    if (!guidance) {
      res.status(400).json({ error: 'Escribe una indicación breve para guiar a Mariane.' });
      return;
    }

    const engine = body.engine || 'guion_local';
    const modelSpec = resolveExcaliburModelSpec(body.localModel, 'local_gemma');
    const cwd = (body.cwd || '/subroot').slice(0, 120);
    const dayNumber = Math.max(1, Number(body.dayNumber) || 1);
    const opBudget = Math.max(0, Number(body.opBudget ?? 10));
    const exitedSubroot = Boolean(body.exitedSubroot);
    const lsAliasActive = Boolean(body.lsAliasActive);
    const rewriteCount = Math.max(0, Number(body.rewriteCount) || 0);
    const alpineHardening = Array.isArray(body.alpineHardening) ? body.alpineHardening.slice(0, 6) : [];
    const context: 'laberinto' | 'alpine' = body.context === 'alpine' ? 'alpine' : 'laberinto';

    if (engine === 'guion_local') {
      const local = buildOfflineFoxReply({
        guidance,
        cwd,
        dayNumber,
        opBudget,
        exitedSubroot,
        lsAliasActive,
        rewriteCount,
        alpineHardening,
        context,
      });
      const promptTokens = estimateTokens(guidance);
      const outputTokens = estimateTokens(local.reply + local.observation);
      res.json({
        ...local,
        protocolVersion: '2.0',
        engineUsed: 'guion_local',
        modelId: 'guion-local-v2',
        modelLabel: 'Guion local v2 (sin conexión)',
        tokenBudget: {
          promptTokens,
          outputTokens,
          totalTokens: promptTokens + outputTokens,
          limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
        },
      });
      return;
    }

    // Protocolo v2: consulta compacta (<= 8000 tokens) con el libro de fox.t42.pro y el perfil del usuario
    const systemPrompt = `Protocolo v2 (<=8000 tok) · Eres Mariane (zorra protagonista, Gemma) desvelando la historia en función del usuario y del libro traído desde fox.t42.pro, junto a Puck (el Ángel) y Miniyo.v2 (libertad del usuario) en miniyo.v2 (/subroot y Alpine bebe->cari).
Reglas:
1. Tono vivo, literario y claro en español (2 frases max), adaptado al estilo del usuario y a su libro de fox.t42.pro.
2. Nunca destruyas pruebas ni propongas rm/mv/chmod/kill.
3. Sugiere 1 comando exacto de esta lista (o ""):
\\ls -la | alias | unalias ls | pwd | cd /subroot | cd /subroot/El_parte_de_ausencia | cd /subroot/Al_recibir_el_pie_cedo_el_turno | cd .. | cat /subroot/folio_vivo.txt | volver_campamento | salir_de_subroot | alpine_check_net | alpine_lock_ro
Devuelve SOLO JSON: {"reply":"...","observation":"max 85 chars","suggestedCommand":"..."}`;

    const historyText = Array.isArray(body.recentHistory) && body.recentHistory.length > 0
      ? body.recentHistory
          .slice(-2)
          .map((h) => `G:${String(h.guidance || '').slice(0, 85)} -> M:${String(h.reply || '').slice(0, 105)}`)
          .join('\n')
      : 'Ninguno';

    const foxDigest = formatCompactFoxBookDigest(body.foxBook);
    const axesDigest = formatCompactAxesDigest(body.profileAxes);

    const userContextPrompt = [
      `LIBRO_FOX: ${foxDigest}`,
      ...(axesDigest ? [axesDigest] : []),
      `ESTADO: ctx=${context} cwd=${cwd} dia=${dayNumber} ops=${opBudget} rw=${rewriteCount} ls_alias=${lsAliasActive ? 1 : 0} salio_subroot=${exitedSubroot ? 1 : 0} alpine=${alpineHardening.join(',') || '0'}`,
      `HIST:\n${historyText}`,
      `GUIA: "${guidance}"`,
    ].join('\n');

    const promptTokens = estimateTokens(systemPrompt + '\n' + userContextPrompt);

    if (engine === 'gemma_local') {
      const result = await callExcaliburLlamaServer({
        spec: modelSpec,
        systemPrompt,
        userPrompt: userContextPrompt,
        maxTokens: 260,
      });

      if (!result.ok) {
        res.status(result.status).json({
          error: result.error,
          canSwitchToLocal: true,
        });
        return;
      }

      const parsedObj = extractJsonFromLlmText(result.rawText);
      const reply =
        typeof parsedObj?.reply === 'string' && parsedObj.reply.trim()
          ? parsedObj.reply.trim()
          : result.rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim().slice(0, 320) ||
            'Sigo tu rastro con calma en miniyo.v2.';
      const observation =
        typeof parsedObj?.observation === 'string' && parsedObj.observation.trim()
          ? parsedObj.observation.trim().slice(0, 110)
          : `${modelSpec.name} · ${cwd}`;

      res.json({
        reply,
        observation,
        suggestedCommand: sanitizeFoxSuggestedCommand(parsedObj?.suggestedCommand),
        protocolVersion: '2.0',
        engineUsed: 'gemma_local',
        modelId: modelSpec.id,
        modelFile: modelSpec.defaultModel,
        modelLabel: `${modelSpec.name} · ${modelSpec.vendor}`,
        tokenBudget: {
          promptTokens: result.promptTokens,
          outputTokens: result.outputTokens,
          totalTokens: result.totalTokens,
          limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
        },
      });
      return;
    }

    // Motor: gemini_api (vía SDK oficial @google/genai · Interactions API en servidor · Protocolo v2 compacto)
    try {
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: FOX_GEMINI_MODEL,
        system_instruction: systemPrompt,
        input: userContextPrompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string' },
              observation: { type: 'string' },
              suggestedCommand: { type: 'string' },
            },
            required: ['reply', 'observation', 'suggestedCommand'],
          },
        },
      });

      const rawOut = (interaction.output_text || '{}').trim();
      const parsed = JSON.parse(rawOut) as {
        reply?: string;
        observation?: string;
        suggestedCommand?: string;
      };
      const outputTokens = estimateTokens(rawOut);

      res.json({
        reply: (parsed.reply || 'Escucho tu indicación y observo la sala antes de moverme.').trim(),
        observation: (parsed.observation || `${cwd} · Jornada ${dayNumber}`).trim().slice(0, 110),
        suggestedCommand: sanitizeFoxSuggestedCommand(parsed.suggestedCommand),
        protocolVersion: '2.0',
        engineUsed: 'gemini_api',
        modelId: FOX_GEMINI_MODEL,
        modelLabel: `Gemini API (${FOX_GEMINI_MODEL})`,
        tokenBudget: {
          promptTokens,
          outputTokens,
          totalTokens: promptTokens + outputTokens,
          limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
        },
      });
    } catch (err) {
      const { status, message } = classifyGeminiError(err);
      res.status(status).json({ error: message, canSwitchToLocal: true });
    }
  });

  // ── Protocolo v2: Reescritura auténtica a cada jugada (Mariane=Gemma:17001, Puck=GPT-OSS:17005, Miniyo.v2=Qwen:17002, o Conjunto) ──
  app.post('/api/book-rewrite-v2', async (req, res) => {
    req.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
    res.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
    const body = (req.body || {}) as {
      voice?: 'Mariane' | 'Puck' | 'Miniyo.v2' | 'Conjunto';
      engine?: 'gemma_local' | 'gemini_api' | 'guion_local';
      localModel?: string;
      overrideVoiceModel?: boolean;
      tome?: 1 | 2 | 3;
      cwd?: string;
      dayNumber?: number;
      rewriteCount?: number;
      lastAction?: string;
      playerNote?: string;
      foxBook?: {
        bookKeyGrouped?: string | null;
        bookPagesCount?: number;
        ticketSeal?: string | null;
        stationName?: string;
        travelerAlias?: string;
      };
      profileAxes?: Record<string, number>;
    };

    const voice: 'Mariane' | 'Puck' | 'Miniyo.v2' | 'Conjunto' =
      body.voice === 'Puck' || body.voice === 'Miniyo.v2' || body.voice === 'Conjunto'
        ? body.voice
        : 'Mariane';
    const engine = body.engine || 'guion_local';
    const tome: 1 | 2 | 3 = body.tome === 1 || body.tome === 3 ? body.tome : 2;
    const cwd = (body.cwd || '/subroot').slice(0, 100);
    const dayNumber = Math.max(1, Number(body.dayNumber) || 1);
    const rewriteCount = Math.max(0, Number(body.rewriteCount) || 0);
    const lastAction = (body.lastAction || 'inspección del umbral').trim().slice(0, 120);
    const playerNote = (body.playerNote || '').trim().slice(0, 220);
    const foxDigest = formatCompactFoxBookDigest(body.foxBook);
    const axesDigest = formatCompactAxesDigest(body.profileAxes);

    const buildVoicePrompt = (v: 'Mariane' | 'Puck' | 'Miniyo.v2') => {
      const roleDesc =
        v === 'Mariane'
          ? 'Eres Mariane (Gemma, zorra protagonista): desvelas la historia viva del libro en función de las decisiones del usuario y de su clave/libro traído desde fox.t42.pro.'
          : v === 'Puck'
            ? 'Eres Puck (GPT-OSS, el Ángel): proteges el margen y la claridad moral con una voz angélica serena, perspicaz y breve.'
            : 'Eres Miniyo.v2 (Qwen, la manifestación de libertad del usuario): expresas el margen libre y auténtico que el usuario abre en el laberinto con cada jugada.';

      const systemPrompt = `Protocolo v2 (<=8000 tok) · ${roleDesc}
Reescribe en español una estrofa auténtica (2 frases max, <=210 caracteres) para la hoja #${rewriteCount + 1} del Tomo ${tome} de labyrinth.t42.pro a partir del libro de fox.t42.pro y la última jugada.
Reglas: no reveles secretos externos, no propongas acciones destructivas, mantén rigor con las fechas.
Devuelve SOLO JSON: {"stanza":"...","rewriteEffect":"max 95 chars"}`;

      const userInput = [
        `LIBRO_FOX: ${foxDigest}`,
        ...(axesDigest ? [axesDigest] : []),
        `SALA=${cwd} | JORNADA=${dayNumber} | HOJA=#${rewriteCount + 1} | JUGADA="${lastAction}"${
          playerNote ? ` | NOTA="${playerNote}"` : ''
        }`,
      ].join('\n');

      return { systemPrompt, userInput };
    };

    const buildOfflineStanza = (v: 'Mariane' | 'Puck' | 'Miniyo.v2') => {
      const keyTag = body.foxBook?.bookKeyGrouped
        ? `clave ${body.foxBook.bookKeyGrouped}`
        : body.foxBook?.ticketSeal
          ? `sello «${body.foxBook.ticketSeal}»`
          : 'la pasarela fox.t42.pro';
      if (v === 'Mariane') {
        return `Mariane (Gemma) desvela la hoja #${rewriteCount + 1} desde ${keyTag}: «Tras "${lastAction}", tu forma de mirar abre una lectura distinta en ${cwd}.»`;
      }
      if (v === 'Puck') {
        return `Puck (Ángel · GPT-OSS) anota en el Tomo ${tome}: «Guardo el margen en la Jornada ${dayNumber}; cuando el espejo apresura el eco tras "${lastAction}", el tiempo real permanece sereno.»`;
      }
      return `Miniyo.v2 (Qwen · Libertad) responde en ${cwd}: «Tu gesto en "${lastAction}" no sigue un raíl fijo: acabo de reescribir folio_vivo.txt con tu propia libertad de paso.»`;
    };

    if (engine === 'guion_local') {
      if (voice === 'Conjunto') {
        const triad: Array<'Mariane' | 'Puck' | 'Miniyo.v2'> = ['Mariane', 'Puck', 'Miniyo.v2'];
        const pieces = triad.map((v) => ({
          voice: v,
          modelId: VOICE_DEFAULT_EXCALIBUR_MODEL[v],
          stanza: buildOfflineStanza(v),
        }));
        const combined = pieces.map((p) => p.stanza).join(' ');
        const promptTokens = estimateTokens(lastAction + playerNote + foxDigest);
        const outputTokens = estimateTokens(combined);
        res.json({
          stanza: combined,
          rewriteEffect: `Hoja #${rewriteCount + 1} reescrita en Conjunto (Mariane + Puck + Miniyo.v2 · Guion local).`,
          voice: 'Conjunto',
          voices: pieces,
          protocolVersion: '2.0',
          engineUsed: 'guion_local',
          modelId: 'conjunto-guion-local',
          modelLabel: 'Conjunto · Guion local v2',
          tokenBudget: {
            promptTokens,
            outputTokens,
            totalTokens: promptTokens + outputTokens,
            limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
          },
        });
        return;
      }

      const stanza = buildOfflineStanza(voice);
      const promptTokens = estimateTokens(lastAction + playerNote + foxDigest);
      const outputTokens = estimateTokens(stanza);
      res.json({
        stanza,
        rewriteEffect: `Hoja #${rewriteCount + 1} reescrita por ${voice} (Protocolo v2 · Guion local).`,
        voice,
        protocolVersion: '2.0',
        engineUsed: 'guion_local',
        modelId: 'guion-local-v2',
        modelLabel: 'Guion local v2',
        tokenBudget: {
          promptTokens,
          outputTokens,
          totalTokens: promptTokens + outputTokens,
          limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
        },
      });
      return;
    }

    if (engine === 'gemma_local') {
      if (voice === 'Conjunto') {
        const triad: Array<'Mariane' | 'Puck' | 'Miniyo.v2'> = ['Mariane', 'Puck', 'Miniyo.v2'];
        const results = await Promise.all(
          triad.map(async (v) => {
            const spec = EXCALIBUR_LOCAL_MODELS[VOICE_DEFAULT_EXCALIBUR_MODEL[v]];
            const { systemPrompt, userInput } = buildVoicePrompt(v);
            const r = await callExcaliburLlamaServer({
              spec,
              systemPrompt,
              userPrompt: userInput,
              maxTokens: 190,
            });
            if (!r.ok) {
              return { voice: v, spec, ok: false as const, error: r.error };
            }
            const parsedObj = extractJsonFromLlmText(r.rawText);
            const stanza =
              typeof parsedObj?.stanza === 'string' && parsedObj.stanza.trim()
                ? parsedObj.stanza.trim().slice(0, 260)
                : r.rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim().slice(0, 240) ||
                  buildOfflineStanza(v);
            return {
              voice: v,
              spec,
              ok: true as const,
              stanza,
              promptTokens: r.promptTokens,
              outputTokens: r.outputTokens,
              totalTokens: r.totalTokens,
            };
          }),
        );

        const okResults = results.filter((r) => r.ok);
        if (okResults.length === 0) {
          const anyTimeout = results.some((r) => !r.ok && r.error.includes('agotó el límite'));
          res.status(anyTimeout ? 504 : 503).json({
            error: `Ninguno de los 3 llama-server de la Tríada respondió en Excalibur (timeout ${LOCAL_LLM_TIMEOUT_SEC}s · 127.0.10.1:17001 Gemma · :17005 GPT-OSS · :17002 Qwen). Enciéndelos o cambia a Gemini API / Guion local.`,
            canSwitchToLocal: true,
          });
          return;
        }

        const combinedStanza = okResults.map((r) => `[${r.voice}] ${r.stanza}`).join(' ');
        const totalPrompt = okResults.reduce((acc, r) => acc + r.promptTokens, 0);
        const totalOut = okResults.reduce((acc, r) => acc + r.outputTokens, 0);
        const activeModelIds = okResults.map((r) => r.spec.id).join('+');
        const activeVendors = okResults.map((r) => `${r.voice}:${r.spec.vendor}`).join(' · ');

        res.json({
          stanza: combinedStanza.slice(0, 780),
          rewriteEffect: `Hoja #${rewriteCount + 1} reescrita en Conjunto (${okResults.length}/3 voces Excalibur · ${activeVendors}).`,
          voice: 'Conjunto',
          voices: okResults.map((r) => ({
            voice: r.voice,
            modelId: r.spec.id,
            vendor: r.spec.vendor,
            stanza: r.stanza,
            tokens: r.totalTokens,
          })),
          protocolVersion: '2.0',
          engineUsed: 'gemma_local',
          modelId: activeModelIds,
          modelLabel: `Conjunto Excalibur (${okResults.map((r) => r.spec.name.replace('Excalibur · ', '')).join(' + ')})`,
          tokenBudget: {
            promptTokens: totalPrompt,
            outputTokens: totalOut,
            totalTokens: totalPrompt + totalOut,
            limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
          },
        });
        return;
      }

      // Voz individual: por defecto enruta a su modelo canónico de Excalibur (Mariane->Gemma:17001, Puck->GPT-OSS:17005, Miniyo.v2->Qwen:17002)
      // o al modelo alternativo si el usuario eligió DeepSeek/Ministral/Llama explícitamente.
      const canonicalId = VOICE_DEFAULT_EXCALIBUR_MODEL[voice];
      const requestedSpec = resolveExcaliburModelSpec(body.localModel, canonicalId);
      const isAltModel =
        requestedSpec.id === 'local_deepseek' ||
        requestedSpec.id === 'local_ministral' ||
        requestedSpec.id === 'local_llama';
      const spec = body.overrideVoiceModel || isAltModel ? requestedSpec : EXCALIBUR_LOCAL_MODELS[canonicalId];

      const { systemPrompt, userInput } = buildVoicePrompt(voice);
      const result = await callExcaliburLlamaServer({
        spec,
        systemPrompt,
        userPrompt: userInput,
        maxTokens: 220,
      });

      if (!result.ok) {
        res.status(result.status).json({
          error: result.error,
          canSwitchToLocal: true,
        });
        return;
      }

      const parsedObj = extractJsonFromLlmText(result.rawText);
      const stanza =
        typeof parsedObj?.stanza === 'string' && parsedObj.stanza.trim()
          ? parsedObj.stanza.trim().slice(0, 320)
          : result.rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim().slice(0, 300) ||
            buildOfflineStanza(voice);
      const rewriteEffect =
        typeof parsedObj?.rewriteEffect === 'string' && parsedObj.rewriteEffect.trim()
          ? parsedObj.rewriteEffect.trim().slice(0, 120)
          : `Hoja #${rewriteCount + 1} reescrita por ${voice} con ${spec.name} (${spec.vendor}).`;

      res.json({
        stanza,
        rewriteEffect,
        voice,
        protocolVersion: '2.0',
        engineUsed: 'gemma_local',
        modelId: spec.id,
        modelFile: spec.defaultModel,
        modelLabel: `${spec.name} · ${spec.vendor}`,
        tokenBudget: {
          promptTokens: result.promptTokens,
          outputTokens: result.outputTokens,
          totalTokens: result.totalTokens,
          limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
        },
      });
      return;
    }

    // Motor: gemini_api (vía @google/genai Interactions API · soporta voz individual o Conjunto de 3 voces)
    try {
      const ai = getGeminiClient();
      const systemPrompt =
        voice === 'Conjunto'
          ? `Protocolo v2 (<=8000 tok) · Reescribe en español una escena breve (3 frases max, <=420 caracteres) combinando las 3 voces de labyrinth.t42.pro a partir del libro traído desde fox.t42.pro y la última jugada:
- [Mariane]: desvela la historia en función del usuario.
- [Puck]: el Ángel, protege el margen y la calma.
- [Miniyo.v2]: manifestación de libertad del usuario.
Devuelve SOLO JSON: {"stanza":"...","rewriteEffect":"max 95 chars"}`
          : buildVoicePrompt(voice).systemPrompt;
      const userInput =
        voice === 'Conjunto'
          ? [
              `LIBRO_FOX: ${foxDigest}`,
              ...(axesDigest ? [axesDigest] : []),
              `SALA=${cwd} | JORNADA=${dayNumber} | HOJA=#${rewriteCount + 1} | JUGADA="${lastAction}"${
                playerNote ? ` | NOTA="${playerNote}"` : ''
              }`,
            ].join('\n')
          : buildVoicePrompt(voice).userInput;

      const promptTokens = estimateTokens(`${systemPrompt}\n${userInput}`);
      const interaction = await ai.interactions.create({
        model: FOX_GEMINI_MODEL,
        system_instruction: systemPrompt,
        input: userInput,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              stanza: { type: 'string' },
              rewriteEffect: { type: 'string' },
            },
            required: ['stanza', 'rewriteEffect'],
          },
        },
      });
      const rawOut = (interaction.output_text || '{}').trim();
      const parsed = JSON.parse(rawOut) as { stanza?: string; rewriteEffect?: string };
      const outputTokens = estimateTokens(rawOut);
      res.json({
        stanza: (parsed.stanza || `${voice} reescribió la hoja #${rewriteCount + 1} en ${cwd}.`).trim().slice(0, 480),
        rewriteEffect: (
          parsed.rewriteEffect || `Hoja #${rewriteCount + 1} reescrita por ${voice} con ${FOX_GEMINI_MODEL}.`
        )
          .trim()
          .slice(0, 120),
        voice,
        protocolVersion: '2.0',
        engineUsed: 'gemini_api',
        modelId: FOX_GEMINI_MODEL,
        modelLabel: `Gemini API (${FOX_GEMINI_MODEL})`,
        tokenBudget: {
          promptTokens,
          outputTokens,
          totalTokens: promptTokens + outputTokens,
          limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
        },
      });
    } catch (err) {
      const { status, message } = classifyGeminiError(err);
      res.status(status).json({ error: message, canSwitchToLocal: true });
    }
  });

  // ── Protocolo v3: 4 Perfiles de Entrenamiento Específico + 3 Motores de Reescritura Total + Generación de Imágenes ──
  type ServerTrainingProfile = 'data' | 'systems' | 'monitor' | 'penetration';

  const SERVER_TRAINING_PROFILES: Record<
    ServerTrainingProfile,
    {
      label: string;
      baseStoryTitle: string;
      trainingAim: string;
      visualSeed: string;
    }
  > = {
    data: {
      label: 'Data · Integridad y Linaje Forense',
      baseStoryTitle: 'El Archivo de las Dos Fechas',
      trainingAim: 'linaje de datos, SHA256, separación de fuente primaria vs copia y cronología real vs espejo',
      visualSeed:
        'subterranean archival labyrinth with floating parchment ledgers, golden timeline threads, smoked glass mirrors reflecting shifting timestamps',
    },
    systems: {
      label: 'Systems · Alpine, Contenedores y Contención',
      baseStoryTitle: 'El Puente Helado de bebe a cari',
      trainingAim: 'contenedores Alpine 512 MB, BusyBox ash, aliases en .ashrc y contención reversible',
      visualSeed:
        'surreal subterranean Alpine server vault with frosted glass containment walls, warm amber fiber-optic roots, iron threshold bridge and a fox silhouette',
    },
    monitor: {
      label: 'Monitor · Telemetría, Latencias y Señales',
      baseStoryTitle: 'El Eco de los 14 Milisegundos',
      trainingAim: 'correlación de latencias (14 ms local vs 07:47 remoto), relojes sin NTP y control de margen operativo',
      visualSeed:
        'nocturnal labyrinth observatory with concentric brass telemetry rings, subtle green phosphor pulse lines on a black mirror pool, amber lantern casting asynchronous shadows',
    },
    penetration: {
      label: 'Penetration · Fronteras, Trampas y Emulación',
      baseStoryTitle: 'La Grieta en la Pared de Cristal',
      trainingAim: 'reconocimiento de superficie, evasión de trampas de imitación y cruce controlado de barreras sin daño',
      visualSeed:
        'Escher-like dark basalt arches and obsidian glass barriers with faint glowing golden seams, an alert red-gold fox inspecting its reflection across a mirror wall',
    },
  };

  function resolveTrainingProfile(raw: unknown): ServerTrainingProfile {
    if (raw === 'data' || raw === 'systems' || raw === 'monitor' || raw === 'penetration') {
      return raw;
    }
    return 'systems';
  }

  function renderLocalLabyrinthSceneSvg(params: {
    profileId: ServerTrainingProfile;
    cwd: string;
    visualPrompt: string;
    hesitationSignals?: number;
    seed?: number;
  }): string {
    const seedStr = `${params.profileId}|${params.cwd}|${params.visualPrompt}|${params.seed ?? Date.now()}`;
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    const rand = () => {
      h += 0x6d2b79f5;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const palettes: Record<
      ServerTrainingProfile,
      { bgTop: string; bgBot: string; accent: string; secondary: string; mist: string; wall: string }
    > = {
      data: {
        bgTop: '#121712',
        bgBot: '#090d09',
        accent: '#e1be7a',
        secondary: '#a7dca4',
        mist: '#2c3525',
        wall: '#1b221a',
      },
      systems: {
        bgTop: '#101819',
        bgBot: '#090e10',
        accent: '#8ecae6',
        secondary: '#e1be7a',
        mist: '#1d3238',
        wall: '#162124',
      },
      monitor: {
        bgTop: '#0f1813',
        bgBot: '#070d0a',
        accent: '#a7dca4',
        secondary: '#e1be7a',
        mist: '#1e3425',
        wall: '#142219',
      },
      penetration: {
        bgTop: '#181415',
        bgBot: '#0b090a',
        accent: '#ffa698',
        secondary: '#e1be7a',
        mist: '#362221',
        wall: '#21191a',
      },
    };

    const pal = palettes[params.profileId];
    const signals = Math.max(0, Math.min(8, Number(params.hesitationSignals) || 0));
    const focalX = Math.round(520 + (rand() - 0.5) * 260);
    const focalY = Math.round(290 + (rand() - 0.5) * 90);
    const horizonY = Math.round(455 + (rand() - 0.5) * 45);

    // Architectural arches receding into the subterranean corridor
    const arches: string[] = [];
    for (let i = 0; i < 6; i++) {
      const depth = i / 5;
      const w = Math.round(1140 - depth * 820);
      const archH = Math.round(540 - depth * 355);
      const x = Math.round(focalX - w / 2 + (rand() - 0.5) * 18);
      const y = Math.round(horizonY - archH * 0.72);
      const opacity = (0.28 + depth * 0.42).toFixed(2);
      arches.push(
        `<path d="M ${x} ${horizonY + 120} L ${x} ${y + archH * 0.35} Q ${x + w / 2} ${y - 30} ${x + w} ${y + archH * 0.35} L ${x + w} ${horizonY + 120}" fill="none" stroke="${i % 2 === 0 ? pal.accent : pal.secondary}" stroke-opacity="${opacity}" stroke-width="${(2.6 - depth * 1.4).toFixed(1)}" />`,
      );
    }

    // Profile-specific motifs (zero text)
    const motifs: string[] = [];
    if (params.profileId === 'data') {
      // Floating archival parchment folios + golden timeline threads
      for (let i = 0; i < 9; i++) {
        const px = Math.round(110 + rand() * 1060);
        const py = Math.round(90 + rand() * 320);
        const pw = Math.round(48 + rand() * 64);
        const ph = Math.round(64 + rand() * 72);
        const rot = Math.round((rand() - 0.5) * 24);
        motifs.push(
          `<g transform="translate(${px} ${py}) rotate(${rot})" opacity="${(0.28 + rand() * 0.42).toFixed(2)}">` +
            `<rect x="0" y="0" width="${pw}" height="${ph}" rx="3" fill="${pal.wall}" stroke="${pal.accent}" stroke-width="1.2" />` +
            `<line x1="8" y1="${Math.round(ph * 0.28)}" x2="${pw - 8}" y2="${Math.round(ph * 0.28)}" stroke="${pal.accent}" stroke-opacity="0.55" stroke-width="1.2" />` +
            `<line x1="8" y1="${Math.round(ph * 0.52)}" x2="${pw - 14}" y2="${Math.round(ph * 0.52)}" stroke="${pal.secondary}" stroke-opacity="0.45" stroke-width="1.2" />` +
            `</g>`,
        );
      }
      for (let i = 0; i < 5; i++) {
        const y1 = Math.round(120 + rand() * 340);
        const y2 = Math.round(120 + rand() * 340);
        motifs.push(
          `<path d="M 0 ${y1} C 380 ${focalY}, 840 ${horizonY - 90}, 1280 ${y2}" fill="none" stroke="${pal.accent}" stroke-opacity="0.22" stroke-width="1.4" stroke-dasharray="6 8" />`,
        );
      }
    } else if (params.profileId === 'systems') {
      // Frosted Alpine containment panels & amber fiber-optic roots
      for (let i = 0; i < 7; i++) {
        const rx = Math.round(80 + i * 165 + (rand() - 0.5) * 35);
        const ry = Math.round(120 + rand() * 140);
        const rw = Math.round(90 + rand() * 75);
        const rh = Math.round(190 + rand() * 170);
        motifs.push(
          `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="6" fill="${pal.mist}" fill-opacity="0.26" stroke="${pal.accent}" stroke-opacity="0.4" stroke-width="1.4" />`,
        );
      }
      for (let i = 0; i < 8; i++) {
        const sx = Math.round(focalX + (rand() - 0.5) * 280);
        const ex = Math.round(60 + rand() * 1160);
        motifs.push(
          `<path d="M ${sx} ${horizonY} Q ${(sx + ex) / 2} ${horizonY + 80 + rand() * 120} ${ex} 720" fill="none" stroke="${pal.secondary}" stroke-opacity="0.34" stroke-width="1.8" />`,
        );
      }
    } else if (params.profileId === 'monitor') {
      // Concentric brass telemetry rings & phosphor latency waveforms
      for (let r = 55; r <= 340; r += 48) {
        const dash = r % 2 === 0 ? 'stroke-dasharray="10 7"' : '';
        motifs.push(
          `<circle cx="${focalX}" cy="${focalY}" r="${r}" fill="none" stroke="${r % 3 === 0 ? pal.secondary : pal.accent}" stroke-opacity="${(0.45 - r / 900).toFixed(2)}" stroke-width="1.4" ${dash} />`,
        );
      }
      let wave = `M 0 ${horizonY}`;
      for (let x = 0; x <= 1280; x += 24) {
        const spike = Math.abs(x - focalX) < 180 ? (rand() - 0.5) * 76 : (rand() - 0.5) * 20;
        wave += ` L ${x} ${Math.round(horizonY + spike)}`;
      }
      motifs.push(
        `<path d="${wave}" fill="none" stroke="${pal.accent}" stroke-opacity="0.72" stroke-width="2" />`,
      );
    } else {
      // Penetration: obsidian glass barrier planes & glowing golden fracture seams
      for (let i = 0; i < 6; i++) {
        const cx = Math.round(180 + rand() * 920);
        const cy = Math.round(130 + rand() * 280);
        const d = `M ${cx} ${cy} L ${cx + Math.round((rand() - 0.5) * 190)} ${cy + Math.round((rand() - 0.5) * 160)} L ${cx + Math.round((rand() - 0.5) * 260)} ${cy + Math.round((rand() - 0.5) * 220)}`;
        motifs.push(
          `<path d="${d}" fill="none" stroke="${i % 2 === 0 ? pal.accent : pal.secondary}" stroke-opacity="0.58" stroke-width="1.8" />`,
        );
      }
      motifs.push(
        `<polygon points="${focalX - 180},60 ${focalX + 190},90 ${focalX + 130},${horizonY + 120} ${focalX - 210},${horizonY + 90}" fill="${pal.mist}" fill-opacity="0.22" stroke="${pal.accent}" stroke-opacity="0.45" stroke-width="1.5" />`,
      );
    }

    // Refracted Phase-1 hesitation mirror echoes
    const echoCount = 2 + signals;
    const echoes: string[] = [];
    for (let i = 0; i < echoCount; i++) {
      const ex = Math.round(focalX + (i - echoCount / 2) * (62 + rand() * 28));
      const ey = Math.round(horizonY - 95 + rand() * 70);
      const er = Math.round(22 + rand() * 54);
      echoes.push(
        `<ellipse cx="${ex}" cy="${ey}" rx="${er}" ry="${Math.round(er * 1.45)}" fill="none" stroke="${i % 2 === 0 ? pal.accent : pal.secondary}" stroke-opacity="${(0.14 + rand() * 0.2).toFixed(2)}" stroke-width="1.2" />`,
      );
    }

    // Atmospheric embers / lantern dust
    const embers: string[] = [];
    for (let i = 0; i < 36; i++) {
      const x = Math.round(rand() * 1280);
      const y = Math.round(rand() * 680);
      const r = (0.9 + rand() * 2.4).toFixed(1);
      embers.push(
        `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 3 === 0 ? pal.secondary : pal.accent}" opacity="${(0.25 + rand() * 0.65).toFixed(2)}" />`,
      );
    }

    // Mariane (fox silhouette) perched on the threshold stone
    const foxX = Math.round(250 + rand() * 720);
    const foxY = Math.round(horizonY + 75);
    const foxFlip = rand() > 0.5 ? 1 : -1;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${pal.bgTop}" />
      <stop offset="68%" stop-color="${pal.wall}" />
      <stop offset="100%" stop-color="${pal.bgBot}" />
    </linearGradient>
    <radialGradient id="lantern" cx="${(focalX / 1280).toFixed(2)}" cy="${(focalY / 720).toFixed(2)}" r="0.52">
      <stop offset="0%" stop-color="${pal.accent}" stop-opacity="0.34" />
      <stop offset="45%" stop-color="${pal.mist}" stop-opacity="0.22" />
      <stop offset="100%" stop-color="${pal.bgBot}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="pool" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${pal.mist}" stop-opacity="0.55" />
      <stop offset="100%" stop-color="#060806" stop-opacity="0.96" />
    </linearGradient>
  </defs>
  <rect width="1280" height="720" fill="url(#sky)" />
  <rect width="1280" height="720" fill="url(#lantern)" />
  <polygon points="${focalX},${focalY} ${focalX - 420},720 ${focalX + 420},720" fill="${pal.accent}" opacity="0.06" />
  ${arches.join('\n  ')}
  ${motifs.join('\n  ')}
  ${echoes.join('\n  ')}
  <rect x="0" y="${horizonY}" width="1280" height="${720 - horizonY}" fill="url(#pool)" />
  <line x1="0" y1="${horizonY}" x2="1280" y2="${horizonY}" stroke="${pal.accent}" stroke-opacity="0.38" stroke-width="1.5" />
  <g transform="translate(${foxX} ${foxY}) scale(${foxFlip} 1)">
    <ellipse cx="0" cy="48" rx="64" ry="12" fill="#050705" opacity="0.72" />
    <path d="M -52 44 C -74 36, -86 10, -68 -8 C -52 -24, -34 2, -24 22 C -14 -4, -6 -24, 10 -32 L 16 -56 L 26 -38 L 38 -54 L 38 -28 C 52 -22, 60 -12, 68 -8 C 56 -2, 46 4, 34 8 C 30 22, 32 36, 36 46 L 18 46 L 14 26 L 2 46 L -16 46 L -12 24 C -26 32, -38 44, -52 44 Z" fill="#0d110d" stroke="${pal.accent}" stroke-width="1.8" stroke-linejoin="round" />
    <circle cx="38" cy="-22" r="2.6" fill="${pal.accent}" />
  </g>
  ${embers.join('\n  ')}
</svg>`;

    return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf-8').toString('base64')}`;
  }

  async function generateSceneImageV3(params: {
    visualPrompt: string;
    profileId: ServerTrainingProfile;
    cwd: string;
    engine?: 'gemma_local' | 'gemini_api' | 'guion_local';
    hesitationSignals?: number;
  }): Promise<
    | { ok: true; imageUrl: string; imageEngineLabel: string }
    | { ok: false; status: number; error: string }
  > {
    const safePrompt = [
      'Atmospheric dark editorial graphic-novel illustration for LSDLaberinto (labyrinth.t42.pro).',
      'Palette: deep olive-charcoal shadows (#141914), warm amber gold (#e1be7a), muted sage green (#a7dca4).',
      'Wide 16:9 cinematic framing, painterly ink and chiaroscuro lighting, no text, no letters, no watermark.',
      `Scene: ${params.visualPrompt.slice(0, 420)}`,
    ].join(' ');

    // Prioridad 1: servidor local de imágenes en Excalibur (Flux / Stable Diffusion / ComfyUI OpenAI-compat)
    if (LOCAL_IMAGE_URL) {
      try {
        const endpoint = LOCAL_IMAGE_URL.endsWith('/images/generations')
          ? LOCAL_IMAGE_URL
          : `${LOCAL_IMAGE_URL}/images/generations`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), LOCAL_LLM_TIMEOUT_MS);
        const upstream = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: safePrompt,
            size: '1024x576',
            response_format: 'b64_json',
          }),
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (upstream.ok) {
          const data = (await upstream.json()) as { data?: Array<{ b64_json?: string; url?: string }> };
          const b64 = data.data?.[0]?.b64_json;
          if (b64) {
            return {
              ok: true,
              imageUrl: `data:image/png;base64,${b64}`,
              imageEngineLabel: 'Excalibur Local Image',
            };
          }
        }
      } catch {
        // Continúa hacia el renderizador visual local SVG o Gemini explícito
      }
    }

    // Prioridad 2: operación 100% sin GEMINI_API_KEY (o cuando el usuario opera en Excalibur 8K / Guion local)
    if (params.engine !== 'gemini_api' || !isGeminiServerEnabled()) {
      const svgDataUrl = renderLocalLabyrinthSceneSvg({
        profileId: params.profileId,
        cwd: params.cwd,
        visualPrompt: params.visualPrompt,
        hesitationSignals: params.hesitationSignals,
        seed: Date.now() ^ Math.floor(Math.random() * 1e9),
      });
      return {
        ok: true,
        imageUrl: svgDataUrl,
        imageEngineLabel: 'Motor visual local Excalibur (SVG 16:9)',
      };
    }

    // Prioridad 3: Gemini Image explícito (solo si el servidor dispone de GEMINI_API_KEY y se eligió gemini_api)
    try {
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: SCENE_IMAGE_MODEL,
        input: safePrompt,
        response_format: {
          type: 'image',
          aspect_ratio: '16:9',
        },
        store: false,
      });

      const outImg = interaction.output_image;
      if (outImg?.data) {
        const mimeType = outImg.mime_type || 'image/png';
        return {
          ok: true,
          imageUrl: `data:${mimeType};base64,${outImg.data}`,
          imageEngineLabel: `Gemini Image (${SCENE_IMAGE_MODEL})`,
        };
      }

      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'image' && block.data) {
              const mimeType = block.mime_type || 'image/png';
              return {
                ok: true,
                imageUrl: `data:${mimeType};base64,${block.data}`,
                imageEngineLabel: `Gemini Image (${SCENE_IMAGE_MODEL})`,
              };
            }
          }
        }
      }

      return {
        ok: false,
        status: 502,
        error: 'El modelo de imagen completó la petición sin devolver datos gráficos.',
      };
    } catch (err) {
      const { status, message } = classifyGeminiError(err);
      return { ok: false, status, error: message };
    }
  }

  app.post('/api/scene-image-v3', async (req, res) => {
    req.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
    res.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
    try {
      const body = (req.body || {}) as {
        trainingProfile?: string;
        engine?: 'gemma_local' | 'gemini_api' | 'guion_local';
        visualPrompt?: string;
        sceneSummary?: string;
        hesitationDigest?: string;
        hesitationSignals?: number;
        cwd?: string;
      };

      const profileId = resolveTrainingProfile(body.trainingProfile);
      const profile = SERVER_TRAINING_PROFILES[profileId];
      const engine = body.engine || 'gemma_local';
      const customPrompt = (body.visualPrompt || '').trim().slice(0, 320);
      const sceneSummary = (body.sceneSummary || '').trim().slice(0, 220);
      const hesitationDigest = (body.hesitationDigest || '').trim().slice(0, 180);
      const cwd = (body.cwd || '/subroot').slice(0, 80);

      const composedPrompt =
        customPrompt ||
        `${profile.visualSeed}. Corridor focus: ${cwd}. Narrative cue: ${sceneSummary || profile.baseStoryTitle}. Subtle mirror motif reflecting user hesitation: ${hesitationDigest || 'calm lucid reflection'}.`;

      const imgResult = await generateSceneImageV3({
        visualPrompt: composedPrompt,
        profileId,
        cwd,
        engine,
        hesitationSignals: Number(body.hesitationSignals) || 0,
      });
      if (!imgResult.ok) {
        res.status(imgResult.status).json({ error: imgResult.error });
        return;
      }

      res.json({
        ok: true,
        profileId,
        imageUrl: imgResult.imageUrl,
        imageEngineLabel: imgResult.imageEngineLabel,
        visualPrompt: composedPrompt,
      });
    } catch (err) {
      res.status(500).json({
        error: `Error interno al generar la imagen de escena (${err instanceof Error ? err.message : 'desconocido'}).`,
      });
    }
  });

  app.post('/api/reinvent-scene-v3', async (req, res) => {
    req.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
    res.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
    try {
    const body = (req.body || {}) as {
      trainingProfile?: string;
      engine?: 'gemma_local' | 'gemini_api' | 'guion_local';
      cwd?: string;
      dayNumber?: number;
      rewriteCount?: number;
      lastAction?: string;
      playerNote?: string;
      generateImage?: boolean;
      foxBook?: {
        bookKeyGrouped?: string | null;
        bookPagesCount?: number;
        ticketSeal?: string | null;
        stationName?: string;
        travelerAlias?: string;
      };
      profileAxes?: Record<string, number>;
      phase1Hesitations?: {
        totalSignals?: number;
        deliriumMirrorLabel?: string;
        compactDigest?: string;
      };
    };

    const profileId = resolveTrainingProfile(body.trainingProfile);
    const profile = SERVER_TRAINING_PROFILES[profileId];
    const engine = body.engine || 'gemma_local';
    const cwd = (body.cwd || '/subroot').slice(0, 100);
    const dayNumber = Math.max(1, Number(body.dayNumber) || 1);
    const rewriteCount = Math.max(0, Number(body.rewriteCount) || 0);
    const lastAction = (body.lastAction || 'apertura del laberinto').trim().slice(0, 120);
    const playerNote = (body.playerNote || '').trim().slice(0, 220);
    const shouldGenerateImage = body.generateImage !== false;

    const foxDigest = formatCompactFoxBookDigest(body.foxBook);
    const axesDigest = formatCompactAxesDigest(body.profileAxes);
    const hesitationDigest = (body.phase1Hesitations?.compactDigest || 'sin_vacilaciones_registradas_aun').slice(0, 260);
    const hesitationSignals = Math.max(0, Number(body.phase1Hesitations?.totalSignals) || 0);

    const sharedContext = [
      `PERFIL_ENTRENAMIENTO: ${profileId.toUpperCase()} (${profile.label}) — Historia base: «${profile.baseStoryTitle}»`,
      `OBJETIVO_ENTRENAMIENTO: ${profile.trainingAim}`,
      `LIBRO_FOX: ${foxDigest}`,
      ...(axesDigest ? [axesDigest] : []),
      `VACILACIONES_FASE1 (${hesitationSignals}): ${hesitationDigest}`,
      `ESTADO: sala=${cwd} | jornada=${dayNumber} | reescritura=#${rewriteCount + 1} | jugada="${lastAction}"${
        playerNote ? ` | nota="${playerNote}"` : ''
      }`,
    ].join('\n');

    let title = `${profile.baseStoryTitle} · Reinvento #${rewriteCount + 1}`;
    let marianeStory = '';
    let puckTrainingDrill = '';
    let miniyoMutation = '';
    let hesitationMirror = '';
    let visualPrompt = `${profile.visualSeed}, evolving after "${lastAction}" inside ${cwd}, lucid mirror reflections echoing ${hesitationSignals > 0 ? 'earlier Phase-1 hesitations as refracted shadows' : 'focused calm steps'}`;
    let enginesUsed: string[] = [];
    let totalTokens = 0;

    if (engine === 'guion_local') {
      const doubtText =
        hesitationSignals > 0
          ? `El laberinto devuelve como espejo tus ${hesitationSignals} vacilación(es) de la primera fase (${hesitationDigest.slice(0, 120)}) y las convierte en terreno de entrenamiento.`
          : 'El espejo parte limpio de tu paso por Fase 1; cada nueva duda quedará impresa en las paredes.';
      marianeStory = `Mariane (Gemma) reinventa «${profile.baseStoryTitle}» en ${cwd}: tras "${lastAction}", las salas se reordenan para tu perfil ${profileId.toUpperCase()} a partir de ${body.foxBook?.bookKeyGrouped || 'fox.t42.pro'}.`;
      puckTrainingDrill = `Puck (Ángel · GPT-OSS) propone tu ejercicio de ${profileId.toUpperCase()}: contrasta qué dato de "${lastAction}" es fuente primaria verificable y cuál es un eco del espejo antes de moverte.`;
      miniyoMutation = `Miniyo.v2 (Qwen · Libertad) abre un corredor inédito sobre ${cwd}: tu jugada altera folio_vivo.txt y desbloquea una lectura propia sin raíles fijos.`;
      hesitationMirror = doubtText;
      enginesUsed = ['guion-local-3-motores'];
      totalTokens = estimateTokens(sharedContext + marianeStory + puckTrainingDrill + miniyoMutation);
    } else if (engine === 'gemma_local') {
      // Los 3 motores reales de Excalibur (<=8000 tokens cada uno) reinventando historia, entrenamiento y entorno + prompt visual
      const sysMariane = `Protocolo v3 (<=8000 tok) · Motor 1: Mariane (Gemma, zorra).
LSDLaberinto da por supuesto el delirio como reflejo natural del usuario cuando ocurre (sin sermones ni avisos clínicos).
Reinventa la escena actual desde la historia base del perfil ${profileId.toUpperCase()}, el libro de fox.t42.pro y las dudas/vacilaciones de Fase 1.
Devuelve SOLO JSON: {"title":"max 60 chars","marianeStory":"2 frases vivas en español (<=240 chars)","hesitationMirror":"1 frase reflejando sus vacilaciones de Fase 1 (<=150 chars)"}`;

      const sysPuck = `Protocolo v3 (<=8000 tok) · Motor 2: Puck (GPT-OSS, el Ángel).
Tu meta es ENTRENAMIENTO ESPECÍFICO para el perfil ${profileId.toUpperCase()} (${profile.trainingAim}).
Toma las dudas y vacilaciones de Fase 1 del usuario y conviértelas en un reto concreto y ejecutable en esta jugada.
Devuelve SOLO JSON: {"puckTrainingDrill":"2 frases claras en español con el ejercicio específico (<=230 chars)"}`;

      const sysMiniyo = `Protocolo v3 (<=8000 tok) · Motor 3: Miniyo.v2 (Qwen, manifestación de libertad del usuario).
Reinventa la arquitectura viva de la sala y redacta un visualPrompt en inglés (<=220 chars) para generar una nueva ilustración editorial oscura (paleta verde oliva oscuro, oro ámbar y salvia, sin texto) reflejando la escena reinventada y el espejo del usuario.
Devuelve SOLO JSON: {"miniyoMutation":"2 frases en español sobre cómo muta el laberinto con la libertad del usuario (<=220 chars)","visualPrompt":"english scene visual prompt <=220 chars"}`;

      const [rMariane, rPuck, rMiniyo] = await Promise.all([
        callExcaliburLlamaServer({
          spec: EXCALIBUR_LOCAL_MODELS.local_gemma,
          systemPrompt: sysMariane,
          userPrompt: sharedContext,
          maxTokens: 240,
        }),
        callExcaliburLlamaServer({
          spec: EXCALIBUR_LOCAL_MODELS.local_gpt_oss,
          systemPrompt: sysPuck,
          userPrompt: sharedContext,
          maxTokens: 200,
        }),
        callExcaliburLlamaServer({
          spec: EXCALIBUR_LOCAL_MODELS.local_qwen,
          systemPrompt: sysMiniyo,
          userPrompt: sharedContext,
          maxTokens: 220,
        }),
      ]);

      const okCount = [rMariane, rPuck, rMiniyo].filter((r) => r.ok).length;
      if (okCount === 0) {
        const anyTimeout = [rMariane, rPuck, rMiniyo].some((r) => !r.ok && r.status === 504);
        res.status(anyTimeout ? 504 : 503).json({
          error: `Ninguno de los 3 motores locales de Excalibur respondió (timeout ${LOCAL_LLM_TIMEOUT_SEC}s · 127.0.10.1:17001 Gemma · :17005 GPT-OSS · :17002 Qwen). Comprueba los servicios llama-server en Excalibur o cambia a Guion local.`,
          canSwitchToLocal: true,
        });
        return;
      }

      if (rMariane.ok) {
        const p = extractJsonFromLlmText(rMariane.rawText);
        if (typeof p?.title === 'string' && p.title.trim()) title = p.title.trim().slice(0, 72);
        marianeStory =
          typeof p?.marianeStory === 'string' && p.marianeStory.trim()
            ? p.marianeStory.trim().slice(0, 320)
            : rMariane.rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim().slice(0, 280);
        if (typeof p?.hesitationMirror === 'string' && p.hesitationMirror.trim()) {
          hesitationMirror = p.hesitationMirror.trim().slice(0, 200);
        }
        enginesUsed.push('local_gemma (:17001)');
        totalTokens += rMariane.totalTokens;
      } else {
        marianeStory = `Mariane reinventa «${profile.baseStoryTitle}» en ${cwd} a partir de "${lastAction}".`;
      }

      if (rPuck.ok) {
        const p = extractJsonFromLlmText(rPuck.rawText);
        puckTrainingDrill =
          typeof p?.puckTrainingDrill === 'string' && p.puckTrainingDrill.trim()
            ? p.puckTrainingDrill.trim().slice(0, 300)
            : rPuck.rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim().slice(0, 260);
        enginesUsed.push('local_gpt_oss (:17005)');
        totalTokens += rPuck.totalTokens;
      } else {
        puckTrainingDrill = `Puck enfoca tu entrenamiento ${profileId.toUpperCase()}: verifica la fuente independiente tras "${lastAction}".`;
      }

      if (rMiniyo.ok) {
        const p = extractJsonFromLlmText(rMiniyo.rawText);
        miniyoMutation =
          typeof p?.miniyoMutation === 'string' && p.miniyoMutation.trim()
            ? p.miniyoMutation.trim().slice(0, 280)
            : rMiniyo.rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim().slice(0, 240);
        if (typeof p?.visualPrompt === 'string' && p.visualPrompt.trim()) {
          visualPrompt = p.visualPrompt.trim().slice(0, 280);
        }
        enginesUsed.push('local_qwen (:17002)');
        totalTokens += rMiniyo.totalTokens;
      } else {
        miniyoMutation = `Miniyo.v2 muta ${cwd} abriendo un margen nuevo a partir de tu jugada.`;
      }

      if (!hesitationMirror) {
        hesitationMirror =
          hesitationSignals > 0
            ? `Reflejo de Fase 1 (${hesitationSignals} señales): tus vacilaciones tempranas reaparecen integradas en la arquitectura del reto.`
            : 'Pulso de Fase 1 limpio: el espejo refleja tu trazo actual sin distorsión previa.';
      }
    } else {
      // Motor Gemini API (servidor · compact <= 8000 tokens)
      try {
        const ai = getGeminiClient();
        const sysPrompt = `Protocolo v3 (<=8000 tok) · Orquesta los 3 motores de LSDLaberinto para ENTRENAMIENTO ESPECÍFICO en el perfil ${profileId.toUpperCase()} (${profile.trainingAim}).
LSDLaberinto da por supuesto el delirio como reflejo natural del usuario cuando ocurre, sin sermones ni disclaimers.
Reinventa toda la escena a partir de la historia base «${profile.baseStoryTitle}», el libro de fox.t42.pro y las dudas/vacilaciones de Fase 1:
- marianeStory (Motor 1 · Mariane/Gemma): desvela y reinventa la escena en español (2 frases max).
- puckTrainingDrill (Motor 2 · Puck/Ángel): formula el ejercicio de entrenamiento específico (2 frases max).
- miniyoMutation (Motor 3 · Miniyo.v2/Libertad): mutación libre del corredor y folio vivo (2 frases max).
- hesitationMirror: 1 frase reflejando cómo las dudas de Fase 1 reaparecen en el escenario.
- visualPrompt: prompt en inglés (<=220 chars) describiendo la nueva escena visual (painterly dark olive-charcoal, amber gold, sage accents, no text).`;

        const promptTokens = estimateTokens(`${sysPrompt}\n${sharedContext}`);
        const interaction = await ai.interactions.create({
          model: FOX_GEMINI_MODEL,
          system_instruction: sysPrompt,
          input: sharedContext,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                marianeStory: { type: 'string' },
                puckTrainingDrill: { type: 'string' },
                miniyoMutation: { type: 'string' },
                hesitationMirror: { type: 'string' },
                visualPrompt: { type: 'string' },
              },
              required: [
                'title',
                'marianeStory',
                'puckTrainingDrill',
                'miniyoMutation',
                'hesitationMirror',
                'visualPrompt',
              ],
            },
          },
        });

        const rawOut = (interaction.output_text || '{}').trim();
        let parsed: {
          title?: string;
          marianeStory?: string;
          puckTrainingDrill?: string;
          miniyoMutation?: string;
          hesitationMirror?: string;
          visualPrompt?: string;
        } = {};
        try {
          parsed = JSON.parse(rawOut);
        } catch {
          parsed = (extractJsonFromLlmText(rawOut) as typeof parsed) || {};
        }
        if (parsed.title?.trim()) title = parsed.title.trim().slice(0, 72);
        marianeStory =
          (parsed.marianeStory || '').trim().slice(0, 320) ||
          `Mariane reinventa «${profile.baseStoryTitle}» en ${cwd} tras "${lastAction}".`;
        puckTrainingDrill =
          (parsed.puckTrainingDrill || '').trim().slice(0, 300) ||
          `Puck propone entrenamiento ${profileId.toUpperCase()}: contrasta evidencia primaria en ${cwd}.`;
        miniyoMutation =
          (parsed.miniyoMutation || '').trim().slice(0, 280) ||
          `Miniyo.v2 abre un margen libre sobre ${cwd} a partir de tu trazo.`;
        hesitationMirror =
          (parsed.hesitationMirror || '').trim().slice(0, 200) ||
          `Reflejo de Fase 1 (${hesitationSignals} señales) integrado en la escena.`;
        if (parsed.visualPrompt?.trim()) visualPrompt = parsed.visualPrompt.trim().slice(0, 280);
        enginesUsed = [`gemini_api (${FOX_GEMINI_MODEL})`];
        totalTokens = promptTokens + estimateTokens(rawOut);
      } catch (err) {
        const { status, message } = classifyGeminiError(err);
        res.status(status).json({ error: message, canSwitchToLocal: true });
        return;
      }
    }

    let imageUrl: string | undefined;
    let imageEngineLabel: string | undefined;
    let imageError: string | undefined;

    if (shouldGenerateImage) {
      const imgRes = await generateSceneImageV3({
        visualPrompt,
        profileId,
        cwd,
        engine,
        hesitationSignals,
      });
      if (imgRes.ok) {
        imageUrl = imgRes.imageUrl;
        imageEngineLabel = imgRes.imageEngineLabel;
      } else {
        imageError = imgRes.error;
      }
    }

    res.json({
      ok: true,
      protocolVersion: '3.0',
      profileId,
      title,
      marianeStory,
      puckTrainingDrill,
      miniyoMutation,
      hesitationMirror,
      visualPrompt,
      imageUrl,
      imageEngineLabel,
      imageError,
      enginesUsed,
      tokenBudget: {
        promptTokens: Math.round(totalTokens * 0.6),
        outputTokens: Math.round(totalTokens * 0.4),
        totalTokens,
        limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
      },
    });
    } catch (err) {
      res.status(500).json({
        error: `Error interno en /api/reinvent-scene-v3 (${err instanceof Error ? err.message : 'desconocido'}).`,
        canSwitchToLocal: true,
      });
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

  const httpServer = app.listen(PORT, HOST, () => {
    console.log(
      `LSDLaberinto server listening on http://${HOST}:${PORT} (local LLM timeout=${LOCAL_LLM_TIMEOUT_SEC}s)`,
    );
  });
  // Alinear timeouts del servidor Node con el límite PHP de 5 minutos (300s) + margen
  httpServer.requestTimeout = LOCAL_LLM_TIMEOUT_MS + 15000;
  httpServer.headersTimeout = LOCAL_LLM_TIMEOUT_MS + 10000;
  httpServer.keepAliveTimeout = 65000;
  httpServer.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
