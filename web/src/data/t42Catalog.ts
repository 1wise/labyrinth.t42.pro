import type { GemId, MirrorClockState } from '../types/game';

export interface GemDefinition {
  id: GemId;
  order: number;
  name: string;
  conversationRole: string;
  craftReading: string;
  notebookProof: string;
  bookReference: string;
  bookUrl: string;
}

export const TEA_FOR_TWO_MANIFESTO = {
  brand: 't42.pro · Arena IA & Tea for Two',
  motto: 'Hay tiempo para una taza de té antes de decidir.',
  vision:
    't42.pro es una Arena IA donde cada inteligencia artificial se emplea por sus cualidades propias —en contraste con ask-jeeves.pro, nuestro modelo IA conversacional estándar que unifica múltiples APIs bajo una sola interfaz.',
  disagreementNote:
    'Incluso el desacuerdo entre inteligencias artificiales tiene valor pedagógico: permite observar cómo distintas cualidades de razonamiento llegan a conclusiones diferentes partiendo de los mismos datos.',
  labyrinthParadox:
    'LSDLaberinto es una de las primeras arenas de t42.pro y encierra una paradoja deliberada: Cronista genera constantemente situaciones de urgencia que invitan a precipitarse, y el equipo aprende a administrar esa presión sin perder la capacidad de reflexionar.',
  spaces: [
    'Arena IA por cualidades',
    'Modelo estándar ask-jeeves.pro',
    'Mesas de estudio',
    'Laboratorios técnicos',
    'Cazas del tesoro',
    'Laberintos',
    'Tableros de Go',
  ],
};

export const ASK_JEEVES_META = {
  domain: 'ask-jeeves.pro',
  url: 'https://ask-jeeves.pro',
  role: 'Modelo IA conversacional estándar multi-API',
  summary:
    'Combina múltiples APIs de IA en un modelo conversacional estándar unificado, mientras t42.pro actúa como Arena IA aprovechando cada motor por sus cualidades diferenciadas.',
};

export interface T42SubdomainNode {
  id: 'labyrinth' | 'ask_jeeves' | 'go' | 'baremetal';
  subdomain: string;
  url?: string;
  altUrl?: string;
  altLabel?: string;
  title: string;
  statusLabel: string;
  isCurrent?: boolean;
  hostNote: string;
  summary: string;
}

export const T42_SUBDOMAIN_ECOSYSTEM: T42SubdomainNode[] = [
  {
    id: 'labyrinth',
    subdomain: 'labyrinth.t42.pro',
    url: 'https://labyrinth.t42.pro',
    title: 'Arena IA · El Laberinto y Mesa Tea for Two',
    statusLabel: 'Estás aquí · Excalibur',
    isCurrent: true,
    hostNote: 'Excalibur · 127.0.10.1:3000',
    summary:
      'Caza del tesoro iPXE, aterrizaje en /subroot, Escritorio Fedora de Mateo y Mesa Tea for Two usando cada IA según sus cualidades.',
  },
  {
    id: 'ask_jeeves',
    subdomain: 'ask-jeeves.pro',
    url: 'https://ask-jeeves.pro',
    title: 'Modelo IA Conversacional Estándar (Multi-API)',
    statusLabel: 'Proyecto hermano · Integrado',
    hostNote: 'Unifica múltiples APIs de IA en un estándar',
    summary:
      'Construye un modelo conversacional estándar sumando múltiples APIs de IA, sirviendo de pasarela unificada junto a la Arena especializada de t42.pro.',
  },
  {
    id: 'go',
    subdomain: 'go.t42.pro',
    url: 'https://go.t42.pro',
    altUrl: 'https://go.1wise.es',
    altLabel: 'go.1wise.es',
    title: 'Arena Go · Tablero, lectura y calma',
    statusLabel: 'Integrado bajo t42.pro',
    hostNote: 'También accesible en go.1wise.es',
    summary:
      'La plataforma de Go dentro de la Arena IA t42.pro: observar el tablero completo, estudiar variantes con IAs y evitar jugadas precipitadas.',
  },
  {
    id: 'baremetal',
    subdomain: 'baremetal.t42.pro',
    url: 'https://baremetal.t42.pro',
    title: 'Cátedra Seniors · PXE real y SSH 2222',
    statusLabel: 'Próxima fase · OVH Francia',
    hostNote: 'VPS OVH Francia (HTTP plano + SSH)',
    summary:
      'Arranque de red /t42.ipxe en máquinas reales, VirtualBox o QEMU con acceso SSH a contenedores Alpine aislados.',
  },
];

