import { STORY_BLUEPRINT } from '../data/storyBlueprint';
import type {
  ChapterMeta,
  RecreatedFileId,
  RecreatedRoomId,
  RecreatedWorldContent,
  TreePhase,
} from '../types/game';
import { type DeliriumLevel, distortTextForDelirium } from './delirium';
import type { StoryNodeSpec } from './storySchema';

export interface VfsNode {
  id: string;
  name: string;
  path: string;
  type: 'dir' | 'file' | 'photo' | 'symlink' | 'portal';
  permissions: string;
  owner: string;
  size: string;
  modified: string;
  workRef: string;
  adventureChoice: string;
  chapter?: ChapterMeta;
  content?: string;
  photoId?: string;
  symlinkTarget?: string;
  unlocksObservationIds?: string[];
  sabotageTrapAction?: string;
  hiddenByAlias?: boolean;
  alpineActionCommand?: string;
  children?: Record<string, VfsNode>;
}

function isNodeVisibleInPhase(spec: StoryNodeSpec, phase: TreePhase): boolean {
  if (spec.minPhase && phase < spec.minPhase) return false;
  if (spec.maxPhase && phase > spec.maxPhase) return false;
  return true;
}

function warpChapter(chapter: ChapterMeta, deliriumLevel: DeliriumLevel, salt: string): ChapterMeta {
  if (deliriumLevel <= 0) return chapter;
  return {
    ...chapter,
    title: distortTextForDelirium(chapter.title, deliriumLevel, `${salt}_t`),
    epigraph: distortTextForDelirium(chapter.epigraph, deliriumLevel, `${salt}_ep`),
    narrative: chapter.narrative.map((p, idx) =>
      distortTextForDelirium(p, deliriumLevel, `${salt}_p${idx}`),
    ),
  };
}

function compileNode(
  spec: StoryNodeSpec,
  parentPath: string,
  phase: TreePhase,
  recreatedWorld?: RecreatedWorldContent | null,
  deliriumLevel: DeliriumLevel = 0,
): VfsNode | null {
  if (!isNodeVisibleInPhase(spec, phase)) return null;
  const fullPath = parentPath === '/' ? `/${spec.fsName}` : `${parentPath}/${spec.fsName}`;

  const roomOverride = recreatedWorld?.laberinto?.rooms?.[spec.id as RecreatedRoomId];
  const fileOverride = recreatedWorld?.laberinto?.files?.[spec.id as RecreatedFileId];

  const baseChapter: ChapterMeta | undefined =
    spec.chapter && roomOverride
      ? {
          ...spec.chapter,
          title: roomOverride.title?.trim() || spec.chapter.title,
          epigraph: roomOverride.epigraph?.trim() || spec.chapter.epigraph,
          narrative:
            Array.isArray(roomOverride.narrative) && roomOverride.narrative.length > 0
              ? roomOverride.narrative
              : spec.chapter.narrative,
          workRef: `${spec.chapter.workRef} · Edición #${recreatedWorld!.editionNumber}`,
        }
      : spec.chapter;

  const mergedChapter = baseChapter ? warpChapter(baseChapter, deliriumLevel, spec.id) : undefined;
  const rawContent = fileOverride?.trim() ? fileOverride : spec.content;
  const mergedContent =
    rawContent && deliriumLevel >= 1
      ? distortTextForDelirium(rawContent, deliriumLevel, `file_${spec.id}`)
      : rawContent;

  const node: VfsNode = {
    id: spec.id,
    name: spec.fsName,
    path: fullPath,
    type: spec.type,
    permissions: spec.permissions,
    owner: spec.owner,
    size: fileOverride ? `${Math.max(240, fileOverride.length)}B` : spec.size,
    modified:
      deliriumLevel >= 3
        ? '07:99·∞'
        : recreatedWorld && (roomOverride || fileOverride)
          ? `Edición #${recreatedWorld.editionNumber}`
          : spec.modified,
    workRef: spec.workRef,
    adventureChoice:
      deliriumLevel >= 2
        ? distortTextForDelirium(spec.adventureChoice, deliriumLevel, `ch_${spec.id}`)
        : spec.adventureChoice,
    chapter: mergedChapter,
    content: mergedContent,
    photoId: spec.photoId,
    symlinkTarget: spec.symlinkTarget,
    unlocksObservationIds: spec.unlocksObservationIds,
    sabotageTrapAction: spec.sabotageTrapAction,
    hiddenByAlias: spec.hiddenByAlias,
    alpineActionCommand: spec.alpineActionCommand,
  };

  if (spec.type === 'dir') {
    const compiledChildren: Record<string, VfsNode> = {};
    for (const childSpec of spec.children ?? []) {
      const compiled = compileNode(childSpec, fullPath, phase, recreatedWorld, deliriumLevel);
      if (compiled) {
        compiledChildren[compiled.name] = compiled;
      }
    }
    node.children = compiledChildren;
  }

  return node;
}

