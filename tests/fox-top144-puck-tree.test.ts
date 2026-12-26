import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import {
  buildDirectedRagPromptBlock,
  buildMultidisciplinaryTop144Tree,
  createPuckTrainingChoiceRecord,
  proposePuckDirectedQuartet,
  validateTop144CatalogBundle,
} from '../src/engine/foxTop144Matrix.ts';
import {
  applyLivingBookRewrite,
  buildGuildProtocolProfileV2,
  createInitialLivingBook,
  renderTrilogyHtml,
  renderTrilogyMarkdown,
  upsertPuckTrainingChoiceInLedger,
} from '../src/engine/livingLabyrinth.ts';
import {
  buildBuiltinTop144AlertsCatalog,
  buildBuiltinTop144LinuxCatalog,
} from '../src/data/foxTop144BuiltinCatalog.ts';
import { validateAndNormalizeStoryTree } from '../src/engine/phase2Engine.ts';
import { createT42ExpressApp } from '../server.ts';
import type { GameState } from '../src/types/game.ts';

function loadDiskTop144Bundle() {
  return validateTop144CatalogBundle(
    buildBuiltinTop144LinuxCatalog(),
    buildBuiltinTop144AlertsCatalog(),
  );
}

test('Top-144 catalogs validate with exact 144+144 items and 36 per discipline', () => {
  const bundle = loadDiskTop144Bundle();
  assert.equal(bundle.stats.totalLinuxPieces, 144);
  assert.equal(bundle.stats.totalCriticalAlerts, 144);
  assert.equal(bundle.stats.cohortsCount, 36);
  assert.deepEqual(bundle.stats.perDisciplineLinux, {
    datos: 36,
    sistemas: 36,
    monitorizacion: 36,
    analisis_riesgos: 36,
  });
  assert.deepEqual(bundle.stats.perDisciplineAlerts, {
    datos: 36,
    sistemas: 36,
    monitorizacion: 36,
    analisis_riesgos: 36,
  });
  assert.ok(bundle.stats.busFactorLe2Count > 0);
  assert.ok(bundle.stats.highPriorityAlertsCount > 0);
});

test('Puck directed recommender targets weakest axis and avoids repeating previous cohorts', () => {
  const bundle = loadDiskTop144Bundle();
  const q1 = proposePuckDirectedQuartet(bundle, {
    playerAxes: {
      observacion: 78,
      verificacion: 32, // weakest -> should prioritize 'data'
      prudencia: 70,
      autonomia: 72,
      tecnica: 75,
    },
    previousChoices: [],
  });
  assert.equal(q1.focusBranch, 'data');
  assert.equal(q1.selectionMode, 'puck_directed');
  assert.ok(q1.cohortIndex >= 1 && q1.cohortIndex <= 36);

  const tree1 = buildMultidisciplinaryTop144Tree(q1);
  const validated = validateAndNormalizeStoryTree(tree1);
  assert.equal(validated.ok, true);
  assert.ok(tree1.virtualFiles?.['/subroot/linux_mantenimiento.txt']);
  assert.ok(tree1.virtualFiles?.['/subroot/alertas_criticas.txt']);
  assert.ok(tree1.virtualFiles?.['/subroot/rag_dirigido.txt']);
  assert.ok(tree1.despachoMeta?.top144Quartet);

  const rec1 = createPuckTrainingChoiceRecord(tree1, q1, []);
  const q2 = proposePuckDirectedQuartet(bundle, {
    playerAxes: {
      observacion: 78,
      verificacion: 32,
      prudencia: 70,
      autonomia: 72,
      tecnica: 75,
    },
    previousChoices: [rec1],
  });
  assert.notEqual(q2.cohortIndex, q1.cohortIndex, 'Second directed proposal should not repeat the first cohort');

  const promptBlock = buildDirectedRagPromptBlock(q1, []);
  assert.ok(promptBlock.length <= 1350);
  assert.match(promptBlock, /LINUX-/);
  assert.match(promptBlock, /CRIT-/);
});

