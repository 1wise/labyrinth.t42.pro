/**
 * despachoPrivateStore.ts — Almacenamiento privado persistente para borradores del Despacho.
 *
 * Separa estrictamente:
 *   - Expedientes revisados y publicados (public/expedientes/, servidos en /expedientes y /public/expedientes)
 *   - Borradores y archivos de trabajo privados del Despacho (T42_PRIVATE_STATE_DIR, fuera de public/,
 *     persistentes entre actualizaciones y NUNCA accesibles desde un navegador anónimo por rutas públicas).
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface PrivateDespachoDraftMeta {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  focusBranch: 'data' | 'sys' | 'monitor' | 'risk_analysis';
  boardSize: 5 | 9 | 13 | 19;
  opBudget: number;
  authorEngine: string;
  respondingModel: string;
  fallbackUsed: boolean;
  fallbackReason?: string;
  paidApiCalled: false;
  createdAt: string;
  sourceContext: string;
  visibility: 'private_draft';
  /** Owner session identifier (scoped, never exposed publicly). */
  ownerSessionId: string;
  /** Private API paths requiring X-T42-Draft-Token (never under /expedientes). */
  privateJsonUrl: string;
  privateMdUrl: string;
}

interface StoredPrivateDraftRecord {
  meta: PrivateDespachoDraftMeta;
  tokenHash: string;
}

const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9._-]{0,90}$/;

function hashDraftToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

function timingSafeHexEqual(aHex: string, bHex: string): boolean {
  const a = Buffer.from(aHex, 'utf8');
  const b = Buffer.from(bHex, 'utf8');
  if (a.length !== b.length) {
    crypto.timingSafeEqual(a, Buffer.alloc(a.length));
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

export class DespachoPrivateStore {
  public readonly baseDir: string;
  private readonly indexPath: string;

  constructor(privateStateDir: string) {
    this.baseDir = path.resolve(privateStateDir, 'despacho-borradores');
    this.indexPath = path.resolve(this.baseDir, 'drafts-index.json');
  }

  private ensureDir(): void {
    fs.mkdirSync(this.baseDir, { recursive: true, mode: 0o750 });
  }

  private resolveSafePath(filename: string): string | null {
    if (!/^[a-z0-9][a-z0-9._-]{0,95}\.(json|md)$/.test(filename)) return null;
    const resolved = path.resolve(this.baseDir, filename);
    if (!resolved.startsWith(this.baseDir + path.sep)) return null;
    return resolved;
  }

  private readRecords(): StoredPrivateDraftRecord[] {
    try {
      if (!fs.existsSync(this.indexPath)) return [];
      const parsed = JSON.parse(fs.readFileSync(this.indexPath, 'utf-8')) as {
        records?: StoredPrivateDraftRecord[];
      };
      return Array.isArray(parsed.records) ? parsed.records : [];
    } catch {
      return [];
    }
  }

  private writeRecords(records: StoredPrivateDraftRecord[]): void {
    this.ensureDir();
    const payload = {
      schemaVersion: 't42-private-despacho-index-v1',
      updatedAt: new Date().toISOString(),
      records: records.slice(0, 200),
    };
    fs.writeFileSync(this.indexPath, JSON.stringify(payload, null, 2), {
      encoding: 'utf-8',
      mode: 0o640,
    });
  }

  public saveDraft(params: {
    meta: Omit<PrivateDespachoDraftMeta, 'visibility' | 'privateJsonUrl' | 'privateMdUrl'>;
    tree: Record<string, unknown>;
    markdown: string;
    ownerDraftToken?: string;
  }): { meta: PrivateDespachoDraftMeta; draftToken: string } {
    if (!SAFE_SLUG_RE.test(params.meta.slug)) {
      throw new Error('Invalid draft slug.');
    }
    this.ensureDir();

    const jsonPath = this.resolveSafePath(`${params.meta.slug}.json`);
    const mdPath = this.resolveSafePath(`${params.meta.slug}.md`);
    if (!jsonPath || !mdPath) {
      throw new Error('Invalid draft path.');
    }

    const draftToken =
      (params.ownerDraftToken && params.ownerDraftToken.trim().length >= 24
        ? params.ownerDraftToken.trim()
        : crypto.randomBytes(24).toString('hex'));

    const fullMeta: PrivateDespachoDraftMeta = {
      ...params.meta,
      visibility: 'private_draft',
      privateJsonUrl: `/api/despacho/borradores/${params.meta.slug}.json`,
      privateMdUrl: `/api/despacho/borradores/${params.meta.slug}.md`,
    };

    fs.writeFileSync(jsonPath, JSON.stringify(params.tree, null, 2), {
      encoding: 'utf-8',
      mode: 0o640,
    });
    fs.writeFileSync(mdPath, params.markdown, {
      encoding: 'utf-8',
      mode: 0o640,
    });

    const record: StoredPrivateDraftRecord = {
      meta: fullMeta,
      tokenHash: hashDraftToken(draftToken),
    };
    const existing = this.readRecords().filter((r) => r.meta.slug !== fullMeta.slug);
    this.writeRecords([record, ...existing]);

    return { meta: fullMeta, draftToken };
  }

  public listDraftsForToken(draftToken: string): PrivateDespachoDraftMeta[] {
    const trimmed = draftToken.trim();
    if (!trimmed) return [];
    const candidateHash = hashDraftToken(trimmed);
    return this.readRecords()
      .filter((r) => timingSafeHexEqual(r.tokenHash, candidateHash))
      .map((r) => r.meta);
  }

  public readAuthorizedDraftFile(params: {
    slug: string;
    ext: 'json' | 'md';
    draftToken: string;
  }): { ok: true; content: string; meta: PrivateDespachoDraftMeta } | { ok: false; status: 401 | 404 } {
    if (!SAFE_SLUG_RE.test(params.slug)) {
      return { ok: false, status: 404 };
    }
    const trimmed = params.draftToken.trim();
    if (!trimmed) {
      return { ok: false, status: 401 };
    }
    const records = this.readRecords();
    const record = records.find((r) => r.meta.slug === params.slug);
    if (!record) {
      return { ok: false, status: 404 };
    }
    if (!timingSafeHexEqual(record.tokenHash, hashDraftToken(trimmed))) {
      return { ok: false, status: 401 };
    }
    const filePath = this.resolveSafePath(`${params.slug}.${params.ext}`);
    if (!filePath || !fs.existsSync(filePath)) {
      return { ok: false, status: 404 };
    }
    return {
      ok: true,
      content: fs.readFileSync(filePath, 'utf-8'),
      meta: record.meta,
    };
  }
}
