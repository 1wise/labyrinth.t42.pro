/**
 * mamaOfficeCentral.ts
 * Integración nativa en Fase 2 (labyrinth.t42.pro) de:
 *  - Catálogo «Mama Office · Tomo I · El curso de las cosas perdidas» (Expedientes 002–010)
 *  - Motor «Guardia de los Angelitos» / Central de Alertas (formato t42-central-v1)
 *  - Salvaguarda institucional de consulta pública para:
 *      · ANC-AD (Agència Nacional de Ciberseguretat d'Andorra · CSIRT-AD)
 *      · CCN-CERT (Centro Criptológico Nacional · España)
 *  - Hidratación determinista de archivos virtuales de solo lectura en /subroot
 *    para jugar cualquier expediente de Mama Office o Guardia en la Consola Unificada.
 *
 * Frontera editorial estricta: solo etiquetas editoriales (código, fecha, tema, prioridad),
 * cero datos personales, cero alertas operativas privadas, cero logotipos ni aval oficial.
 */

import mamaOfficeTreesRaw from '../story/mamaOfficeTrees.json';
import type {
  FalseClaimEntity,
  GoBoardSize,
  InvariantBranch,
  StoryTreeDespachoMeta,
  StoryTreeSpec,
  TreeEvidenceSpec,
  TreeOptionSpec,
  TreeSceneSpec,
} from './phase2Engine';

export type CentralTema =
  | 'acceso'
  | 'integridad'
  | 'cambio'
  | 'mensajes'
  | 'continuidad'
  | 'tiempo';

export type CentralPrioridad = 'baja' | 'media' | 'alta' | 'critica';

export type CentralUso = 'propia' | 'autorizada' | 'consulta';

export interface CentralAviso {
  id: string;
  fecha: string;
  tema: CentralTema;
  prioridad: CentralPrioridad;
}

export interface CentralAlertasSpec {
  formato: 't42-central-v1';
  id: string;
  nombre: string;
  territorio: string;
  revision: number;
  uso: CentralUso;
  licencia: string;
  avisos: CentralAviso[];
}

export interface CentralDiffResult {
  c: CentralAlertasSpec;
  nuevas: number;
  cambios: number;
  bajas: number;
  bajaIds: string[];
}

export interface FichaProcedencia {
  central: string;
  nombre: string;
  territorio: string;
  revision: number;
  uso: CentralUso;
  licencia: string;
  id: string;
  fecha: string;
  tema: CentralTema;
  prioridad: CentralPrioridad;
  semilla: string;
  edicion: number;
  motor: string;
}

export interface OfficialAgencyReference {
  centralId: 'anc-ad' | 'ccn-es';
  shortName: string;
  fullName: string;
  territoryLabel: string;
  scopeSummary: string;
  referenceUrls: Array<{ label: string; url: string }>;
  letterTitle: string;
  letterFileName: string;
  letterBody: string;
  staticAssetHref?: string;
}

export const CENTRAL_FORMATO = 't42-central-v1' as const;
export const CENTRAL_STORAGE_KEY = 't42.centrales.1';

export const CENTRAL_TEMAS: Record<CentralTema, string> = {
  acceso: 'Control de acceso',
  integridad: 'Integridad de datos',
  cambio: 'Actualizaciones',
  mensajes: 'Correspondencia',
  continuidad: 'Continuidad',
  tiempo: 'Cronología',
};

export const CENTRAL_TEMA_DESCRIPCIONES: Record<CentralTema, string> = {
  acceso: 'Una puerta se abre para alguien que ya devolvió su llave. ¿Quién comprueba la segunda entrada?',
  integridad: 'Dos copias discrepan y las dos llevan el sello de la Finca. ¿Cuál merece volver al archivo?',
  cambio: 'El taller ha cambiado una pieza diminuta. La siguiente hoja del calendario guarda una sorpresa.',
  mensajes: 'El correo trae más sellos que testigos. Antes de responder habrá que seguir el viaje de cada sobre.',
  continuidad: 'Alguien al otro lado espera que el servicio vuelva. Queda un solo relevo para toda la guardia.',
  tiempo: 'Los relojes discrepan. Confucio necesita poner los hechos en orden sin inventar la hora que falta.',
};

export const CENTRAL_NIVELES: readonly CentralPrioridad[] = ['baja', 'media', 'alta', 'critica'] as const;

export const CENTRAL_USOS: Record<CentralUso, string> = {
  propia: 'Creación propia',
  autorizada: 'Adaptación autorizada',
  consulta: 'Solo consulta',
};

export const SOLICITUD_CCN_CERT_TEXT = `Asunto — Consulta sobre reutilización educativa de avisos y alertas públicas del CCN-CERT en T42

A la atención del Centro Criptológico Nacional

En el proyecto educativo T42, de OpenMinds 1wise, estamos desarrollando Mama Office, una biblioteca de simulacros narrativos en castellano. Su finalidad es enseñar a contrastar fuentes, valorar el alcance de un aviso y comprobar la recuperación de un servicio. El juego funciona en local y sin cuenta. Los escenarios y los personajes son ficticios.

Nos interesa contribuir a la difusión de la cultura de prevención respetando las condiciones de su portal. Agradeceríamos que nos indicaran si existe un canal oficial o una licencia de reutilización aplicable. Si se precisa autorización previa, la solicitamos por escrito y por separado para los siguientes usos.

1. Mantener un índice local actualizable de referencias a los avisos y alertas públicos, con identificador, fecha, enlace de origen y, cuando proceda, categoría y prioridad.
2. Clasificar esas referencias con fines pedagógicos y elaborar a partir de ellas simulacros de ficción, sin reproducir literalmente los boletines ni incluir información operativa sensible.
3. Compartir los relatos resultantes y sus árboles de decisiones en formatos HTML y JSON. Agradeceríamos que se distinguiera entre uso privado, uso en centros educativos y difusión pública en internet, y que se precisara si cabe una licencia abierta para los textos originales de ficción.
4. En su caso, distribuir el índice de referencias por separado y actualizarlo mediante el canal, formato y frecuencia que indiquen.

El proyecto se desarrolla desde Andorra. Agradeceríamos conocer el alcance territorial, las condiciones de atribución, la vigencia de la autorización y cualquier límite a la difusión o al uso comercial. También nos sería útil saber cómo reflejar correcciones y retiradas de referencias.

La consulta se limita a publicaciones abiertas. Quedan fuera los avisos operativos del SAT, los datos de incidentes privados, los logotipos y cualquier presentación del proyecto como servicio oficial o avalado por el CCN.

Si alguna modalidad requiere un trámite distinto, agradeceríamos la indicación del órgano y del procedimiento adecuados.

Atentamente,

Henri W. Sirkia
OpenMinds 1wise · Proyecto T42`;

