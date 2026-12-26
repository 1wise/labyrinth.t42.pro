import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

import {
  applyEvidenceToClaim,
  auditMimeticEchoOrigin,
  createPhase2Session,
  executePruneWithMiniyo,
  triggerDoorReshuffle,
  triggerJourneyReshuffle,
} from '../src/engine/phase2Engine.ts';
import { createT42ExpressApp } from '../server.ts';

test('Every Cerco movement triggers both Miniyo.v2 reaction and a cooperative Mariane prompt', () => {
  const initial = createPhase2Session({
    treeId: 'el-recibo-que-falta',
    entryEvidenceId: 'G41',
  });

  assert.ok(initial.marianeFeed.length >= 1, 'Initial session must create an initial Mariane prompt');
  assert.match(initial.marianeFeed[0].promptHandle, /^mariane@cerco:/);
  assert.match(initial.marianeFeed[0].promptQuestion, /\?$/);

  // 1. Passing a verified folio to Mariane in the Cerco
  const sysClaim = initial.claims.find((c) => c.branch === 'sys' && !c.discredited);
  assert.ok(sysClaim, 'Expected an open sys claim');
  const afterApply = applyEvidenceToClaim(initial, sysClaim.id, 'G41');
  assert.ok(
    afterApply.mimeticReactions.length > initial.mimeticReactions.length,
    'applyEvidenceToClaim must trigger a Miniyo.v2 reaction',
  );
  assert.ok(
    afterApply.marianeFeed.length > initial.marianeFeed.length,
    'applyEvidenceToClaim must trigger a Mariane prompt response',
  );
  const applyPrompt = afterApply.marianeFeed[0];
  assert.ok(applyPrompt.promptQuestion.includes('¿') && applyPrompt.promptQuestion.includes('?'));
  assert.equal(applyPrompt.miniyoCounterSummary, afterApply.mimeticReactions[0].miniyoLine);
  assert.match(applyPrompt.stepTrigger, /Mariane/i);

  // 2. Asking Mariane to audit a mimetic echo originId
  const echoClaim = afterApply.claims.find((c) => c.mimetic && !c.discredited);
  assert.ok(echoClaim, 'Expected an open mimetic echo claim');
  const afterAudit = auditMimeticEchoOrigin(afterApply, echoClaim.id);
  assert.ok(afterAudit.mimeticReactions.length > afterApply.mimeticReactions.length);
  assert.ok(afterAudit.marianeFeed.length > afterApply.marianeFeed.length);
  assert.equal(afterAudit.marianeFeed[0].miniyoCounterSummary, afterAudit.mimeticReactions[0].miniyoLine);
  assert.match(afterAudit.marianeFeed[0].promptQuestion, /\?$/);

  // 3. Door reshuffle activates both Miniyo.v2 and Mariane prompt
  const doorRes = triggerDoorReshuffle(afterAudit);
  assert.equal(doorRes.ok, true);
  assert.equal(doorRes.state.mimeticReactions[0].playerAction, 'Puerta del espejo');
  assert.equal(doorRes.state.marianeFeed[0].miniyoCounterSummary, doorRes.state.mimeticReactions[0].miniyoLine);
  assert.match(doorRes.state.marianeFeed[0].promptQuestion, /\?$/);

  // 4. Journey reshuffle activates both Miniyo.v2 and Mariane prompt
  const journeyRes = triggerJourneyReshuffle(doorRes.state);
  assert.equal(journeyRes.ok, true);
  assert.match(journeyRes.state.mimeticReactions[0].playerAction, /Nueva jornada/);
  assert.equal(journeyRes.state.marianeFeed[0].miniyoCounterSummary, journeyRes.state.mimeticReactions[0].miniyoLine);
  assert.match(journeyRes.state.marianeFeed[0].promptQuestion, /\?$/);

  // 5. Confirmed pruning activates both Miniyo.v2 and Mariane prompt
  const afterPrune = executePruneWithMiniyo(journeyRes.state, 'mimetic_echoes', true);
  assert.match(afterPrune.mimeticReactions[0].playerAction, /Confirmar poda/);
  assert.equal(afterPrune.marianeFeed[0].miniyoCounterSummary, afterPrune.mimeticReactions[0].miniyoLine);
  assert.match(afterPrune.marianeFeed[0].promptQuestion, /\?$/);
});

test('POST /api/phase2/mariane-step returns Mariane cooperative message and promptQuestion with Guion local fallback', async () => {
  const tmpStateDir = fs.mkdtempSync(path.join(os.tmpdir(), 't42-mariane-cerco-'));
  const app = await createT42ExpressApp({ privateStateDirOverride: tmpStateDir });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const res = await fetch(`${baseUrl}/api/phase2/mariane-step`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        configuredProvider: 'guion_local',
        sceneId: 'scene_finca_recibo',
        stepTrigger: 'Pasaste G41 a Mariane (Sistemas)',
        branch: 'sys',
        semaphore: 'green_finca',
        saturationPct: 24,
        seenEvidenceIds: ['G41'],
        openClaimsCount: 3,
        faultsCount: 0,
        miniyoLine: 'Miniyo.v2 ajustó la presión en Sistemas.',
        baselineMessage: 'Con G41 que me pasaste dejé la afirmación de Sistemas sin libertades.',
        baselinePromptQuestion: '¿Me indicas si cotejo ahora el eco mimético o abrimos otra sala?',
      }),
    });

    assert.equal(res.status, 200);
    const data = (await res.json()) as {
      ok?: boolean;
      message?: string;
      promptQuestion?: string;
      source?: string;
      paidApiCalled?: boolean;
    };
    assert.equal(data.ok, true);
    assert.equal(data.source, 'guion_local');
    assert.equal(data.paidApiCalled, false);
    assert.ok(data.message && data.message.includes('G41'));
    assert.equal(data.promptQuestion, '¿Me indicas si cotejo ahora el eco mimético o abrimos otra sala?');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpStateDir, { recursive: true, force: true });
  }
});
