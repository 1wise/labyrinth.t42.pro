import fs from 'node:fs';
import path from 'node:path';

export type RagTier = 'qwen' | 'otros';

export interface RagConfigOptions {
  rootDir: string;
  qwenDir?: string;
  otrosDir?: string;
  qwenMaxChunks?: number;
  qwenMaxChars?: number;
  otrosMaxChunks?: number;
  otrosMaxChars?: number;
}

export interface RagChunk {
  id: string;
  sourceFile: string;
  heading: string;
  text: string;
  tokens: Set<string>;
  headingTokens: Set<string>;
  charCount: number;
  order: number;
}

interface CachedCorpus {
  signature: string;
  files: Array<{ file: string; bytes: number; chunks: number; mtimeMs: number }>;
  chunks: RagChunk[];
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

export interface RagTierStatus {
  tier: RagTier;
  dir: string;
  exists: boolean;
  filesCount: number;
  chunksCount: number;
  totalCorpusChars: number;
  maxChunksPerPrompt: number;
  maxCharsPerPrompt: number;
  loadedAt: string;
  files: Array<{ file: string; bytes: number; chunks: number }>;
}

const ALLOWED_EXTENSIONS = new Set(['.md', '.txt', '.json']);
const MAX_FILES_PER_TIER = 120;
const MAX_FILE_BYTES = 256 * 1024;
const MAX_CHUNK_CHARS = 720;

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
  const matches = normalized.match(/[a-z0-9_./-]{3,}/g) || [];
  const out = new Set<string>();
  for (const raw of matches) {
    const clean = raw.replace(/^[-./_]+|[-./_]+$/g, '');
    if (clean.length >= 3 && !STOPWORDS.has(clean)) {
      out.add(clean);
    }
    if (clean.includes('/') || clean.includes('_') || clean.includes('-')) {
      for (const part of clean.split(/[/_.-]+/)) {
        if (part.length >= 3 && !STOPWORDS.has(part)) {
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

function walkRagFiles(dir: string, baseDir: string, acc: Array<{ absPath: string; relPath: string; size: number; mtimeMs: number }>): void {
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
    // README.md es guía operativa para el administrador, no lore de prompt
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
      // Ignorar archivos inaccesibles
    }
  }
}

function splitLongBlock(text: string, maxChars: number): string[] {
  const clean = text.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const paragraphs = clean.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = '';

  for (const para of paragraphs) {
    if (!current) {
      if (para.length <= maxChars) {
        current = para;
      } else {
        // Cortar por líneas o frases si un solo párrafo excede maxChars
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

function parseJsonToChunks(raw: string, relPath: string, startOrder: number): RagChunk[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }

  const out: RagChunk[] = [];
  let order = startOrder;

  const pushEntry = (heading: string, body: string) => {
    const pieces = splitLongBlock(body, MAX_CHUNK_CHARS);
    pieces.forEach((piece, idx) => {
      const fullHeading = pieces.length > 1 ? `${heading} (${idx + 1}/${pieces.length})` : heading;
      out.push({
        id: `${relPath}#${order}`,
        sourceFile: relPath,
        heading: fullHeading,
        text: piece,
        tokens: tokenize(`${fullHeading} ${piece}`),
        headingTokens: tokenize(fullHeading),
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
        pushEntry(title, `${tags}${content}`);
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

function parseMarkdownOrTextToChunks(raw: string, relPath: string, startOrder: number): RagChunk[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  let docTitle = path.basename(relPath, path.extname(relPath));
  let currentHeading = docTitle;
  let buffer: string[] = [];
  const sections: Array<{ heading: string; body: string }> = [];

  const flush = () => {
    const body = buffer.join('\n').trim();
    if (body) {
      sections.push({ heading: currentHeading, body });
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
      currentHeading = `${docTitle} · ${hSub[1].trim()}`;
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
        heading: fullHeading,
        text: piece,
        tokens: tokenize(`${fullHeading} ${piece}`),
        headingTokens: tokenize(fullHeading),
        charCount: piece.length,
        order: order++,
      });
    });
  }
  return out;
}

export class LocalRagStore {
  private readonly dirs: Record<RagTier, string>;
  private readonly defaults: Record<RagTier, { maxChunks: number; maxChars: number }>;
  private readonly cache: Partial<Record<RagTier, CachedCorpus>> = {};

  constructor(options: RagConfigOptions) {
    this.dirs = {
      qwen: safeResolveSubdir(options.rootDir, options.qwenDir || 'rag/qwen', 'rag/qwen'),
      otros: safeResolveSubdir(options.rootDir, options.otrosDir || 'rag/otros', 'rag/otros'),
    };
    this.defaults = {
      qwen: {
        maxChunks: Math.max(2, Math.min(14, Number(options.qwenMaxChunks) || 6)),
        maxChars: Math.max(800, Math.min(6000, Number(options.qwenMaxChars) || 3200)),
      },
      otros: {
        maxChunks: Math.max(1, Math.min(6, Number(options.otrosMaxChunks) || 2)),
        maxChars: Math.max(300, Math.min(1800, Number(options.otrosMaxChars) || 850)),
      },
    };
  }

  private loadTierCorpus(tier: RagTier): CachedCorpus {
    const dir = this.dirs[tier];
    const discovered: Array<{ absPath: string; relPath: string; size: number; mtimeMs: number }> = [];
    walkRagFiles(dir, dir, discovered);

    const signature = discovered.map((f) => `${f.relPath}:${f.size}:${Math.round(f.mtimeMs)}`).join('|');
    const existing = this.cache[tier];
    if (existing && existing.signature === signature) {
      return existing;
    }

    const allChunks: RagChunk[] = [];
    const fileSummaries: Array<{ file: string; bytes: number; chunks: number; mtimeMs: number }> = [];
    let order = 0;

    for (const fileInfo of discovered) {
      try {
        const raw = fs.readFileSync(fileInfo.absPath, 'utf-8');
        const ext = path.extname(fileInfo.absPath).toLowerCase();
        const fileChunks =
          ext === '.json'
            ? parseJsonToChunks(raw, fileInfo.relPath, order)
            : parseMarkdownOrTextToChunks(raw, fileInfo.relPath, order);
        order += fileChunks.length;
        allChunks.push(...fileChunks);
        fileSummaries.push({
          file: fileInfo.relPath,
          bytes: fileInfo.size,
          chunks: fileChunks.length,
          mtimeMs: fileInfo.mtimeMs,
        });
      } catch {
        // Ignorar archivo ilegible
      }
    }

    const corpus: CachedCorpus = {
      signature,
      files: fileSummaries,
      chunks: allChunks,
      loadedAt: new Date().toISOString(),
    };
    this.cache[tier] = corpus;
    return corpus;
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
      let score = 0.25; // Pequeño piso base para preservar orden canónico en empates
      for (const tok of queryTokens) {
        if (chunk.tokens.has(tok)) {
          score += 1.4;
        }
        if (chunk.headingTokens.has(tok)) {
          score += 2.2;
        }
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
      // Para Qwen (Motor de Historias), dar prioridad extra a los documentos de usuario añadidos (no 01/02/03)
      // si coinciden con la consulta, para que su RAG extendido brille de inmediato.
      if (params.tier === 'qwen' && !/^0[123]_/.test(path.basename(chunk.sourceFile))) {
        score += 1.25;
      }

      return { chunk, score };
    });

    scored.sort((a, b) => b.score - a.score || a.chunk.order - b.chunk.order);

    const selected: RagChunk[] = [];
    const seenFiles = new Set<string>();
    let usedChars = 0;

    // Primera pasada: diversidad de fuentes para que Qwen combine múltiples archivos de rag/qwen/
    for (const item of scored) {
      if (selected.length >= maxChunks) break;
      const formattedLen = item.chunk.heading.length + item.chunk.text.length + 18;
      if (usedChars + formattedLen > maxChars && selected.length > 0) continue;
      if (params.tier === 'qwen' && seenFiles.size < corpus.files.length && seenFiles.has(item.chunk.sourceFile) && selected.length < Math.min(3, corpus.files.length)) {
        continue;
      }
      selected.push(item.chunk);
      seenFiles.add(item.chunk.sourceFile);
      usedChars += formattedLen;
    }

    // Segunda pasada: rellenar hasta maxChunks / maxChars con los mejores restantes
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
        : `[RAG COMPACTO (${selected.length}/${corpus.chunks.length} fragmentos de rag/otros/)]`;

    const bodyLines = selected.map((c) => `### ${c.heading} [${c.sourceFile}]\n${c.text}`);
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
      totalCorpusChars: corpus.chunks.reduce((sum, c) => sum + c.charCount, 0),
      maxChunksPerPrompt: tierDefaults.maxChunks,
      maxCharsPerPrompt: tierDefaults.maxChars,
      loadedAt: corpus.loadedAt,
      files: corpus.files.map(({ file, bytes, chunks }) => ({ file, bytes, chunks })),
    };
  }

  public getStatus() {
    const qwen = this.getTierStatus('qwen');
    const otros = this.getTierStatus('otros');
    return {
      hotReload: true,
      supportedExtensions: ['.md', '.txt', '.json'],
      storyEngine: 'local_qwen',
      qwen,
      otros,
    };
  }
}
