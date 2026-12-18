import type { PerspectiveDef, PerspectiveId } from '../types/game';

/**
 * Datos públicos y sin spoilers del prólogo «La hora del cuarto» (Revisión 2.6).
 * Ninguna referencia a entornos internos, nombres de máquinas ni secretos de autoría.
 */

export interface PrologueNotice {
  boardTitle: string;
  postedBy: string;
  monthLabel: string;
  heading: string;
  body: string[];
  postscript: string;
}

export interface PrologueTestimony {
  id: 'ines' | 'pau' | 'luz' | 'guillermo';
  name: string;
  role: string;
  claimedTime: string;
  quote: string;
  sourceOrigin: string;
  dependsOnR17: boolean;
  methodNote: string;
}

export const PROLOGUE_NOTICE: PrologueNotice = {
  boardTitle: 'Tablón de la escalera · Marzo',
  postedBy: 'Guillermo (3.º B)',
  monthLabel: 'Lunes · 08:15',
  heading: 'Aviso sobre el corte de red y la hora del cuarto de contadores',
  body: [
    'Esta mañana, entre las 07:30 y las 07:50, el Wi-Fi del portal cayó dos veces, el reloj de red del vestíbulo dejó de sincronizar y el altavoz Bluetooth del cuarto de bicis se desconectó.',
    'Varios vecinos estamos intentando aclarar a qué hora exacta se cerró la puerta metálica del cuarto, porque la foto del tablón, el recibo del aviso automático y lo que recordamos no coinciden.',
    'He dejado en el rellano las notas que me pasaron Inés, Pau y Luz. Antes de discutir quién tiene razón, conviene separar qué sabemos por comprobación directa y qué estamos repitiendo todos de la misma copia.',
  ],
  postscript:
    'Si ya vienes de completar la primera hora preliminar en fox.t42.pro (Caza del zorro · iPXE), puedes acreditar esa hora directamente y pasar a la pasarela o al laberinto.',
};

export const PROLOGUE_TESTIMONIES: PrologueTestimony[] = [
  {
    id: 'ines',
    name: 'Inés',
    role: 'Vecina del 2.º A',
    claimedTime: '07:39',
    quote:
      '«Seguro que ocurrió a las 07:39: lo vi en la captura del recibo R17 que me reenvió Pau por el grupo de la escalera.»',
    sourceOrigin: 'Captura reenviada del recibo R17',
    dependsOnR17: true,
    methodNote: 'Inés no miró un reloj propio: repite la hora de R17.',
  },
  {
    id: 'pau',
    name: 'Pau',
    role: 'Vecino del 1.º C',
    claimedTime: '07:39',
    quote:
      '«El sistema dejó el recibo automático R17 sellado a las 07:39 en la bandeja del portal. Yo saqué captura y se la pasé a Inés y a Luz.»',
    sourceOrigin: 'Recibo automático R17 (única fuente de las 07:39)',
    dependsOnR17: true,
    methodNote: 'Pau aporta el recibo R17, que registra una recepción a las 07:39.',
  },
  {
    id: 'luz',
    name: 'Luz',
    role: 'Vecina del 4.º A',
    claimedTime: '07:39 · sonido sin reloj',
    quote:
      '«Cuando bajé a por las llaves oí desconectarse el altavoz Bluetooth del cuarto, pero no llevaba móvil ni reloj. Luego vi la captura de Pau (R17) y di por hecho que eran las 07:39.»',
    sourceOrigin: 'Recuerdo auditivo sin hora propia + captura R17 de Pau',
    dependsOnR17: true,
    methodNote:
      'Luz escuchó el altavoz, pero NO registró la hora: adoptó las 07:39 a partir de R17. No se puede demostrar si el sonido fue antes o después de la foto.',
  },
  {
    id: 'guillermo',
    name: 'Guillermo',
    role: 'Vecino del 3.º B (autor del aviso)',
    claimedTime: '07:42 (foto en su teléfono sin red)',
    quote:
      '«Hice una foto de la puerta ya cerrada a las 07:42 según mi teléfono, pero el reloj de red llevaba diez minutos caído. En el tablón solo pongo lo que se puede sostener.»',
    sourceOrigin: 'Fotografía local (07:42) con reloj sin sincronización NTP',
    dependsOnR17: false,
    methodNote:
      'La foto de Guillermo está fechada a las 07:42 en local, pero sin relación demostrable con el momento exacto en que Luz oyó el altavoz.',
  },
];

export const PROLOGUE_PUCK_HINTS: string[] = [
  'Cuenta fuentes, no personas: si tres vecinos miran la misma captura del recibo R17, ¿cuántas fuentes independientes sostienen realmente las 07:39?',
  'Para la segunda pregunta, revisa la nota de Luz: oyó desconectarse el altavoz, pero no llevaba reloj. Si dos sucesos no comparten una referencia comprobable, forzar un orden es inventarlo.',
  'En investigación rigurosa, marcar «Todavía no se sabe» cuando faltan datos no es un fallo: es la única respuesta honesta que protege el expediente.',
];

/**
 * Seis perspectivas de análisis (Revisión 2.6).
 * Regla de accesibilidad: siempre letra + color + nombre; nunca solo color.
 */
export const SIX_PERSPECTIVES: PerspectiveDef[] = [
  {
    id: 'D',
    letter: 'D',
    colorName: 'Verde',
    hex: '#52B788',
    label: 'D · Verde · Dato comprobable',
    question: '¿Qué consta por registro directo, hora y fuente verificable?',
  },
  {
    id: 'S',
    letter: 'S',
    colorName: 'Amarillo',
    hex: '#E5A93C',
    label: 'S · Amarillo · Secuencia y fechas',
    question: '¿En qué orden real se escribió frente al orden en que llegó?',
  },
  {
    id: 'M',
    letter: 'M',
    colorName: 'Azul',
    hex: '#5FA8D3',
    label: 'M · Azul · Método y margen',
    question: '¿Qué podemos comprobar sin romper la sesión ni agotar el retorno?',
  },
  {
    id: 'P',
    letter: 'P',
    colorName: 'Rojo',
    hex: '#D96B52',
    label: 'P · Rojo · Peligro de supuesto',
    question: '¿Dónde estamos rellenando un hueco con una historia demasiado cómoda?',
  },
  {
    id: 'C',
    letter: 'C',
    colorName: 'Violeta',
    hex: '#A78BFA',
    label: 'C · Violeta · Contraste de voces',
    question: '¿Qué sabe realmente cada interlocutor y qué desconoce desde su lado?',
  },
  {
    id: 'H',
    letter: 'H',
    colorName: 'Blanco',
    hex: '#E8E6E1',
    label: 'H · Blanco · Hueco abierto',
    question: '¿Qué sigue en «Todavía no se sabe» hasta contar con una segunda prueba?',
  },
];

export function getPerspectiveById(id: PerspectiveId): PerspectiveDef {
  return SIX_PERSPECTIVES.find((p) => p.id === id) ?? SIX_PERSPECTIVES[0];
}
