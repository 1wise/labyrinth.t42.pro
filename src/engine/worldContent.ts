import { PASARELA_DOCUMENTS, PASARELA_NOTICES, type PasarelaDocument } from '../data/ipxeTreasureHunt';
import { OBSERVATIONS } from '../data/narrative';
import type {
  ObservationDef,
  RecreatedWorldContent,
} from '../types/game';
import { type DeliriumLevel, distortTextForDelirium } from './delirium';
import { PARTE_AUSENCIA_DOCS, type ParteDocumentSpec } from './mateo';

export interface ResolvedPasarelaViewData {
  caseHeading: string;
  notices: string[];
  firstLookCaption: string;
  secondLookCaption: string;
  secondLookChangeNote: string;
  docs: Record<PasarelaDocument['id'], PasarelaDocument>;
  isRecreated: boolean;
  editionLabel: string | null;
}

const DEFAULT_FIRST_LOOK =
  '«Mañana por la mañana paso a recoger la caja de placas. Antes de abrir, acuérdate de cerrar la de arriba.»';
const DEFAULT_SECOND_LOOK =
  '«El lunes por la mañana paso a recoger la caja de placas. Todo cerrado arriba.»';
const DEFAULT_SECOND_LOOK_CHANGE =
  'Cambio detectado tras volver a mirar: Mateo corrigió «Mañana» por «El lunes» (P22 · 07:42). Salida_directa/ ha desaparecido, pero el borrador devuelto B17 (07:36) sigue recuperable abajo.';

export function resolvePasarelaContent(
  recreatedWorld: RecreatedWorldContent | null | undefined,
  deliriumLevel: DeliriumLevel = 0,
): ResolvedPasarelaViewData {
  const custom = recreatedWorld?.pasarela;
  const warp = (text: string, salt: string) =>
    deliriumLevel >= 1 ? distortTextForDelirium(text, deliriumLevel, salt) : text;

  const mergeDoc = (id: PasarelaDocument['id']): PasarelaDocument => {
    const base = PASARELA_DOCUMENTS[id];
    const over = custom?.docs?.[id];
    const title = over?.title?.trim() || base.title;
    const summary = over?.summary?.trim() || base.summary;
    const content = over?.content?.trim() || base.content;
    return {
      ...base,
      time: deliriumLevel >= 2 ? warp(base.time, `pas_time_${id}`) : base.time,
      title: warp(title, `pas_title_${id}`),
      summary: warp(summary, `pas_sum_${id}`),
      content: warp(content, `pas_body_${id}`),
    };
  };

  const baseNotices =
    custom && Array.isArray(custom.notices) && custom.notices.filter((n) => n?.trim()).length === 3
      ? custom.notices.map((n) => n.trim())
      : PASARELA_NOTICES;

  const baseHeading = custom?.caseHeading?.trim() || 'La pasarela de María y el caso de la persiana';
  const baseFirst = custom?.firstLookCaption?.trim() || DEFAULT_FIRST_LOOK;
  const baseSecond = custom?.secondLookCaption?.trim() || DEFAULT_SECOND_LOOK;
  const baseChange = custom?.secondLookChangeNote?.trim() || DEFAULT_SECOND_LOOK_CHANGE;

  return {
    caseHeading: warp(baseHeading, 'pas_heading'),
    notices: baseNotices.map((n, idx) => warp(n, `pas_notice_${idx}`)),
    firstLookCaption: warp(baseFirst, 'pas_first'),
    secondLookCaption: warp(baseSecond, 'pas_second'),
    secondLookChangeNote: warp(baseChange, 'pas_change'),
    docs: {
      B17: mergeDoc('B17'),
      R17: mergeDoc('R17'),
      P22: mergeDoc('P22'),
      FICHA_TALLER: mergeDoc('FICHA_TALLER'),
    },
    isRecreated: Boolean(custom),
    editionLabel: recreatedWorld
      ? `Edición #${recreatedWorld.editionNumber} · ${recreatedWorld.profileId.toUpperCase()} (${recreatedWorld.timestamp})`
      : null,
  };
}

export function resolveObservation(
  id: string,
  recreatedWorld: RecreatedWorldContent | null | undefined,
  deliriumLevel: DeliriumLevel = 0,
): ObservationDef | null {
  const base = OBSERVATIONS[id];
  if (!base) return null;
  const over = recreatedWorld?.pruebas?.observations?.[id];
  const title = over?.title?.trim() || base.title;
  const excerpt = over?.excerpt?.trim() || base.excerpt;
  if (deliriumLevel <= 0) {
    return { ...base, title, excerpt };
  }
  return {
    ...base,
    title: distortTextForDelirium(title, deliriumLevel, `obs_t_${id}`),
    excerpt: distortTextForDelirium(excerpt, deliriumLevel, `obs_e_${id}`),
    writtenAt:
      deliriumLevel >= 2 && base.writtenAt
        ? distortTextForDelirium(base.writtenAt, deliriumLevel, `obs_w_${id}`)
        : base.writtenAt,
  };
}

export function resolveParteAusenciaDocs(
  recreatedWorld: RecreatedWorldContent | null | undefined,
  deliriumLevel: DeliriumLevel = 0,
): ParteDocumentSpec[] {
  const overrides = recreatedWorld?.pruebas?.parteDocs;
  return PARTE_AUSENCIA_DOCS.map((doc) => {
    const over = overrides?.[doc.id];
    const title = over?.title?.trim() || doc.title;
    const excerpt = over?.excerpt?.trim() || doc.excerpt;
    if (deliriumLevel <= 0) {
      return { ...doc, title, excerpt };
    }
    return {
      ...doc,
      title: distortTextForDelirium(title, deliriumLevel, `parte_t_${doc.id}`),
      excerpt: distortTextForDelirium(excerpt, deliriumLevel, `parte_e_${doc.id}`),
      writtenAt:
        deliriumLevel >= 2
          ? distortTextForDelirium(doc.writtenAt, deliriumLevel, `parte_w_${doc.id}`)
          : doc.writtenAt,
    };
  });
}