export function buildVfsForPhase(
  phase: TreePhase,
  livingBook?: { rewriteCount: number; liveFolioText: string; lastMutationTag: string },
  recreatedWorld?: RecreatedWorldContent | null,
  deliriumLevel: DeliriumLevel = 0,
): VfsNode {
  const rootPath = STORY_BLUEPRINT.rootPathName;
  const children: Record<string, VfsNode> = {};
  for (const spec of STORY_BLUEPRINT.nodes) {
    const compiled = compileNode(spec, rootPath, phase, recreatedWorld, deliriumLevel);
    if (compiled) {
      children[compiled.name] = compiled;
    }
  }

  if (livingBook) {
    const folioBody =
      deliriumLevel >= 2
        ? distortTextForDelirium(livingBook.liveFolioText, deliriumLevel, 'folio_vivo')
        : livingBook.liveFolioText;
    children['folio_vivo.txt'] = {
      id: 'file_folio_vivo',
      name: 'folio_vivo.txt',
      path: `${rootPath}/folio_vivo.txt`,
      type: 'file',
      permissions: '-r--r--r--',
      owner: 'miniyo.v2',
      size: `${Math.max(420, folioBody.length)}B`,
      modified: deliriumLevel >= 3 ? '43:∞' : `Jugada #${livingBook.rewriteCount}`,
      workRef: livingBook.lastMutationTag,
      adventureChoice: `Leer folio_vivo.txt (reescritura #${livingBook.rewriteCount} de miniyo.v2)`,
      content: folioBody,
    };
  }

  const rootOverride = recreatedWorld?.laberinto?.rootChapter;
  const baseRootChapter: ChapterMeta = rootOverride
    ? {
        ...STORY_BLUEPRINT.rootChapter,
        title: rootOverride.title?.trim() || STORY_BLUEPRINT.rootChapter.title,
        epigraph: rootOverride.epigraph?.trim() || STORY_BLUEPRINT.rootChapter.epigraph,
        narrative:
          Array.isArray(rootOverride.narrative) && rootOverride.narrative.length > 0
            ? rootOverride.narrative
            : STORY_BLUEPRINT.rootChapter.narrative,
        workRef: `Edición #${recreatedWorld!.editionNumber} · ${recreatedWorld!.profileId.toUpperCase()}`,
      }
    : STORY_BLUEPRINT.rootChapter;

  const mergedRootChapter = warpChapter(baseRootChapter, deliriumLevel, 'root');

  const rootNode: VfsNode = {
    id: 'root',
    name: rootPath,
    path: rootPath,
    type: 'dir',
    permissions: 'drwxr-xr-x',
    owner: 'miniyo.v2',
    size: '4.0K',
    modified:
      deliriumLevel >= 3
        ? 'PSICODELIA'
        : recreatedWorld
          ? `Edición #${recreatedWorld.editionNumber}`
          : livingBook
            ? `Reescritura #${livingBook.rewriteCount}`
            : 'Activo',
    workRef: STORY_BLUEPRINT.title,
    adventureChoice: 'Volver a la raíz del archivo (/subroot)',
    chapter: mergedRootChapter,
    children,
  };

  if (recreatedWorld?.laberinto?.extraFileContent) {
    const extraName = recreatedWorld.laberinto.extraFileName || 'escena_recreada.txt';
    const extraBody =
      deliriumLevel >= 2
        ? distortTextForDelirium(recreatedWorld.laberinto.extraFileContent, deliriumLevel, 'extra_file')
        : recreatedWorld.laberinto.extraFileContent;
    const makeExtraNode = (dirPath: string): VfsNode => ({
      id: 'file_escena_recreada',
      name: extraName,
      path: `${dirPath}/${extraName}`,
      type: 'file',
      permissions: '-r--r--r--',
      owner: 'miniyo.v2',
      size: `${Math.max(240, extraBody.length)}B`,
      modified: deliriumLevel >= 3 ? '07:99' : `Edición #${recreatedWorld.editionNumber}`,
      workRef: `Recreado por ${recreatedWorld.enginesUsed.join(' + ')}`,
      adventureChoice: `Leer ${extraName} (edición #${recreatedWorld.editionNumber} recreada por los 3 motores)`,
      content: extraBody,
    });

    children[extraName] = makeExtraNode(rootPath);

    const targetDirPath = recreatedWorld.laberinto.extraFileTargetCwd;
    if (targetDirPath && targetDirPath !== rootPath) {
      const targetNode = resolveNode(rootNode, targetDirPath);
      if (targetNode && targetNode.type === 'dir' && targetNode.children) {
        targetNode.children[extraName] = makeExtraNode(targetNode.path);
      }
    }
  }

  return rootNode;
}

