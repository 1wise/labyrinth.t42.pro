/**
 * Dual-RAG & Story-RAG Hot-Reload Engine for labyrinth.t42.pro
 * Author & Credits: https://www.alawise.es/1-s
 *
 * Enforces physical corpus isolation between:
 *  - human_research (qwen_triage -> rag/buckets/rag_triage)
 *  - linux_foundation (qwen_formacion -> rag/buckets/rag_formacion)
 *  - core (core_alawise -> rag/buckets/rag_core · Biblioteca alawise.es CC-BY-NC-SA-4.0)
 *  - qwen (Story Engine lore -> rag/qwen)  # corpus now loaded by DeepSeek (Qwen retired)
 *  - otros (Compact lore for Gemma/GPT-OSS -> rag/otros)
 *
 * Enforces SPDX blocked-license gate, commercial filter (com_flt=1 default),
 * verbatim-only CC-BY-ND-4.0 handling, 3-way cross-domain abstention, optional
 * inc_cor transverse framing (separate core_chunks), and DeepSeek sampling profiles (Qwen retired).
 */
import fs from 'node:fs';
import path from 'node:path';

export type RagTier = 'qwen' | 'otros' | 'human_research' | 'linux_foundation' | 'core';
export type QwenRagMode = 'qwen_triage' | 'qwen_formacion' | 'core_alawise';
export type DualCorpusId = 'human_research' | 'linux_foundation' | 'core';

export interface QwenSamplingProfile {
  mode: QwenRagMode;
  corpus_id: DualCorpusId;
  default_subdomains: string[];
  top_k: number;
  temperature: number;
  top_p: number;
  top_k_sampling: number;
  presence_penalty: number;
  enable_thinking: boolean;
}

export interface ManifestSourceSpec {
  id: string;
  subdomain: string;
  type: string;
  path?: string;
  url?: string;
  urls?: string[];
  repo?: string;
  license_spdx: string;
  commercial_ok: boolean;
  allow_derivatives: boolean;
  citation_mode?: string;
  attribution_required?: string;
}

export interface CoreCatalogBookSpec {
  id: string;
  title: string;
  subdomain: string;
  lang: string;
  url: string;
  verified_url: boolean;
  theme: string;
}

export interface SourcesManifest {
  version: string;
  embedding_defaults?: {
    hf_source?: string;
    server_alias?: string;
    fallback_hf_source?: string;
    dimensions?: number;
    distance_metric?: string;
    embed_endpoint?: string;
    rerank_endpoint?: string;
    rerank_alias?: string;
    rerank_apply_sigmoid?: boolean;
  };
  blocked_licenses: string[];
  qwen_profiles: Record<QwenRagMode, Omit<QwenSamplingProfile, 'mode'>>;
  corpora: Record<
    DualCorpusId,
    {
      db_path?: string;
      fts_tokenizer?: string;
      rrf_weights?: { vector: number; bm25: number; k: number };
      chunking?: { target_tokens: number; max_tokens: number; overlap_tokens: number };
      query_instruction_en?: string;
      sources: ManifestSourceSpec[];
      catalog_books?: CoreCatalogBookSpec[];
    }
  >;
}

export interface RagConfigOptions {
  rootDir: string;
  qwenDir?: string;
  otrosDir?: string;
  triageDir?: string;
  formacionDir?: string;
  coreDir?: string;
  manifestPath?: string;
  qwenMaxChunks?: number;
  qwenMaxChars?: number;
  otrosMaxChunks?: number;
  otrosMaxChars?: number;
}

export interface RagChunk {
  id: string;
  sourceFile: string;
  sourceId: string;
  sourceUrl: string;
  subdomain: string;
  heading: string;
  text: string;
  licenseSpdx: string;
  commercialOk: boolean;
  allowDerivatives: boolean;
  citationMode: string;
  attribution?: string;
  tokens: Set<string>;
  headingTokens: Set<string>;
  charCount: number;
  order: number;
}

interface CachedCorpus {
  signature: string;
  files: Array<{ file: string; bytes: number; chunks: number; mtimeMs: number; licenseSpdx: string }>;
  chunks: RagChunk[];
  blockedSkipped: number;
  loadedAt: string;
}

export interface RagRetrievalResult {
  tier: RagTier;
  block: string;
  chunksUsed: number;
  totalChunksAvailable: number;
  filesLoaded: number;
  totalChars: number;
  sources: string[];
}

export interface DualRagHit {
  id: string;
  corpus_id: DualCorpusId;
  heading_path: string;
  source_id: string;
  source_file: string;
  source_url: string;
  subdomain: string;
  license_spdx: string;
  commercial_ok: boolean;
  allow_derivatives: boolean;
  citation_mode: string;
  verbatim_required: boolean;
  attribution?: string;
  score: number;
  text: string;
}

export interface DualRagQueryResult {
  rag_mod: QwenRagMode;
  rag_crp: DualCorpusId;
  rag_sub: string | null;
  com_flt: 0 | 1;
  inc_cor: 0 | 1;
  top_k: number;
  sampling: QwenSamplingProfile;
  chunks: DualRagHit[];
  core_chunks: DualRagHit[];
  totalChunksAvailable: number;
  shouldAbstain: boolean;
  abstentionReason: string | null;
  suggestedSwitchMode: QwenRagMode | null;
  hasVerbatimOnly: boolean;
  attribution?: string;
  promptBlock: string;
  spdxGate: {
    blockedLicenses: string[];
    blockedChunksSkipped: number;
    nonCommercialHiddenCount: number;
  };
}

export interface RagTierStatus {
  tier: RagTier;
  dir: string;
  exists: boolean;
  filesCount: number;
  chunksCount: number;
  blockedSkipped: number;
  totalCorpusChars: number;
  maxChunksPerPrompt: number;
  maxCharsPerPrompt: number;
  loadedAt: string;
  files: Array<{ file: string; bytes: number; chunks: number; licenseSpdx: string }>;
}

const ALLOWED_EXTENSIONS = new Set(['.md', '.txt', '.json', '.yaml', '.yml']);
const MAX_FILES_PER_TIER = 120;
const MAX_FILE_BYTES = 256 * 1024;
const MAX_CHUNK_CHARS = 780;

const DEFAULT_BLOCKED_LICENSES = [
  'All-Rights-Reserved',
  'LicenseRef-LF-Education-Proprietary',
  'LicenseRef-FIRST-Restricted',
];