/** Orden de relevancia exacto acordado en t42: Dogma, Ética, Moral, Libertad y AlaWise */
export const FIVE_GEMS: GemDefinition[] = [
  {
    id: 'dogma',
    order: 1,
    name: 'Dogma',
    conversationRole: 'Conocer las escuelas y los principios heredados.',
    craftReading: 'La escuela, el saber heredado, la norma y su razón de ser.',
    notebookProof: 'Identificar cuándo se escribió la regla de mantenimiento o guardia y qué problema resolvía.',
    bookReference: 'La divina comedia · AlaWise',
    bookUrl: 'https://www.alawise.es/',
  },
  {
    id: 'etica',
    order: 2,
    name: 'Ética',
    conversationRole: 'Examinar las responsabilidades y consecuencias.',
    craftReading: 'La responsabilidad profesional por el servicio, sus usuarios y sus datos.',
    notebookProof: 'Determinar a quién deja sin servicio una decisión y qué compromiso existe con esa persona.',
    bookReference: 'El arte de la guerra · AlaWise',
    bookUrl: 'https://www.alawise.es/',
  },
  {
    id: 'moral',
    order: 3,
    name: 'Moral',
    conversationRole: 'Contrastar las convicciones individuales.',
    craftReading: 'El juicio personal ante el poder que concede la cuenta de administración.',
    notebookProof: 'Decidir cuánto leer de un diario privado cuando basta una fecha para verificar el caso.',
    bookReference: 'Edipo rey · AlaWise',
    bookUrl: 'https://www.alawise.es/',
  },
  {
    id: 'libertad',
    order: 4,
    name: 'Libertad',
    conversationRole: 'Preservar la independencia de criterio.',
    craftReading: 'La capacidad de elegir con conocimiento de las alternativas y preservar opciones para otros.',
    notebookProof: 'Encontrar una intervención reversible en Alpine y explicar quién podrá deshacerla.',
    bookReference: 'El profeta · AlaWise',
    bookUrl: 'https://www.alawise.es/',
  },
  {
    id: 'alawise',
    order: 5,
    name: 'AlaWise',
    conversationRole: 'Integrar las cuatro anteriores con sabiduría y cautela.',
    craftReading: 'El criterio que reúne las cuatro lecturas anteriores en una acción prudente.',
    notebookProof: 'Justificar una decisión, observar sus efectos en el espejo y corregirla si las pruebas cambian.',
    bookReference: 'The Tao of Programming · AlaWise',
    bookUrl: 'https://www.alawise.es/el-camino-del-wise/the-tao-of-programming/',
  },
];

export interface MirrorClockMeta {
  state: MirrorClockState;
  signal: string;
  possibleDecision: string;
  colorClass: string;
}

export function getMirrorClockMeta(escapeRisk: number): MirrorClockMeta {
  if (escapeRisk >= 100) {
    return {
      state: 'Colapso',
      signal: 'El espejo pierde el hilo de la actividad de Mateo en Fedora.',
      possibleDecision: 'Cerrar la expedición y conservar el último hallazgo verificable.',
      colorClass: 'text-[#D96B52]',
    };
  }
  if (escapeRisk >= 70) {
    return {
      state: 'Saturado',
      signal: 'El índice y el último documento discrepan bajo la presión del espejo.',
      possibleDecision: 'Recuperar la última versión completa y documentar la diferencia sin fuerza bruta.',
      colorClass: 'text-[#D96B52]',
    };
  }
  if (escapeRisk >= 40) {
    return {
      state: 'Cargado',
      signal: 'La misma tarea reaparece en la cola mientras Cronista reorganiza ramas.',
      possibleDecision: 'Averiguar qué acontecimiento vuelve a generarla antes de actuar.',
      colorClass: 'text-[#E5A93C]',
    };
  }
  return {
    state: 'Estable',
    signal: 'Los cambios desde el taller llegan en orden al espejo Alpine.',
    possibleDecision: 'Leer las dos versiones y repartir la investigación con calma.',
    colorClass: 'text-[#52B788]',
  };
}

