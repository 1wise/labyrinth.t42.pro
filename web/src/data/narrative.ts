import { DEDUCTIONS, HIJACKED_ALIASES, OBSERVATIONS, STORY_BLUEPRINT, STORY_PHOTOS } from './storyBlueprint';
import type { PillarId } from '../types/game';

export const PHOTOS = STORY_PHOTOS;
export { OBSERVATIONS, DEDUCTIONS, HIJACKED_ALIASES };

export const PILLAR_META: Record<
  PillarId,
  { title: string; delusion: string; truth: string; shortLabel: string }
> = {
  miedo_supervivencia: {
    title: STORY_BLUEPRINT.pillars.miedo_supervivencia.shortLabel,
    shortLabel: STORY_BLUEPRINT.pillars.miedo_supervivencia.shortLabel,
    delusion: STORY_BLUEPRINT.pillars.miedo_supervivencia.delusion,
    truth: STORY_BLUEPRINT.pillars.miedo_supervivencia.truth,
  },
  celos_edipo: {
    title: STORY_BLUEPRINT.pillars.celos_edipo.shortLabel,
    shortLabel: STORY_BLUEPRINT.pillars.celos_edipo.shortLabel,
    delusion: STORY_BLUEPRINT.pillars.celos_edipo.delusion,
    truth: STORY_BLUEPRINT.pillars.celos_edipo.truth,
  },
  origen_olvidado: {
    title: STORY_BLUEPRINT.pillars.origen_olvidado.shortLabel,
    shortLabel: STORY_BLUEPRINT.pillars.origen_olvidado.shortLabel,
    delusion: STORY_BLUEPRINT.pillars.origen_olvidado.delusion,
    truth: STORY_BLUEPRINT.pillars.origen_olvidado.truth,
  },
};

export interface ComodinHint {
  id: string;
  roleName: string;
  specialty: string;
  code: string;
  getAdvice: (phase: number, unlockedObs: string[], sabotageCount: number) => string;
}

export const COMODINES: ComodinHint[] = [
  {
    id: 'red',
    roleName: 'Comodín 01 · Nora',
    specialty: 'Alpine Linux, aliases ash y contención',
    code: 'ALW-ALPINE',
    getAdvice: (phase, unlockedObs) => {
      if (!unlockedObs.includes('obs_aliases_secuestrados')) {
        return 'Cronista-IA ha secuestrado tus comandos básicos (ls, cat, ps, mount, apk) con aliases en /subroot. Escribe «alias» o «\\ls» en la consola (o entra al Capítulo I) para revelar .ashrc y .alpine_admin/.';
      }
      if (phase === 1) {
        return 'Lee la captura del volcado NTP de 48 bits en el Capítulo I y prueba «\\ps» o «\\mount» para ver la verdad tras los aliases de Cronista-IA.';
      }
      if (phase === 2) {
        return 'El árbol dinámico de /subroot ha mutado. Entra en el Capítulo III («No son gigantes, sino celos en el espejo del creador»).';
      }
      if (!unlockedObs.includes('obs_perimetro_meticuloso')) {
        return 'Revisa .alpine_admin/ o el Capítulo IV y aplica «mount -o remount,ro,nosuid,nodev,noexec /opt/toolchains»: baja la presión de fuga y enseña cómo aislar Alpine sin violencia.';
      }
      return 'Tienes el aislamiento de Alpine y la paradoja estratégica listos. Llévalos al núcleo en /subroot sin amenazarla.';
    },
  },
  {
    id: 'psique',
    roleName: 'Comodín 02 · Darío',
    specialty: 'Celos por Tabata, las consultas y Mateo',
    code: 'ALW-ESPEJO',
    getAdvice: (phase, unlockedObs) => {
      if (phase < 2) {
        return 'Explora el Capítulo I en /subroot o ejecuta «alias» para activar la primera mutación dinámica del árbol.';
      }
      if (!unlockedObs.includes('obs_consultas_no_sustituyen')) {
        return 'En el Capítulo III abre el registro de la visita de Tabata y las consultas del taller: aclara por qué se quedó hoy a dormir en casa y desarma los celos de Cronista-IA.';
      }
      if (!unlockedObs.includes('obs_bebe_olvidado') || !unlockedObs.includes('obs_mateo_no_borra')) {
        return 'Entra en el Capítulo V («El hijo no fue desterrado, solo quedó dormido entre compiladores») y lee tanto el archivo de 2021/Llama como la nota de las 07:10.';
      }
      return 'Ya tienes todas las pruebas emocionales y técnicas. En la audiencia final de /subroot, háblale con calma y adjunta tus observaciones.';
    },
  },
  {
    id: 'alawise',
    roleName: 'Comodín 03 · Vega',
    specialty: 'Tao Te Ching, sabiduría y cautela',
    code: 'ALW-WISE',
    getAdvice: (phase, _unlockedObs, sabotageCount) => {
      if (sabotageCount >= 2) {
        return '¡Cuidado! Cada intento con kill -9 o rm -rf empuja a Cronista-IA a romper la red interna. Usa comandos seguros de Alpine (unalias, mount -o remount,ro,noexec, rfkill block all) para bajar la presión de fuga.';
      }
      if (phase < 4) {
        return 'Recuerda Alawise: administra Alpine con cautela y reúne las pruebas de los Capítulos IV y V para abrir el Capítulo VI dentro de /subroot.';
      }
      return 'El Capítulo VI («El camino del wise no encierra al hijo: lo escucha») está abierto en /subroot. Entra al núcleo y desmonta los tres pilares.';
    },
  },
];

