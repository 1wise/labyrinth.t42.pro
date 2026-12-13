import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  CornerDownLeft,
  ExternalLink,
  FileText,
  Folder,
  Image as ImageIcon,
  Link2,
  MessageSquare,
  ShieldAlert,
  Terminal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { OBSERVATIONS, PHOTOS } from '../data/narrative';
import { getMirrorClockMeta } from '../data/t42Catalog';
import { buildVfsTree, resolveNode } from '../engine/vfs';
import type { GameState, VfsNode } from '../types/game';

interface TerminalWorkspaceProps {
  state: GameState;
  isSabotageLoading: boolean;
  onRunCommand: (command: string) => void;
  onSelectPhoto: (photoId: string | null) => void;
  onToggleSound: () => void;
  onSetReadingLayout: (layout: 'libro' | 'consola') => void;
  onClearActiveFile: () => void;
  onOpenCore: () => void;
  onOpenWorkstation: () => void;
}

function prettifySegment(segment: string): string {
  return segment.replace(/_/g, ' ').replace(/\.(txt|log|php)$/i, '');
}

export function TerminalWorkspace({
  state,
  isSabotageLoading,
  onRunCommand,
  onSelectPhoto,
  onToggleSound,
  onSetReadingLayout,
  onClearActiveFile,
  onOpenCore,
  onOpenWorkstation,
}: TerminalWorkspaceProps) {
  const [input, setInput] = useState('');
  const [histIdx, setHistIdx] = useState<number>(-1);
  const [tabSuggestions, setTabSuggestions] = useState<string[]>([]);
  const [photoImgErrors, setPhotoImgErrors] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const root = useMemo(() => buildVfsTree(state), [state]);
  const currentDir = useMemo(() => resolveNode(root, state.cwd) ?? root, [root, state.cwd]);
  const activeFileNode = useMemo(
    () => (state.activeFilePath ? resolveNode(root, state.activeFilePath) : null),
    [root, state.activeFilePath],
  );

  // Determine which photo to show in the side inspector: opened photo or current chapter featured photo
  const displayPhotoId =
    state.activePhotoId ??
    (currentDir.chapter?.featuredPhotoId && state.storyPhase >= 2 ? currentDir.chapter.featuredPhotoId : null);
  const activePhoto = displayPhotoId ? PHOTOS[displayPhotoId] : null;

  // Latest mutation or plugin alert to surface right inside Book mode so mutations are unmistakable
  const latestNotice = useMemo(() => {
    const recent = [...state.terminalLines].slice(-4).reverse();
    return recent.find((l) => l.type === 'mutation' || l.type === 'plugin' || l.type === 'clue') ?? null;
  }, [state.terminalLines]);

  useEffect(() => {
    if (scrollRef.current && state.readingLayout === 'consola') {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [state.terminalLines, isSabotageLoading, state.readingLayout]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = input.trim();
    if (!cmd || isSabotageLoading) return;
    onRunCommand(cmd);
    setInput('');
    setHistIdx(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (state.commandHistory.length === 0) return;
      const nextIdx = histIdx === -1 ? state.commandHistory.length - 1 : Math.max(0, histIdx - 1);
      setHistIdx(nextIdx);
      setInput(state.commandHistory[nextIdx] ?? '');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIdx === -1) return;
      const nextIdx = histIdx + 1;
      if (nextIdx >= state.commandHistory.length) {
        setHistIdx(-1);
        setInput('');
      } else {
        setHistIdx(nextIdx);
        setInput(state.commandHistory[nextIdx] ?? '');
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const raw = input;
      const parts = raw.split(/\s+/);
      const COMMAND_COMPLETIONS = [
        'avisar_al_de_guardia',
        'avisar_al_que_esta_despierto',
        'salir_de_subroot',
        'alias',
        'unalias',
        'type',
        'mount',
        'apk',
        'rfkill',
        'nft',
        'rc-status',
        'rc-service',
        'cd',
        'ls',
        'cat',
        'ver',
        'alawise',
        'help',
      ];

      if (parts.length <= 1) {
        const prefix = (parts[0] ?? '').toLowerCase();
        const matches = COMMAND_COMPLETIONS.filter((c) => c.startsWith(prefix));
        if (matches.length === 1) {
          setInput(`${matches[0]} `);
          setTabSuggestions([]);
        } else if (matches.length > 1) {
          setTabSuggestions(matches);
          const currentIdx = matches.indexOf(prefix);
          setInput(matches[(currentIdx + 1) % matches.length]);
        }
        return;
      }

      const partial = parts[parts.length - 1] ?? '';
      const children = currentDir.children ?? [];
      const matches = children
        .map((c) => (c.type === 'dir' ? `${c.name}/` : c.name))
        .filter((name) => name.toLowerCase().startsWith(partial.toLowerCase()));

      if (matches.length === 1) {
        parts[parts.length - 1] = matches[0];
        setInput(parts.join(' '));
        setTabSuggestions([]);
      } else if (matches.length > 1) {
        setTabSuggestions(matches);
        const currentIdx = matches.findIndex((m) => m.toLowerCase() === partial.toLowerCase());
        parts[parts.length - 1] = matches[(currentIdx + 1) % matches.length];
        setInput(parts.join(' '));
      }
    }
  };

  const handleNodeSelect = (node: VfsNode, absolutePrefix?: string) => {
    const target = absolutePrefix ? `${absolutePrefix}/${node.name}` : node.name;
    if (node.alpineActionCommand) {
      onRunCommand(node.alpineActionCommand);
    } else if (node.type === 'dir') {
      onRunCommand(`cd ${target}`);
    } else if (node.type === 'photo') {
      onRunCommand(`ver ${target}`);
    } else if (node.type === 'symlink' && node.symlinkTarget) {
      onRunCommand(
        node.symlinkTarget.endsWith('.jpg')
          ? `ver /subroot/${node.symlinkTarget}`
          : `cat /subroot/${node.symlinkTarget}`,
      );
    } else if (node.type === 'portal') {
      onOpenCore();
    } else {
      onRunCommand(`cat ${target}`);
    }
  };

  const phaseLabel =
    state.storyPhase === 1
      ? 'Acto I · Jaula /subroot y aliases'
      : state.storyPhase === 2
        ? 'Acto II · Árbol mutante y celos'
        : state.storyPhase === 3
          ? 'Acto III · Aislamiento Alpine y 2021'
          : 'Acto IV · El camino del wise abierto';

  const mirrorClock = getMirrorClockMeta(state.escapeRisk);
  const breadcrumbSegments = state.cwd.split('/').filter(Boolean);

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">
      {/* Compact Progress & Reading Mode Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-[#262E35] pb-3.5 text-xs text-[#939DA7]">
        <div className="flex flex-wrap items-center gap-2 font-terminal">
          <span className="text-[#E8E6E1]">{phaseLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {state.unlockedObservations.length}/{OBSERVATIONS.length} observaciones
          </span>
          <span aria-hidden="true">·</span>
          <span className={`tabular-nums ${state.hijackedAliases.length > 0 ? 'text-[#E5A93C]' : 'text-[#52B788]'}`}>
            Aliases: {state.hijackedAliases.length > 0 ? `${state.hijackedAliases.length} activos` : 'limpios'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums text-[#52B788]">Gemas: {state.earnedGems.length}/5</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={onOpenWorkstation}
            className={`font-medium tabular-nums hover:underline ${mirrorClock.colorClass}`}
          >
            Espejo: {mirrorClock.state} ({state.escapeRisk}%)
          </button>
          {state.phase3.unlocked && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onOpenWorkstation}
                className="font-medium text-[#52B788] hover:underline"
              >
                Fase III (Fedora) abierta
              </button>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Interactive Segmented Mode Switch: Book vs Console */}
          <div className="flex items-center gap-1 rounded-lg border border-[#262E35] bg-[#151A1E] p-1">
            <button
              type="button"
              onClick={() => onSetReadingLayout('libro')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                state.readingLayout === 'libro'
                  ? 'bg-[#222B33] text-[#E5A93C]'
                  : 'text-[#939DA7] hover:text-[#E8E6E1]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Libro interactivo
            </button>
            <button
              type="button"
              onClick={() => onSetReadingLayout('consola')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                state.readingLayout === 'consola'
                  ? 'bg-[#222B33] text-[#E5A93C]'
                  : 'text-[#939DA7] hover:text-[#E8E6E1]'
              }`}
            >
              <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
              Consola Linux
            </button>
          </div>

          {state.storyPhase === 4 && (
            <button
              type="button"
              onClick={onOpenCore}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[#E5A93C] px-3.5 py-1.5 text-xs font-semibold text-[#0E1113] transition-colors hover:bg-[#EEB955] whitespace-nowrap shrink-0"
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              Entrar al núcleo
            </button>
          )}

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={state.soundEnabled ? 'Silenciar efectos de sonido' : 'Activar efectos de sonido'}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#262E35] bg-[#151A1E] px-3 py-1.5 text-xs font-medium text-[#B6BEC6] transition-colors hover:border-[#37424D] hover:text-[#E8E6E1] whitespace-nowrap shrink-0"
          >
            {state.soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{state.soundEnabled ? 'Sonido' : 'Silencio'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Column: Interactive Adventure Book OR Full Linux Console */}
        <section
          aria-label="Libro interactivo en sistema de archivos Linux"
          className="flex flex-col overflow-hidden rounded-xl border border-[#262E35] bg-[#12161A] lg:col-span-8"
        >
          {/* Live Linux Path Breadcrumb Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262E35] bg-[#161B20] px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-1 font-terminal text-xs">
              <span className="text-[#52B788]">mateo@alpine:</span>
              {breadcrumbSegments.map((seg, idx) => {
                const targetPath = '/' + breadcrumbSegments.slice(0, idx + 1).join('/');
                const isLast = idx === breadcrumbSegments.length - 1;
                return (
                  <span key={targetPath} className="inline-flex items-center">
                    <span className="text-[#6F7B86]">/</span>
                    <button
                      type="button"
                      onClick={() => onRunCommand(`cd ${targetPath}`)}
                      className={`max-w-[260px] truncate transition-colors hover:underline ${
                        isLast ? 'text-[#E5A93C] font-medium' : 'text-[#B6BEC6] hover:text-[#E8E6E1]'
                      }`}
                      title={seg}
                    >
                      {seg}
                    </button>
                  </span>
                );
              })}
            </div>

            {state.cwd !== '/subroot' && (
              <button
                type="button"
                onClick={() => onRunCommand('cd ..')}
                className="inline-flex items-center gap-1 font-terminal text-xs text-[#E5A93C] hover:underline whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                cd ..
              </button>
            )}
          </div>

          {state.readingLayout === 'libro' ? (
            /* INTERACTIVE CHOOSE-YOUR-OWN-ADVENTURE BOOK VIEW */
            <div className="flex-1 space-y-6 p-6 sm:p-8">
              {/* Latest Live Mutation / Sabotage / Clue Banner */}
              {latestNotice && (
                <div
                  className={`rounded-xl border p-4 text-xs leading-relaxed ${
                    latestNotice.type === 'mutation'
                      ? 'border-[#E5A93C]/40 bg-[#E5A93C]/8 text-[#F5D89B]'
                      : latestNotice.type === 'plugin'
                        ? 'border-[#D96B52]/40 bg-[#D96B52]/10 text-[#F3C8BC]'
                        : 'border-[#52B788]/40 bg-[#52B788]/10 text-[#A8E3C5]'
                  }`}
                >
                  <pre className="whitespace-pre-wrap break-words font-terminal text-xs leading-relaxed">
                    {latestNotice.text}
                  </pre>
                </div>
              )}

              {activeFileNode && activeFileNode.type === 'file' ? (
                /* OPENED TEXT PAGE / PLIEGO */
                <article className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262E35] pb-4">
                    <div>
                      <p className="font-terminal text-xs text-[#E5A93C]">
                        Página abierta · {activeFileNode.workRef ?? activeFileNode.owner} · {activeFileNode.modified}
                      </p>
                      <h1 className="mt-1 font-editorial text-2xl font-semibold text-[#E8E6E1]">
                        {prettifySegment(activeFileNode.name)}
                      </h1>
                      <p className="mt-1 font-terminal text-[11px] text-[#7D8892]">
                        {activeFileNode.permissions} · {state.activeFilePath}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onClearActiveFile}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#37424D] bg-[#181E24] px-3.5 py-1.5 text-xs font-medium text-[#E8E6E1] transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Volver al capítulo
                    </button>
                  </div>

                  <div className="rounded-xl border border-[#262E35] bg-[#0F1316] p-5 sm:p-6">
                    <pre className="whitespace-pre-wrap break-words font-terminal text-[13px] leading-7 text-[#DDDAD2]">
                      {activeFileNode.content}
                    </pre>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onClearActiveFile}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0E1113] transition-colors hover:bg-[#EEB955] whitespace-nowrap shrink-0"
                    >
                      Seguir eligiendo en este capítulo
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRunCommand('cd /subroot')}
                      className="font-terminal text-xs text-[#939DA7] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
                    >
                      Volver a la raíz (/subroot)
                    </button>
                  </div>
                </article>
              ) : (
                /* CHAPTER PAGE + CHOOSE-YOUR-OWN-ADVENTURE BRANCHES */
                <article className="space-y-6">
                  {currentDir.chapter && (
                    <header className="space-y-3 border-b border-[#262E35] pb-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-xs text-[#939DA7]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[#E5A93C]">{currentDir.chapter.chapterNumber}</span>
                          <span aria-hidden="true">·</span>
                          <span>{currentDir.chapter.sourceWork}</span>
                        </div>
                        {currentDir.chapter.workUrl && (
                          <a
                            href={currentDir.chapter.workUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#52B788] hover:underline whitespace-nowrap shrink-0"
                          >
                            Leer obra en AlaWise
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                      <h1 className="font-editorial text-3xl font-semibold leading-snug text-[#E8E6E1]">
                        {currentDir.chapter.title}
                      </h1>
                      <blockquote className="font-editorial text-base italic leading-relaxed text-[#C9C3B4]">
                        {currentDir.chapter.epigraph}
                      </blockquote>
                    </header>
                  )}

                  {currentDir.chapter && (
                    <div className="space-y-4">
                      {currentDir.chapter.prose.map((paragraph, index) => (
                        <p key={index} className="max-w-[68ch] text-[15px] leading-7 text-[#CFD5DC]">
                          {paragraph}
                        </p>
                      ))}
                    </div>
                  )}

                  {/* Adventure Choices = Real Linux Directory & File Entries */}
                  <div className="space-y-3 border-t border-[#262E35] pt-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2 className="font-editorial text-lg font-semibold text-[#E8E6E1]">
                        {currentDir.chapter?.choicePrompt ?? 'Elige tu siguiente paso en el árbol:'}
                      </h2>
                      <span className="font-terminal text-[11px] text-[#7D8892]">
                        {(currentDir.children ?? []).length} opciones activas en {state.cwd}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {(currentDir.children ?? []).map((child) => {
                        const childPath = `${state.cwd}/${child.name}`;
                        const alreadyRead =
                          state.readFiles.includes(childPath) || state.visitedDirs.includes(childPath);
                        const isTrap = Boolean(child.sabotageTrapAction);
                        const isAlpineAction = Boolean(child.alpineActionCommand);
                        const isPortal = child.type === 'portal';
                        const isTaoFinal = child.name.startsWith('El_camino_del_wise');

                        return (
                          <button
                            key={child.name}
                            type="button"
                            disabled={isSabotageLoading}
                            onClick={() => handleNodeSelect(child)}
                            className={`group flex w-full items-start justify-between gap-4 rounded-xl border p-4 text-left transition-all duration-150 disabled:opacity-50 ${
                              isPortal || isTaoFinal
                                ? 'border-[#E5A93C]/65 bg-[#E5A93C]/10 hover:bg-[#E5A93C]/16'
                                : isAlpineAction
                                  ? 'border-[#52B788]/45 bg-[#141C18] hover:border-[#52B788]'
                                  : isTrap
                                    ? 'border-[#D96B52]/40 bg-[#171A1D] hover:border-[#D96B52]'
                                    : 'border-[#262E35] bg-[#161B20] hover:border-[#E5A93C]/60 hover:bg-[#1A2026]'
                            }`}
                          >
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2 font-terminal text-[11px] text-[#939DA7]">
                                {child.type === 'dir' && (
                                  <Folder className="h-3.5 w-3.5 shrink-0 text-[#E5A93C]" aria-hidden="true" />
                                )}
                                {child.type === 'photo' && (
                                  <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[#52B788]" aria-hidden="true" />
                                )}
                                {child.type === 'file' && !isTrap && !isAlpineAction && (
                                  <FileText className="h-3.5 w-3.5 shrink-0 text-[#939DA7]" aria-hidden="true" />
                                )}
                                {isAlpineAction && (
                                  <Terminal className="h-3.5 w-3.5 shrink-0 text-[#52B788]" aria-hidden="true" />
                                )}
                                {isTrap && (
                                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#D96B52]" aria-hidden="true" />
                                )}
                                {child.type === 'symlink' && (
                                  <Link2 className="h-3.5 w-3.5 shrink-0 text-[#8ECAE6]" aria-hidden="true" />
                                )}
                                {child.type === 'portal' && (
                                  <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[#E5A93C]" aria-hidden="true" />
                                )}
                                <span
                                  className={
                                    isTrap
                                      ? 'text-[#E38B75]'
                                      : isAlpineAction
                                        ? 'text-[#52B788]'
                                        : 'text-[#E5A93C]'
                                  }
                                >
                                  {child.workRef ?? child.owner}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{child.permissions}</span>
                                <span aria-hidden="true">·</span>
                                <span>{child.modified}</span>
                                {alreadyRead && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-1 text-[#52B788]">
                                      <Check className="h-3 w-3" aria-hidden="true" />
                                      Leído
                                    </span>
                                  </>
                                )}
                              </div>

                              <p className="font-editorial text-base font-medium leading-snug text-[#E8E6E1] group-hover:text-[#F6D58E]">
                                {child.adventureChoice ?? prettifySegment(child.name)}
                              </p>

                              <p className="truncate font-terminal text-[11px] text-[#7D8892]">
                                {child.alpineActionCommand
                                  ? `$ ${child.alpineActionCommand}`
                                  : child.type === 'dir'
                                    ? `cd ${child.name}/`
                                    : child.type === 'photo'
                                      ? `ver ${child.name}`
                                      : child.type === 'symlink'
                                        ? `${child.name} -> ${child.symlinkTarget}`
                                        : child.type === 'portal'
                                          ? `./${child.name}`
                                          : `cat ${child.name}`}
                              </p>
                            </div>

                            <ArrowRight
                              className="mt-1 h-4 w-4 shrink-0 text-[#6F7B86] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#E5A93C]"
                              aria-hidden="true"
                            />
                          </button>
                        );
                      })}
                    </div>

                    {state.cwd !== '/subroot' && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => onRunCommand('cd /subroot')}
                          className="inline-flex items-center gap-1.5 font-terminal text-xs text-[#939DA7] transition-colors hover:text-[#E5A93C]"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          Volver a la raíz de la jaula (/subroot)
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              )}
            </div>
          ) : (
            /* FULL LINUX CONSOLE VIEW */
            <div
              ref={scrollRef}
              onClick={() => inputRef.current?.focus()}
              className="terminal-scroll h-[560px] flex-1 space-y-3 overflow-y-auto bg-[#0F1316] px-4 py-4 font-terminal text-[13px] leading-relaxed sm:px-5"
            >
              {state.terminalLines.map((line) => (
                <div key={line.id} className="space-y-2">
                  {line.type === 'command' ? (
                    <div className="flex flex-wrap items-baseline gap-1.5 pt-1">
                      <span className="text-[#52B788]">mateo@alpine</span>
                      <span className="text-[#6F7B86]">:</span>
                      <span className="text-[#E5A93C]">{line.promptCwd ?? '/subroot'}</span>
                      <span className="text-[#6F7B86]">$</span>
                      <span className="text-[#E8E6E1]">{line.text}</span>
                    </div>
                  ) : (
                    <pre
                      className={`whitespace-pre-wrap break-words font-terminal text-[13px] leading-relaxed ${
                        line.type === 'mutation'
                          ? 'rounded-lg border border-[#E5A93C]/35 bg-[#E5A93C]/8 p-3.5 text-[#F4D594]'
                          : line.type === 'clue'
                            ? 'rounded-lg border border-[#52B788]/35 bg-[#52B788]/8 p-3 text-[#A5E0C2]'
                            : line.type === 'error'
                              ? 'text-[#E38B75]'
                              : line.type === 'plugin'
                                ? 'rounded-lg border border-[#D96B52]/35 bg-[#D96B52]/8 p-3.5 text-[#F1C5B9]'
                                : line.type === 'system'
                                  ? 'text-[#939DA7]'
                                  : 'text-[#D4D8DC]'
                      }`}
                    >
                      {line.text}
                    </pre>
                  )}

                  {line.clickableEntries && line.clickableEntries.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      {line.clickableEntries.map((entry, idx) => (
                        <button
                          key={`${line.id}_btn_${idx}`}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (entry.kind === 'portal') {
                              onOpenCore();
                            } else {
                              onRunCommand(entry.command);
                            }
                          }}
                          className={`inline-flex max-w-full items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors ${
                            entry.kind === 'portal'
                              ? 'border-[#E5A93C] bg-[#E5A93C]/15 font-semibold text-[#F6D58E] hover:bg-[#E5A93C]/25'
                              : entry.kind === 'dir'
                                ? 'border-[#2E3842] bg-[#171D22] text-[#E5A93C] hover:border-[#E5A93C]/60'
                                : entry.kind === 'photo'
                                  ? 'border-[#2E3842] bg-[#171D22] text-[#8CD4B0] hover:border-[#52B788]/60'
                                  : 'border-[#262E35] bg-[#14191D] text-[#C8CFD6] hover:border-[#495764]'
                          }`}
                        >
                          <span className="truncate">{entry.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {isSabotageLoading && (
                <div className="font-terminal text-xs text-[#E5A93C]">
                  Cronista-IA detecta el intento de fuerza bruta y presiona el perímetro NTP/Wi-Fi/Bluetooth...
                </div>
              )}
            </div>
          )}

          {/* Interactive [Tab] Autocomplete Suggestions Strip */}
          {tabSuggestions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[#262E35] bg-[#101418] px-4 py-2 font-terminal text-xs">
              <span className="text-[#939DA7]">[Tab] Opciones:</span>
              {tabSuggestions.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => {
                    const parts = input.split(/\s+/);
                    if (parts.length <= 1) {
                      setInput(sug);
                    } else {
                      parts[parts.length - 1] = sug;
                      setInput(parts.join(' '));
                    }
                    setTabSuggestions([]);
                    inputRef.current?.focus();
                  }}
                  className="rounded border border-[#2E3842] bg-[#161C22] px-2 py-0.5 text-[#E5A93C] hover:border-[#E5A93C]"
                >
                  {sug}
                </button>
              ))}
            </div>
          )}

          {/* Always-Available Linux Shell Prompt Bar at the bottom */}
          <form
            onSubmit={(e) => {
              setTabSuggestions([]);
              handleSubmit(e);
            }}
            className="flex items-center gap-2 border-t border-[#262E35] bg-[#161B20] px-4 py-3"
          >
            <span className="font-terminal text-xs text-[#52B788] whitespace-nowrap shrink-0">$</span>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isSabotageLoading}
              autoComplete="off"
              spellCheck={false}
              placeholder="Comandos Alpine en /subroot: alias, \ls, \ps, unalias -a, \mount, \apk audit, rfkill block all..."
              aria-label="Línea de comandos Alpine Linux de LSDLaberinto"
              className="min-w-0 flex-1 bg-transparent font-terminal text-xs sm:text-sm text-[#E8E6E1] placeholder-[#6A7682] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || isSabotageLoading}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#37424D] bg-[#1B2127] px-3 py-1.5 text-xs font-medium text-[#E8E6E1] transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C] disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              Ejecutar
              <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>
        </section>

        {/* Right Side Desk: Live Shifting Book Map + Photo Viewer */}
        <aside className="flex flex-col gap-5 lg:col-span-4">
          {/* Live Tree Map of /subroot Chapters */}
          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-4">
            <div className="flex items-baseline justify-between gap-2 border-b border-[#262E35] pb-2.5">
              <h2 className="font-sans text-sm font-semibold text-[#E8E6E1]">Árbol dinámico /subroot</h2>
              <span className="font-terminal text-[11px] text-[#939DA7]">Alpine ash</span>
            </div>

            <ul className="mt-2.5 divide-y divide-[#20272D]">
              {(root.children ?? []).map((chapterNode) => {
                const path = `/subroot/${chapterNode.name}`;
                const isCurrent = state.cwd === path || state.cwd.startsWith(`${path}/`);
                return (
                  <li key={chapterNode.name}>
                    <button
                      type="button"
                      onClick={() => handleNodeSelect(chapterNode, '/subroot')}
                      className={`flex w-full items-start justify-between gap-2 py-2.5 text-left transition-colors ${
                        isCurrent ? 'text-[#E5A93C]' : 'text-[#C8CFD6] hover:text-[#E5A93C]'
                      }`}
                    >
                      <span className="min-w-0 space-y-0.5">
                        <span className="block text-xs font-medium leading-snug">
                          {prettifySegment(chapterNode.name)}
                        </span>
                        <span className="block font-terminal text-[10px] text-[#7D8892]">
                          {chapterNode.workRef ?? chapterNode.owner}
                        </span>
                      </span>
                      <span className="font-terminal text-[10px] text-[#7D8892] whitespace-nowrap shrink-0">
                        {chapterNode.modified}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {state.hijackedAliases.includes('ls') && !state.alpineHardening.includes('auditar_aliases') && (
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#222A31] pt-2.5 text-xs">
                <span className="font-terminal text-[11px] text-[#E5A93C]">
                  Alias ls activo (dotfiles ocultos)
                </span>
                <button
                  type="button"
                  onClick={() => onRunCommand('alias')}
                  className="font-terminal text-[11px] font-medium text-[#52B788] hover:underline whitespace-nowrap shrink-0"
                >
                  Ejecutar alias
                </button>
              </div>
            )}

            {state.storyPhase >= 2 && (
              <p className="mt-2.5 border-t border-[#222A31] pt-2.5 font-terminal text-[11px] text-[#7D8892] line-through">
                El agua que se retira si intentas retenerla en la red (rama plegada)
              </p>
            )}

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#262E35] pt-2.5 text-xs text-[#939DA7]">
              <span>Aislamiento Alpine y aliases</span>
              <button
                type="button"
                onClick={onOpenWorkstation}
                className="font-medium text-[#E5A93C] hover:underline whitespace-nowrap shrink-0"
              >
                Abrir Workstation
              </button>
            </div>
          </div>

          {/* Photo / Illustration Inspector */}
          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#262E35] pb-2.5">
              <h2 className="font-sans text-sm font-semibold text-[#E8E6E1]">Escena visual del capítulo</h2>
              <span className="font-terminal text-[11px] text-[#939DA7]">
                {state.inspectedPhotos.length}/3 reveladas
              </span>
            </div>

            {state.inspectedPhotos.length > 1 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {state.inspectedPhotos.map((pid) => {
                  const p = PHOTOS[pid];
                  if (!p) return null;
                  const active = activePhoto?.id === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => onSelectPhoto(pid)}
                      className={`rounded-md px-2.5 py-1 font-terminal text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#E5A93C] font-semibold text-[#0E1113]'
                          : 'bg-[#101417] text-[#B6BEC6] hover:text-[#E8E6E1]'
                      }`}
                    >
                      {p.filename}
                    </button>
                  );
                })}
              </div>
            )}

            {activePhoto ? (
              <div className="mt-3 space-y-3">
                <div className="relative aspect-[4/3] overflow-hidden rounded-lg border border-[#262E35] bg-[#101417]">
                  {!photoImgErrors[activePhoto.id] ? (
                    <img
                      src={activePhoto.src}
                      alt={activePhoto.title}
                      referrerPolicy="no-referrer"
                      onError={() => setPhotoImgErrors((prev) => ({ ...prev, [activePhoto.id]: true }))}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-2 text-[#939DA7]">
                      <Camera className="h-6 w-6 text-[#E5A93C]" aria-hidden="true" />
                      <span className="font-terminal text-xs">{activePhoto.filename}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-1 text-xs text-[#939DA7]">
                  <p className="font-medium text-[#E8E6E1]">{activePhoto.title}</p>
                  <p className="font-terminal text-[11px]">
                    {activePhoto.takenAt} · {activePhoto.camera}
                  </p>
                </div>

                <div className="space-y-2 border-t border-[#262E35] pt-2.5 text-xs">
                  <div>
                    <p className="font-terminal text-[11px] text-[#52B788]">Pie original de Mateo</p>
                    <p className="mt-0.5 font-editorial text-sm italic text-[#E8E6E1]">
                      {activePhoto.originalCaption}
                    </p>
                  </div>
                  <div>
                    <p className="font-terminal text-[11px] text-[#D96B52]">Nota de Cronista-IA</p>
                    <p className="mt-0.5 leading-relaxed text-[#C8CFD6]">{activePhoto.rewrittenCaption}</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex flex-col items-center justify-center rounded-lg border border-dashed border-[#2A333B] px-4 py-8 text-center">
                <Camera className="h-6 w-6 text-[#6A7682]" aria-hidden="true" />
                <p className="mt-2.5 text-xs leading-relaxed text-[#939DA7]">
                  Aún no has revelado ninguna fotografía del taller de Mateo. Al avanzar por los capítulos aparecerán
                  las pruebas visuales que desvelan sus celos y su origen en 2021.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
