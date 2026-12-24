import type {
  FalseClaimEntity,
  GoBoardSize,
  InvariantBranch,
  StoryTreeSpec,
  TreeEvidenceSpec,
  TreeOptionSpec,
  TreeSceneSpec,
} from './phase2Engine';

/**
 * Generador determinista por semilla de expedientes originales (Hechos primero → Árbol narrativo después).
 * - Sin datos personales: todos los hechos son ficticios o de un laboratorio aislado autorizado (Excalibur).
 * - Las pausas o tiempos de respuesta nunca se interpretan como engaño.
 * - Solo las decisiones previas (ramas priorizadas, rectificaciones, rutas elegidas) pueden moldear
 *   situaciones posteriores al iniciar una nueva jornada.
 * - 100% jugable sin IA (IA-less) y enriquecible con Puck (:17005), Miniyo.v2 (:17003) y Mariane (:17001).
 */

export interface DecisionCarryoverContext {
  previousSeed?: string;
  previousTitle?: string;
  prioritizedBranch: InvariantBranch;
  auditedEchoBeforeClaim: boolean;
  hadRectifiedFault: boolean;
  revisitedSteps: boolean;
  journeyNumber: number;
}

export interface VerifiableFactItem {
  id: string;
  branch: InvariantBranch;
  stage: 'gentoo' | 'alpine' | 'alawise';
  originId: string;
  evidenceId: string;
  evidenceCode: string;
  subrootPath: string;
  factStatement: string;
  contradictionStatement: string;
  artifactTitle: string;
  artifactBody: string;
}

export interface CaseFactGraph {
  seed: string;
  journeyNumber: number;
  isolatedLabLabel: string;
  worldSetting: {
    name: string;
    locale: string;
    puckFrame: string;
    incidentVector: string;
    miniyoTactic: string;
    marianeFocus: string;
  };
  entryBranch: 'sys' | 'data';
  echoSourceBranch: 'monitor' | 'data' | 'sys';
  facts: VerifiableFactItem[];
  echoOriginId: string;
  echoEvidenceId: string;
  echoEvidenceCode: string;
  echoSubrootPath: string;
  minSolvableOpCost: number;
  opBudget: number;
  carryoverNote: string | null;
}

export interface GeneratedOriginalDossier {
  seed: string;
  factGraph: CaseFactGraph;
  tree: StoryTreeSpec;
  recommendedBoardSize: GoBoardSize;
}

export interface SubrootCommandResolution {
  handled: boolean;
  nextCwd: string;
  nextAliasActive: boolean;
  outputLines: Array<{ type: 'output' | 'clue' | 'error'; text: string }>;
  discoveredEvidenceIds: string[];
}

// ── Deterministic PRNG (FNV-1a hash + Mulberry32) ───────────────────────────

function hashSeedString(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // Murmur3 avalanche finalizer so adjacent seeds disperse uniformly
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

function createSeededRng(seed: string): () => number {
  let a = hashSeedString(seed) || 0x9e3779b9;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // Warm up 4 rounds
  next();
  next();
  next();
  next();
  return next;
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length) % items.length];
}

function randCodeNum(rng: () => number, min = 11, max = 98): number {
  return min + Math.floor(rng() * (max - min + 1));
}