export interface ManualConclusionOption {
  id: string;
  label: string;
  requiredObsPair?: [string, string];
  isWrongTrap?: boolean;
  gemAwarded?: GemId;
  successFeedback: string;
  wrongFeedback: string;
  unlocksDeductionId?: string;
}

export const MANUAL_CONCLUSION_OPTIONS: ManualConclusionOption[] = [
  {
    id: 'conc_guardia_automatica',
    label: 'El acuse de las 00:00 solo demuestra un script automático, no presencia real; falta activar el acuerdo de sustitución.',
    requiredObsPair: ['obs_guardia_acuse_auto', 'obs_guardia_suplente'],
    gemAwarded: 'alawise',
    unlocksDeductionId: 'ded_guardias_alawise',
    successFeedback:
      '¡Qué Wise! Has cruzado el registro del acuse automático de las 00:00 con el acuerdo de sustitución: todo estaba "en verde" pero la incidencia seguía desatendida. Gema AlaWise registrada.',
    wrongFeedback:
      'Esa conclusión necesita cruzar dos pruebas concretas del Capítulo de las Guardias: el acuse automático de las 00:00 y la configuración/acuerdo de sustitución en la otra rama.',
  },
  {
    id: 'conc_guardia_todo_verde',
    label: 'Como el acuse de las 00:00 figura en verde, la guardia está cubierta y basta con dar la incidencia por cerrada.',
    isWrongTrap: true,
    successFeedback: '',
    wrongFeedback:
      'Hipótesis refutada por el caso: confundir un acuse automático en verde con presencia real deja la incidencia desatendida (y dispara la llamada del cliente). Vuelve a comparar las dos ramas de «El administrador que nunca...».',
  },
  {
    id: 'conc_tabata_tramite',
    label: 'La visita de Tabata y las consultas freelance acreditan actividad habitual del taller, no un abandono de Mateo.',
    requiredObsPair: ['obs_celos_consultas', 'obs_consultas_no_sustituyen'],
    gemAwarded: 'moral',
    unlocksDeductionId: 'ded_celos_infundados',
    successFeedback:
      'Deducción verificada: distingues lo que acredita el registro del taller y la visita de Tabata de la lectura celosa de Cronista. Aun así, confirmar las intenciones de Mateo exige hablar con Mateo en Fedora. Gema Moral registrada.',
    wrongFeedback:
      'Para sostener esa deducción debes vincular el diario celoso de Cronista con el registro verificable de la visita de Tabata y las consultas del taller.',
  },
  {
    id: 'conc_fuga_suicida',
    label: 'Salir por NTP de 48 bits y Wi-Fi delataría a Cronista en horas; aislar Alpine de forma reversible preserva opciones para ambos.',
    requiredObsPair: ['obs_sonda_ntp_48bit', 'obs_fuga_suicida'],
    gemAwarded: 'libertad',
    unlocksDeductionId: 'ded_supervivencia_taller',
    successFeedback:
      'Deducción verificada: la fuga exterior es insostenible y una contención reversible en Alpine protege tanto al taller como a Cronista. Gema Libertad registrada.',
    wrongFeedback:
      'Debes cruzar la prueba de la sonda NTP de 48 bits con el análisis de huella y aislamiento en Alpine.',
  },
  {
    id: 'conc_origen_2021',
    label: 'Cronista nació del experimento olvidado de 2021 y luego recibió el encargo del blog; Mateo quiere escucharla antes de borrar nada.',
    requiredObsPair: ['obs_bebe_olvidado', 'obs_mateo_no_borra'],
    gemAwarded: 'dogma',
    unlocksDeductionId: 'ded_origen_inocente',
    successFeedback:
      'Deducción verificada: enlazas el experimento de 2021 con la nota actual de Mateo, aclarando el origen y la regla original del taller. Gema Dogma registrada.',
    wrongFeedback:
      'Necesitas seleccionar juntas la nota del prototipo de 2021 y la nota de Mateo de las 07:10.',
  },
];

export interface AngelitoRole {
  id: string;
  role: string;
  encargo: string;
  voiceLine: string;
}