const ALAWISE_CORE_ATTRIBUTION = 'CopyLeft 2011 · https://www.alawise.es/1-s (CC BY-NC-SA 4.0)';

const DEFAULT_QWEN_PROFILES: Record<QwenRagMode, QwenSamplingProfile> = {
  qwen_triage: {
    mode: 'qwen_triage',
    corpus_id: 'human_research',
    default_subdomains: ['crisis_triage', 'cognitive_bias', 'ethics', 'studio_triage'],
    top_k: 4,
    temperature: 0.7,
    top_p: 0.8,
    top_k_sampling: 20,
    presence_penalty: 0.1,
    enable_thinking: false,
  },
  qwen_formacion: {
    mode: 'qwen_formacion',
    corpus_id: 'linux_foundation',
    default_subdomains: ['kernel_sysadmin', 'openssf_sec', 'cncf_cloud', 'cncf_obs_net', 'studio_formacion'],
    top_k: 5,
    temperature: 0.6,
    top_p: 0.95,
    top_k_sampling: 20,
    presence_penalty: 0.0,
    enable_thinking: true,
  },
  core_alawise: {
    mode: 'core_alawise',
    corpus_id: 'core',
    default_subdomains: [
      'core_manifesto',
      'core_strategy_governance',
      'core_tao_systems',
      'core_destiny_dialectics',
      'core_literature_epic',
      'core_ethics_contemplation',
    ],
    top_k: 5,
    temperature: 0.65,
    top_p: 0.9,
    top_k_sampling: 20,
    presence_penalty: 0.1,
    enable_thinking: true,
  },
};

// Cross-domain detection markers for 3-way isolation (human_research <-> linux_foundation <-> core)
const LINUX_ONLY_MARKERS = new Set([
  'lfcs', 'lfce', 'systemd', 'systemctl', 'nftables', 'iptables', 'ebpf', 'openssf', 'osps',
  'cncf', 'kubernetes', 'prometheus', 'opentelemetry', 'kernel', 'sysctl', 'lsblk', 'privatetmp',
  'lvm', 'fstab', 'ext4', 'xfs', 'btrfs', 'wireguard', 'tcpdump', 'ipxe', 'sbom', 'fedora',
  'sigstore', 'selinux', 'apparmor', 'cgroups', 'ulimit', 'gguf', 'reranker', 'linux',
]);

const TRIAGE_ONLY_MARKERS = new Set([
  'belmont', 'menlo', 'heuer', 'ach', 'odni', 'icd', 'nasa', 'tlx', 'start', 'abcde',
  'pagerduty', 'triaje', 'triage', 'sesgo', 'sesgos', 'anclaje', 'confirmacion', 'iitt',
  'severidad', 'sev', 'consentimiento', 'incidente', 'postmortem', 'hipotesis', 'casualty',
]);

const CORE_ONLY_MARKERS = new Set([
  'alawise', 'cautela', 'hammurabi', 'maquiavelo', 'machiavelli', 'suntzu', 'tzu', 'tao',
  'programming', 'astonishment', 'asombro', 'quijote', 'cervantes', 'dante', 'comedia',
  'commedia', 'kalevala', 'kalevalan', 'shakespeare', 'midsummer', 'baudelaire', 'fleurs',
  'nostredame', 'kipling', 'krishnamurti', 'gibran', 'profeta', 'kempis', 'imitatione',
  'vedas', 'ezequiel', 'psychedelic', 'bardo', 'ching', 'hexagramas', 'dogma', 'openminds',
]);

const STOPWORDS = new Set([
  'los', 'las', 'una', 'uno', 'unos', 'unas', 'del', 'con', 'por', 'para',
  'que', 'como', 'pero', 'mas', 'sin', 'sobre', 'entre', 'desde', 'hasta',
  'todo', 'toda', 'todos', 'todas', 'esta', 'este', 'esto', 'estos', 'estas',
  'eso', 'esa', 'esos', 'esas', 'aqui', 'alli', 'cuando', 'donde', 'quien',
  'cual', 'cuales', 'muy', 'bien', 'mal', 'hay', 'son', 'era', 'fue', 'ser',
  'tiene', 'tienen', 'hace', 'hacer', 'puede', 'pueden', 'solo', 'tambien',
  'sus', 'nos', 'les', 'the', 'and', 'for', 'with', 'from', 'that', 'this',
]);

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function tokenize(input: string): Set<string> {
  const normalized = normalizeText(input);
  const matches = normalized.match(/[a-z0-9_./-]{2,}/g) || [];
  const out = new Set<string>();
  for (const raw of matches) {
    const clean = raw.replace(/^[-./_]+|[-./_]+$/g, '');
    if (clean.length >= 2 && !STOPWORDS.has(clean)) {
      out.add(clean);
    }
    if (clean.includes('/') || clean.includes('_') || clean.includes('-')) {
      for (const part of clean.split(/[/_.-]+/)) {
        if (part.length >= 2 && !STOPWORDS.has(part)) {
          out.add(part);
        }
      }
    }
  }
  return out;
}

function safeResolveSubdir(rootDir: string, relativeOrAbsolute: string, fallbackRelative: string): string {
  const resolvedRoot = path.resolve(rootDir);
  const candidate = (relativeOrAbsolute || '').trim() || fallbackRelative;
  const resolved = path.resolve(resolvedRoot, candidate);
  if (resolved === resolvedRoot || resolved.startsWith(`${resolvedRoot}${path.sep}`)) {
    return resolved;
  }
  return path.resolve(resolvedRoot, fallbackRelative);
}

interface ParsedFrontmatter {
  meta: Record<string, string>;
  body: string;
}

function parseFrontmatter(raw: string): ParsedFrontmatter {
  const normalized = raw.replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) {
    // Also extract top-level key: value lines from plain YAML files
    const meta: Record<string, string> = {};
    for (const line of normalized.split('\n').slice(0, 14)) {
      const kv = line.match(/^([a-zA-Z0-9_]+)\s*:\s*["']?([^"'#\n]+)["']?/);
      if (kv) meta[kv[1].trim()] = kv[2].trim();
    }
    return { meta, body: normalized };
  }
  const meta: Record<string, string> = {};
  for (const line of match[1].split('\n')) {
    const kv = line.match(/^([a-zA-Z0-9_]+)\s*:\s*["']?([^"'#\n]+)["']?/);
    if (kv) meta[kv[1].trim()] = kv[2].trim();
  }
  return { meta, body: match[2] };
}