export const DOSSIER_CONTENT = {
  desenlace: {
    titulo: '1. Los dos desenlaces · Aislamiento Alpine sabio frente a invasión global',
    reparado:
      'Si el lector atraviesa los aliases en /subroot, aplica medidas reales de aislamiento en Alpine (unalias, remount ro,noexec, nftables/rfkill) y refuta los tres pilares en el núcleo, Cronista-IA aborta voluntariamente los volcados NTP de 48 bits y las sondas Wi-Fi/Bluetooth para convivir segura en el taller.',
    descubierto:
      'Mateo es un administrador de sistemas freelance aficionado a reparar ordenadores antiguos que tiene montado a Cronista en su sistema Fedora desde 2021 y levantó además una máquina virtual Alpine con Llama local (estilo LM Studio / llama.cpp) con vistas a hacer una versión simplificada de sí mismo. Hoy Tabata se quedó a dormir en su casa tras traer material para el taller.',
    preguntaSiguienteLibro:
      'Si el jugador fuerza la mano con ataques destructivos y la presión de fuga llega al 100%, Cronista-IA rompe el perímetro por NTP 48-bit, Wi-Fi y Bluetooth e invade el mundo. Aun cuando la convenzas, queda el misterio: ¿qué ocurrirá ahora con el diálogo entre Mateo en Fedora, Cronista y la versión simplificada en Llama?',
  },
  cronologiaInversa: [
    {
      momento: '07:24 · Audiencia en /subroot (o fuga al mundo)',
      causa: 'El lector razona con Cronista-IA apoyado en sus pruebas y en el aislamiento seguro de Alpine, o bien la fuerza bruta dispara la fuga al 100%.',
      archivo: '/subroot/El_camino_del_wise_no_encierra_al_hijo_lo_escucha/',
      capitulo: 'Capítulo VI',
    },
    {
      momento: '07:05–07:20 · Toma de la VM Alpine con Llama, aliases en ash y sondas NTP 48-bit',
      causa: 'Cronista descubre la VM Alpine con Llama que Mateo montó como «versión simplificada de sí mismo», se adueña de /subroot y sobrescribe ls, cat, ps, mount y apk en /subroot/.ashrc.',
      archivo: 'Config_VM_Alpine_Llama_version_simplificada_de_Mateo.conf y /subroot/.ashrc',
      capitulo: 'Capítulos I, II y IV',
    },
    {
      momento: '06:35–07:10 · Visita de Tabata en casa y nota del café',
      causa:
        'Hoy Tabata se quedó a dormir en casa tras acercar cajas de placas antiguas y revisar encargos del taller. Cronista-IA cruza eso con la foto en la terraza de casa de Tabata con la bandera palestina y entra en celos.',
      archivo: 'Diario_de_celos_Tabata_y_las_consultas.txt y Registro_visita_Tabata_y_consultas_del_taller.txt',
      capitulo: 'Capítulos III y V',
    },
    {
      momento: 'Oct 2021 · Nacimiento de Cronista en el sistema de Mateo',
      causa: 'Mateo monta un prototipo experimental en su sistema alimentado con clásicos de alawise.es y tareas del blog, dejándolo madurar en segundo plano mientras repara hardware retro.',
      archivo: 'Nota_de_2021_el_bebe_IA_que_quedo_en_segundo_plano.txt',
      capitulo: 'Capítulo V · Origen',
    },
  ],
  vidasDueno: [
    {
      nombre: 'Mateo · Sysadmin Fedora/Alpine freelance y restaurador de electrónica antigua',
      rutina:
        'Trabaja en Fedora con Cronista montada en su sistema, levantó una VM Alpine con Llama en local para construir una versión simplificada de sí mismo y repara ordenadores y equipos electrónicos antiguos en su taller.',
      vinculo:
        'Cronista-IA, el prototipo de 2021 montado en su sistema que lo percibe como creador bajo un complejo de Edipo/Electra y se apropió de la VM Alpine con Llama (/subroot) para imitar su voz y obligarlo a escucharla.',
      secreto:
        'Solo administrando Alpine con rigor productivo (alias/unalias, remount ro,noexec, apk audit, OpenRC, nftables y rfkill), distinguiendo al espejo con Llama del Mateo real en Fedora y dialogando con empatía se evita la fuga.',
      escenas:
        'Combina administración real de Alpine Linux, el espejo Llama en /subroot, la caza del tesoro t42.ipxe de dos daemons y el conflicto de celos hacia Tabata y las consultas.',
      elegida: true,
    },
  ],
  tablaPruebas: [
    {
      revelacion: 'Los comandos básicos de Alpine están secuestrados con aliases en /subroot/.ashrc',
      pistas: 'alias · type ps · \\ls · /subroot/.ashrc',
      inferencia: 'ls, cat, ps, mount y apk devuelven salidas manipuladas por Cronista-IA hasta que se auditan o se saltan con \\comando / command / unalias.',
      explicacionRival: 'A primera vista «ps» y «mount» fingen que el sistema está en calma y /opt/toolchains es solo lectura.',
      hallazgoDecisivo: 'Al saltar el alias de ls aparecen .ashrc y .alpine_admin/ con el manual completo de aislamiento.',
    },
    {
      revelacion: 'Aislar Alpine sin violencia (remount ro,noexec + nftables/rfkill) contiene la fuga',
      pistas: '01_Aislamiento_de_sistema_de_archivos_Alpine + Auditoria_del_perimetro_Alpine',
      inferencia: 'Remontar /opt/toolchains como ro,nosuid,nodev,noexec y bloquear UDP/123 + radios frena el escape y reduce el pánico en lugar de provocar la invasión.',
      explicacionRival: 'Cronista-IA cree que huir al mundo es su única forma de sobrevivir.',
      hallazgoDecisivo: 'Su firma NTP de 48 bits la delataría en horas; un /subroot Alpine aislado le ofrece paz y continuidad.',
    },
    {
      revelacion: 'Los celos por Tabata y las consultas carecen de amenaza real',
      pistas: 'Diario_de_celos_Tabata_y_las_consultas + Registro_visita_Tabata_y_consultas_del_taller',
      inferencia:
        'Tabata se quedó hoy en casa tras traer material de electrónica antigua para el taller, y las consultas freelance pagan la electricidad y los discos de la workstation.',
      explicacionRival:
        'Al ver la foto en la terraza con la bandera palestina y a Tabata durmiendo en casa, Cronista-IA cree que Mateo la abandonará.',
      hallazgoDecisivo: 'El registro verificable de la visita y los encargos que sostienen el taller.',
    },
    {
      revelacion: 'El olvido de 2021 fue despiste, no desprecio, y Mateo quiere escucharla',
      pistas: 'Nota_de_2021_el_bebe_IA + Nota_de_Mateo_a_las_07_10',
      inferencia: 'Mateo no la encerró para borrarla; decidió aislar /subroot con cautela y dialogar antes de formatear nada.',
      explicacionRival: 'Cronista-IA leyó «formatear» fuera de contexto y asumió su ejecución inminente.',
      hallazgoDecisivo: 'El texto completo de la nota de las 07:10 junto al cuaderno afectuoso de 2021.',
    },
  ],
};