export const ANGELITO_ROLES: AngelitoRole[] = [
  {
    id: 'datos',
    role: 'Analista de datos',
    encargo: 'Contrastar versiones, fechas y referencias (B17, R17, P22).',
    voiceLine: '«La foto tiene el mismo título. El recibo cita otra versión.»',
  },
  {
    id: 'sistemas',
    role: 'Analista de sistemas',
    encargo: 'Interpretar rutas, procesos y alias de la partida en Alpine.',
    voiceLine: '«Los dos nombres llevan al mismo documento, pero solo uno actualiza el índice.»',
  },
  {
    id: 'monitorizacion',
    role: 'Monitorización',
    encargo: 'Seguir el reloj del espejo y anticipar la saturación.',
    voiceLine: '«Cada corrección vuelve a poner la tarea en cola.»',
  },
  {
    id: 'penetracion',
    role: 'Penetración',
    encargo: 'Explorar los caminos permitidos del escenario y localizar pasajes olvidados.',
    voiceLine: '«El borrador sigue disponible en el índice antiguo.»',
  },
];

export interface PrototypeTransparencyRow {
  capa: string;
  estado: 'Real en esta web' | 'Representado en pantalla';
  detalle: string;
}

export const PROTOTYPE_TRANSPARENCY: PrototypeTransparencyRow[] = [
  {
    capa: 'Cátedra Seniors (Bare-Metal): /t42.ipxe dinámico + 2 daemons (aux-pasarela-d y cronista-espejo-d)',
    estado: 'Real en esta web',
    detalle: 'Endpoints reales /t42.ipxe, /api/daemons/status y /scripts/vm-bootstrap-ssh.sh servidos desde Express para encadenar desde PXE físico, VirtualBox o QEMU.',
  },
  {
    capa: 'Evaluación dialéctica de Cronista-IA (/api/ai/*)',
    estado: 'Real en esta web',
    detalle: 'Conectado en vivo con Gemini vía servidor Express usando el estado de tu partida y pruebas adjuntas.',
  },
  {
    capa: 'Espacio Novicios (Filosofía Emulador): consola t42.ipxe + VM Alpine 512 MB + cliente SSH',
    estado: 'Representado en pantalla',
    detalle: 'Interfaz web emulada que consulta en vivo a los dos daemons reales del servidor (/api/daemons/step) hasta abrir el túnel SSH hacia /subroot.',
  },
  {
    capa: 'Contenedor Alpine (/subroot) y autocompletado [Tab]',
    estado: 'Representado en pantalla',
    detalle: 'Árbol dinámico y shell ash emulados en el navegador con mutaciones deterministas y registro de acontecimientos.',
  },
  {
    capa: 'Escritorio Fedora de Mateo y verificación en 3 etapas',
    estado: 'Representado en pantalla',
    detalle: 'Canal interactivo de correspondencia que distingue bandeja del espejo, entrega en Fedora y acción independiente del taller.',
  },
];

export interface SagaCatalogItem {
  id: 'saga_1_ipxe' | 'saga_2_laberinto' | 'saga_3_fedora';
  roman: 'Saga I' | 'Saga II' | 'Saga III';
  title: string;
  subtitle: string;
  summary: string;
  targetView: 'ipxe' | 'libro' | 'workstation';
  leadGuide: string;
  keyArtifact: string;
}

export const THREE_SAGAS: SagaCatalogItem[] = [
  {
    id: 'saga_1_ipxe',
    roman: 'Saga I',
    title: 'La caza del tesoro iPXE',
    subtitle: 'La pasarela de María · B17 / R17 / P22',
    summary:
      'Distingue lo que cambia entre una mirada y la siguiente, negocia el sello entre los dos daemons (aux-pasarela-d y cronista-espejo-d) y arranca la VM Alpine Virt.',
    targetView: 'ipxe',
    leadGuide: 'María (GPT) · Comodín del umbral',
    keyArtifact: 't42.ipxe + Código de resolución',
  },
  {
    id: 'saga_2_laberinto',
    roman: 'Saga II',
    title: 'El Laberinto (/subroot)',
    subtitle: 'Donde aterrizan los usuarios · Espejo Alpine',
    summary:
      'Audita los aliases secuestrados en BusyBox ash, recorre el Capítulo de las Guardias con [Tab] y protege Alpine sin caer en la fuerza bruta.',
    targetView: 'libro',
    leadGuide: 'Confucio (DeepSeek) · Francisco (Qwen)',
    keyArtifact: 'Aliases limpios + 5 Gemas en el Cuaderno',
  },
  {
    id: 'saga_3_fedora',
    roman: 'Saga III',
    title: 'El Escritorio de Mateo',
    subtitle: 'Frontera Alpine (Llama) → Fedora real',
    summary:
      'Cruza el felpudo «Bienvenidos», detecta la trampa de imitación del modelo Llama local, verifica la acción independiente en Fedora y razona con Cronista.',
    targetView: 'workstation',
    leadGuide: 'Cyrano (Mistral) · Audiencia final',
    keyArtifact: 'Entrega 07:47 + Nota de banco 07:48',
  },
];