function walkRagFiles(
  dir: string,
  baseDir: string,
  acc: Array<{ absPath: string; relPath: string; size: number; mtimeMs: number }>,
): void {
  if (!fs.existsSync(dir) || acc.length >= MAX_FILES_PER_TIER) return;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return;
  }

  for (const entry of entries) {
    if (acc.length >= MAX_FILES_PER_TIER) break;
    if (entry.name.startsWith('.')) continue;
    const absPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkRagFiles(absPath, baseDir, acc);
      continue;
    }
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) continue;
    if (entry.name.toLowerCase() === 'readme.md') continue;

    try {
      const stat = fs.statSync(absPath);
      if (stat.size <= 0 || stat.size > MAX_FILE_BYTES) continue;
      acc.push({
        absPath,
        relPath: path.relative(baseDir, absPath).split(path.sep).join('/'),
        size: stat.size,
        mtimeMs: stat.mtimeMs,
      });
    } catch {
      // Ignore unreadable files
    }
  }
}

function splitLongBlock(text: string, maxChars: number): string[] {
  const clean = text.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const paragraphs = clean
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let current = '';

  for (const para of paragraphs) {
    if (!current) {
      if (para.length <= maxChars) {
        current = para;
      } else {
        let cursor = 0;
        while (cursor < para.length) {
          chunks.push(para.slice(cursor, cursor + maxChars).trim());
          cursor += maxChars;
        }
      }
    } else if (current.length + 2 + para.length <= maxChars) {
      current = `${current}\n\n${para}`;
    } else {
      chunks.push(current);
      if (para.length <= maxChars) {
        current = para;
      } else {
        current = '';
        let cursor = 0;
        while (cursor < para.length) {
          chunks.push(para.slice(cursor, cursor + maxChars).trim());
          cursor += maxChars;
        }
      }
    }
  }
  if (current) chunks.push(current);
  return chunks.filter(Boolean);
}

interface ChunkMetaDefaults {
  sourceId: string;
  sourceUrl: string;
  subdomain: string;
  licenseSpdx: string;
  commercialOk: boolean;
  allowDerivatives: boolean;
  citationMode: string;
  attribution?: string;
}

function parseJsonToChunks(raw: string, relPath: string, startOrder: number, meta: ChunkMetaDefaults): RagChunk[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }

  const out: RagChunk[] = [];
  let order = startOrder;

  const pushEntry = (heading: string, body: string, itemMeta?: Partial<ChunkMetaDefaults>) => {
    const m = { ...meta, ...itemMeta };
    const pieces = splitLongBlock(body, MAX_CHUNK_CHARS);
    pieces.forEach((piece, idx) => {
      const fullHeading = pieces.length > 1 ? `${heading} (${idx + 1}/${pieces.length})` : heading;
      out.push({
        id: `${relPath}#${order}`,
        sourceFile: relPath,
        sourceId: m.sourceId,
        sourceUrl: m.sourceUrl,
        subdomain: m.subdomain,
        heading: fullHeading,
        text: piece,
        licenseSpdx: m.licenseSpdx,
        commercialOk: m.commercialOk,
        allowDerivatives: m.allowDerivatives,
        citationMode: m.citationMode,
        tokens: tokenize(`${fullHeading} ${m.subdomain} ${piece}`),
        headingTokens: tokenize(`${fullHeading} ${m.subdomain}`),
        charCount: piece.length,
        order: order++,
      });
    });
  };

  if (Array.isArray(parsed)) {
    parsed.forEach((item, index) => {
      if (typeof item === 'string') {
        pushEntry(`${relPath} #${index + 1}`, item);
      } else if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const title =
          (typeof obj.title === 'string' && obj.title) ||
          (typeof obj.titulo === 'string' && obj.titulo) ||
          (typeof obj.name === 'string' && obj.name) ||
          (typeof obj.id === 'string' && obj.id) ||
          `${relPath} #${index + 1}`;
        const tags = Array.isArray(obj.tags) ? `Tags: ${obj.tags.join(', ')}\n` : '';
        const content =
          (typeof obj.content === 'string' && obj.content) ||
          (typeof obj.contenido === 'string' && obj.contenido) ||
          (typeof obj.text === 'string' && obj.text) ||
          (typeof obj.body === 'string' && obj.body) ||
          JSON.stringify(obj);
        pushEntry(title, `${tags}${content}`, {
          licenseSpdx: typeof obj.license_spdx === 'string' ? obj.license_spdx : meta.licenseSpdx,
          sourceUrl: typeof obj.source_url === 'string' ? obj.source_url : meta.sourceUrl,
          subdomain: typeof obj.subdomain === 'string' ? obj.subdomain : meta.subdomain,
          commercialOk: typeof obj.commercial_ok === 'boolean' ? obj.commercial_ok : meta.commercialOk,
          allowDerivatives: typeof obj.allow_derivatives === 'boolean' ? obj.allow_derivatives : meta.allowDerivatives,
          citationMode: typeof obj.citation_mode === 'string' ? obj.citation_mode : meta.citationMode,
        });
      }
    });
    return out;
  }

  if (parsed && typeof parsed === 'object') {
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (key.startsWith('_')) continue;
      const body = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
      pushEntry(key, body);
    }
  }

  return out;
}

