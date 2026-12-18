import { STORY_BLUEPRINT } from '../data/storyBlueprint';
import type { ChapterMeta, TreePhase } from '../types/game';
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

function compileNode(spec: StoryNodeSpec, parentPath: string, phase: TreePhase): VfsNode | null {
  if (!isNodeVisibleInPhase(spec, phase)) return null;
  const fullPath = parentPath === '/' ? `/${spec.fsName}` : `${parentPath}/${spec.fsName}`;
  const node: VfsNode = {
    id: spec.id,
    name: spec.fsName,
    path: fullPath,
    type: spec.type,
    permissions: spec.permissions,
    owner: spec.owner,
    size: spec.size,
    modified: spec.modified,
    workRef: spec.workRef,
    adventureChoice: spec.adventureChoice,
    chapter: spec.chapter,
    content: spec.content,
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
      const compiled = compileNode(childSpec, fullPath, phase);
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
): VfsNode {
  const rootPath = STORY_BLUEPRINT.rootPathName;
  const children: Record<string, VfsNode> = {};
  for (const spec of STORY_BLUEPRINT.nodes) {
    const compiled = compileNode(spec, rootPath, phase);
    if (compiled) {
      children[compiled.name] = compiled;
    }
  }

  if (livingBook) {
    children['folio_vivo.txt'] = {
      id: 'file_folio_vivo',
      name: 'folio_vivo.txt',
      path: `${rootPath}/folio_vivo.txt`,
      type: 'file',
      permissions: '-r--r--r--',
      owner: 'miniyo.v2',
      size: `${Math.max(420, livingBook.liveFolioText.length)}B`,
      modified: `Jugada #${livingBook.rewriteCount}`,
      workRef: livingBook.lastMutationTag,
      adventureChoice: `Leer folio_vivo.txt (reescritura #${livingBook.rewriteCount} de miniyo.v2)`,
      content: livingBook.liveFolioText,
    };
  }

  return {
    id: 'root',
    name: rootPath,
    path: rootPath,
    type: 'dir',
    permissions: 'drwxr-xr-x',
    owner: 'miniyo.v2',
    size: '4.0K',
    modified: livingBook ? `Reescritura #${livingBook.rewriteCount}` : 'Activo',
    workRef: STORY_BLUEPRINT.title,
    adventureChoice: 'Volver a la raíz del archivo (/subroot)',
    chapter: STORY_BLUEPRINT.rootChapter,
    children,
  };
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