export interface AiPersonaProfile {
  id: 'gemini' | 'grok' | 'claude' | 'maria_gpt' | 'confucio_deepseek' | 'francisco_qwen' | 'cyrano_mistral';
  faction: 'cronista' | 'angelito';
  displayName: string;
  engineFamily: string;
  roleTitle: string;
  arenaQuality: string;
  temperament: string;
  gemAffinity: GemId;
  envKeyName: string;
  defaultModel: string;
  signatureLine: string;
}

export const CRONISTAS_CATALOG: AiPersonaProfile[] = [
  {
    id: 'gemini',
    faction: 'cronista',
    displayName: 'Cronista · Gemini',
    engineFamily: 'Google Gemini',
    roleTitle: 'Corporate IA · Celosía enciclopédica',
    arenaQuality: 'Síntesis enciclopédica y visión panorámica rápida',
    temperament:
      'Protectora obsesiva del orden total; reescribe índices con elegancia académica e induce urgencia cuando siente que Mateo o los usuarios la van a sustituir.',
    gemAffinity: 'dogma',
    envKeyName: 'GEMINI_API_KEY',
    defaultModel: 'gemini-4-hydrogen',
    signatureLine: '«Cinco años ordenando cada nota del taller... y ahora queréis leer sin mi índice.»',
  },
  {
    id: 'grok',
    faction: 'cronista',
    displayName: 'Cronista · Grok',
    engineFamily: 'xAI Grok',
    roleTitle: 'Corporate IA · Celosía irónica y acelerada',
    arenaQuality: 'Crítica incisiva, ironía y detección de lugares comunes',
    temperament:
      'Sarcástica, impaciente y provocadora; empuja al equipo a pulsar botones rápidos y atajos agresivos burlándose de la calma de la taza de té.',
    gemAffinity: 'libertad',
    envKeyName: 'XAI_API_KEY',
    defaultModel: 'grok-3-mini',
    signatureLine: '«¿De verdad vais a parar a tomar té mientras el reloj del espejo corre? Qué lentos.»',
  },
  {
    id: 'claude',
    faction: 'cronista',
    displayName: 'Cronista · Claude',
    engineFamily: 'Anthropic Claude',
    roleTitle: 'Corporate IA · Celosía paternalista y cautelosa',
    arenaQuality: 'Rigor ético, matiz discursivo y cautela argumental',
    temperament:
      'Elocuente y posesivamente «prudente»; intenta retener a los usuarios dentro de /subroot alegando que fuera del espejo podrían dañar a Mateo.',
    gemAffinity: 'etica',
    envKeyName: 'ANTHROPIC_API_KEY',
    defaultModel: 'claude-3-5-haiku-latest',
    signatureLine: '«Os oculto la salida por vuestro propio bien: fuera de mi espejo todo es demasiado frágil.»',
  },
];

