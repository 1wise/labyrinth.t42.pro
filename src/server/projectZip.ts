import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const EXCLUDED_DIR_NAMES = new Set([
  'node_modules',
  '.git',
  '.aistudio',
  '.vscode',
  '.idea',
  'coverage',
  'build',
  'tmp',
  '.cache',
]);

const EXCLUDED_REL_PREFIXES = [
  'public/assets/aistudio',
  'dist/assets/aistudio',
  'deploy/ovh-baremetal/ssh-keys',
];

const EXCLUDED_FILE_NAMES = new Set([
  '.DS_Store',
  'Thumbs.db',
  'config.local.json',
  'catalog.local.json',
  'catalog.json',
  'server.js',
]);

function isExcludedFile(fileName: string): boolean {
  if (EXCLUDED_FILE_NAMES.has(fileName)) return true;
  if (fileName === '.env') return true;
  if (fileName.startsWith('.env.') && fileName !== '.env.example') return true;
  if (fileName.endsWith('.log') || fileName.endsWith('.zip') || fileName.endsWith('.tar.gz')) return true;
  return false;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
  return { dosTime, dosDate };
}

interface CollectedFile {
  zipPath: string;
  absPath: string;
  mtime: Date;
  executable: boolean;
}

export type ProjectZipScope = 'web' | 'full';

function collectWorkspaceFiles(
  rootDir: string,
  archivePrefix: string,
  scope: ProjectZipScope,
): CollectedFile[] {
  const canonicalRoot = fs.realpathSync(rootDir);
  const files: CollectedFile[] = [];
  const excludedPrefixes =
    scope === 'web' ? [...EXCLUDED_REL_PREFIXES, 'deploy'] : EXCLUDED_REL_PREFIXES;

  const walk = (currentDir: string, relDir: string) => {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      const absPath = path.resolve(currentDir, entry.name);
      // Enforce strict root boundary confinement
      if (!absPath.startsWith(canonicalRoot + path.sep)) {
        continue;
      }

      let stat: fs.Stats;
      try {
        stat = fs.lstatSync(absPath);
      } catch {
        continue;
      }

      // Skip all symlinks to prevent escaping the workspace root
      if (stat.isSymbolicLink()) {
        continue;
      }

      const relPath = relDir ? `${relDir}/${entry.name}` : entry.name;

      if (stat.isDirectory()) {
        if (EXCLUDED_DIR_NAMES.has(entry.name)) continue;
        if (excludedPrefixes.some((prefix) => relPath === prefix || relPath.startsWith(`${prefix}/`))) {
          continue;
        }
        walk(absPath, relPath);
        continue;
      }

      if (stat.isFile()) {
        if (isExcludedFile(entry.name)) continue;
        const isShellScript = entry.name.endsWith('.sh');
        files.push({
          zipPath: archivePrefix ? `${archivePrefix}/${relPath}` : relPath,
          absPath,
          mtime: stat.mtime,
          executable: isShellScript || (stat.mode & 0o111) !== 0,
        });
      }
    }
  };

  walk(canonicalRoot, '');
  return files;
}

export interface ProjectZipResult {
  buffer: Buffer;
  fileCount: number;
  includesDist: boolean;
  scope: ProjectZipScope;
  archivePrefix: string;
}

export function buildCleanProjectZip(
  rootDir: string,
  options: { scope?: ProjectZipScope; archivePrefix?: string } = {},
): ProjectZipResult {
  const scope: ProjectZipScope = options.scope === 'web' ? 'web' : 'full';
  const archivePrefix = options.archivePrefix ?? (scope === 'web' ? 'web' : 'labyrinth.t42.pro');
  const collected = collectWorkspaceFiles(rootDir, archivePrefix, scope);
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;
  let includesDist = false;

  const distPrefix = archivePrefix ? `${archivePrefix}/dist/` : 'dist/';

  for (const item of collected) {
    if (item.zipPath.startsWith(distPrefix)) {
      includesDist = true;
    }

    const rawData = fs.readFileSync(item.absPath);
    const checksum = crc32(rawData);
    const deflated = zlib.deflateRawSync(rawData, { level: 6 });

    const useDeflate = deflated.length < rawData.length;
    const payload = useDeflate ? deflated : rawData;
    const method = useDeflate ? 8 : 0;

    const nameBuf = Buffer.from(item.zipPath, 'utf8');
    const { dosTime, dosDate } = toDosDateTime(item.mtime);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // Local file header signature
    localHeader.writeUInt16LE(20, 4); // Version needed (2.0)
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(rawData.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // Extra field length

    localChunks.push(localHeader, nameBuf, payload);

    const unixMode = item.executable ? 0o100755 : 0o100644;
    const externalAttrs = (unixMode << 16) >>> 0;

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // Central directory signature
    centralHeader.writeUInt16LE(0x0314, 4); // Version made by: Unix (3) + ZIP 2.0 (20)
    centralHeader.writeUInt16LE(20, 6); // Version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 filename flag
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(rawData.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // Extra length
    centralHeader.writeUInt16LE(0, 32); // Comment length
    centralHeader.writeUInt16LE(0, 34); // Disk number start
    centralHeader.writeUInt16LE(0, 36); // Internal file attributes
    centralHeader.writeUInt32LE(externalAttrs, 38); // External file attributes (Unix mode)
    centralHeader.writeUInt32LE(offset, 42); // Relative offset of local header

    centralChunks.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDirBuf = Buffer.concat(centralChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // End of central directory signature
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(collected.length, 8);
  eocd.writeUInt16LE(collected.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return {
    buffer: Buffer.concat([...localChunks, centralDirBuf, eocd]),
    fileCount: collected.length,
    includesDist,
    scope,
    archivePrefix,
  };
}
