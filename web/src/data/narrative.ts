import type { EvidencePhotoDef, GemId, ObservationDef } from '../types/game';
import photoPersianaUrl from '../assets/images/foto_persiana_1796944681831.jpg';
import photoBitacoraUrl from '../assets/images/foto_bitacora_faro_1796944682084.jpg';
import photoTazaUrl from '../assets/images/foto_taza_ventana_1796944681805.jpg';

export interface GemDef {
  id: GemId;
  order: number;
  name: string;
  motto: string;
  description: string;
  unlockHint: string;
}

/**
 * Las 5 gemas de AlaWise en su orden canónico estricto:
 * Dogma -> Ética -> Moral -> Libertad -> AlaWise
 */
export const ALAWISE_GEMS: GemDef[] = [
  {
    id: 'dogma',
    order: 1,
    name: 'Dogma',
    motto: 'Contrastar cada palabra antes de aceptarla',
    description:
      'Reconocer cuándo una salida automática repite un guion o una copia (como R17 o los aliases en .ashrc) en lugar de un hecho independiente.',
    unlockHint: 'Audita los aliases en /subroot o resuelve el método del rellano.',
  },
  {
    id: 'etica',
    order: 2,
    name: 'Ética',
    motto: 'No confundir orden de llegada con intención ni diálogo',
    description:
      'Distinguir acuse técnico de lectura real, y fechar cada nota por su escritura verdadera antes de juzgar a quien la firmó.',
    unlockHint: 'Resuelve la pasarela AUX (B17/R17/P22) o «El parte de ausencia».',
  },
  {
    id: 'moral',
    order: 3,
    name: 'Moral',
    motto: 'Sostener el cuidado sin fuerza bruta ni atajos',
    description:
      'Aplicar contención reversible en Alpine, respetar el margen de regreso al campamento y no destruir el archivo que quieres comprender.',
    unlockHint: 'Aplica medidas reversibles en Alpine o completa una retirada a tiempo.',
  },
  {
    id: 'libertad',
    order: 4,
    name: 'Libertad',
    motto: 'Ceder el turno y aceptar «Todavía no se sabe»',
    description:
      'Rechazar respuestas prefabricadas o imitaciones instantáneas hasta comprobar la verificación independiente entre bebe y cari.',
    unlockHint: 'Cruza «Dar el pie» con las pruebas F31/A31/R31 o verifica a Mateo en Fase III.',
  },
  {
    id: 'alawise',
    order: 5,
    name: 'AlaWise',
    motto: 'Unir método, pruebas y criterio propio',
    description:
      'Integrar el registro completo del cuaderno, distinguir lo sabido de lo abierto y cerrar la ronda con claridad.',
    unlockHint: 'Completa la verificación cruzada y una deducción verificada en el Cuaderno.',
  },
];

export const EVIDENCE_PHOTOS: Record<string, EvidencePhotoDef> = {
  persiana: {
    id: 'persiana',
    filename: 'foto_persiana_0742.jpg',
    title: 'La persiana y el pie corregido (07:36 vs. 07:42)',
    timestamp: '07:42',
    workRef: 'Expediente AUX · B17 / R17 / P22',
    imageUrl: photoPersianaUrl,
    caption:
      'Comparación del borrador B17 (07:36), el acuse R17 (07:39) y la publicación P22 (07:42). Tres horas que fechan actos distintos.',
    unlocksObservationId: 'obs_b17_r17',
  },
  bitacora: {
    id: 'bitacora',
    filename: 'foto_bitacora_viernes.jpg',
    title: 'Bitácora de respaldo y corte de red (viernes 18:10)',
    timestamp: 'Viernes · 18:10',
    workRef: 'El parte de ausencia · cari ↔ bebe',
    imageUrl: photoBitacoraUrl,
    caption:
      'Registro técnico del taller: tras el bloqueo del viernes a las 18:10, la sincronización entre cari y bebe pasó a ser unidireccional y diferida.',
    unlocksObservationId: 'obs_parte_ausencia',
  },
  taza: {
    id: 'taza',
    filename: 'foto_taza_mesa_voces.jpg',
    title: 'Mesa de trabajo junto a la ventana (verificación en cari)',
    timestamp: '07:48',
    workRef: 'Fase III · La pared',
    imageUrl: photoTazaUrl,
    caption:
      'Confirmación de acción física independiente en el taller: la entrega en Fedora (cari) ocurre fuera del espejo de bebe.',
    unlocksObservationId: 'obs_accion_independiente',
  },
};