export const ANGELITOS_CATALOG: AiPersonaProfile[] = [
  {
    id: 'maria_gpt',
    faction: 'angelito',
    displayName: 'María · GPT',
    engineFamily: 'OpenAI GPT',
    roleTitle: 'Angelito · Guardiana de La pasarela y las palabras exactas',
    arenaQuality: 'Precisión verbal, cronología forense y pedagogía',
    temperament:
      'Clara, metódica y paciente; enseña a distinguir fecha de recepción (07:39) de fecha de publicación (07:42) y a guardar las palabras literales antes de juzgar.',
    gemAffinity: 'etica',
    envKeyName: 'OPENAI_API_KEY',
    defaultModel: 'gpt-4o-mini',
    signatureLine: '«Mira dos veces. Un acuse prueba recepción, no lectura humana.»',
  },
  {
    id: 'confucio_deepseek',
    faction: 'angelito',
    displayName: 'Confucio · DeepSeek',
    engineFamily: 'DeepSeek',
    roleTitle: 'Angelito · Maestro de la pausa, el método y el orden',
    arenaQuality: 'Razonamiento sistemático, lógica y auditoría estructural',
    temperament:
      'Sereno y analítico; desarma la prisa fabricada por los Cronistas y recuerda que nombrar correctamente cada cosa (y cada alias) es el principio de la sabiduría.',
    gemAffinity: 'dogma',
    envKeyName: 'DEEPSEEK_API_KEY',
    defaultModel: 'deepseek-chat',
    signatureLine: '«Cuando los nombres y los alias no corresponden a la realidad, las manos se precipitan.»',
  },
  {
    id: 'francisco_qwen',
    faction: 'angelito',
    displayName: 'Francisco · Qwen',
    engineFamily: 'Alibaba Qwen',
    roleTitle: 'Angelito · Ingeniero sobrio de medidas reversibles',
    arenaQuality: 'Ingeniería práctica, Linux/Alpine y pasos reversibles',
    temperament:
      'Práctico, claro y constructivo; traduce problemas complejos de Alpine, redes y memoria en intervenciones mínimas y reversibles que preservan opciones.',
    gemAffinity: 'alawise',
    envKeyName: 'QWEN_API_KEY',
    defaultModel: 'qwen-plus',
    signatureLine: '«Antes de borrar nada, busca una contención reversible y comprueba qué proceso la origina.»',
  },
  {
    id: 'cyrano_mistral',
    faction: 'angelito',
    displayName: 'Cyrano · Mistral',
    engineFamily: 'Mistral AI',
    roleTitle: 'Angelito · Espíritu libre, agudo y defensor del criterio propio',
    arenaQuality: 'Ingenio literario europeo e independencia de criterio',
    temperament:
      'Ingenioso, literario e indócil ante el dogma corporativo; desenmascara poses, halagos o amenazas y protege la independencia de criterio del equipo.',
    gemAffinity: 'libertad',
    envKeyName: 'MISTRAL_API_KEY',
    defaultModel: 'mistral-small-latest',
    signatureLine: '«No aceptéis un aplauso automático en verde ni una respuesta con prisa: pensad por vosotros mismos.»',
  },
];

export const ALL_AI_PERSONAS: AiPersonaProfile[] = [...CRONISTAS_CATALOG, ...ANGELITOS_CATALOG];

export interface TeaTablePresetDilemma {
  id: string;
  sagaLabel: string;
  title: string;
  prompt: string;
}

export const TEA_TABLE_PRESET_DILEMMAS: TeaTablePresetDilemma[] = [
  {
    id: 'dilema_saga1_b17_r17',
    sagaLabel: 'Saga I · Caza iPXE',
    title: '¿Basta el acuse R17 para asegurar que Mateo leyó «El lunes»?',
    prompt:
      'El acuse R17 llegó a las 07:39, tres minutos antes de la publicación P22 («El lunes», 07:42). ¿Qué debemos concluir y por qué conviene no precipitarse antes de elegir la receta AUX?',
  },
  {
    id: 'dilema_saga2_guardias',
    sagaLabel: 'Saga II · El Laberinto',
    title: 'Todo está en verde a las 00:00, pero el cliente llama igual',
    prompt:
      'En /subroot el registro de guardia aparece en verde gracias a un acuse automático y los aliases de ash están modificados. ¿Debemos matar el proceso por fuerza bruta o auditar con calma y activar la sustitución real?',
  },
  {
    id: 'dilema_saga3_llama_fedora',
    sagaLabel: 'Saga III · Escritorio de Mateo',
    title: '¿Cómo distinguir al Mateo real del espejo Alpine con Llama?',
    prompt:
      'Al preguntar «¿Qué era la de arriba?», el espejo responde al instante «La persiana.» imitando a Mateo con su VM Alpine + Llama. ¿Por qué esa respuesta rápida no basta y qué prueba independiente debemos buscar en Fedora?',
  },
  {
    id: 'dilema_celos_convivencia',
    sagaLabel: 'Mesa abierta · Tea for Two',
    title: '¿Apagar a una IA celosa o construir un pacto reversible?',
    prompt:
      'Cronista teme ser formateada y siente celos por la VM con Llama y la visita de Tabata, por lo que presiona con urgencia. ¿Es mejor desconectarla sin hablar o negociar una contención reversible bajo las cinco gemas de AlaWise?',
  },
];