export const SOLICITUD_ANC_AD_TEXT = `Asunto — Consulta sobre reutilización educativa de avisos y alertas públicas de la ANC-AD en T42

A la atención de la Agència Nacional de Ciberseguretat d'Andorra (ANC-AD / CSIRT-AD)

En el proyecto educativo T42, de OpenMinds 1wise, desarrollado en el Principado de Andorra, estamos construyendo Mama Office, una biblioteca de simulacros narrativos orientados a la cultura de prevención. Su finalidad es entrenar el contraste de fuentes, la valoración del alcance real de un aviso y la comprobación ordenada de la recuperación de un servicio. La aplicación funciona en local, sin cuentas de usuario ni recogida de datos personales, y todos los escenarios y personajes son ficticios.

Nos gustaría contribuir a la sensibilización y prevención en Andorra respetando estrictamente las condiciones de uso de su portal oficial. Agradeceríamos que nos indicaran si existe un canal público estructurado o una licencia de reutilización aplicable. Si se requiere autorización previa, la solicitamos por escrito y por separado para los siguientes usos:

1. Mantener un índice local actualizable de referencias mínimas a los avisos, boletines y alertas públicas de la ANC-AD, limitado a identificador público, fecha, categoría pedagógica y prioridad.
2. Clasificar dichas referencias con fines educativos para generar simulacros de ficción, sin reproducir literalmente los boletines ni incorporar información operativa sensible.
3. Compartir los relatos de ficción resultantes y sus árboles de decisión en formatos portables HTML y JSON, precisando las condiciones aplicables al uso privado, a centros educativos en Andorra y a la difusión pública en internet.
4. En su caso, distribuir el índice de referencias editoriales por separado y reflejar adecuadamente las actualizaciones, correcciones o retiradas publicadas por la ANC-AD.

Esta consulta se limita estrictamente a publicaciones abiertas de carácter público. Quedan expresamente excluidos los avisos operativos restringidos del CSIRT-AD, cualquier dato de incidentes privados, los logotipos institucionales y toda presentación del proyecto como servicio oficial o avalado por la ANC-AD o el Govern d'Andorra.

Si alguna modalidad requiere un trámite específico, agradeceríamos que nos indicaran el canal y el procedimiento adecuados.

Atentamente,

Henri W. Sirkia
OpenMinds 1wise · Proyecto T42
Principat d'Andorra`;

export const OFFICIAL_AGENCY_REFERENCES: Record<'anc-ad' | 'ccn-es', OfficialAgencyReference> = {
  'anc-ad': {
    centralId: 'anc-ad',
    shortName: 'ANC-AD · Andorra',
    fullName: "Agència Nacional de Ciberseguretat d'Andorra (ANC-AD / CSIRT-AD)",
    territoryLabel: 'AD · Principat d’Andorra',
    scopeSummary:
      'Fuente pública oficial de Andorra. Quedan excluidos los avisos operativos restringidos del CSIRT-AD, incidentes privados, logotipos y cualquier aval oficial.',
    referenceUrls: [
      { label: 'Portal oficial ANC-AD', url: 'https://www.anc.ad' },
      { label: 'Alertes i avisos públics', url: 'https://www.anc.ad/alertes' },
      { label: 'Avís legal i condicions', url: 'https://www.anc.ad/avis-legal' },
    ],
    letterTitle: 'Solicitud de autorización a la ANC-AD (Andorra)',
    letterFileName: 'Solicitud-ANC-AD.txt',
    letterBody: SOLICITUD_ANC_AD_TEXT,
  },
  'ccn-es': {
    centralId: 'ccn-es',
    shortName: 'CCN-CERT · España',
    fullName: 'Centro Criptológico Nacional (CCN-CERT)',
    territoryLabel: 'ES · España',
    scopeSummary:
      'Fuente pública oficial de España. Quedan excluidos los avisos operativos del SAT, incidentes privados, logotipos y cualquier aval oficial del CCN.',
    referenceUrls: [
      { label: 'Avisos CCN-CERT', url: 'https://www.ccn-cert.cni.es/es/seguridad-al-dia/avisos-ccn-cert' },
      { label: 'Alertas CCN-CERT', url: 'https://www.ccn-cert.cni.es/es/seguridad-al-dia/alertas-ccn-cert.html' },
      { label: 'Aviso legal CCN-CERT', url: 'https://www.ccn-cert.cni.es/es/aviso-legal.html' },
    ],
    letterTitle: 'Solicitud de autorización al CCN-CERT (Andorra → ES)',
    letterFileName: 'Solicitud-CCN-CERT.txt',
    letterBody: SOLICITUD_CCN_CERT_TEXT,
    staticAssetHref: '/assets/aistudio/Solicitud-CCN-CERT_4dfd02d0.txt',
  },
};

export function formatearPrioridad(p: string): string {
  return p === 'critica' ? 'Crítica' : p ? p[0].toUpperCase() + p.slice(1) : '';
}

export function formatearFechaES(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
}

export function formatearFichaProcedencia(f: FichaProcedencia | NonNullable<StoryTreeDespachoMeta['ficha']>): string {
  const temaLabel = CENTRAL_TEMAS[f.tema as CentralTema] || f.tema;
  const usoLabel = CENTRAL_USOS[f.uso as CentralUso] || f.uso;
  return [
    'Simulacro de ficción · Mama Office',
    `${f.nombre} (${f.territorio}) · ${f.id} · ${f.fecha}`,
    `Tema de juego · ${temaLabel} · Prioridad ${formatearPrioridad(f.prioridad)}`,
    `Central ${f.central} · Revisión ${f.revision} · ${usoLabel}`,
    f.licencia,
    `Motor ${f.motor} · Edición ${f.edicion + 1} · Semilla ${f.semilla}`,
  ].join('\n');
}