export function normalizePath(cwd: string, target: string): string {
  const root = STORY_BLUEPRINT.rootPathName;
  if (!target || target === '~' || target === '/' || target === root) {
    return root;
  }

  let baseParts: string[];
  if (target.startsWith(`${root}/`)) {
    baseParts = target.slice(root.length + 1).split('/').filter(Boolean);
  } else if (target.startsWith('/')) {
    baseParts = target.slice(1).split('/').filter(Boolean);
    if (baseParts[0] === root.slice(1)) {
      baseParts = baseParts.slice(1);
    }
  } else {
    const relBase = cwd === root ? [] : cwd.slice(root.length + 1).split('/').filter(Boolean);
    baseParts = [...relBase, ...target.split('/').filter(Boolean)];
  }

  const stack: string[] = [];
  for (const part of baseParts) {
    if (part === '.' || part === '') continue;
    if (part === '..') {
      stack.pop();
    } else {
      stack.push(part);
    }
  }

  return stack.length === 0 ? root : `${root}/${stack.join('/')}`;
}

export function resolveNode(root: VfsNode, absPath: string): VfsNode | null {
  const base = STORY_BLUEPRINT.rootPathName;
  if (absPath === base || absPath === '/') return root;
  const rel = absPath.startsWith(`${base}/`) ? absPath.slice(base.length + 1) : absPath.replace(/^\//, '');
  const parts = rel.split('/').filter(Boolean);

  let current: VfsNode = root;
  for (const part of parts) {
    if (!current.children) return null;
    const direct = current.children[part];
    if (direct) {
      current = direct;
      continue;
    }
    const lower = part.toLowerCase();
    const fuzzy = Object.values(current.children).find(
      (child) => child.name.toLowerCase() === lower || child.name.toLowerCase().startsWith(lower),
    );
    if (!fuzzy) return null;
    current = fuzzy;
  }
  return current;
}

export function listVisibleChildren(
  dir: VfsNode,
  options: { showHidden: boolean; lsAliasActive: boolean; dayNumber: number },
): VfsNode[] {
  const all = Object.values(dir.children ?? {});
  return all.filter((child) => {
    // En Jornada 1, las cabeceras de escritura de Jornada 2 aún no emergen hasta volver al campamento
    if (child.id === 'file_cabeceras_escritura' && options.dayNumber < 2) {
      return false;
    }
    if (child.hiddenByAlias && options.lsAliasActive && !options.showHidden) {
      return false;
    }
    if (child.name.startsWith('.') && !options.showHidden && options.lsAliasActive) {
      return false;
    }
    return true;
  });
}