test('Puck training choices persist in player dossier, Guild v2 JSON, and Trilogy Markdown/HTML', () => {
  const bundle = loadDiskTop144Bundle();
  const quartet = proposePuckDirectedQuartet(bundle, {
    playerAxes: { observacion: 55, verificacion: 60, prudencia: 62, autonomia: 58, tecnica: 35 },
  });
  const tree = buildMultidisciplinaryTop144Tree(quartet);

  let ledger = upsertPuckTrainingChoiceInLedger([], {
    treeId: tree.id,
    treeTitle: tree.title,
    actionSummary: `Árbol formativo de Puck abierto (${quartet.seed})`,
    branch: quartet.focusBranch,
    completedBranchesCount: 0,
    top144Quartet: tree.despachoMeta?.top144Quartet,
  });
  assert.equal(ledger.length, 1);
  assert.equal(ledger[0].status, 'en_curso');

  // Simulate player completing all 4 branches
  ledger = upsertPuckTrainingChoiceInLedger(ledger, {
    treeId: tree.id,
    treeTitle: tree.title,
    actionSummary: 'Verificación defensiva completada en las 4 disciplinas',
    branch: 'risk_analysis',
    evidenceCodes: ['G_DATA', 'G_SYS', 'G_MON', 'G_RISK'],
    completedBranchesCount: 4,
    top144Quartet: tree.despachoMeta?.top144Quartet,
  });
  assert.equal(ledger.length, 1);
  assert.equal(ledger[0].status, 'completado');
  assert.equal(ledger[0].completedBranchesCount, 4);
  assert.equal(ledger[0].branchDecisions.length, 2);

  const livingBook = applyLivingBookRewrite(createInitialLivingBook(), {
    tome: 2,
    location: '/subroot',
    action: `arbol_puck_144:${quartet.focusBranch}`,
    rewriteEffect: `${tree.title} · 4/4 ramas cerradas`,
    stanza: `Elecciones del árbol de Puck (${quartet.seed}) guardadas en libro y ficha.`,
    deltas: { tecnica: +3, verificacion: +2 },
    engineLabel: 'Puck · Árbol 144×144 (Fox Malapinta)',
  });

  const minimalState = {
    sessionId: 'test_puck_144',
    mode: 'EXPLORING',
    activeView: 'dosier',
    entryTrack: 'ipxe_vm',
    readingLayout: 'split',
    phase: 2,
    cwd: '/subroot',
    activeFilePath: null,
    activePhotoId: null,
    prologue: {
      noticeRead: true,
      inspectedTestimonies: [],
      independentSourceAnswer: 2,
      independentSourceSolved: true,
      independentSourceFeedback: null,
      timelineChoice: 'no_se_sabe',
      timelineSolved: true,
      timelineFeedback: null,
      puckSilent: false,
      puckHintsShown: 0,
      solved: true,
      foxPreliminaryCredited: true,
    },
    foxAccess: {
      verified: true,
      method: 'clave_demo',
      bookKeyGrouped: 'F7-DEMO',
      bookPagesCount: 4,
      ticketSeal: 'mano',
      stationName: 'Camelot',
      travelerAlias: 'Enki',
      verifiedAt: '2026-12-26',
      embeddedInFox: false,
    },
    trainingProfile: 'systems',
    phase1Hesitations: {
      gateFailures: 0,
      puckHintsRequested: 0,
      prologueWrongChoices: 0,
      pasarelaWrongRecipes: 0,
      extraLooks: 0,
      tabSwitches: 0,
      hesitationLog: [],
    },
    reinventedScene: null,
    recreatedWorld: null,
    reinventedScenesCount: 0,
    generatedImagesCount: 0,
    livingBook,
    puckTrainingChoices: ledger,
    foxCompanion: {
      engine: 'guion_local',
      localModel: 'local_gemma',
      history: [],
      pendingCommand: null,
      guidedMovesCount: 1,
    },
    round42: {
      totalHours: 42,
      preliminaryFoxHours: 1,
      preliminaryCompleted: true,
      elapsedMinutes: 120,
      lateReturnsCount: 0,
      sabotageAttemptsCount: 0,
      imitationTrapAccepted: false,
      perfectEligible: true,
    },
    expedition: {
      dayNumber: 2,
      treeRevision: 2,
      fictionalClock: '02:00',
      opBudget: 10,
      opBudgetMax: 14,
      returnReserveCost: 2,
      status: 'en_curso',
      provisionalObsIds: [],
      lastReturnSummary: null,
      darElPieChoice: null,
      independentProofsRead: ['F31', 'A31'],
      selfInclusionAnswered: false,
      selfInclusionText: '',
    },
    closedChronicles: [],
    parteAusencia: {
      day1MirrorSeen: true,
      day2AuthorshipSeen: true,
      orderedDocIds: [],
      verified: true,
      attempts: 1,
      feedback: null,
    },
    helpProfile: { alias: 'Enki', perspectiveId: 'D', puckSilent: false, savedAt: '10:00' },
    activeVoiceId: 'maria',
    activeProviderId: 'guion_local',
    activeCronistaId: 'gemini',
    voiceHistory: [],
    teaTableHistory: [],
    ipxeCompleted: true,
    phase1: {
      lookCount: 1,
      b17Recovered: true,
      r17Inspected: true,
      p22Inspected: true,
      workshopSheetInspected: true,
      selectedRecipeId: 'aux_r2_alpine',
      selectedProofIds: ['B17', 'R17'],
      validationStatus: 'solved',
      validationFeedback: null,
      resolutionCode: 'AUX-R2',
      organizationNotified: true,
      completedAt: '10:00',
    },
    guardias: {
      visitedDormia: true,
      visitedDespertaba: true,
      inspectedCeroZero: true,
      exitedSubroot: false,
      exitedAt: null,
    },
    discoveredAliases: [],
    neutralizedAliases: [],
    alpineHardening: [],
    phase3: {
      unlocked: false,
      stillInAlpineConfirmed: false,
      askedLaDeArriba: false,
      acceptedImitationTrap: false,
      fedoraDeliveryConfirmed: false,
      independentActionSeen: false,
      verifiedMateo: false,
      mateoPromptResponse: null,
    },
    discoveredObservationIds: [],
    customNotes: [],
    manualDeductions: [],
    earnedGems: [],
    eventAuditLog: [],
    readFiles: [],
    queryCount: 0,
    resolvedPillars: [],
    integrity: 100,
    sabotageAttempts: 0,
    lastSabotageMessage: null,
    terminalLines: [],
    confrontationHistory: [],
    soundEnabled: false,
    postReadingUnlocked: false,
  } satisfies GameState;

  const guild = buildGuildProtocolProfileV2(minimalState);
  assert.equal(guild.puckTrainingTree.totalTreesChosen, 1);
  assert.equal(guild.puckTrainingTree.completedTreesCount, 1);
  assert.equal(guild.puckTrainingTree.uniqueLinuxPiecesCount, 4);
  assert.equal(guild.puckTrainingTree.uniqueCriticalAlertsCount, 4);

  const md = renderTrilogyMarkdown(minimalState);
  assert.match(md, /Árboles formativos multidisciplinarios de Puck/);
  assert.ok(md.includes(quartet.seed));
  assert.ok(md.includes(quartet.pairs.sys.linux.codigo));

  const html = renderTrilogyHtml(minimalState);
  assert.match(html, /Árbol formativo multidisciplinario de Puck/);
  assert.ok(html.includes(quartet.seed));
});