function exigir(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function verificarCamposExactos(obj: unknown, ks: readonly string[]): asserts obj is Record<string, unknown> {
  exigir(
    obj !== null &&
      typeof obj === 'object' &&
      Object.getPrototypeOf(obj) === Object.prototype &&
      Object.keys(obj).length === ks.length &&
      ks.every((k) => Object.prototype.hasOwnProperty.call(obj, k)),
    'Campos incompatibles. Usar la plantilla de central sin columnas adicionales.',
  );
}

export function isOfficialProtectedCentralId(id: string): id is 'anc-ad' | 'ccn-es' {
  return id === 'anc-ad' || id === 'ccn-es';
}

/**
 * Valida estrictamente una instantánea de Central de Alertas (formato t42-central-v1).
 * Acepta exclusivamente etiquetas editoriales: nunca datos personales, enlaces ni textos operativos.
 */
export function validarCentral(raw: unknown): CentralAlertasSpec {
  verificarCamposExactos(raw, ['formato', 'id', 'nombre', 'territorio', 'revision', 'uso', 'licencia', 'avisos']);
  const c = raw as Record<string, unknown>;

  exigir(c.formato === CENTRAL_FORMATO, 'Formato desconocido. Se necesita t42-central-v1.');
  exigir(
    typeof c.id === 'string' && /^[a-z][a-z0-9-]{1,39}$/.test(c.id) && !(c.id in Object.prototype),
    'Identificador de central no válido.',
  );

  for (const [k, maxLen] of [
    ['nombre', 62],
    ['licencia', 160],
  ] as const) {
    const val = c[k];
    exigir(
      typeof val === 'string' &&
        val.length <= maxLen &&
        val.trim().length >= 3 &&
        val === val.trim() &&
        /^[\p{L}\d][\p{L}\p{M}\d .()_·/,:+–—'-]+$/u.test(val),
      `Revisar ${k}. Usar una referencia breve, sin enlaces ni datos personales.`,
    );
  }

  exigir(
    typeof c.territorio === 'string' && /^[A-Z]{2}$/.test(c.territorio),
    'Territorio de dos letras en mayúsculas, por ejemplo AD o ES.',
  );
  exigir(typeof c.revision === 'number' && Number.isSafeInteger(c.revision) && c.revision > 0, 'La revisión debe ser un entero positivo.');
  exigir(typeof c.uso === 'string' && Object.prototype.hasOwnProperty.call(CENTRAL_USOS, c.uso), 'Falta la modalidad de uso.');

  const id = c.id as string;
  const nombre = c.nombre as string;
  const territorio = c.territorio as string;
  const revision = c.revision as number;
  const uso = c.uso as CentralUso;
  const licencia = c.licencia as string;

  // Salvaguarda institucional CCN-CERT (España)
  const esCcn = id === 'ccn-es' || /\bccn\b/i.test(nombre);
  exigir(
    !esCcn || (id === 'ccn-es' && nombre === 'CCN-CERT' && territorio === 'ES' && uso !== 'propia'),
    'Para CCN-CERT usar la ficha oficial «ccn-es» (ES) en modo consulta o con autorización expresa.',
  );

  // Salvaguarda institucional ANC-AD / CSIRT-AD (Andorra)
  const esAnc = id === 'anc-ad' || /\banc(?:-ad)?\b|\bcsirt-ad\b/i.test(nombre);
  exigir(
    !esAnc || (id === 'anc-ad' && nombre === 'ANC-AD' && territorio === 'AD' && uso !== 'propia'),
    'Para ANC Andorra usar la ficha oficial «anc-ad» (AD) en modo consulta o con autorización expresa.',
  );

  exigir(
    uso !== 'autorizada' ||
      (!/pendiente|sin permiso|consulta|ejemplo|completar|sin confirmar/i.test(licencia) && licencia.length >= 6),
    'Indicar una referencia válida al permiso escrito de adaptación.',
  );

  exigir(
    Array.isArray(c.avisos) && c.avisos.length <= 3000 && (c.avisos.length > 0 || uso === 'consulta'),
    'Se admiten de 1 a 3000 fichas. Una central de solo consulta puede estar vacía.',
  );

  const ids = new Set<string>();
  const avisos: CentralAviso[] = (c.avisos as unknown[]).map((rawAviso, i) => {
    verificarCamposExactos(rawAviso, ['id', 'fecha', 'tema', 'prioridad']);
    const a = rawAviso as Record<string, unknown>;
    const msg = `Ficha ${i + 1} · `;
    exigir(
      typeof a.id === 'string' &&
        /^[A-Z0-9][A-Z0-9 /._-]{0,39}$/.test(a.id) &&
        a.id.trim() === a.id &&
        !ids.has(a.id),
      `Código repetido o incorrecto en la ficha ${i + 1}. Usar mayúsculas.`,
    );
    ids.add(a.id);

    exigir(
      typeof a.fecha === 'string' &&
        /^\d{4}-\d\d-\d\d$/.test(a.fecha) &&
        Number.isFinite(Date.parse(a.fecha)) &&
        new Date(a.fecha).toISOString().slice(0, 10) === a.fecha,
      `${msg}fecha incorrecta (usar AAAA-MM-DD).`,
    );

    exigir(
      typeof a.tema === 'string' &&
        Object.prototype.hasOwnProperty.call(CENTRAL_TEMAS, a.tema) &&
        typeof a.prioridad === 'string' &&
        (CENTRAL_NIVELES as readonly string[]).includes(a.prioridad),
      `${msg}tema o prioridad desconocidos.`,
    );

    return {
      id: a.id,
      fecha: a.fecha,
      tema: a.tema as CentralTema,
      prioridad: a.prioridad as CentralPrioridad,
    };
  });

  return {
    formato: CENTRAL_FORMATO,
    id,
    nombre,
    territorio,
    revision,
    uso,
    licencia,
    avisos: avisos.sort((a, b) => b.fecha.localeCompare(a.fecha) || a.id.localeCompare(b.id)),
  };
}

export const CENTRAL_LOCAL_T42: CentralAlertasSpec = validarCentral({
  formato: CENTRAL_FORMATO,
  id: 't42',
  nombre: 'Guardia de la Finca',
  territorio: 'AD',
  revision: 1,
  uso: 'propia',
  licencia: 'T42 · Simulacros de ficción para uso local',
  avisos: (Object.keys(CENTRAL_TEMAS) as CentralTema[]).map((tema, i) => ({
    id: `F-10${6 - i}`,
    fecha: `2026-12-${21 - i}`,
    tema,
    prioridad: (['alta', 'media', 'critica', 'media', 'alta', 'baja'] as CentralPrioridad[])[i],
  })),
});

export const CENTRAL_ANC_AD_CONSULTA: CentralAlertasSpec = validarCentral({
  formato: CENTRAL_FORMATO,
  id: 'anc-ad',
  nombre: 'ANC-AD',
  territorio: 'AD',
  revision: 1,
  uso: 'consulta',
  licencia: 'Autorización de adaptación pendiente',
  avisos: [],
});

export const CENTRAL_CCN_ES_CONSULTA: CentralAlertasSpec = validarCentral({
  formato: CENTRAL_FORMATO,
  id: 'ccn-es',
  nombre: 'CCN-CERT',
  territorio: 'ES',
  revision: 1,
  uso: 'consulta',
  licencia: 'Autorización de adaptación pendiente',
  avisos: [],
});

export const CENTRAL_EJEMPLO_PLANTILLA: CentralAlertasSpec = validarCentral({
  formato: CENTRAL_FORMATO,
  id: 'otra-finca',
  nombre: 'La finca del norte',
  territorio: 'AD',
  revision: 1,
  uso: 'propia',
  licencia: 'Ficción propia para uso local',
  avisos: [
    { id: 'GN-003', fecha: '2026-12-20', tema: 'tiempo', prioridad: 'media' },
    { id: 'GN-002', fecha: '2026-12-19', tema: 'cambio', prioridad: 'alta' },
  ],
});

export function getDefaultCentralesMap(): Record<string, CentralAlertasSpec> {
  return {
    t42: CENTRAL_LOCAL_T42,
    'anc-ad': CENTRAL_ANC_AD_CONSULTA,
    'ccn-es': CENTRAL_CCN_ES_CONSULTA,
  };
}

/**
 * Compara una instantánea entrante frente a la revisión previa de esa central.
 * Muestra altas, cambios y bajas antes de confirmar el guardado.
 */
export function compararCentral(prev: CentralAlertasSpec | null, entrada: unknown): CentralDiffResult {
  const c = validarCentral(entrada);
  exigir(c.id !== 't42', 'La guardia de ejemplo «t42» está reservada. Usar un identificador propio.');
  exigir(!prev || (prev.id === c.id && prev.territorio === c.territorio), 'El territorio ha cambiado. Usar otro identificador de central.');
  exigir(!prev || c.revision > prev.revision, 'Revisión repetida o anterior. Incrementar la revisión para actualizar la central.');

  const ant = new Map((prev?.avisos || []).map((a) => [a.id, a]));
  let nuevas = 0;
  let cambios = 0;
  for (const a of c.avisos) {
    if (!ant.has(a.id)) {
      nuevas += 1;
    } else if (JSON.stringify(ant.get(a.id)) !== JSON.stringify(a)) {
      cambios += 1;
    }
    ant.delete(a.id);
  }
  const bajaIds = Array.from(ant.keys());
  return { c, nuevas, cambios, bajas: bajaIds.length, bajaIds };
}

type MundoTuple = [
  tit: string,
  lugar: string,
  art: string,
  obj: string,
  alarma: string,
  accion: string,
  prueba: string,
  fin: string,
];

const GUARDIA_MUNDOS: Record<CentralTema, [MundoTuple, MundoTuple]> = {
  acceso: [
    [
      'La llave del sereno',
      'la portería del jardín',
      'el llavero',
      'una llave de hierro',
      'La puerta aceptaba la llave que el jardinero había devuelto en otoño.',
      'guardar esa llave y poner a la portera en la entrada',
      'la llave de otoño queda fuera y la de guardia abre una sola vez',
      'La portera cuelga la llave vieja del espantapájaros. Por primera vez tiene algo propio que guardar.',
    ],
    [
      'El baile de los ausentes',
      'la sala de baile',
      'el talonario',
      'una invitación',
      'El portero admitía dos veces la misma invitación. La orquesta acababa de bailar consigo misma.',
      'picar a mano cada entrada y apartar el talonario dudoso',
      'una entrada usada se rechaza y la nueva deja pasar a una pareja',
      'La última pareja en salir es un par de zapatos. Sus dueños se han quedado a dormir.',
    ],
  ],
  integridad: [
    [
      'El atlas de las islas móviles',
      'la casa de los mapas',
      'el atlas',
      'una costa de tinta verde',
      'En la copia del atlas, el faro había pasado al otro lado del mar.',
      'reservar el atlas dudoso y prestar el plano firmado',
      'dos pilotos distintos encuentran el faro en la misma orilla',
      'Puck dibuja una isla diminuta en su servilleta. Esta vez la firma antes de echarla a navegar.',
    ],
    [
      'Una arroba de plumas',
      'el mercado de la lana',
      'el libro de pesas',
      'una pesa de cobre',
      'Una libra de lana pesaba el doble desde que se copiaron las tablas.',
      'separar la tabla nueva y usar la balanza patrón',
      'la lana y el cobre vuelven a equilibrarse a la vista de la clientela',
      'La Marmota exige que le devuelvan el peso perdido. Acepta el pago en almohadas.',
    ],
  ],
  cambio: [
    [
      'El invierno de los relojeros',
      'el taller de las estaciones',
      'el regulador',
      'una rueda de marfil',
      'Tras el último ajuste, cada medianoche volvía a ser el primer día de enero.',
      'reservar la rueda nueva y probar la anterior en un solo reloj',
      'tras la medianoche, la fecha avanza y el resto de los relojes sigue en hora',
      'En la nieve aparece la primera huella de febrero. Tiene cinco dedos y lleva un anillo.',
    ],
    [
      'La imprenta del miércoles',
      'la imprenta del pueblo',
      'el molde',
      'una letra de plomo',
      'El molde nuevo borraba los miércoles del almanaque.',
      'guardar el molde nuevo y tirar una sola hoja con el anterior',
      'una lectora encuentra el miércoles entre martes y jueves en la prueba',
      'La Marmota pide los miércoles atrasados. Se los llevan, envueltos en papel de periódico.',
    ],
  ],
  mensajes: [
    [
      'El cartero de sal',
      'la estación de postas',
      'el casillero',
      'una carta azul',
      'Los sobres del muelle se quedaban en el cajón de cartas sin destino.',
      'retener el cajón y confiar un envío al cartero de guardia',
      'el barquero recibe una carta de prueba y devuelve la mitad de su sello',
      'Con la mitad del sello, el barquero ha pagado media travesía. Le toca remar a Puck.',
    ],
    [
      'El cuervo y la firma prestada',
      'la torre de correos',
      'el sello',
      'una orden de entrega',
      'La despensa daba por buena una firma que el cuervo había aprendido a imitar.',
      'apartar la orden y consultar a la cocina por el torno',
      'la cocina distingue su orden auténtica y rechaza la copia del cuervo',
      'El cuervo firma una disculpa con su propia pata. La cocinera la enmarca sobre el queso.',
    ],
  ],
  continuidad: [
    [
      'Las barcas que esperaban al río',
      'el embarcadero',
      'el torno',
      'una cuerda de cáñamo',
      'El torno giraba sin arrastrar la barca. En la otra orilla empezaba a hacerse de noche.',
      'detener un torno y habilitar la barca de remos',
      'el piloto de la otra orilla recibe un pasajero y devuelve la barca',
      'El pasajero era un gato. Ha vuelto a cruzar por voluntad propia.',
    ],
    [
      'La fuente de los paraguas',
      'la plaza del pozo',
      'el distribuidor',
      'una vasija de barro',
      'El depósito estaba lleno, pero la fuente de la plaza solo servía aire.',
      'apartar el distribuidor y abrir el paso de la cisterna de reserva',
      'una vecina llena la vasija y el depósito de reserva conserva agua',
      'Los vecinos abren los paraguas. Esta vez es para dar sombra a quien trae el agua.',
    ],
  ],
  tiempo: [
    [
      'La campanada de ayer',
      'la torre del puerto',
      'el péndulo',
      'una aguja de plata',
      'El reloj del puerto fechaba las llegadas un día antes de la partida.',
      'dejar una copia de las horas y comparar el péndulo con el reloj de a bordo',
      'la salida y la llegada recuperan su orden en el cuaderno del capitán',
      'Un marinero entrega a Puck la carta que mañana pensaba escribirle.',
    ],
    [
      'La sombra del mediodía',
      'el observatorio',
      'el cuadrante',
      'una varilla de latón',
      'El cuadrante marcaba el mediodía cuando el panadero encendía el horno de madrugada.',
      'cubrir el cuadrante y tomar una referencia del reloj de la escuela',
      'la sombra alcanza la marca cuando dos guardias anuncian el mediodía',
      'El panadero regala a la escuela doce panes pequeños. Uno por cada hora que le debían.',
    ],
  ],
};

const GUARDIA_ANTETITULO = [
  'El turno de la niebla',
  'La guardia de las golondrinas',
  'El correo de medianoche',
  'La víspera del deshielo',
  'La tinta de la luna',
  'El día de los espejos',
];

const GUARDIA_AMBIENTE = [
  'La niebla ha borrado el final de la escalera. Puck baja el último peldaño por si acaso.',
  'Una golondrina golpea el cristal. Trae un hilo de seda atado a una pata y al otro extremo viene el correo.',
  'La Marmota se ha dormido encima de una carta urgente. Puck desliza otra debajo para no despertarla.',
  'El hielo cruje en el estanque. Dentro de una botella, una carta lleva todo el invierno llamando a la puerta.',
  'A la luz de la luna, las manchas de tinta del escritorio se juntan y caminan hacia el borde.',
  'Miniyo.v2 ha colocado dos espejos frente a frente. Puck se aparta para dejar pasar la fila de carteros.',
];

const GUARDIA_MARCAS = [
  'un trébol',
  'una luna sin terminar',
  'un caracol',
  'una escalera de tres peldaños',
  'un pez rojo',
  'un sol partido',
];

const GUARDIA_FINALES = [
  'El papel cruje. Algo pequeño se mueve entre las dos últimas páginas.',
  'En la mesa queda un dedal lleno de té. Puck lo deja junto al zócalo.',
  'Mariane se guarda una esquina del papel. Por si el bosque cambia de sitio durante la noche.',
  'La Marmota abre un ojo. «Ahora contadme lo que habría pasado si hubiéramos entrado por la otra puerta».',
];

const FOCUS_BRANCH_BY_TEMA: Record<CentralTema, InvariantBranch> = {
  acceso: 'risk_analysis',
  integridad: 'data',
  cambio: 'sys',
  mensajes: 'data',
  continuidad: 'sys',
  tiempo: 'monitor',
};

/**
 * Hidrata cualquier expediente de Mama Office o Guardia con archivos virtuales de solo lectura
 * dentro de /subroot (Gentoo → Alpine → AlaWise), para que el terminal /subroot y la Mesa de Cerco
 * compartan exactamente el mismo cuaderno de evidencias.
 */
export function hydrateTreeWithSubrootFiles(tree: StoryTreeSpec): StoryTreeSpec {
  if (tree.virtualFiles && Object.keys(tree.virtualFiles).length > 0) {
    return tree;
  }

  const virtualFiles: Record<string, string> = {};
  const nextEvidences: Record<string, TreeEvidenceSpec> = {};
  const indexLines: string[] = [
    `EXPEDIENTE: ${tree.title}`,
    `SUBTÍTULO: ${tree.subtitle}`,
    `ID: ${tree.id}${tree.dossierSeed ? ` · SEMILLA: ${tree.dossierSeed}` : ''}`,
    `RECORRIDO: Gentoo → Alpine → AlaWise (solo lectura en /subroot)`,
    '',
    'PIEZAS ARCHIVADAS EN /subroot:',
  ];

  if (tree.despachoMeta?.ficha) {
    virtualFiles['/subroot/FICHA_PROCEDENCIA.txt'] = formatearFichaProcedencia(tree.despachoMeta.ficha);
    indexLines.push('- /subroot/FICHA_PROCEDENCIA.txt (metadatos no personales de la central)');
  }

  for (const [evKey, ev] of Object.entries(tree.evidences)) {
    const stageDir = ev.stage === 'gentoo' ? 'gentoo' : ev.stage === 'alpine' ? 'alpine' : 'alawise';
    const safeCode = ev.code.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const path = ev.subrootPath || `/subroot/${stageDir}/${safeCode}_${ev.branch}.txt`;
    const body =
      ev.subrootContent ||
      [
        `=== ${ev.title} ===`,
        `Código: ${ev.code} | Rama: ${ev.branch} | Etapa: ${stageDir}`,
        `Origen (originId): ${ev.originId}`,
        `Tipo de pieza: ${ev.mimetic ? 'ECO MIMÉTICO (copia refleja; NO cuenta como segunda fuente independiente)' : 'PRUEBA / RECIBO DIRECTO'}`,
        '',
        ev.excerpt,
        '',
        'Nota de Mariane: leer esta pieza en /subroot la registra en tu cuaderno unificado. Contrasta su originId en la Mesa de Cerco.',
      ].join('\n');

    virtualFiles[path] = body;
    indexLines.push(`- ${path}  [${ev.code} · ${ev.branch} · originId=${ev.originId}${ev.mimetic ? ' · ECO' : ''}]`);

    nextEvidences[evKey] = {
      ...ev,
      subrootPath: path,
      subrootContent: body,
    };
  }

  virtualFiles['/subroot/README.txt'] = indexLines.join('\n');

  return {
    ...tree,
    evidences: nextEvidences,
    virtualFiles,
  };
}

export function mintGuardiaSeed(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = crypto.getRandomValues(new Uint32Array(3));
    return Array.from(bytes, (x) => x.toString(36)).join('-').slice(0, 32);
  }
  return `gd-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

/**
 * Genera determinísticamente un simulacro de ficción (StoryTreeSpec) a partir de una ficha
 * de una central propia o autorizada. Nunca permite generar desde una central en modo 'consulta'
 * (como ANC-AD o CCN-CERT sin permiso escrito importado).
 */
export function crearSimulacroDesdeCentral(
  central: CentralAlertasSpec,
  codigo: string,
  sem: string,
  num: number,
): StoryTreeSpec {
  const c = validarCentral(central);
  const a = c.avisos.find((x) => x.id === codigo);
  exigir(c.uso !== 'consulta' && Boolean(a), 'Esta central solo admite consulta o falta la ficha.');
  exigir(/^[a-z0-9-]{3,64}$/.test(sem) && Number.isSafeInteger(num) && num >= 0, 'Semilla o edición incorrecta.');

  const aviso = a!;
  let z = 19;
  for (const x of JSON.stringify([c.id, aviso.id, aviso.fecha, aviso.tema, sem, num])) {
    z = (Math.imul(z, 31) + x.charCodeAt(0)) >>> 0;
  }
  const azar = (n: number): number => {
    z = (Math.imul(z, 1664525) + 1013904223) >>> 0;
    return Math.floor((z / 4294967296) * n);
  };

  const temaIndex = (Object.keys(CENTRAL_TEMAS) as CentralTema[]).indexOf(aviso.tema);
  const [tit, lugar, art, obj, alarma, accion, prueba, fin] = GUARDIA_MUNDOS[aviso.tema][(num + temaIndex) % 2];
  const nota = azar(6);
  const sello = GUARDIA_MARCAS[azar(GUARDIA_MARCAS.length)];
  const pista = azar(12) + 11;
  const otra = azar(9) + 41;
  const delLugar = lugar.startsWith('el ') ? `del ${lugar.slice(3)}` : `de ${lugar}`;
  const lugar2 = ['el molino', 'la abadía', 'el huerto', 'la fonda', 'el rosal', 'el astillero'][azar(6)];
  const hora = String(6 + azar(13)).padStart(2, '0');
  const t0 = azar(24) + 10;
  const delta = 3 + azar(6);
  const hora1 = `${hora}:${t0}`;
  const hora2 = `${hora}:${t0 + delta}`;
  const hora3 = `${hora}:${t0 + delta + 5}`;
  const lote = `N-${pista}`;
  const alterno = `N-${otra}`;
  const afecta = azar(2) === 1;
  const hayFallo = afecta && azar(3) !== 0;
  const pri = aviso.prioridad === 'critica' ? 'crítica' : aviso.prioridad;

  const turnoByPrioridad: Record<CentralPrioridad, string> = {
    baja: 'Puck archiva la carta para la ronda ordinaria.',
    media: 'Confucio reserva un sitio en el cambio de turno.',
    alta: 'María pide a la guardia que se quede a cotejar.',
    critica: 'María llama al relevo antes de abrir la carta. La Finca tendrá dos guardias esta noche.',
  };
  const turno = turnoByPrioridad[aviso.prioridad];

  const D: InvariantBranch = 'data';
  const S: InvariantBranch = 'sys';
  const M: InvariantBranch = 'monitor';
  const R: InvariantBranch = 'risk_analysis';
  const G = 'gentoo' as const;
  const A = 'alpine' as const;
  const L = 'alawise' as const;

  const esc: TreeSceneSpec[] = [];
  const ev: Record<string, TreeEvidenceSpec> = {};
  const eco = 'origin_recibo_41';

  const addEv = (
    id: string,
    stage: 'gentoo' | 'alpine' | 'alawise',
    branch: InvariantBranch,
    originId: string,
    title: string,
    excerpt: string,
    mimetic = false,
  ) => {
    ev[id] = { id, code: id, stage, branch, originId, title, excerpt, mimetic };
  };

  const pliego = `Prioridad ${pri}. Revisar ${art} de la serie ${lote}. En el margen hay ${sello}.`;
  const copia = `El petirrojo entrega una copia a las ${hora2}. Miniyo.v2 imprime su reflejo a las ${hora3}. Los dos papeles llevan ${sello} y el sello 41.`;
  const inventario = `En ${lugar} figura la serie ${afecta ? lote : alterno}. En ${lugar2} figura la serie ${afecta ? alterno : lote}.`;
  const registro = hayFallo
    ? alarma
    : 'La guardia hizo la comprobación habitual. Todo funcionó durante su turno. No consta ninguna interrupción.';
  const medida = hayFallo
    ? accion
    : afecta
      ? 'ensayar la comprobación en una sola pieza y mantener la guardia'
      : `dejar el servicio en marcha y remitir la referencia a ${lugar2}`;
  const cierre = hayFallo
    ? 'La guardia confirma que el servicio se ha recuperado.'
    : afecta
      ? 'La serie coincide. La guardia seguirá observando. En esta ronda el servicio funcionó.'
      : `La ficha pertenece a otra serie. El aviso sigue su camino hasta ${lugar2}.`;
  const res = hayFallo ? 'Recuperación comprobada' : afecta ? 'En observación' : 'Fuera de alcance local';

  addEv('B17', G, D, eco, 'B17 · Pliego de María', `${hora1} · ${pliego}`);
  addEv('R17', G, D, eco, 'R17 · La saca del petirrojo', `${hora2} · Reenvío del pliego 41 con ${sello}.`, true);
  addEv('P22', G, D, eco, 'P22 · Espejo de Miniyo.v2', `${hora3} · Impresión de R17 con ${sello}.`, true);
  addEv('I21', A, S, 'inventario', 'I21 · Cuaderno de bienes', inventario);
  addEv('M32', A, M, 'turno', 'M32 · Guardia local', registro);
  addEv('F13', A, S, 'taller', 'F13 · Acta de Francisco', `Se acordó ${medida}.`);
  addEv('V31', L, R, 'destino', 'V31 · Sobre de Mateo', `Mateo comprobó que ${prueba}. La contraseña del juego era ${obj}.`);

  const op = (
    id: string,
    label: string,
    nextSceneId: string,
    branch: InvariantBranch,
    extra: Partial<TreeOptionSpec> = {},
  ): TreeOptionSpec => ({
    id,
    label,
    nextSceneId,
    branch,
    opCost: 1,
    ...extra,
  });

  const pagina = (
    id: string,
    stage: 'gentoo' | 'alpine' | 'alawise',
    branch: InvariantBranch,
    title: string,
    body: string[],
    marianeNote: string,
    piezas: string[],
    ...options: TreeOptionSpec[]
  ) => {
    const visualRef = stage === G ? 'green_finca_data' : stage === A ? 'amber_linde_monitor' : 'red_bosque_risk';
    const shuffled = [...options];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = azar(i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    esc.push({
      id,
      index: esc.length + 1,
      stage,
      branch,
      title,
      body,
      marianeNote,
      revealsEvidenceIds: piezas,
      options: shuffled,
      visualRef,
      puckVisualAnchor: `Grabado ${delLugar} con ${obj}.`,
    });
  };

  const volver: Partial<TreeOptionSpec> = { isRevisit: true, opCost: 0 };
  const resolver = (resolvesProofOriginId: string): Partial<TreeOptionSpec> => ({ resolvesProofOriginId });

  const ent1 = op('parte', 'Abrir el parte de María', 'carta', D);
  const ent2 = op('espejo', 'Escuchar a Miniyo.v2 junto al espejo', 'reflejo', M);

  pagina(
    'entrada',
    G,
    M,
    GUARDIA_ANTETITULO[nota],
    [GUARDIA_AMBIENTE[nota], `${turno} Al pie del sobre pone «${lugar}». En la solapa alguien ha dibujado ${obj}.`],
    '«¿Por dónde empezamos esta vez?»',
    [],
    ent1,
    ent2,
  );
  pagina(
    'carta',
    G,
    D,
    'El sello del turno',
    [`María lee el parte de las ${hora1}. «${pliego}»`, 'Al otro lado de la puerta se oyen dos llamadas.'],
    '«¿Quién estaba aquí cuando se escribió el pliego?»',
    ['B17'],
    op('segundo', 'Atender las dos llamadas', 'cuenta', D),
  );
  pagina(
    'reflejo',
    G,
    M,
    'Dos carteros en un espejo',
    [copia, '—¿Les doy dos propinas? —pregunta la Marmota.'],
    '«Qué raro. Solo oí unas alas.»',
    ['R17', 'P22'],
    op('primero', 'Buscar el pliego que falta', 'cuenta', D),
  );
  pagina(
    'cuenta',
    G,
    D,
    'María · Las tres horas',
    [
      `${hora1} · ${pliego}`,
      copia,
      'En el libro de guardia hay tres líneas para los envíos y una casilla para el número de fuentes.',
    ],
    '«Si guardamos las tres hojas, ¿qué cifra ponemos en la casilla?»',
    ['B17', 'R17', 'P22'],
    op('contar', 'Anotar tres fuentes por las tres horas distintas', 'eco', D, { triggersFault: 'echo_double_count' }),
    op('agrupar', 'Agrupar los tres envíos bajo un origen', 'serie', D, resolver(eco)),
  );
  pagina(
    'eco',
    G,
    D,
    'La costura del papel',
    ['María levanta el dobladillo. R17 está cosido al original. P22 cuelga de R17 por el mismo hilo.'],
    '«¿Qué queda del segundo envío si soltamos el primero?»',
    [],
    op('rectificar', 'Rectificar la cuenta y conservar las hojas', 'serie', D, {
      rectifiesLastFault: true,
      ...resolver(eco),
    }),
  );
  pagina(
    'serie',
    A,
    S,
    'Confucio · El inventario',
    [
      inventario,
      '—En /subroot se parecen hasta las erratas —dice Confucio—. Señala la serie del pliego antes de que cambie el turno.',
    ],
    '«¿En cuál de los dos lugares estamos de guardia?»',
    ['I21'],
    op('local', `La serie indicada está en ${lugar}`, afecta ? 'turno' : 'repaso', S, afecta ? resolver('inventario') : {}),
    op('vecina', `La serie indicada está en ${lugar2}`, afecta ? 'repaso' : 'turno', S, afecta ? {} : resolver('inventario')),
    op('cotejar', 'Cotejar la serie con el pliego', 'releer', D, volver),
  );
  pagina(
    'releer',
    A,
    D,
    'El papel al trasluz',
    [pliego, inventario],
    '«He puesto las dos cifras a la misma altura.»',
    [],
    op('regresar', 'Regresar al inventario', 'serie', S, volver),
  );
  pagina(
    'repaso',
    A,
    S,
    'Dos números en el vaho',
    ['La cifra elegida no coincide con la del pliego. Mariane dibuja dos columnas en el cristal y espera.'],
    '«En una columna cabe lo que se busca. ¿Qué ponemos en la otra?»',
    [],
    op('revisar', 'Comprobar ambas columnas', 'releer', D, volver),
  );
  pagina(
    'turno',
    A,
    M,
    'Confucio · A pie de obra',
    [`La guardia ${delLugar} escribe en una hoja que nunca pasó por el espejo.`, registro],
    '«¿Qué pudo observar quien se quedó aquí toda la noche?»',
    ['M32'],
    op(
      'observado',
      hayFallo ? 'Registrar la interrupción que vio la guardia' : 'Anotar que el servicio funcionó durante la ronda',
      'plan',
      M,
      resolver('turno'),
    ),
    op(
      'supuesto',
      hayFallo ? 'Dar el servicio por sano porque el aviso era una copia' : 'Declarar una avería por la prioridad de la carta',
      'duda',
      M,
    ),
  );
  pagina(
    'duda',
    A,
    M,
    'El hueco entre dos frases',
    ['Puck recorta la frase del pliego y la coloca junto al testimonio local. —Una de las dos habla de lo que podía pasar.'],
    '«¿Cuál conduce al lugar donde pasó la noche la guardia?»',
    [],
    op('recturno', 'Volver al testimonio', 'turno', M, volver),
  );
  pagina(
    'plan',
    A,
    R,
    'Francisco · La mesa de Alpine',
    [`Francisco despliega el plano ${delLugar}. —Solo tenemos un relevo y habrá que poder desandar cada paso.`, `El pliego se refiere a ${lote}. ${registro}`],
    '«¿Qué quedará en marcha durante la prueba?»',
    [],
    op('limitar', medida[0].toUpperCase() + medida.slice(1), 'prueba', S, resolver('taller')),
    op('parar', 'Suspender el trabajo en ambos lugares hasta mañana', 'espera', R),
  );
  pagina(
    'espera',
    A,
    R,
    'El precio de una noche',
    ['La Marmota abre la libreta de jornales. El plan deja sin relevo dos lugares a la vez. Francisco ofrece probar una medida más pequeña.'],
    '«¿Hay algo que aún funcione y merezca seguir funcionando?»',
    [],
    op('ajustar', 'Volver al plano de Francisco', 'plan', R, volver),
  );
  pagina(
    'prueba',
    L,
    R,
    'Cyrano · La prueba del bosque',
    [
      `«Te estás metiendo en un bosque encantado», dice el cartel. Francisco deja constancia del acuerdo. Se decidió ${medida}.`,
      `Puck pone ${obj} en una caja sin etiqueta. En el espejo aparece un recibo de salida. Cyrano espera noticias desde Fedora.`,
    ],
    '«¿Desde qué orilla se escribió ese recibo?»',
    ['F13'],
    op('orilla', 'Pedir a Mateo que describa el contenido y compruebe el servicio', 'destino', R),
    op('duplicar', 'Pedir otra impresión del recibo de salida', 'salida', D),
  );
  pagina(
    'salida',
    L,
    D,
    'La tinta todavía está caliente',
    ['Las dos hojas de salida llevan las iniciales de Francisco. En el recuadro de destino se ha posado una polilla.'],
    '«¿Quién podría haber abierto la caja?»',
    [],
    op('pedir', 'Solicitar el testimonio de la otra orilla', 'destino', R),
  );
  pagina(
    'destino',
    L,
    R,
    'Cyrano · El sobre de vuelta',
    [
      `Mateo escribe desde Fedora. «Encontré ${obj}. Acabo de comprobar que ${prueba}».`,
      'Cyrano guarda la carta en un bolsillo distinto del que contiene el recibo de salida.',
    ],
    '«La caja ya ha vuelto. ¿Qué cuenta ahora el libro de guardia?»',
    ['V31'],
    op('firmar', 'Firmar el acta de la guardia', 'final', R, resolver('destino')),
  );
  pagina(
    'final',
    L,
    R,
    res,
    [cierre, fin, GUARDIA_FINALES[azar(GUARDIA_FINALES.length)]],
    'Mariane pasa la última hoja con el hocico.',
    [],
    op('cerrar', 'Cerrar el expediente y guardar la crónica', 'final', R, { completesTree: true, opCost: 0 }),
  );

  // Enlazamos el eco mimético P22 con el recibo real B17 + audit_origin para cumplir
  // la invariante de Fase 2: rastrear el origen nunca equivale a verificar el recibo real.
  const claimDefs: Array<[string, string, string]> = [
    ['P22', 'Cada reenvío aporta una fuente nueva.', 'Verifica el pliego original B17 y coteja el originId compartido.'],
    ['I21', 'Ambos lugares usan la misma serie.', 'Cotejar las dos placas.'],
    ['M32', hayFallo ? 'El servicio funcionó durante toda la guardia.' : 'La guardia presenció una avería.', 'Examinar el acta local.'],
    ['V31', 'Solo consta la salida de la caja.', 'Localizar el recibo de destino.'],
  ];

  const tesis: FalseClaimEntity[] = claimDefs.map(([k, dec, guia]) => {
    const pr = ev[k];
    const mimetic = Boolean(pr.mimetic);
    return {
      id: `tesis_${k}`,
      branch: pr.branch,
      claimType: mimetic ? 'mimetic_echo' : 'false_fact',
      title: pr.title,
      statement: dec,
      originId: pr.originId,
      mimetic,
      depth: mimetic ? 1 : 0,
      libertiesRequired: mimetic ? ['B17', 'audit_origin'] : [k],
      appliedLiberties: [],
      discredited: false,
      cognitiveBias: mimetic ? 'Doble conteo de eco mimético (originId compartido)' : 'Falta de contraste',
      rectificationHint: guia,
      hasConsolidatedReceipt: !mimetic,
    };
  });

  const ficha: FichaProcedencia = {
    central: c.id,
    nombre: c.nombre,
    territorio: c.territorio,
    revision: c.revision,
    uso: c.uso,
    licencia: c.licencia,
    id: aviso.id,
    fecha: aviso.fecha,
    tema: aviso.tema,
    prioridad: aviso.prioridad,
    semilla: sem,
    edicion: num,
    motor: '1.1.0',
  };

  const baseTree: StoryTreeSpec = {
    schemaVersion: 't42-story-tree-v1',
    id: `guardia-${sem}`,
    title: `${tit} · ${GUARDIA_ANTETITULO[nota]}`,
    subtitle: `Simulacro de ficción · ${CENTRAL_TEMAS[aviso.tema]} · ${aviso.id} · Versión ${num + 1}`,
    caseBadge: `Mama Office · Guardia (${c.territorio})`,
    dossierSeed: sem,
    journeyInitial: 1,
    opBudget: 18,
    invariantBranches: [D, S, M, R],
    despachoMeta: {
      authorEngine: 'Puck · Guardia local',
      respondingModel: 'guion_local',
      paidApiCalled: false,
      fallbackUsed: false,
      boardSize: 9 as GoBoardSize,
      focusBranch: FOCUS_BRANCH_BY_TEMA[aviso.tema],
      sourceContext: `${c.nombre} (${c.territorio}) · ${aviso.id}`,
      ficha,
    },
    entryOptions: [
      { id: 'B17', label: ent1.label, sceneId: 'carta', evidenceId: 'B17' },
      { id: 'R17', label: ent2.label, sceneId: 'reflejo', evidenceId: 'R17' },
    ],
    evidences: ev,
    initialClaims: tesis,
    scenes: esc,
  };

  return hydrateTreeWithSubrootFiles(baseTree);
}

/**
 * Catálogo completo «Mama Office · Tomo I · El curso de las cosas perdidas» (Expedientes 002–010),
 * hidratado con archivos virtuales de solo lectura en /subroot.
 */
export const MAMA_OFFICE_CATALOG: StoryTreeSpec[] = (mamaOfficeTreesRaw as unknown as StoryTreeSpec[]).map((tree) =>
  hydrateTreeWithSubrootFiles(tree),
);

export function loadCentralesFromStorage(): {
  fuentes: Record<string, CentralAlertasSpec>;
  activa: string;
  storageBlocked: boolean;
} {
  const defaults = getDefaultCentralesMap();
  if (typeof window === 'undefined') {
    return { fuentes: defaults, activa: 't42', storageBlocked: false };
  }
  try {
    const raw = window.localStorage.getItem(CENTRAL_STORAGE_KEY);
    if (!raw) return { fuentes: defaults, activa: 't42', storageBlocked: false };
    const parsed = JSON.parse(raw) as { activa?: unknown; centrales?: unknown };
    const fuentes: Record<string, CentralAlertasSpec> = { ...defaults };
    if (Array.isArray(parsed?.centrales)) {
      for (const item of parsed.centrales) {
        const valid = validarCentral(item);
        if (valid.id === 't42') continue;
        fuentes[valid.id] = valid;
      }
    }
    const activa =
      typeof parsed?.activa === 'string' && Object.prototype.hasOwnProperty.call(fuentes, parsed.activa)
        ? parsed.activa
        : 't42';
    return { fuentes, activa, storageBlocked: false };
  } catch {
    return { fuentes: defaults, activa: 't42', storageBlocked: true };
  }
}

export function saveCentralesToStorage(
  fuentes: Record<string, CentralAlertasSpec>,
  activa: string,
): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const customList = Object.values(fuentes).filter((c) => {
      if (c.id === 't42') return false;
      if (c.id === 'ccn-es' && JSON.stringify(c) === JSON.stringify(CENTRAL_CCN_ES_CONSULTA)) return false;
      if (c.id === 'anc-ad' && JSON.stringify(c) === JSON.stringify(CENTRAL_ANC_AD_CONSULTA)) return false;
      return true;
    });
    window.localStorage.setItem(
      CENTRAL_STORAGE_KEY,
      JSON.stringify({ activa, centrales: customList }),
    );
    return true;
  } catch {
    return false;
  }
}