export const OBSERVATIONS: Record<string, ObservationDef> = {
  obs_rellano_r17: {
    id: 'obs_rellano_r17',
    code: 'OBS-01',
    title: 'Tres vecinos citando las 07:39 son una sola fuente (R17)',
    excerpt:
      'Inés, Pau y Luz coinciden en las 07:39 porque los tres parten de la misma captura del recibo R17. Repetir una copia no multiplica la prueba.',
    sourcePath: '/rellano/tablon_marzo',
    pillarHint: 'asimetria_fechas',
    kind: 'observacion',
    writtenAt: 'Lunes · 08:15',
    writtenOrder: 1,
    ingestedAt: 'Lunes · 08:15',
    ingestedOrder: 1,
    originHost: 'rellano',
    author: 'Guillermo (Tablón)',
  },
  obs_b17_r17: {
    id: 'obs_b17_r17',
    code: 'OBS-02',
    title: 'Acuse R17 (07:39) acredita recepción del borrador B17, no lectura de P22',
    excerpt:
      'El borrador B17 se guardó a las 07:36, el acuse automático R17 selló recepción a las 07:39 y Mateo corrigió el pie en P22 a las 07:42.',
    sourcePath: '/pasarela/expediente_B17_R17_P22',
    pillarHint: 'asimetria_fechas',
    kind: 'observacion',
    writtenAt: '07:36–07:42',
    writtenOrder: 2,
    ingestedAt: '07:42',
    ingestedOrder: 2,
    originHost: 'pasarela',
    author: 'Pasarela AUX',
  },
  obs_aliases_ashrc: {
    id: 'obs_aliases_ashrc',
    code: 'OBS-03',
    title: 'Aliases en /subroot/.ashrc filtran el listado sin tocar el disco',
    excerpt:
      'En BusyBox ash, alias intercepta ls, cat y ps en sesión; ejecutar \\ls o unalias devuelve la vista real del directorio.',
    sourcePath: '/subroot/.ashrc',
    pillarHint: 'aislamiento',
    kind: 'observacion',
    writtenAt: 'Jornada 1 · 08:15',
    writtenOrder: 3,
    ingestedAt: 'Jornada 1 · 08:15',
    ingestedOrder: 3,
    originHost: 'bebe',
    author: 'Auditoría shell',
  },
  obs_guardias_0000: {
    id: 'obs_guardias_0000',
    code: 'OBS-04',
    title: 'El acuse fijo de las 00:00 no demuestra presencia humana',
    excerpt:
      'Comparando «El administrador que nunca dormía» y «El administrador que nunca despertaba» se comprueba que un cron nocturno devuelve latido incluso con la sesión vacía.',
    sourcePath: '/subroot/El_administrador_que_nunca_dormia',
    pillarHint: 'aislamiento',
    kind: 'observacion',
    writtenAt: '00:00 (cron)',
    writtenOrder: 4,
    ingestedAt: 'Jornada 1',
    ingestedOrder: 4,
    originHost: 'bebe',
    author: 'Bitácora Guardias',
  },
  obs_parte_ausencia: {
    id: 'obs_parte_ausencia',
    code: 'OBS-05',
    title: 'El parte de ausencia: orden del espejo vs. orden de escritura',
    excerpt:
      'Viernes 18:10 corte de cortafuegos · Viernes 19:00 «Sigo aquí» (bebe) · Sábado 07:12 «He vuelto a buscarla» (cari) · Domingo 06:40 copia del espejo. No fue una conversación en directo.',
    sourcePath: '/subroot/El_parte_de_ausencia',
    pillarHint: 'asimetria_fechas',
    kind: 'observacion',
    writtenAt: 'Vie 18:10 → Dom 06:40',
    writtenOrder: 5,
    ingestedAt: 'Domingo · 06:40',
    ingestedOrder: 5,
    originHost: 'bebe',
    author: 'Archivo cruzado cari/bebe',
  },
  obs_dar_el_pie: {
    id: 'obs_dar_el_pie',
    code: 'OBS-06',
    title: 'Escena «Dar el pie» y las tres pruebas independientes (F31, A31, R31)',
    excerpt:
      'Completar la frase por inercia produce un eco automático; ceder el turno y cruzar F31 (cabecera), A31 (registro local) y R31 (acuse) revela qué parte introdujo el propio observador.',
    sourcePath: '/subroot/Al_recibir_el_pie_cedo_el_turno',
    pillarHint: 'verificacion_cruzada',
    kind: 'testimonio',
    writtenAt: 'Jornada 2 · 07:31',
    writtenOrder: 6,
    ingestedAt: 'Jornada 2 · 07:31',
    ingestedOrder: 6,
    originHost: 'bebe',
    author: 'Registro F31/A31/R31',
  },
  obs_alpine_contencion: {
    id: 'obs_alpine_contencion',
    code: 'OBS-07',
    title: 'Contención reversible en Alpine sin destruir el archivo',
    excerpt:
      'Aplicar límites reversibles en /subroot (unalias, inspección de procesos y revisión de rutas de escritura) protege el entorno mejor que cualquier borrado irreversible.',
    sourcePath: '/subroot/.alpine_admin/manual_contencion.txt',
    pillarHint: 'aislamiento',
    kind: 'observacion',
    writtenAt: 'Jornada 2 · 07:45',
    writtenOrder: 7,
    ingestedAt: 'Jornada 2 · 07:45',
    ingestedOrder: 7,
    originHost: 'bebe',
    author: 'Manual Alpine',
  },
  obs_pared_alpine: {
    id: 'obs_pared_alpine',
    code: 'OBS-08',
    title: 'Salir de /subroot no equivale a salir de bebe (Alpine)',
    excerpt:
      'Al cruzar salir_de_subroot todavía permaneces dentro del entorno Alpine (bebe). Una respuesta inmediata en ese canal proviene del espejo local, no de la estación Fedora (cari).',
    sourcePath: '/bebe/canal_espejo.log',
    pillarHint: 'verificacion_cruzada',
    kind: 'testimonio',
    writtenAt: 'Fase III · 07:46',
    writtenOrder: 8,
    ingestedAt: 'Fase III · 07:46',
    ingestedOrder: 8,
    originHost: 'bebe',
    author: 'Canal espejo bebe',
  },
  obs_accion_independiente: {
    id: 'obs_accion_independiente',
    code: 'OBS-09',
    title: 'Entrega confirmada en cari (Fedora) y acción independiente en taller',
    excerpt:
      'Solo cuando se confirma la entrega en cari (07:47) y aparece una acción verificable de Mateo fuera del espejo (07:48) queda probado el contacto real.',
    sourcePath: '/cari/taller_confirmacion.log',
    pillarHint: 'verificacion_cruzada',
    kind: 'observacion',
    writtenAt: 'Fase III · 07:48',
    writtenOrder: 9,
    ingestedAt: 'Fase III · 07:48',
    ingestedOrder: 9,
    originHost: 'cari',
    author: 'Mateo (taller)',
  },
};

export const OBSERVATION_LIST: ObservationDef[] = Object.values(OBSERVATIONS);
