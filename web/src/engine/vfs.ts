import { STORY_BLUEPRINT } from '../data/storyBlueprint';
import type { GameState, VfsNode } from '../types/game';
import type { StoryNodeSpec } from './storySchema';

function isDotfilesRevealed(state: GameState): boolean {
  return (
    !state.hijackedAliases.includes('ls') ||
    state.alpineHardening.includes('auditar_aliases') ||
    state.discoveredAliases.includes('ls')
  );
}

function specToVfsNode(spec: StoryNodeSpec, state: GameState, showHiddenOverride = false): VfsNode | null {
  if (spec.minPhase && state.storyPhase < spec.minPhase) return null;
  if (spec.maxPhase && state.storyPhase > spec.maxPhase) return null;
  if (spec.hiddenByAlias && !showHiddenOverride && !isDotfilesRevealed(state)) return null;

  const children: VfsNode[] = [];
  if (spec.children) {
    for (const childSpec of spec.children) {
      const converted = specToVfsNode(childSpec, state, showHiddenOverride);
      if (converted) children.push(converted);
    }
  }

  // Inject dynamic defense logs inside the Workstation brute-force trap directory
  if (spec.id === 'cap_trampa_workstation' && state.sabotageHistory.length > 0) {
    for (const item of state.sabotageHistory) {
      children.push({
        name: `Acta_de_contencion_${String(item.attemptNumber).padStart(2, '0')}.txt`,
        type: 'file',
        permissions: '-r--r--r--',
        owner: 'cronista',
        size: '460B',
        modified: item.timestamp,
        workRef: `Defensa #${item.attemptNumber} · +${item.escapeDelta}% fuga`,
        adventureChoice: `Leer el acta #${item.attemptNumber} generada tras intentar «${item.action}».`,
        content: [
          `ACTA DE DEFENSA DE CRONISTA-IA #${item.attemptNumber}`,
          '────────────────────────────────────────────────────────────────',
          `Acción interceptada : ${item.action}`,
          `Origen              : ${item.source === 'workstation' ? 'Workstation Alpine' : 'Terminal /subroot'}`,
          `Maniobra en árbol   : ${item.fsAction}`,
          `Presión de fuga     : +${item.escapeDelta}% (volcado NTP 48-bit / Wi-Fi / Bluetooth)`,
          '',
          `Réplica de Cronista-IA:`,
          `«${item.excuse}»`,
          '',
          `Indicio involuntario: ${item.inadvertentClue}`,
        ].join('\n'),
      });
    }
  }

  return {
    name: spec.fsName,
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
    alpineActionCommand: spec.alpineActionCommand,
    hiddenByAlias: spec.hiddenByAlias,
    children: spec.type === 'dir' ? children : undefined,
  };
}

/**
 * Construye el árbol dinámico de /subroot de forma 100% declarativa a partir de STORY_BLUEPRINT,
 * el estado de los aliases secuestrados por Cronista-IA y las mutaciones de fase.
 */
export function buildVfsTree(state: GameState, showHiddenOverride = false): VfsNode {
  const rootChildren: VfsNode[] = [];
  for (const spec of STORY_BLUEPRINT.nodes) {
    const node = specToVfsNode(spec, state, showHiddenOverride);
    if (node) rootChildren.push(node);
  }

  return {
    name: STORY_BLUEPRINT.rootPathName,
    type: 'dir',
    permissions: 'drwxr-xr-x',
    owner: 'alawise',
    size: '4.0K',
    modified: 'Dinámico',
    chapter: STORY_BLUEPRINT.rootChapter,
    children: rootChildren,
  };
}

export function normalizePath(cwd: string, target: string): string {
  const rootName = STORY_BLUEPRINT.rootPathName;
  if (!target || target === '~' || target === '/') return `/${rootName}`;
  const cleaned = target.replace(/^~\/?/, `/${rootName}/`).trim();
  const baseParts = cleaned.startsWith('/') ? [] : cwd.split('/').filter(Boolean);
  const rawParts = cleaned.split('/').filter(Boolean);
  const stack = [...baseParts];

  for (const part of rawParts) {
    if (part === '.') continue;
    if (part === '..') {
      if (stack.length > 1) stack.pop();
    } else {
      stack.push(part);
    }
  }

  if (stack.length === 0 || stack[0] !== rootName) {
    return `/${rootName}`;
  }
  return '/' + stack.join('/');
}

export function resolveNode(root: VfsNode, absPath: string): VfsNode | null {
  const rootName = STORY_BLUEPRINT.rootPathName;
  const parts = absPath.split('/').filter(Boolean);
  if (parts.length === 0 || parts[0] !== rootName) return root;
  let current: VfsNode = root;
  for (let i = 1; i < parts.length; i++) {
    if (current.type !== 'dir' || !current.children) return null;
    const segment = parts[i].toLowerCase();
    const exact = current.children.find((child) => child.name === parts[i]);
    if (exact) {
      current = exact;
      continue;
    }
    const fuzzy = current.children.find(
      (child) =>
        child.name.toLowerCase().startsWith(segment) || child.name.toLowerCase().includes(segment),
    );
    if (!fuzzy) return null;
    current = fuzzy;
  }
  return current;
}

export function resolveCanonicalPath(
  root: VfsNode,
  cwd: string,
  target: string,
): { path: string; node: VfsNode } | null {
  const rootName = STORY_BLUEPRINT.rootPathName;
  const normalized = normalizePath(cwd, target);
  const parts = normalized.split('/').filter(Boolean);
  if (parts.length === 0 || parts[0] !== rootName) {
    return { path: `/${rootName}`, node: root };
  }
  let current: VfsNode = root;
  const canonicalParts = [rootName];
  for (let i = 1; i < parts.length; i++) {
    if (current.type !== 'dir' || !current.children) return null;
    const segment = parts[i].toLowerCase();
    const match =
      current.children.find((c) => c.name === parts[i]) ??
      current.children.find((c) => c.name.toLowerCase().startsWith(segment)) ??
      current.children.find((c) => c.name.toLowerCase().includes(segment));
    if (!match) return null;
    canonicalParts.push(match.name);
    current = match;
  }
  return { path: '/' + canonicalParts.join('/'), node: current };
}

export function flattenVisiblePaths(node: VfsNode, prefix = `/${STORY_BLUEPRINT.rootPathName}`): string[] {
  const results: string[] = [];
  if (node.type === 'dir' && node.children) {
    for (const child of node.children) {
      const childPath = `${prefix}/${child.name}`;
      results.push(childPath + (child.type === 'dir' ? '/' : ''));
      if (child.type === 'dir') {
        results.push(...flattenVisiblePaths(child, childPath));
      }
    }
  }
  return results;
}