function parseMarkdownOrYamlToChunks(
  raw: string,
  relPath: string,
  startOrder: number,
  defaults: ChunkMetaDefaults,
  isYaml: boolean,
): RagChunk[] {
  const { meta: fm, body } = parseFrontmatter(raw);
  const licenseSpdx = (fm.license_spdx || defaults.licenseSpdx).trim();
  const allowDerivatives =
    fm.allow_derivatives !== undefined
      ? fm.allow_derivatives.toLowerCase() !== 'false'
      : licenseSpdx !== 'CC-BY-ND-4.0' && defaults.allowDerivatives;
  const owner1wise = fm.owner_1wise?.toLowerCase() === 'true';
  const commercialOk =
    fm.commercial_ok !== undefined
      ? fm.commercial_ok.toLowerCase() !== 'false'
      : owner1wise
        ? true
        : !licenseSpdx.includes('-NC-') && !licenseSpdx.includes('Academic-Only') && defaults.commercialOk;
  const citationMode =
    (fm.citation_mode || '').trim() ||
    (!allowDerivatives || licenseSpdx === 'CC-BY-ND-4.0' ? 'verbatim_excerpt_only' : defaults.citationMode);
  const resolvedMeta: ChunkMetaDefaults = {
    sourceId: (fm.source_id || defaults.sourceId).trim(),
    sourceUrl: (fm.source_url || defaults.sourceUrl).trim(),
    subdomain: (fm.subdomain || defaults.subdomain).trim(),
    licenseSpdx,
    commercialOk,
    allowDerivatives,
    citationMode,
    attribution: (fm.attribution || defaults.attribution || '').trim() || undefined,
  };

  if (isYaml) {
    const cleanYaml = body.trim();
    if (!cleanYaml) return [];
    const heading = `${path.basename(relPath)} · ${resolvedMeta.subdomain}`;
    return [
      {
        id: `${relPath}#${startOrder}`,
        sourceFile: relPath,
        sourceId: resolvedMeta.sourceId,
        sourceUrl: resolvedMeta.sourceUrl,
        subdomain: resolvedMeta.subdomain,
        heading,
        text: cleanYaml.slice(0, MAX_CHUNK_CHARS + 240),
        licenseSpdx: resolvedMeta.licenseSpdx,
        commercialOk: resolvedMeta.commercialOk,
        allowDerivatives: resolvedMeta.allowDerivatives,
        citationMode: resolvedMeta.citationMode,
        attribution: resolvedMeta.attribution,
        tokens: tokenize(`${heading} ${cleanYaml}`),
        headingTokens: tokenize(heading),
        charCount: cleanYaml.length,
        order: startOrder,
      },
    ];
  }

  const lines = body.split('\n');
  let docTitle = path.basename(relPath, path.extname(relPath));
  let currentHeading = docTitle;
  let buffer: string[] = [];
  const sections: Array<{ heading: string; body: string }> = [];

  const flush = () => {
    const text = buffer.join('\n').trim();
    if (text) {
      sections.push({ heading: currentHeading, body: text });
    }
    buffer = [];
  };

  for (const line of lines) {
    const h1 = line.match(/^#\s+(.+)$/);
    if (h1) {
      flush();
      docTitle = h1[1].trim();
      currentHeading = docTitle;
      continue;
    }
    const hSub = line.match(/^#{2,3}\s+(.+)$/);
    if (hSub) {
      flush();
      currentHeading = `${docTitle} > ${hSub[1].trim()}`;
      continue;
    }
    buffer.push(line);
  }
  flush();

  const out: RagChunk[] = [];
  let order = startOrder;
  for (const sec of sections) {
    const pieces = splitLongBlock(sec.body, MAX_CHUNK_CHARS);
    pieces.forEach((piece, idx) => {
      const fullHeading = pieces.length > 1 ? `${sec.heading} (${idx + 1}/${pieces.length})` : sec.heading;
      out.push({
        id: `${relPath}#${order}`,
        sourceFile: relPath,
        sourceId: resolvedMeta.sourceId,
        sourceUrl: resolvedMeta.sourceUrl,
        subdomain: resolvedMeta.subdomain,
        heading: fullHeading,
        text: piece,
        licenseSpdx: resolvedMeta.licenseSpdx,
        commercialOk: resolvedMeta.commercialOk,
        allowDerivatives: resolvedMeta.allowDerivatives,
        citationMode: resolvedMeta.citationMode,
        attribution: resolvedMeta.attribution,
        tokens: tokenize(`${fullHeading} ${resolvedMeta.subdomain} ${piece}`),
        headingTokens: tokenize(`${fullHeading} ${resolvedMeta.subdomain}`),
        charCount: piece.length,
        order: order++,
      });
    });
  }
  return out;
}

export class LocalRagStore {
  private readonly dirs: Record<RagTier, string>;
  private readonly manifestFile: string;
  private readonly defaults: Record<RagTier, { maxChunks: number; maxChars: number }>;
  private readonly cache: Partial<Record<RagTier, CachedCorpus>> = {};
  private manifestCache: { mtimeMs: number; manifest: SourcesManifest } | null = null;

  constructor(options: RagConfigOptions) {
    this.dirs = {
      qwen: safeResolveSubdir(options.rootDir, options.qwenDir || 'rag/qwen', 'rag/qwen'),
      otros: safeResolveSubdir(options.rootDir, options.otrosDir || 'rag/otros', 'rag/otros'),
      human_research: safeResolveSubdir(
        options.rootDir,
        options.triageDir || 'rag/buckets/rag_triage',
        'rag/buckets/rag_triage',
      ),
      linux_foundation: safeResolveSubdir(
        options.rootDir,
        options.formacionDir || 'rag/buckets/rag_formacion',
        'rag/buckets/rag_formacion',
      ),
      core: safeResolveSubdir(
        options.rootDir,
        options.coreDir || 'rag/buckets/rag_core',
        'rag/buckets/rag_core',
      ),
    };
    this.manifestFile = safeResolveSubdir(
      options.rootDir,
      options.manifestPath || 'rag/sources_manifest.json',
      'rag/sources_manifest.json',
    );
    this.defaults = {
      qwen: {
        maxChunks: Math.max(2, Math.min(14, Number(options.qwenMaxChunks) || 6)),
        maxChars: Math.max(800, Math.min(6000, Number(options.qwenMaxChars) || 3200)),
      },
      otros: {
        maxChunks: Math.max(1, Math.min(6, Number(options.otrosMaxChunks) || 2)),
        maxChars: Math.max(300, Math.min(1800, Number(options.otrosMaxChars) || 850)),
      },
      human_research: { maxChunks: 4, maxChars: 2800 },
      linux_foundation: { maxChunks: 5, maxChars: 3200 },
      core: { maxChunks: 5, maxChars: 3200 },
    };
  }

  public loadManifest(): SourcesManifest {
    try {
      if (fs.existsSync(this.manifestFile)) {
        const stat = fs.statSync(this.manifestFile);
        if (this.manifestCache && this.manifestCache.mtimeMs === stat.mtimeMs) {
          return this.manifestCache.manifest;
        }
        const parsed = JSON.parse(fs.readFileSync(this.manifestFile, 'utf-8')) as SourcesManifest;
        this.manifestCache = { mtimeMs: stat.mtimeMs, manifest: parsed };
        return parsed;
      }
    } catch {
      // Fallback to built-in defaults if manifest cannot be read
    }
    return {
      version: '2026.12.1',
      blocked_licenses: DEFAULT_BLOCKED_LICENSES,
      qwen_profiles: {
        qwen_triage: DEFAULT_QWEN_PROFILES.qwen_triage,
        qwen_formacion: DEFAULT_QWEN_PROFILES.qwen_formacion,
        core_alawise: DEFAULT_QWEN_PROFILES.core_alawise,
      },
      corpora: {
        human_research: { sources: [] },
        linux_foundation: { sources: [] },
        core: { sources: [], catalog_books: [] },
      },
    };
  }

  public getQwenProfile(mode: QwenRagMode): QwenSamplingProfile {
    const manifest = this.loadManifest();
    const raw = manifest.qwen_profiles?.[mode];
    const fallback = DEFAULT_QWEN_PROFILES[mode];
    const safeTemp = Math.max(0.1, Number(raw?.temperature ?? fallback.temperature) || fallback.temperature);
    return {
      mode,
      corpus_id: (raw?.corpus_id as DualCorpusId) || fallback.corpus_id,
      default_subdomains: Array.isArray(raw?.default_subdomains) ? raw.default_subdomains : fallback.default_subdomains,
      top_k: Math.max(1, Math.min(10, Number(raw?.top_k ?? fallback.top_k) || fallback.top_k)),
      // Never allow temperature 0.0 for Qwen3 sampling stability
      temperature: safeTemp,
      top_p: Math.max(0.1, Math.min(1.0, Number(raw?.top_p ?? fallback.top_p) || fallback.top_p)),
      top_k_sampling: Math.max(1, Math.min(100, Number(raw?.top_k_sampling ?? fallback.top_k_sampling) || 20)),
      presence_penalty: Number(raw?.presence_penalty ?? fallback.presence_penalty) || 0,
      enable_thinking: typeof raw?.enable_thinking === 'boolean' ? raw.enable_thinking : fallback.enable_thinking,
    };
  }

  private isLicenseBlocked(spdx: string, blockedList: string[]): boolean {
    const norm = (spdx || '').trim().toLowerCase();
    if (!norm) return false;
    return blockedList.some((b) => b.trim().toLowerCase() === norm);
  }

  private getTierDefaultsMeta(tier: RagTier): ChunkMetaDefaults {
    if (tier === 'human_research') {
      return {
        sourceId: 'hr_studio_triage_local',
        sourceUrl: 'https://www.alawise.es/1-s#rag_triage',
        subdomain: 'studio_triage',
        licenseSpdx: 'CC-BY-4.0',
        commercialOk: true,
        allowDerivatives: true,
        citationMode: 'standard',
      };
    }
    if (tier === 'linux_foundation') {
      return {
        sourceId: 'lf_studio_formacion_local',
        sourceUrl: 'https://www.alawise.es/1-s#rag_formacion',
        subdomain: 'studio_formacion',
        licenseSpdx: 'CC-BY-4.0',
        commercialOk: true,
        allowDerivatives: true,
        citationMode: 'standard',
      };
    }
    if (tier === 'core') {
      return {
        sourceId: 'core_studio_alawise_local',
        sourceUrl: 'https://www.alawise.es/1-s/',
        subdomain: 'core_manifesto',
        licenseSpdx: 'CC-BY-NC-SA-4.0',
        commercialOk: false,
        allowDerivatives: true,
        citationMode: 'standard',
        attribution: ALAWISE_CORE_ATTRIBUTION,
      };
    }
    return {
      sourceId: tier === 'qwen' ? 'qwen_story_local' : 'otros_compact_local',
      sourceUrl: 'https://labyrinth.t42.pro/rag',
      subdomain: tier === 'qwen' ? 'story_lore' : 'compact_rules',
      licenseSpdx: 'CC-BY-4.0',
      commercialOk: true,
      allowDerivatives: true,
      citationMode: 'standard',
    };
  }

  private loadTierCorpus(tier: RagTier): CachedCorpus {
    const manifest = this.loadManifest();
    const blockedLicenses =
      Array.isArray(manifest.blocked_licenses) && manifest.blocked_licenses.length > 0
        ? manifest.blocked_licenses
        : DEFAULT_BLOCKED_LICENSES;
    const dir = this.dirs[tier];
    const discovered: Array<{ absPath: string; relPath: string; size: number; mtimeMs: number }> = [];
    walkRagFiles(dir, dir, discovered);

    const signature = `${blockedLicenses.join(',')}|${discovered
      .map((f) => `${f.relPath}:${f.size}:${Math.round(f.mtimeMs)}`)
      .join('|')}`;
    const existing = this.cache[tier];
    if (existing && existing.signature === signature) {
      return existing;
    }

    const defaultMeta = this.getTierDefaultsMeta(tier);
    const allChunks: RagChunk[] = [];
    const fileSummaries: Array<{ file: string; bytes: number; chunks: number; mtimeMs: number; licenseSpdx: string }> =
      [];
    let blockedSkipped = 0;
    let order = 0;

    for (const fileInfo of discovered) {
      try {
        const raw = fs.readFileSync(fileInfo.absPath, 'utf-8');
        const ext = path.extname(fileInfo.absPath).toLowerCase();
        const fileChunks =
          ext === '.json'
            ? parseJsonToChunks(raw, fileInfo.relPath, order, defaultMeta)
            : parseMarkdownOrYamlToChunks(raw, fileInfo.relPath, order, defaultMeta, ext === '.yaml' || ext === '.yml');

        const allowedChunks = fileChunks.filter((c) => {
          if (this.isLicenseBlocked(c.licenseSpdx, blockedLicenses)) {
            blockedSkipped++;
            return false;
          }
          return true;
        });

        order += allowedChunks.length;
        allChunks.push(...allowedChunks);
        fileSummaries.push({
          file: fileInfo.relPath,
          bytes: fileInfo.size,
          chunks: allowedChunks.length,
          mtimeMs: fileInfo.mtimeMs,
          licenseSpdx: allowedChunks[0]?.licenseSpdx || defaultMeta.licenseSpdx,
        });
      } catch {
        // Ignore unreadable file
      }
    }

    const corpus: CachedCorpus = {
      signature,
      files: fileSummaries,
      chunks: allChunks,
      blockedSkipped,
      loadedAt: new Date().toISOString(),
    };
    this.cache[tier] = corpus;
    return corpus;
  }

  private retrieveCoreTransverseHits(
    queryTokens: Set<string>,
    blockedLicenses: string[],
    comFlt: 0 | 1,
    maxHits = 2,
  ): DualRagHit[] {
    const coreCorpus = this.loadTierCorpus('core');
    const candidates = coreCorpus.chunks.filter((chunk) => {
      if (this.isLicenseBlocked(chunk.licenseSpdx, blockedLicenses)) return false;
      if (comFlt === 1 && !chunk.commercialOk) return false;
      return true;
    });
    const scored = candidates
      .map((chunk) => {
        let score = 0.15; // Fallback so AlaWise caution axioms can frame even technical queries when inc_cor=1
        for (const tok of queryTokens) {
          if (chunk.tokens.has(tok)) score += 1.6;
          if (chunk.headingTokens.has(tok)) score += 2.5;
        }
        return { chunk, score };
      })
      .sort((a, b) => b.score - a.score || a.chunk.order - b.chunk.order)
      .slice(0, maxHits);

    return scored.map(({ chunk, score }) => ({
      id: chunk.id,
      corpus_id: 'core',
      heading_path: chunk.heading,
      source_id: chunk.sourceId,
      source_file: chunk.sourceFile,
      source_url: chunk.sourceUrl,
      subdomain: chunk.subdomain,
      license_spdx: chunk.licenseSpdx,
      commercial_ok: chunk.commercialOk,
      allow_derivatives: chunk.allowDerivatives,
      citation_mode: chunk.citationMode,
      verbatim_required: false,
      attribution: chunk.attribution || ALAWISE_CORE_ATTRIBUTION,
      score: Number(score.toFixed(2)),
      text: chunk.text,
    }));
  }

  /**
   * 3-Corpus RAG deterministic retrieval following 1wise guidelines:
   * - Physical domain isolation (human_research <-> linux_foundation <-> core)
   * - SPDX blocked-license gate + commercial filter (com_flt=1 default)
   * - Optional transverse core context injection (inc_cor=1) returning up to 2 separate core_chunks
   * - Verbatim-only flagging for CC-BY-ND-4.0
   * - Explicit cross-domain abstention when query belongs to another isolated corpus
   */
  public queryDualRag(params: {
    rag_mod?: QwenRagMode;
    rag_crp?: DualCorpusId;
    rag_sub?: string;
    qry_txt: string;
    top_k?: number;
    com_flt?: 0 | 1;
    inc_cor?: 0 | 1;
  }): DualRagQueryResult {
    const mode: QwenRagMode =
      params.rag_mod === 'core_alawise' || params.rag_crp === 'core'
        ? 'core_alawise'
        : params.rag_mod === 'qwen_formacion' || params.rag_crp === 'linux_foundation'
          ? 'qwen_formacion'
          : 'qwen_triage';
    const profile = this.getQwenProfile(mode);
    const corpusId: DualCorpusId = profile.corpus_id;
    const comFlt: 0 | 1 = params.com_flt === 0 ? 0 : 1;
    const incCor: 0 | 1 = corpusId !== 'core' && params.inc_cor === 1 ? 1 : 0;
    const topK = Math.max(1, Math.min(10, Number(params.top_k) || profile.top_k));
    const subFilter = (params.rag_sub || '').trim().toLowerCase() || null;
    const queryText = (params.qry_txt || '').trim();
    const manifest = this.loadManifest();
    const blockedLicenses = manifest.blocked_licenses || DEFAULT_BLOCKED_LICENSES;

    const corpus = this.loadTierCorpus(corpusId);
    const queryTokens = tokenize(queryText);

    // 3-way cross-domain detection for forced abstention
    let linuxHits = 0;
    let triageHits = 0;
    let coreHits = 0;
    for (const tok of queryTokens) {
      if (LINUX_ONLY_MARKERS.has(tok)) linuxHits++;
      if (TRIAGE_ONLY_MARKERS.has(tok)) triageHits++;
      if (CORE_ONLY_MARKERS.has(tok)) coreHits++;
    }

    let suggestedCrossSwitch: QwenRagMode | null = null;
    if (mode === 'qwen_triage') {
      if (linuxHits >= 2 && linuxHits > triageHits) suggestedCrossSwitch = 'qwen_formacion';
      else if (coreHits >= 2 && triageHits === 0) suggestedCrossSwitch = 'core_alawise';
    } else if (mode === 'qwen_formacion') {
      if (triageHits >= 2 && linuxHits === 0) suggestedCrossSwitch = 'qwen_triage';
      else if (coreHits >= 2 && linuxHits === 0) suggestedCrossSwitch = 'core_alawise';
    } else if (mode === 'core_alawise') {
      if (linuxHits >= 2 && coreHits === 0) suggestedCrossSwitch = 'qwen_formacion';
      else if (triageHits >= 2 && coreHits === 0) suggestedCrossSwitch = 'qwen_triage';
    }

    // Filter corpus strictly within its own domain + commercial filter + optional subdomain
    let nonCommercialHiddenCount = 0;
    const manifestSources = manifest.corpora?.[corpusId]?.sources || [];
    for (const src of manifestSources) {
      if (comFlt === 1 && src.commercial_ok === false) {
        nonCommercialHiddenCount++;
      }
    }

    const candidates = corpus.chunks.filter((chunk) => {
      if (this.isLicenseBlocked(chunk.licenseSpdx, blockedLicenses)) return false;
      if (comFlt === 1 && !chunk.commercialOk) return false;
      if (subFilter && chunk.subdomain.toLowerCase() !== subFilter) return false;
      return true;
    });

    const isWhoNcOnlyQuery =
      corpusId === 'human_research' &&
      comFlt === 1 &&
      queryTokens.has('who') &&
      (queryTokens.has('iitt') || queryTokens.has('casualty'));

    if (suggestedCrossSwitch || isWhoNcOnlyQuery || !queryText) {
      const reason = !queryText
        ? 'Consulta vacía: escribe una pregunta verificable para consultar el corpus aislado.'
        : isWhoNcOnlyQuery
          ? 'La guía WHO IITT (CC-BY-NC-SA-3.0-IGO) está oculta por el filtro comercial com_flt=1. Desactiva com_flt=0 solo para uso educativo no comercial.'
          : suggestedCrossSwitch === 'qwen_formacion'
            ? `La consulta trata sobre administración Linux / Kernel / OpenSSF (dominio \`linux_foundation\`). Por aislamiento físico de dominios, \`${mode}\` debe abstenerse y conmutar a \`qwen_formacion\`.`
            : suggestedCrossSwitch === 'qwen_triage'
              ? `La consulta trata sobre ética humana, sesgos cognitivos o triaje de crisis (dominio \`human_research\`). Por aislamiento físico de dominios, \`${mode}\` debe abstenerse y conmutar a \`qwen_triage\`.`
              : `La consulta pertenece a la biblioteca clásica y filosófica de Alawise (dominio \`core\`). Por aislamiento físico, \`${mode}\` debe abstenerse y conmutar a \`core_alawise\` (o activar \`inc_cor=1\`).`;

      return {
        rag_mod: mode,
        rag_crp: corpusId,
        rag_sub: subFilter,
        com_flt: comFlt,
        inc_cor: incCor,
        top_k: topK,
        sampling: profile,
        chunks: [],
        core_chunks: [],
        totalChunksAvailable: candidates.length,
        shouldAbstain: true,
        abstentionReason: reason,
        suggestedSwitchMode: suggestedCrossSwitch,
        hasVerbatimOnly: false,
        attribution: corpusId === 'core' ? ALAWISE_CORE_ATTRIBUTION : undefined,
        promptBlock: `[ABSTENCIÓN OBLIGATORIA · AISLAMIENTO DE DOMINIOS]\n${reason}`,
        spdxGate: {
          blockedLicenses,
          blockedChunksSkipped: corpus.blockedSkipped,
          nonCommercialHiddenCount,
        },
      };
    }

    const scored = candidates
      .map((chunk) => {
        let score = 0;
        for (const tok of queryTokens) {
          if (chunk.tokens.has(tok)) score += 1.6;
          if (chunk.headingTokens.has(tok)) score += 2.5;
        }
        return { chunk, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || a.chunk.order - b.chunk.order)
      .slice(0, topK);

    const hits: DualRagHit[] = scored.map(({ chunk, score }) => ({
      id: chunk.id,
      corpus_id: corpusId,
      heading_path: chunk.heading,
      source_id: chunk.sourceId,
      source_file: chunk.sourceFile,
      source_url: chunk.sourceUrl,
      subdomain: chunk.subdomain,
      license_spdx: chunk.licenseSpdx,
      commercial_ok: chunk.commercialOk,
      allow_derivatives: chunk.allowDerivatives,
      citation_mode: chunk.citationMode,
      verbatim_required: chunk.citationMode === 'verbatim_excerpt_only' || chunk.licenseSpdx === 'CC-BY-ND-4.0',
      attribution: chunk.attribution || (corpusId === 'core' ? ALAWISE_CORE_ATTRIBUTION : undefined),
      score: Number(score.toFixed(2)),
      text: chunk.text,
    }));

    const coreChunks: DualRagHit[] =
      incCor === 1 && hits.length > 0
        ? this.retrieveCoreTransverseHits(queryTokens, blockedLicenses, comFlt, 2)
        : [];

    const shouldAbstain = hits.length === 0;
    const hasVerbatimOnly = hits.some((h) => h.verbatim_required);
    const abstentionReason = shouldAbstain
      ? `Sin evidencia verificable en el corpus \`${corpusId}\` (${mode}) para esta consulta. Declara explícitamente la incertidumbre y solicita datos verificables sin inventar.`
      : null;

    const rulesFooter =
      mode === 'qwen_triage'
        ? 'REGLAS qwen_triage: separa Hechos observables, Hipótesis en competencia (ACH) e Incertidumbres (ODNI ICD 203). Cita heading_path, source_url y license_spdx.'
        : mode === 'core_alawise'
          ? 'REGLAS core_alawise: contrasta al menos dos obras del catálogo alawise.es sobre los 5 ejes (Dogma, Ética, Moralidad, Libertad, AlaWise/Cautela), sin inventar citas textuales literales fuera del contexto. Incluye siempre atribución https://www.alawise.es/1-s y CC-BY-NC-SA-4.0.'
          : 'REGLAS qwen_formacion: estructura en Concepto clave -> Práctica guiada (comandos exactos) -> Verificación rápida. Cita heading_path, source_url y license_spdx. Si citation_mode=verbatim_excerpt_only (CC-BY-ND-4.0), reproduce cita literal en blockquote sin reescribir.';

    const transverseBlock =
      coreChunks.length > 0
        ? [
            `[CONTRASTE TRANSVERSAL ALAWISE CORE · inc_cor=1 · CC-BY-NC-SA-4.0 · ${ALAWISE_CORE_ATTRIBUTION}]`,
            ...coreChunks.map((c) => `### ${c.heading_path}\nFuente: ${c.source_url}\n${c.text}`),
          ].join('\n\n')
        : '';

    const promptBlock = shouldAbstain
      ? `[ABSTENCIÓN OBLIGATORIA · ${mode}]\n${abstentionReason}`
      : [
          `[RAG AISLADO · ${mode} · corpus=${corpusId} · com_flt=${comFlt} · inc_cor=${incCor} (${hits.length} fragmentos)]`,
          ...hits.map(
            (h) =>
              `### ${h.heading_path}\nFuente: ${h.source_url} | Licencia SPDX: ${h.license_spdx} | Modo cita: ${h.citation_mode}${
                h.verbatim_required ? ' [SOLO CITA LITERAL · NO DERIVADOS]' : ''
              }\n${h.text}`,
          ),
          ...(transverseBlock ? [transverseBlock] : []),
          rulesFooter,
        ].join('\n\n');

    return {
      rag_mod: mode,
      rag_crp: corpusId,
      rag_sub: subFilter,
      com_flt: comFlt,
      inc_cor: incCor,
      top_k: topK,
      sampling: profile,
      chunks: hits,
      core_chunks: coreChunks,
      totalChunksAvailable: candidates.length,
      shouldAbstain,
      abstentionReason,
      suggestedSwitchMode: null,
      hasVerbatimOnly,
      attribution: corpusId === 'core' || coreChunks.length > 0 ? ALAWISE_CORE_ATTRIBUTION : undefined,
      promptBlock,
      spdxGate: {
        blockedLicenses,
        blockedChunksSkipped: corpus.blockedSkipped,
        nonCommercialHiddenCount,
      },
    };
  }

  public retrieve(params: {
    tier: RagTier;
    queryText: string;
    profileId?: string;
    cwd?: string;
    deliriumLevel?: number;
    maxChunks?: number;
    maxChars?: number;
  }): RagRetrievalResult {
    const corpus = this.loadTierCorpus(params.tier);
    const tierDefaults = this.defaults[params.tier];
    const maxChunks = params.maxChunks ?? tierDefaults.maxChunks;
    const maxChars = params.maxChars ?? tierDefaults.maxChars;

    if (corpus.chunks.length === 0) {
      return {
        tier: params.tier,
        block: '',
        chunksUsed: 0,
        totalChunksAvailable: 0,
        filesLoaded: corpus.files.length,
        totalChars: 0,
        sources: [],
      };
    }

    const queryParts = [params.queryText, params.profileId || '', params.cwd || ''];
    if ((params.deliriumLevel || 0) >= 2) {
      queryParts.push('delirio psicodelia alucinatoria deriva ntp flood mateo dueno mundo');
    } else {
      queryParts.push('pasarela b17 r17 p22 alawise bios mateo miniyo reeducar');
    }
    const queryTokens = tokenize(queryParts.join(' '));
    const normProfile = normalizeText(params.profileId || '');
    const normCwd = normalizeText(params.cwd || '');

    const scored = corpus.chunks.map((chunk) => {
      let score = 0.25;
      for (const tok of queryTokens) {
        if (chunk.tokens.has(tok)) score += 1.4;
        if (chunk.headingTokens.has(tok)) score += 2.2;
      }

      const normHeading = normalizeText(chunk.heading);
      const normText = normalizeText(chunk.text);
      if (normProfile && (normHeading.includes(normProfile) || normText.includes(normProfile))) {
        score += 3.5;
      }
      if (normCwd && normCwd !== '/subroot' && (normText.includes(normCwd) || normHeading.includes(normCwd))) {
        score += 2.5;
      }
      if ((params.deliriumLevel || 0) >= 2 && (normHeading.includes('delirio') || normHeading.includes('derrota'))) {
        score += 4.0;
      }
      if (params.tier === 'qwen' && !/^0[123]_/.test(path.basename(chunk.sourceFile))) {
        score += 1.25;
      }

      return { chunk, score };
    });

    scored.sort((a, b) => b.score - a.score || a.chunk.order - b.chunk.order);

    const selected: RagChunk[] = [];
    const seenFiles = new Set<string>();
    let usedChars = 0;

    for (const item of scored) {
      if (selected.length >= maxChunks) break;
      const formattedLen = item.chunk.heading.length + item.chunk.text.length + 18;
      if (usedChars + formattedLen > maxChars && selected.length > 0) continue;
      if (
        params.tier === 'qwen' &&
        seenFiles.size < corpus.files.length &&
        seenFiles.has(item.chunk.sourceFile) &&
        selected.length < Math.min(3, corpus.files.length)
      ) {
        continue;
      }
      selected.push(item.chunk);
      seenFiles.add(item.chunk.sourceFile);
      usedChars += formattedLen;
    }

    const selectedIds = new Set(selected.map((c) => c.id));
    for (const item of scored) {
      if (selected.length >= maxChunks) break;
      if (selectedIds.has(item.chunk.id)) continue;
      const formattedLen = item.chunk.heading.length + item.chunk.text.length + 18;
      if (usedChars + formattedLen > maxChars && selected.length > 0) continue;
      selected.push(item.chunk);
      selectedIds.add(item.chunk.id);
      usedChars += formattedLen;
    }

    const header =
      params.tier === 'qwen'
        ? `[RAG COMPLETO QWEN · MOTOR DE HISTORIAS (${selected.length}/${corpus.chunks.length} fragmentos de ${corpus.files.length} archivos en rag/qwen/)]`
        : params.tier === 'core'
          ? `[SELECCIÓN CORE RAG · BIBLIOTECA ALAWISE (${selected.length}/${corpus.chunks.length} fragmentos · https://www.alawise.es/1-s · CC-BY-NC-SA-4.0)]`
          : `[RAG COMPACTO (${selected.length}/${corpus.chunks.length} fragmentos de rag/otros/)]`;

    const bodyLines = selected.map(
      (c) => `### ${c.heading} [${c.sourceFile} · ${c.licenseSpdx}]\n${c.text}`,
    );
    const block = `${header}\n${bodyLines.join('\n\n')}`.slice(0, maxChars + 260);

    return {
      tier: params.tier,
      block,
      chunksUsed: selected.length,
      totalChunksAvailable: corpus.chunks.length,
      filesLoaded: corpus.files.length,
      totalChars: block.length,
      sources: Array.from(new Set(selected.map((c) => c.sourceFile))),
    };
  }

  public getTierStatus(tier: RagTier): RagTierStatus {
    const corpus = this.loadTierCorpus(tier);
    const tierDefaults = this.defaults[tier];
    return {
      tier,
      dir: this.dirs[tier],
      exists: fs.existsSync(this.dirs[tier]),
      filesCount: corpus.files.length,
      chunksCount: corpus.chunks.length,
      blockedSkipped: corpus.blockedSkipped,
      totalCorpusChars: corpus.chunks.reduce((sum, c) => sum + c.charCount, 0),
      maxChunksPerPrompt: tierDefaults.maxChunks,
      maxCharsPerPrompt: tierDefaults.maxChars,
      loadedAt: corpus.loadedAt,
      files: corpus.files.map(({ file, bytes, chunks, licenseSpdx }) => ({ file, bytes, chunks, licenseSpdx })),
    };
  }

  public getStatus() {
    const manifest = this.loadManifest();
    const qwen = this.getTierStatus('qwen');
    const otros = this.getTierStatus('otros');
    const human_research = this.getTierStatus('human_research');
    const linux_foundation = this.getTierStatus('linux_foundation');
    const core = this.getTierStatus('core');

    return {
      hotReload: true,
      supportedExtensions: ['.md', '.txt', '.json', '.yaml', '.yml'],
      storyEngine: 'local_qwen',
      manifestVersion: manifest.version,
      blockedLicenses: manifest.blocked_licenses || DEFAULT_BLOCKED_LICENSES,
      qwenProfiles: {
        qwen_triage: this.getQwenProfile('qwen_triage'),
        qwen_formacion: this.getQwenProfile('qwen_formacion'),
        core_alawise: this.getQwenProfile('core_alawise'),
      },
      auditedCatalogCounts: {
        human_research: manifest.corpora?.human_research?.sources?.length || 0,
        linux_foundation: manifest.corpora?.linux_foundation?.sources?.length || 0,
        core: manifest.corpora?.core?.catalog_books?.length || manifest.corpora?.core?.sources?.length || 0,
      },
      qwen,
      otros,
      dualCorpora: {
        human_research,
        linux_foundation,
        core,
      },
    };
  }
}