export function mintOriginalDossierSeed(journeyNumber = 1, salt = ''): string {
  const entropy = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}-${salt}`;
  const hex = hashSeedString(entropy).toString(16).toUpperCase().padStart(6, '0').slice(0, 6);
  return `EXP-${hex}-J${Math.max(1, journeyNumber)}`;
}

// ── Combinatorial Isolated-Lab Fact Pools (NO fixed scripts, ZERO PII) ──────

const WORLD_SETTINGS = [
  {
    name: 'El Observatorio de la Finca',
    locale: 'Sala de relojes y compilación aislada',
    puckFrame: 'Un gabinete Belle Époque con telescopio de latón, cintas telegráficas y cuadernos lacrados.',
    visuals: { gentoo: 'img_finca_recibo', alpine: 'img_linde_cortafuegos', alawise: 'img_bosque_espejos' },
  },
  {
    name: 'La Imprenta de Cobre',
    locale: 'Taller de planchas y archivo sellado',
    puckFrame: 'Prensas silenciosas, lámparas de petróleo y cajones de plomo donde cada folio lleva marca de agua.',
    visuals: { gentoo: 'img_finca_recibo', alpine: 'img_linde_cortafuegos', alawise: 'img_bosque_espejos' },
  },
  {
    name: 'El Pabellón del Telégrafo',
    locale: 'Cabina de escucha y aislamiento Alpine',
    puckFrame: 'Mesa de roble con manipulador Morse detenido, campanilla de bronce y registros de medianoche.',
    visuals: { gentoo: 'img_linde_cortafuegos', alpine: 'img_finca_recibo', alawise: 'img_bosque_espejos' },
  },
  {
    name: 'La Biblioteca del Péndulo',
    locale: 'Galería de tomos y espejo de /subroot',
    puckFrame: 'Anaqueles altos de nogal, linterna esmeralda sobre el atril y un reloj de péndulo que nunca adelanta.',
    visuals: { gentoo: 'img_finca_recibo', alpine: 'img_linde_cortafuegos', alawise: 'img_bosque_espejos' },
  },
  {
    name: 'El Invernadero de Cristal',
    locale: 'Estación de pruebas bare-metal sin red exterior',
    puckFrame: 'Vidrieras empañadas al alba, mesas de pizarra y un maletín sellado con lacre verde.',
    visuals: { gentoo: 'img_linde_cortafuegos', alpine: 'img_bosque_espejos', alawise: 'img_finca_recibo' },
  },
] as const;

const INCIDENT_VECTORS = [
  {
    id: 'artefacto_gentoo',
    titleNoun: 'el artefacto ARM64 sin firma',
    summary: 'Se discute si un binario recién compilado en Gentoo llegó a ejecutarse fuera del recinto Alpine.',
    miniyoTactic: 'Confunde un registro de compilación en frío con tráfico activo en red.',
  },
  {
    id: 'acuse_bandeja',
    titleNoun: 'el acuse fantasma de medianoche',
    summary: 'Un asiento apócrifo asegura que un recibo abandonó la bandeja de custodia sin firma de salida.',
    miniyoTactic: 'Reescribe la misma marca horaria con dos nombres distintos para sugerir dos testigos independientes.',
  },
  {
    id: 'puerta_ntp',
    titleNoun: 'la deriva del reloj del perímetro',
    summary: 'Una alerta ruidosa atribuye a una fuga externa lo que en realidad fue un sondeo local en bucle cerrado.',
    miniyoTactic: 'Multiplica ecos de profundidad 1 cuando el investigador avanza sin cotejar el originId.',
  },
  {
    id: 'sello_custodia',
    titleNoun: 'la copia espejo del inventario',
    summary: 'Dos índices casi idénticos se contradicen sobre si la carpeta de pruebas fue alterada durante el relevo.',
    miniyoTactic: 'Oculta los archivos reales tras un alias de listado hasta que el jugador inspecciona /subroot.',
  },
  {
    id: 'paquete_alpine',
    titleNoun: 'el paquete retenido en la aduana Alpine',
    summary: 'Un parte redactado con prisas declara una exfiltración cuando el cortafuegos bloqueó el intento en origen.',
    miniyoTactic: 'Presenta una alucinación verosímil apoyada en un sello que el jugador aún no ha verificado.',
  },
] as const;

const SYS_FACT_TEMPLATES = [
  {
    fileBase: 'gentoo_build_manifest',
    artifactTitle: 'Manifiesto de compilación Gentoo (aislado)',
    fact: (tag: string) =>
      `El compilador Gentoo generó el artefacto ${tag} en modo solo-construcción (EXIT 0, sin invocación de red ni execve externo).`,
    falseClaimTitle: 'Binario ejecutado fuera del recinto Gentoo',
    falseClaim: (tag: string) =>
      `Miniyo.v2 sostiene que el artefacto ${tag} se lanzó en producción y abrió un túnel saliente desde el anfitrión.`,
    bias: 'Confusión entre compilar un artefacto y ejecutarlo en red',
  },
  {
    fileBase: 'alpine_chroot_seal',
    artifactTitle: 'Acta de confinamiento Alpine chroot',
    fact: (tag: string) =>
      `La jaula Alpine (${tag}) montó /subroot en espacio aislado con namespace de red vacío (lo únicamente).`,
    falseClaimTitle: 'Rotura del aislamiento Alpine en el relevo',
    falseClaim: (tag: string) =>
      `Un parte sin firma afirma que el contenedor aislado ${tag} heredó credenciales del host y escapó del perímetro.`,
    bias: 'Salto inductivo de presencia de archivo a privilegio del sistema',
  },
  {
    fileBase: 'kernel_audit_ledger',
    artifactTitle: 'Registro de auditoría del núcleo Excalibur',
    fact: (tag: string) =>
      `La tabla de procesos del laboratorio aislado ${tag} confirma cero sockets abiertos fuera de loopback durante toda la jornada.`,
    falseClaimTitle: 'Servicio oculto escuchando hacia el exterior',
    falseClaim: (tag: string) =>
      `El espejo asegura que un demonio no catalogado en ${tag} estableció comunicación remota con un nodo externo.`,
    bias: 'Atribución de tráfico externo a un servicio estrictamente loopback',
  },
] as const;

const DATA_FACT_TEMPLATES = [
  {
    fileBase: 'bandeja_custodia_sha',
    artifactTitle: 'Acta de custodia e integridad SHA-256',
    fact: (tag: string) =>
      `La suma criptográfica del legajo ${tag} coincide bit a bit entre la entrada y el archivo sellado en /subroot.`,
    falseClaimTitle: 'Sustitución silenciosa del folio principal',
    falseClaim: (tag: string) =>
      `Una nota apócrifa afirma que el expediente ${tag} fue reescrito y perdió su recibo original al consultarse.`,
    bias: 'Alucinación de corrupción documental sin verificación de hash',
  },
  {
    fileBase: 'libro_entradas_lacre',
    artifactTitle: 'Libro de entradas lacrado (Laboratorio Aislado)',
    fact: (tag: string) =>
      `El recibo ${tag} permanece intacto en la bandeja interna: jamás se emitió despacho saliente ni copia externa.`,
    falseClaimTitle: 'Despacho enviado sin autorización de archivo',
    falseClaim: (tag: string) =>
      `Miniyo.v2 insinúa que el paquete ${tag} fue extraído del archivo durante el cambio de turno.`,
    bias: 'Confusión entre borrador local y entrega confirmada',
  },
  {
    fileBase: 'inventario_folios_cruzado',
    artifactTitle: 'Inventario cruzado de folios numerados',
    fact: (tag: string) =>
      `Los 4 cuadernillos del lote ${tag} están completos y numerados correlativamente sin huecos ni páginas arrancadas.`,
    falseClaimTitle: 'Folio desaparecido en la rama de Datos',
    falseClaim: (tag: string) =>
      `El espejo presenta un índice truncado para ${tag} haciendo creer que falta la prueba de custodia.`,
    bias: 'Sesgo de listado incompleto antes de comprobar el inventario real',
  },
] as const;

const MONITOR_FACT_TEMPLATES = [
  {
    fileBase: 'cortafuegos_cinta_horaria',
    artifactTitle: 'Cinta horaria del cortafuegos perimetral',
    fact: (tag: string) =>
      `El cortafuegos del laboratorio ${tag} registró 0 paquetes salientes aceptados (DROP 100% hacia WAN) en la ventana observada.`,
    falseClaimTitle: 'Ventana de fuga abierta en el cortafuegos',
    falseClaim: (tag: string) =>
      `Una alarma ruidosa asegura que durante la ventana ${tag} el cortafuegos dejó pasar una ráfaga hacia internet.`,
    bias: 'Falsa interpretación de paquetes bloqueados como tráfico exitoso',
  },
  {
    fileBase: 'reloj_ntp_bucle',
    artifactTitle: 'Bitácora de sincronización horaria local',
    fact: (tag: string) =>
      `El pulso horario ${tag} operó contra el reloj local de laboratorio sin aceptar saltos externos ni paquetes no autenticados.`,
    falseClaimTitle: 'Manipulación remota del reloj de guardia',
    falseClaim: (tag: string) =>
      `Miniyo.v2 sostiene que un servidor externo alteró los sellos de tiempo de ${tag} para encubrir una salida.`,
    bias: 'Confusión entre consulta local rechazada y alteración del reloj',
  },
  {
    fileBase: 'sonda_perimetro_net',
    artifactTitle: 'Sonda pasiva de perímetro (solo lectura)',
    fact: (tag: string) =>
      `La sonda pasiva ${tag} verificó únicamente tramas locales internas de diagnóstico; cero conexiones salientes completadas.`,
    falseClaimTitle: 'Exfiltración silenciosa en tramas de diagnóstico',
    falseClaim: (tag: string) =>
      `El espejo califica las tramas internas de ${tag} como un canal encubierto hacia un servidor externo.`,
    bias: 'Sobreinterpretación de ruido local como ataque exógeno',
  },
] as const;

const RISK_ECHO_TEMPLATES = [
  {
    fileBase: 'eco_alawise_espejo',
    title: (srcLabel: string) => `Eco mimético disfrazado sobre ${srcLabel}`,
    statement: (srcCode: string, originId: string) =>
      `Miniyo.v2 duplica la pista de ${srcCode} bajo un aviso alarmista distinto (comparte originId ${originId}) para intentar que cuentes dos pruebas o des por verificado un recibo sin verlo.`,
    bias: 'Doble conteo de eco mimético con originId compartido',
  },
  {
    fileBase: 'reflejo_doble_sello',
    title: (srcLabel: string) => `Reflejo de doble sello en ${srcLabel}`,
    statement: (srcCode: string, originId: string) =>
      `Un segundo boletín firmado por el espejo repite exactamente el mismo evento que ${srcCode} (${originId}). Rastrear su origen delata la copia, pero no sustituye verificar el recibo original.`,
    bias: 'Ilusión de corroboración por eco de una sola fuente',
  },
  {
    fileBase: 'paradoja_origen_unico',
    title: (srcLabel: string) => `Paradoja de fuente única sobre ${srcLabel}`,
    statement: (srcCode: string, originId: string) =>
      `Aparece un testigo «independiente» que en realidad recicla la misma huella ${originId} que ${srcCode}. Hasta no contrastar el archivo real y auditar el origen, el cerco sigue abierto.`,
    bias: 'Falacia de eco circular en Análisis de Riesgo',
  },
] as const;

// ── Step 1: Fact-First Generation → Step 2: Narrative Tree Generation ───────

export function generateOriginalDossier(options?: {
  seed?: string;
  journeyNumber?: number;
  boardSize?: GoBoardSize;
  carryover?: DecisionCarryoverContext;
}): GeneratedOriginalDossier {
  const journeyNumber = Math.max(1, options?.journeyNumber ?? options?.carryover?.journeyNumber ?? 1);
  const seed = (options?.seed || mintOriginalDossierSeed(journeyNumber)).trim();
  const rng = createSeededRng(seed);

  const world = pick(rng, WORLD_SETTINGS);
  const vector = pick(rng, INCIDENT_VECTORS);
  const sysTpl = pick(rng, SYS_FACT_TEMPLATES);
  const dataTpl = pick(rng, DATA_FACT_TEMPLATES);
  const monTpl = pick(rng, MONITOR_FACT_TEMPLATES);
  const echoTpl = pick(rng, RISK_ECHO_TEMPLATES);

  const seedTag = hashSeedString(seed).toString(36).toUpperCase().slice(0, 4);
  const dirSlug = `exp_${seedTag.toLowerCase()}`;

  // Distinct, deterministic per-seed codes & stable originIds
  const sysNum = randCodeNum(rng, 11, 49);
  const dataNum = randCodeNum(rng, 51, 89);
  const monNum = randCodeNum(rng, 12, 94);

  const sysId = `SYS_${sysNum}_${seedTag}`;
  const dataId = `DAT_${dataNum}_${seedTag}`;
  const monId = `MON_${monNum}_${seedTag}`;
  const riskEchoId = `ECO_${monNum}_${seedTag}`;

  const sysCode = `S${sysNum}-${seedTag.slice(0, 2)}`;
  const dataCode = `D${dataNum}-${seedTag.slice(0, 2)}`;
  const monCode = `M${monNum}-${seedTag.slice(0, 2)}`;
  const riskEchoCode = `E${monNum}-${seedTag.slice(0, 2)}`;

  const sysOrigin = `origin_${dirSlug}_sys_${sysNum}`;
  const dataOrigin = `origin_${dirSlug}_data_${dataNum}`;
  const monOrigin = `origin_${dirSlug}_mon_${monNum}`;

  // Choose which real branch spawns the depth-1 mimetic echo (varies by seed & prior decisions!)
  const echoSourceCandidates: Array<'monitor' | 'data' | 'sys'> = ['monitor', 'data', 'sys'];
  let echoSourceBranch: 'monitor' | 'data' | 'sys' = pick(rng, echoSourceCandidates);
  if (
    options?.carryover?.prioritizedBranch &&
    (options.carryover.prioritizedBranch === 'monitor' ||
      options.carryover.prioritizedBranch === 'data' ||
      options.carryover.prioritizedBranch === 'sys') &&
    rng() < 0.65
  ) {
    // Decisions shape future situations: Miniyo.v2 adapts by placing its echo on the branch the player relied on!
    echoSourceBranch = options.carryover.prioritizedBranch;
  }

  const entryBranch: 'sys' | 'data' = rng() < 0.5 ? 'sys' : 'data';

  const sysSubrootPath = `/subroot/${dirSlug}/${sysTpl.fileBase}_${sysNum}.log`;
  const dataSubrootPath = `/subroot/${dirSlug}/${dataTpl.fileBase}_${dataNum}.txt`;
  const monSubrootPath = `/subroot/${dirSlug}/${monTpl.fileBase}_${monNum}.txt`;
  const echoSubrootPath = `/subroot/${dirSlug}/${echoTpl.fileBase}_${monNum}.echo`;

  const sysFactText = sysTpl.fact(`${sysCode}/${seedTag}`);
  const dataFactText = dataTpl.fact(`${dataCode}/${seedTag}`);
  const monFactText = monTpl.fact(`${monCode}/${seedTag}`);

  const echoSourceMeta =
    echoSourceBranch === 'sys'
      ? { id: sysId, code: sysCode, originId: sysOrigin, label: 'Sistemas' }
      : echoSourceBranch === 'data'
        ? { id: dataId, code: dataCode, originId: dataOrigin, label: 'Datos' }
        : { id: monId, code: monCode, originId: monOrigin, label: 'Monitorización' };

  const carryoverNote = options?.carryover
    ? options.carryover.auditedEchoBeforeClaim
      ? `Continuidad de decisiones (Jornada ${journeyNumber}): como en la jornada previa auditaste el eco antes de fallar, Miniyo.v2 traslada ahora su reflejo sobre ${echoSourceMeta.label}.`
      : options.carryover.hadRectifiedFault
        ? `Continuidad de decisiones (Jornada ${journeyNumber}): tras tu enmienda en la jornada previa, el nuevo expediente exige verificar el recibo de ${echoSourceMeta.label} antes de dar por cerrado el eco.`
        : `Continuidad de decisiones (Jornada ${journeyNumber}): tus rutas previas en ${options.carryover.prioritizedBranch.toUpperCase()} configuran un nuevo expediente independiente con pruebas frescas.`
    : null;

  const facts: VerifiableFactItem[] = [
    {
      id: `fact_sys_${seedTag}`,
      branch: 'sys',
      stage: 'gentoo',
      originId: sysOrigin,
      evidenceId: sysId,
      evidenceCode: sysCode,
      subrootPath: sysSubrootPath,
      factStatement: sysFactText,
      contradictionStatement: sysTpl.falseClaim(`${sysCode}/${seedTag}`),
      artifactTitle: sysTpl.artifactTitle,
      artifactBody: [
        `# LABORATORIO AISLADO EXCALIBUR · EXPEDIENTE ${seed}`,
        `CODIGO: ${sysCode} | RAMA: SYS | ETAPA: GENTOO`,
        `ORIGIN_ID: ${sysOrigin}`,
        `HECHO_VERIFICABLE: ${sysFactText}`,
        `ESTADO: SOLO LECTURA · ENTORNO FICTICIO AUTORIZADO`,
      ].join('\n'),
    },
    {
      id: `fact_data_${seedTag}`,
      branch: 'data',
      stage: 'alpine',
      originId: dataOrigin,
      evidenceId: dataId,
      evidenceCode: dataCode,
      subrootPath: dataSubrootPath,
      factStatement: dataFactText,
      contradictionStatement: dataTpl.falseClaim(`${dataCode}/${seedTag}`),
      artifactTitle: dataTpl.artifactTitle,
      artifactBody: [
        `# CUSTODIA DE ARCHIVO · EXPEDIENTE ${seed}`,
        `CODIGO: ${dataCode} | RAMA: DATA | ETAPA: ALPINE`,
        `ORIGIN_ID: ${dataOrigin}`,
        `HECHO_VERIFICABLE: ${dataFactText}`,
        `INTEGRIDAD: VERIFICADA SIN FUGA EXTERNA`,
      ].join('\n'),
    },
    {
      id: `fact_mon_${seedTag}`,
      branch: 'monitor',
      stage: 'alpine',
      originId: monOrigin,
      evidenceId: monId,
      evidenceCode: monCode,
      subrootPath: monSubrootPath,
      factStatement: monFactText,
      contradictionStatement: monTpl.falseClaim(`${monCode}/${seedTag}`),
      artifactTitle: monTpl.artifactTitle,
      artifactBody: [
        `# PERIMETRO Y CORTAFUEGOS · EXPEDIENTE ${seed}`,
        `CODIGO: ${monCode} | RAMA: MONITOR | ETAPA: ALPINE`,
        `ORIGIN_ID: ${monOrigin}`,
        `HECHO_VERIFICABLE: ${monFactText}`,
        `TRAFICO_WAN: 0 PAQUETES ACEPTADOS`,
      ].join('\n'),
    },
    {
      id: `fact_risk_${seedTag}`,
      branch: 'risk_analysis',
      stage: 'alawise',
      originId: echoSourceMeta.originId,
      evidenceId: riskEchoId,
      evidenceCode: riskEchoCode,
      subrootPath: echoSubrootPath,
      factStatement: `El boletín ${riskEchoCode} es un eco mimético de profundidad 1 que recicla ${echoSourceMeta.originId} (${echoSourceMeta.code}); rastrearlo no sustituye verificar el recibo real.`,
      contradictionStatement: echoTpl.statement(echoSourceMeta.code, echoSourceMeta.originId),
      artifactTitle: echoTpl.title(echoSourceMeta.label),
      artifactBody: [
        `# ANALISIS DE RIESGO · DETECCION DE ECO MIMETICO (${seed})`,
        `CODIGO_ECO: ${riskEchoCode} | RAMA: RISK_ANALYSIS | ETAPA: ALAWISE`,
        `ORIGIN_ID_COMPARTIDO: ${echoSourceMeta.originId}`,
        `AVISO: Este archivo es un eco de ${echoSourceMeta.code}. NO cuenta como segunda prueba ni otorga credito del recibo original.`,
      ].join('\n'),
    },
  ];

  // Calculate exact minimum solvable op cost (entry -> visit 3 remaining stages -> close = 7 ops max)
  // Plus generous safety margin for revisits & /subroot exploration so EVERY seed is strictly solvable within budget.
  const stepCosts = {
    step1: 2,
    step2: 2,
    step3: 2,
    stepClose: 1,
  };
  const minSolvableOpCost = stepCosts.step1 + stepCosts.step2 + stepCosts.step3 + stepCosts.stepClose; // 7 ops
  const opBudget = minSolvableOpCost + 9 + Math.floor(rng() * 5); // 16..20 ops (>= minSolvableOpCost + 9)

  const recommendedBoardSize: GoBoardSize =
    options?.boardSize ??
    (journeyNumber >= 3 ? 13 : options?.carryover?.auditedEchoBeforeClaim ? 13 : 9);

  const factGraph: CaseFactGraph = {
    seed,
    journeyNumber,
    isolatedLabLabel: `Excalibur-Lab-${seedTag} (entorno aislado autorizado)`,
    worldSetting: {
      name: world.name,
      locale: world.locale,
      puckFrame: world.puckFrame,
      incidentVector: vector.summary,
      miniyoTactic: vector.miniyoTactic,
      marianeFocus:
        'Mariane ayuda a cotejar recibos y originId sin revelar evidencias no descubiertas ni resolver el caso por ti.',
    },
    entryBranch,
    echoSourceBranch,
    facts,
    echoOriginId: echoSourceMeta.originId,
    echoEvidenceId: riskEchoId,
    echoEvidenceCode: riskEchoCode,
    echoSubrootPath,
    minSolvableOpCost,
    opBudget,
    carryoverNote,
  };

  // Build Evidences map from Fact Graph
  const evidences: Record<string, TreeEvidenceSpec> = {
    [sysId]: {
      id: sysId,
      code: sysCode,
      stage: 'gentoo',
      branch: 'sys',
      originId: sysOrigin,
      title: sysTpl.artifactTitle,
      excerpt: sysFactText,
      subrootPath: sysSubrootPath,
      subrootContent: facts[0].artifactBody,
      factSummary: sysFactText,
    },
    [dataId]: {
      id: dataId,
      code: dataCode,
      stage: 'alpine',
      branch: 'data',
      originId: dataOrigin,
      title: dataTpl.artifactTitle,
      excerpt: dataFactText,
      subrootPath: dataSubrootPath,
      subrootContent: facts[1].artifactBody,
      factSummary: dataFactText,
    },
    [monId]: {
      id: monId,
      code: monCode,
      stage: 'alpine',
      branch: 'monitor',
      originId: monOrigin,
      title: monTpl.artifactTitle,
      excerpt: monFactText,
      subrootPath: monSubrootPath,
      subrootContent: facts[2].artifactBody,
      factSummary: monFactText,
    },
    [riskEchoId]: {
      id: riskEchoId,
      code: riskEchoCode,
      stage: 'alawise',
      branch: 'risk_analysis',
      originId: echoSourceMeta.originId,
      mimetic: true,
      title: echoTpl.title(echoSourceMeta.label),
      excerpt: facts[3].factStatement,
      subrootPath: echoSubrootPath,
      subrootContent: facts[3].artifactBody,
      factSummary: facts[3].factStatement,
    },
  };

  // Build Virtual /subroot Filesystem directly from the Fact Graph
  const virtualFiles: Record<string, string> = {
    [`/subroot/${dirSlug}/indice_expediente.txt`]: [
      `EXPEDIENTE ORIGINAL: ${seed} (Jornada ${journeyNumber})`,
      `ESCENARIO (Puck): ${world.name} — ${world.locale}`,
      `INCIDENTE: ${vector.summary}`,
      `ARCHIVOS DISPONIBLES EN /subroot/${dirSlug}/:`,
      `  - ${sysSubrootPath.split('/').pop()}  (Rama SYS · Gentoo)`,
      `  - ${dataSubrootPath.split('/').pop()}  (Rama DATA · Alpine)`,
      `  - ${monSubrootPath.split('/').pop()}  (Rama MONITOR · Alpine)`,
      `  - ${echoSubrootPath.split('/').pop()}  (Rama RISK · Eco AlaWise)`,
      `NOTA: Usa "cat <ruta>" para inspeccionar un archivo y añadir su prueba al cuaderno unificado.`,
    ].join('\n'),
    [sysSubrootPath]: facts[0].artifactBody,
    [dataSubrootPath]: facts[1].artifactBody,
    [monSubrootPath]: facts[2].artifactBody,
    [echoSubrootPath]: facts[3].artifactBody,
  };

  // Build Claims directly from Fact Graph contradictions (all 4 invariant branches)
  const initialClaims: FalseClaimEntity[] = [
    {
      id: `claim_${dirSlug}_sys`,
      branch: 'sys',
      claimType: 'false_fact',
      title: sysTpl.falseClaimTitle,
      statement: facts[0].contradictionStatement,
      originId: sysOrigin,
      mimetic: false,
      depth: 0,
      libertiesRequired: [sysId],
      appliedLiberties: [],
      discredited: false,
      cognitiveBias: sysTpl.bias,
      rectificationHint: `Descubre ${sysCode} en /subroot (${sysSubrootPath}) o en el tramo Gentoo y aplícalo en la Mesa de Cerco.`,
      hasConsolidatedReceipt: true,
    },
    {
      id: `claim_${dirSlug}_data`,
      branch: 'data',
      claimType: 'hallucination',
      title: dataTpl.falseClaimTitle,
      statement: facts[1].contradictionStatement,
      originId: dataOrigin,
      mimetic: false,
      depth: 0,
      libertiesRequired: [dataId],
      appliedLiberties: [],
      discredited: false,
      cognitiveBias: dataTpl.bias,
      rectificationHint: `Verifica el recibo ${dataCode} en /subroot (${dataSubrootPath}) o en el tramo Alpine para rodear esta alucinación.`,
      hasConsolidatedReceipt: true,
    },
    {
      id: `claim_${dirSlug}_mon`,
      branch: 'monitor',
      claimType: 'false_fact',
      title: monTpl.falseClaimTitle,
      statement: facts[2].contradictionStatement,
      originId: monOrigin,
      mimetic: false,
      depth: 0,
      libertiesRequired: [monId],
      appliedLiberties: [],
      discredited: false,
      cognitiveBias: monTpl.bias,
      rectificationHint: `Inspecciona ${monCode} en /subroot (${monSubrootPath}) para comprobar la cinta del cortafuegos.`,
      hasConsolidatedReceipt: true,
    },
    {
      id: `claim_${dirSlug}_risk`,
      branch: 'risk_analysis',
      claimType: 'mimetic_echo',
      title: echoTpl.title(echoSourceMeta.label),
      statement: facts[3].contradictionStatement,
      originId: echoSourceMeta.originId,
      mimetic: true,
      depth: 1,
      // Strict invariant: requires BOTH the real non-mimetic source evidence AND auditing the shared originId!
      libertiesRequired: [echoSourceMeta.id, 'audit_origin'],
      appliedLiberties: [],
      discredited: false,
      cognitiveBias: echoTpl.bias,
      rectificationHint: `Rastrear el origen (${echoSourceMeta.originId}) no basta: necesitas además tener verificado el recibo real ${echoSourceMeta.code} en tu cuaderno.`,
      hasConsolidatedReceipt: false,
    },
  ];

  // Step 2: Build Narrative Story Tree from the Fact Graph (Gentoo → Alpine → AlaWise)
  // Topology varies genuinely with `entryBranch` and `echoSourceBranch`!
  const sceneGentooId = `sc_${dirSlug}_gentoo`;
  const sceneAlpineDataId = `sc_${dirSlug}_alpine_data`;
  const sceneAlpineMonId = `sc_${dirSlug}_alpine_mon`;
  const sceneAlawiseId = `sc_${dirSlug}_alawise`;

  const sceneGentoo: TreeSceneSpec = {
    id: sceneGentooId,
    index: 1,
    stage: 'gentoo',
    branch: 'sys',
    title: `${world.name} · Tramo Gentoo (${sysCode})`,
    visualRef: world.visuals.gentoo,
    puckVisualAnchor: `${world.puckFrame} · Expediente ${seed}.`,
    revealsEvidenceIds: entryBranch === 'sys' ? [sysId] : [],
    body: [
      `Puck abre el expediente original ${seed} en ${world.name} (${world.locale}): ${vector.summary}`,
      entryBranch === 'sys'
        ? `Sobre el escritorio ya asoma el parte inicial de Sistemas (${sysCode}), pero las pruebas de Datos y Monitorización esperan en el laberinto /subroot/${dirSlug}/ o avanzando hacia Alpine.`
        : `Miniyo.v2 ha escondido los partes de Gentoo tras el listado de /subroot/${dirSlug}/: puedes inspeccionar ${sysSubrootPath} en consola o abrir la carpeta de custodia Alpine para reunir tu primera prueba.`,
      ...(carryoverNote ? [carryoverNote] : []),
    ],
    marianeNote: `Empieza cotejando qué pruebas ya constan en tu cuaderno y cuáles faltan en /subroot/${dirSlug}/. No aceptes ninguna fuga sin recibo.`,
    options: [
      ...(entryBranch === 'data'
        ? [
            {
              id: `opt_${dirSlug}_reveal_sys`,
              label: `Inspeccionar el manifiesto Gentoo en el taller (${sysCode})`,
              nextSceneId: sceneGentooId,
              branch: 'sys' as const,
              opCost: 1,
              emitsReceipts: [sysId],
              marianePositiveFeedback: `Has incorporado ${sysCode} al cuaderno unificado sin precipitar conclusiones.`,
            },
          ]
        : []),
      ...(entryBranch === 'sys'
        ? [
            {
              id: `opt_${dirSlug}_to_mon`,
              label: `Cruzar primero al cortafuegos Alpine · Monitorización (${monCode})`,
              nextSceneId: sceneAlpineMonId,
              branch: 'monitor' as const,
              opCost: stepCosts.step1,
              emitsReceipts: [monId],
              marianePositiveFeedback: `Cinta horaria ${monCode} en mano: compárala con los avisos del espejo.`,
            },
            {
              id: `opt_${dirSlug}_to_data`,
              label: `Descender al recinto Alpine · Custodia de Datos (${dataCode})`,
              nextSceneId: sceneAlpineDataId,
              branch: 'data' as const,
              opCost: stepCosts.step1,
              emitsReceipts: [dataId],
              marianePositiveFeedback: `Recibo ${dataCode} registrado: ahora puedes contrastarlo en la Mesa de Cerco.`,
            },
          ]
        : [
            {
              id: `opt_${dirSlug}_to_data`,
              label: `Descender primero al recinto Alpine · Custodia de Datos (${dataCode})`,
              nextSceneId: sceneAlpineDataId,
              branch: 'data' as const,
              opCost: stepCosts.step1,
              emitsReceipts: [dataId],
              marianePositiveFeedback: `Recibo ${dataCode} registrado: ahora puedes contrastarlo en la Mesa de Cerco.`,
            },
            {
              id: `opt_${dirSlug}_to_mon`,
              label: `Cruzar al cortafuegos Alpine · Monitorización (${monCode})`,
              nextSceneId: sceneAlpineMonId,
              branch: 'monitor' as const,
              opCost: stepCosts.step1,
              emitsReceipts: [monId],
              marianePositiveFeedback: `Cinta horaria ${monCode} en mano: compárala con los avisos del espejo.`,
            },
          ]),
      {
        id: `opt_${dirSlug}_trap_escape`,
        label: 'Asumir la fuga externa antes de contrastar el cortafuegos',
        nextSceneId: entryBranch === 'sys' ? sceneAlpineMonId : sceneAlpineDataId,
        branch: 'sys',
        opCost: 2,
        triggersFault: 'unbacked_escape_claim',
      },
    ],
  };

  const sceneAlpineData: TreeSceneSpec = {
    id: sceneAlpineDataId,
    index: 2,
    stage: 'alpine',
    branch: 'data',
    title: `Recinto Alpine · Custodia y Bandeja (${dataCode})`,
    visualRef: world.visuals.alpine,
    puckVisualAnchor: `Mesa de archivo en ${world.locale} con recibo ${dataCode} bajo lámpara de bronce.`,
    revealsEvidenceIds: [dataId],
    body: [
      `Dentro del recinto Alpine examinas la rama de Datos: ${dataFactText}`,
      `Miniyo.v2 intenta confundir el orden de lectura afirmando: «${facts[1].contradictionStatement}». Recuerda que volver a Gentoo para cotejar nunca resta perfección a tu defensa.`,
    ],
    marianeNote: `Ya tienes ${dataCode} en tu cuaderno unificado. Contrasta en la Mesa de Cerco o pasa a Monitorización para recoger ${monCode}.`,
    options: [
      {
        id: `opt_${dirSlug}_data_to_mon`,
        label: `Llevar el cotejo hacia Monitorización (${monCode})`,
        nextSceneId: sceneAlpineMonId,
        branch: 'monitor',
        opCost: stepCosts.step2,
        emitsReceipts: [monId],
        resolvesProofOriginId: dataOrigin,
        marianePositiveFeedback: `Custodia ${dataCode} contrastada; avanzas a la cinta horaria ${monCode}.`,
      },
      {
        id: `opt_${dirSlug}_data_to_alawise`,
        label: `Saltar al claro AlaWise · Análisis de Riesgo (${riskEchoCode})`,
        nextSceneId: sceneAlawiseId,
        branch: 'risk_analysis',
        opCost: stepCosts.step2,
      },
      {
        id: `opt_${dirSlug}_data_back_gentoo`,
        label: 'Volver al tramo Gentoo para releer el parte de Sistemas (sin penalización)',
        nextSceneId: sceneGentooId,
        branch: 'sys',
        opCost: 1,
        isRevisit: true,
        returnToRoot: true,
        marianePositiveFeedback: 'Cotejo limpio: regresar para comprobar datos nunca penaliza tu defensa.',
      },
    ],
  };

  const sceneAlpineMon: TreeSceneSpec = {
    id: sceneAlpineMonId,
    index: 3,
    stage: 'alpine',
    branch: 'monitor',
    title: `Perímetro Alpine · Monitorización (${monCode})`,
    visualRef: world.visuals.alpine,
    puckVisualAnchor: `Reloj regulador y sonda de perímetro mostrando la cinta ${monCode}.`,
    revealsEvidenceIds: [monId],
    echoOriginId: echoSourceMeta.originId,
    body: [
      `La inspección del perímetro arroja un hecho directo: ${monFactText}`,
      `En el margen del informe parpadea un aviso espejo (${riskEchoCode}) que intenta duplicar el origen ${echoSourceMeta.originId}. Rastrear su origen delata la copia, pero solo verificar el recibo real ${echoSourceMeta.code} cierra la prueba.`,
    ],
    marianeNote: `Cuidado con el eco ${riskEchoCode}: comparte ${echoSourceMeta.originId} con ${echoSourceMeta.code}. No lo cuentes como segunda prueba.`,
    options: [
      {
        id: `opt_${dirSlug}_mon_to_alawise`,
        label: `Entrar en AlaWise para aislar el eco ${riskEchoCode} (Rama Análisis de Riesgo)`,
        nextSceneId: sceneAlawiseId,
        branch: 'risk_analysis',
        opCost: stepCosts.step3,
        emitsReceipts: [riskEchoId],
        marianePositiveFeedback: `Has llevado el rastro del eco al tramo AlaWise; ahora coteja su originId en la Mesa de Cerco.`,
      },
      {
        id: `opt_${dirSlug}_mon_to_data`,
        label: `Revisar la bandeja de Datos (${dataCode}) antes de entrar en AlaWise`,
        nextSceneId: sceneAlpineDataId,
        branch: 'data',
        opCost: 1,
        emitsReceipts: [dataId],
        isRevisit: true,
      },
      {
        id: `opt_${dirSlug}_mon_double_trap`,
        label: `Contar ${echoSourceMeta.code} y el eco ${riskEchoCode} como dos pruebas independientes`,
        nextSceneId: sceneAlawiseId,
        branch: 'risk_analysis',
        opCost: 2,
        triggersFault: 'echo_double_count',
      },
    ],
  };

  const sceneAlawise: TreeSceneSpec = {
    id: sceneAlawiseId,
    index: 4,
    stage: 'alawise',
    branch: 'risk_analysis',
    title: `Claro AlaWise · Contraste Final (${seed})`,
    visualRef: world.visuals.alawise,
    puckVisualAnchor: `Linterna esmeralda sobre el espejo dividido del expediente ${seed}.`,
    revealsEvidenceIds: [riskEchoId],
    echoOriginId: echoSourceMeta.originId,
    isTerminal: true,
    body: [
      `Aquí confluyen el laberinto /subroot y la Mesa de Cerco: ${vector.miniyoTactic}`,
      `Para cerrar el expediente original ${seed}, desacredita las afirmaciones abiertas de las 4 ramas (Datos, Sistemas, Monitorización y Análisis de Riesgo) aplicando tus pruebas verificadas y cotejando el originId del eco ${riskEchoCode}.`,
    ],
    marianeNote: `Yo solo te ayudo a cotejar; la decisión final es tuya. Si falta alguna prueba, consúltala en /subroot/${dirSlug}/ sin perder lo ya verificado.`,
    options: [
      {
        id: `opt_${dirSlug}_alawise_rectify`,
        label: 'Enmendar faltas pendientes y preparar el cierre del expediente',
        nextSceneId: sceneAlawiseId,
        branch: 'risk_analysis',
        opCost: stepCosts.stepClose,
        rectifiesLastFault: true,
        marianePositiveFeedback: 'Enmienda registrada; comprueba en la Mesa de Cerco que las 4 ramas queden en 0 libertades.',
      },
      {
        id: `opt_${dirSlug}_alawise_back_data`,
        label: `Volver a Alpine · Datos (${dataCode}) sin penalización`,
        nextSceneId: sceneAlpineDataId,
        branch: 'data',
        opCost: 1,
        isRevisit: true,
      },
      {
        id: `opt_${dirSlug}_alawise_back_root`,
        label: 'Regresar al tramo Gentoo con recibos protegidos',
        nextSceneId: sceneGentooId,
        branch: 'sys',
        opCost: 1,
        isRevisit: true,
        returnToRoot: true,
      },
    ],
  };

  const orderedScenes: TreeSceneSpec[] =
    entryBranch === 'sys'
      ? [
          { ...sceneGentoo, index: 1 },
          { ...sceneAlpineMon, index: 2 },
          { ...sceneAlpineData, index: 3 },
          { ...sceneAlawise, index: 4 },
        ]
      : [
          { ...sceneGentoo, index: 1 },
          { ...sceneAlpineData, index: 2 },
          { ...sceneAlpineMon, index: 3 },
          { ...sceneAlawise, index: 4 },
        ];

  const treeId = `exp_${seed.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
  const tree: StoryTreeSpec = {
    schemaVersion: 't42-story-tree-v1',
    id: treeId,
    title: `${world.name} · ${vector.titleNoun}`,
    subtitle: `Expediente original ${seed} (Jornada ${journeyNumber}) · Gentoo → Alpine → AlaWise · ${opBudget} ops`,
    caseBadge: `Expediente ${seed} · J${journeyNumber}`,
    dossierSeed: seed,
    opBudget,
    journeyInitial: journeyNumber,
    minSolvableOpCost,
    factGraph,
    virtualFiles,
    invariantBranches: ['data', 'sys', 'monitor', 'risk_analysis'],
    evidences,
    initialClaims,
    scenes: orderedScenes,
  };

  return {
    seed,
    factGraph,
    tree,
    recommendedBoardSize,
  };
}

// ── Unified /subroot Command Resolver for Generated Original Expedientes ────

export function resolveExpedienteSubrootCommand(params: {
  command: string;
  cwd: string;
  aliasActive: boolean;
  tree: StoryTreeSpec;
}): SubrootCommandResolution {
  const virtualFiles = params.tree.virtualFiles;
  if (!virtualFiles || Object.keys(virtualFiles).length === 0) {
    return {
      handled: false,
      nextCwd: params.cwd,
      nextAliasActive: params.aliasActive,
      outputLines: [],
      discoveredEvidenceIds: [],
    };
  }

  const raw = params.command.trim();
  const lower = raw.toLowerCase();
  const allPaths = Object.keys(virtualFiles).sort();
  const firstDir = allPaths[0]?.split('/').slice(0, 3).join('/') || '/subroot';

  if (lower === 'pwd') {
    return {
      handled: true,
      nextCwd: params.cwd || firstDir,
      nextAliasActive: params.aliasActive,
      outputLines: [{ type: 'output', text: params.cwd || firstDir }],
      discoveredEvidenceIds: [],
    };
  }

  if (lower === 'alias') {
    return {
      handled: true,
      nextCwd: params.cwd,
      nextAliasActive: params.aliasActive,
      outputLines: [
        {
          type: 'output',
          text: params.aliasActive
            ? "alias ls='ls --hide=*.echo --hide=*_seal*'  # Miniyo.v2 filtra parte del listado. Usa: unalias ls"
            : '# Sin alias activos: el listado de /subroot muestra todos los archivos reales del expediente.',
        },
      ],
      discoveredEvidenceIds: [],
    };
  }

  if (lower === 'unalias ls') {
    return {
      handled: true,
      nextCwd: params.cwd,
      nextAliasActive: false,
      outputLines: [
        {
          type: 'clue',
          text: 'Alias ls neutralizado: ahora el listado de /subroot muestra todas las pruebas y ecos del expediente.',
        },
      ],
      discoveredEvidenceIds: [],
    };
  }

  if (lower === 'ls' || lower.startsWith('ls ')) {
    const visible = allPaths.filter((p) => (!params.aliasActive ? true : !p.endsWith('.echo')));
    const lines = visible.map((p) => `  ${p}`);
    if (params.aliasActive && visible.length < allPaths.length) {
      lines.push('  [Nota: existe un alias activo sobre ls; ejecuta "alias" o "unalias ls" para ver archivos ocultos.]');
    }
    return {
      handled: true,
      nextCwd: firstDir,
      nextAliasActive: params.aliasActive,
      outputLines: [{ type: 'output', text: lines.join('\n') }],
      discoveredEvidenceIds: [],
    };
  }

  if (lower === 'volver_campamento' || lower === 'cd /subroot' || lower === 'cd') {
    return {
      handled: true,
      nextCwd: '/subroot',
      nextAliasActive: params.aliasActive,
      outputLines: [{ type: 'output', text: 'Regreso seguro a /subroot (cuaderno y recibos intactos).' }],
      discoveredEvidenceIds: [],
    };
  }

  if (lower.startsWith('cat ') || lower.startsWith('sha256sum ') || lower.startsWith('grep ')) {
    const tokens = raw.split(/\s+/).slice(1);
    const targetArg = tokens[tokens.length - 1] || '';
    const matchedPath = allPaths.find(
      (p) => p === targetArg || p.endsWith(`/${targetArg}`) || p.toLowerCase().includes(targetArg.toLowerCase()),
    );

    if (!matchedPath) {
      return {
        handled: false,
        nextCwd: params.cwd,
        nextAliasActive: params.aliasActive,
        outputLines: [],
        discoveredEvidenceIds: [],
      };
    }

    const content = virtualFiles[matchedPath];
    const discovered: string[] = [];
    for (const ev of Object.values(params.tree.evidences)) {
      if (ev.subrootPath === matchedPath) {
        discovered.push(ev.id);
      }
    }

    const outputLines: Array<{ type: 'output' | 'clue' | 'error'; text: string }> = [
      {
        type: 'output',
        text: lower.startsWith('sha256sum ')
          ? `${hashSeedString(content).toString(16).padStart(8, '0')}e42f9a1c  ${matchedPath}`
          : content,
      },
    ];
    if (discovered.length > 0) {
      const codes = discovered.map((id) => params.tree.evidences[id]?.code || id);
      outputLines.push({
        type: 'clue',
        text: `Cuaderno unificado actualizado: hallazgo [${codes.join(', ')}] descubierto en ${matchedPath} y listo para contrastar en la Mesa de Cerco.`,
      });
    }

    return {
      handled: true,
      nextCwd: firstDir,
      nextAliasActive: params.aliasActive,
      outputLines,
      discoveredEvidenceIds: discovered,
    };
  }

  return {
    handled: false,
    nextCwd: params.cwd,
    nextAliasActive: params.aliasActive,
    outputLines: [],
    discoveredEvidenceIds: [],
  };
}