test('HTTP endpoints /api/fox-guild/top144 and /api/fox-guild/top144/build-tree work with directed RAG and private draft isolation', async () => {
  const tmpPrivateDir = fs.mkdtempSync(path.join(os.tmpdir(), 't42-top144-private-'));
  const app = await createT42ExpressApp({
    privateStateDirOverride: tmpPrivateDir,
  });

  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = (server.address() as AddressInfo).port;
    const base = `http://127.0.0.1:${port}`;

    const catRes = await fetch(`${base}/api/fox-guild/top144?disciplina=sistemas&maxBusFactor=2`);
    assert.equal(catRes.status, 200);
    const catBody = (await catRes.json()) as {
      ok: boolean;
      stats: { totalLinuxPieces: number; totalCriticalAlerts: number; cohortsCount: number };
      piezas: Array<{ disciplina: string; factorSucesion: { busFactor: number } }>;
      avisos: Array<{ disciplina: string }>;
    };
    assert.equal(catBody.ok, true);
    assert.equal(catBody.stats.totalLinuxPieces, 144);
    assert.equal(catBody.stats.totalCriticalAlerts, 144);
    assert.equal(catBody.stats.cohortsCount, 36);
    assert.ok(catBody.piezas.length > 0);
    assert.ok(catBody.piezas.every((p) => p.disciplina === 'sistemas' && p.factorSucesion.busFactor <= 2));
    assert.ok(catBody.avisos.every((a) => a.disciplina === 'sistemas'));

    const linuxDl = await fetch(`${base}/api/fox-guild/top144/linux.json`);
    assert.equal(linuxDl.status, 200);
    const linuxJson = (await linuxDl.json()) as { total: number };
    assert.equal(linuxJson.total, 144);

    const alertsDl = await fetch(`${base}/api/fox-guild/top144/alerts.json`);
    assert.equal(alertsDl.status, 200);
    const alertsJson = (await alertsDl.json()) as { total: number };
    assert.equal(alertsJson.total, 144);

    const buildRes = await fetch(`${base}/api/fox-guild/top144/build-tree`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        selectionMode: 'puck_directed',
        playerAxes: { observacion: 60, verificacion: 65, prudencia: 40, autonomia: 42, tecnica: 68 },
        boardSize: 9,
        savePrivateDraft: true,
        sessionId: 'test_top144_session',
      }),
    });
    assert.equal(buildRes.status, 200);
    const buildBody = (await buildRes.json()) as {
      ok: boolean;
      tree: { id: string; invariantBranches: string[]; virtualFiles: Record<string, string> };
      quartet: { focusBranch: string; seed: string };
      choiceRecord: { treeId: string; status: string };
      directedRag: { queries: string[]; citations: unknown[]; promptBlock: string };
      foxGuildExport: { formato: string };
      privateDraft?: { visibility: string; draftToken: string; expediente: { id: string } };
    };
    assert.equal(buildBody.ok, true);
    assert.equal(buildBody.quartet.focusBranch, 'risk_analysis');
    assert.equal(buildBody.tree.invariantBranches.length, 4);
    assert.equal(buildBody.choiceRecord.treeId, buildBody.tree.id);
    assert.equal(buildBody.directedRag.queries.length, 4);
    assert.equal(buildBody.foxGuildExport.formato, 'fox-guild.arbol-formativo-multidisciplinario.v1');
    assert.equal(buildBody.privateDraft?.visibility, 'private_draft');
    assert.ok(buildBody.privateDraft?.draftToken);

    // Ensure private draft is NOT exposed in public /expedientes
    const publicDir = path.resolve(process.cwd(), 'public', 'expedientes');
    if (fs.existsSync(publicDir)) {
      const publicFiles = fs.readdirSync(publicDir);
      assert.equal(
        publicFiles.some((f) => f.includes(buildBody.privateDraft!.expediente.id)),
        false,
        'Top-144 private draft must never leak into public/expedientes',
      );
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpPrivateDir, { recursive: true, force: true });
  }
});
