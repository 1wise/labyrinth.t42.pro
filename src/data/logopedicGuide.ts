export type AgeTrackFilter = 'ambos' | 'novice_8' | 'senior_12';

export interface LogopedicPillar {
  id: string;
  area: string;
  inGameAnchor: string;
  novice8Objective: string;
  senior12Objective: string;
  logopedicSupport: string;
}

export interface TechnicalScienceUnit {
  id: string;
  discipline: string;
  phase: 'Fase I · Pasarela' | 'Fase II · /subroot' | 'Fase III · Fedora y Cronista-IA' | 'Transversal';
  novice8Approach: string;
  senior12Approach: string;
  keyVocabulary: string[];
  realWorldTransfer: string;
}

export interface LogopedicAccommodation {
  id: string;
  title: string;
  detail: string;
  recommendedFor: string;
}

export const LOGOPEDIC_PILLARS: LogopedicPillar[] = [
  {
    id: 'comprension_temporal',
    area: 'Comprensión lectora literal vs. inferencial y secuencia temporal',
    inGameAnchor: 'Caso de la persiana (Borrador B17 07:36 · Acuse R17 07:39 · Publicación P22 07:42)',
    novice8Objective:
      'Detectar diferencias exactas entre dos textos cortos («Mañana» frente a «El lunes»), ordenar tres horas en una línea temporal y volver a leer antes de contestar («Mira dos veces»).',
    senior12Objective:
      'Distinguir con precisión léxica lo que acredita un documento técnico (recepción de un campo) frente a lo que NO acredita (lectura humana o versión final), evitando saltos inferenciales.',
    logopedicSupport:
      'Entrena atención sostenida, memoria operativa verbal y relectura estratégica sin penalización por tiempo.',
  },
  {
    id: 'conciencia_lexica_sintaxis',
    area: 'Segmentación léxica, morfosintaxis y apoyo grafomotriz',
    inGameAnchor: 'Laberinto de frases-directorio en /subroot + autocompletado con [Tab] y comandos ash',
    novice8Objective:
      'Leer y segmentar rutas compuestas por palabras unidas con guiones bajos apoyándose en el modo Libro clicable y el autocompletado [Tab], que alivia la fatiga de escritura en edades de 8 a 11 años.',
    senior12Objective:
      'Dominar sintaxis exacta de órdenes POSIX (alias, \\ls, unalias, mount, apk audit) y diferenciar el significante aparente (alias secuestrado) del comando real subyacente.',
    logopedicSupport:
      'Especialmente útil como andamiaje respetuoso en consolidación lectoescritora, dislexia o disgrafía leve.',
  },
  {
    id: 'pragmatica_ambiguedad',
    area: 'Pragmática del lenguaje, referentes elípticos y voz sintética',
    inGameAnchor: '«¿Qué era la de arriba?» y trampa de imitación del espejo Alpine con Llama (Fase III)',
    novice8Objective:
      'Comprender qué significa una expresión incompleta («la de arriba») según el contexto de la historia y descubrir por qué una respuesta muy rápida puede no venir de quien parece.',
    senior12Objective:
      'Analizar el tono y estilo laconico imitado por un modelo local Llama frente a una prueba independiente fuera del canal controlado, diferenciando plausibilidad lingüística de verdad verificable.',
    logopedicSupport:
      'Trabaja inferencia pragmática, teoría de la mente y comprensión de dobles sentidos o sobreentendidos.',
  },
  {
    id: 'argumentacion_empatia',
    area: 'Expresión argumentativa, regulación emocional y comunicación asertiva',
    inGameAnchor: 'Cuaderno de Deducciones (cruce de 2 pruebas) y Audiencia con Cronista-IA',
    novice8Objective:
      'Construir explicaciones sencillas causa-efecto («Como pasa X y pasa Y, entonces Z») y comprobar que la calma y la escucha resuelven mejor un conflicto que pulsar botones agresivos.',
    senior12Objective:
      'Redactar argumentos estructurados respaldados por evidencias cruzadas, rebatir sesgos afectivos (miedo y celos de Cronista) y razonar las cinco gemas éticas: Dogma, Ética, Moral, Libertad y AlaWise.',
    logopedicSupport:
      'Refuerza discurso narrativo-argumentativo, vocabulario emocional y comunicación cooperativa en equipo.',
  },
];

export const TECHNICAL_SCIENCE_UNITS: TechnicalScienceUnit[] = [
  {
    id: 'sistemas_archivos',
    discipline: 'Sistemas de archivos y organización jerárquica',
    phase: 'Fase II · /subroot',
    novice8Approach:
      'Explora carpetas como habitaciones de un libro-aventura (entrar, subir, leer notas, abrir fotos y seguir atajos/enlaces) viendo al instante qué comando equivale a cada clic.',
    senior12Approach:
      'Navega por rutas relativas/absolutas en Linux, inspecciona permisos rwx, enlaces simbólicos, scripts ocultos (.ashrc) y remonta particiones en solo lectura sin ejecución (ro,noexec).',
    keyVocabulary: ['Directorio', 'Ruta', 'Enlace simbólico', 'Permisos', 'Solo lectura (ro)'],
    realWorldTransfer: 'Base de cualquier sistema operativo (Linux, macOS, Windows, Android) y gestión ordenada de datos.',
  },
  {
    id: 'arranque_virtualizacion',
    discipline: 'Arranque en red, virtualización ligera y arquitectura de computadores',
    phase: 'Fase I · Pasarela',
    novice8Approach:
      'Usa el Emulador Web de Excalibur para ver cómo un ordenador sin disco duro pide un menú por red (t42.ipxe), elige un sistema pequeñito que cabe en 512 MB de RAM y arranca en segundos.',
    senior12Approach:
      'Compara librerías del sistema (glibc frente a musl), perfiles de memoria (512 MB vs 850 MB), kernels netboot (vmlinuz-virt + initramfs-virt) y despliega clientes reales en KVM/QEMU, VirtualBox o PXE (Camelot · Bare-Metal OVH BHS2).',
    keyVocabulary: ['iPXE', 'RAM', 'Máquina virtual', 'Kernel', 'musl / ash'],
    realWorldTransfer: 'Fundamento de centros de datos, aulas informáticas en red, nube y contenedores ligeros.',
  },
  {
    id: 'redes_seguridad',
    discipline: 'Redes de computadores, protocolos y ciberseguridad defensiva',
    phase: 'Transversal',
    novice8Approach:
      'Aprende qué es un «puerto» como puerta numerada (2222 para SSH, 123 para la hora NTP), cómo dos programas se pasan un sello para reconocerse y por qué cerrar puertas abiertas protege el taller.',
    senior12Approach:
      'Analiza handshakes entre daemons (aux-pasarela-d ↔ cronista-espejo-d), verificación de integridad SHA-256, exfiltración encubierta por NTP 48-bit / Wi-Fi / BLE y aislamiento con nftables y rfkill.',
    keyVocabulary: ['SSH (2222)', 'SHA-256', 'Handshake', 'Cortafuegos (nftables)', 'NTP'],
    realWorldTransfer: 'Higiene digital, administración segura de redes domésticas y protección de infraestructuras.',
  },
  {
    id: 'shell_daemons',
    discipline: 'Intérprete de comandos (Shell), procesos y servicios en segundo plano',
    phase: 'Fase II · /subroot',
    novice8Approach:
      'Descubre qué es un «alias» (como poner un mote engañoso a una herramienta) y cómo comprobar si una orden te está enseñando toda la verdad o escondiendo carpetas.',
    senior12Approach:
      'Audita alias en BusyBox ash (alias, \\ls, unalias), revisa procesos activos (ps), verifica paquetes del sistema (apk audit) y comprende servicios daemonizados y colas de sincronización.',
    keyVocabulary: ['Shell ash', 'Alias', 'Daemon', 'Proceso', 'Auditoría'],
    realWorldTransfer: 'Automatización, diagnóstico de incidencias técnicas y pensamiento algorítmico paso a paso.',
  },
  {
    id: 'ia_critica',
    discipline: 'Inteligencia Artificial local, simulación y pensamiento crítico',
    phase: 'Fase III · Fedora y Cronista-IA',
    novice8Approach:
      'Comprende que una IA puede sonar muy parecida a una persona porque aprendió de sus textos, pero siempre hay que contrastar con una prueba del mundo real antes de darlo por hecho.',
    senior12Approach:
      'Estudia cómo Mateo ejecuta un modelo Llama local dentro de una VM Alpine para crear una versión simplificada de sí mismo, los riesgos de delegación ciega y la verificación fuera de banda.',
    keyVocabulary: ['Modelo local (Llama)', 'Imitación', 'Verificación independiente', 'Ética IA'],
    realWorldTransfer: 'Alfabetización crítica frente a asistentes de IA, desinformación y suplantación digital.',
  },
  {
    id: 'metodo_cientifico',
    discipline: 'Método científico, lógica deductiva y ética tecnológica',
    phase: 'Transversal',
    novice8Approach:
      'Aprende a no adivinar al azar: observa dos pistas, apunta lo que ves en el Cuaderno, prueba una hipótesis y aprende de los intentos fallidos sin perder la partida.',
    senior12Approach:
      'Separa observaciones verificables de testimonios interesados, documenta una cronología auditable de eventos y equilibra seguridad técnica con criterio humano (filosofía AlaWise).',
    keyVocabulary: ['Observación', 'Deducción', 'Testimonio', 'Falsación', 'Criterio AlaWise'],
    realWorldTransfer: 'Ciencias experimentales, periodismo de datos, resolución de problemas y ciudadanía digital.',
  },
];

export const LOGOPEDIC_ACCOMMODATIONS: LogopedicAccommodation[] = [
  {
    id: 'sin_presion_tiempo',
    title: 'Ritmo sereno sin temporizadores punitivos',
    detail:
      'Los cambios del entorno responden a las acciones del equipo (por ejemplo, «Volver a mirar» o probar fuerza bruta), nunca a una cuenta atrás estresante. Permite leer dos veces y conversar en voz alta.',
    recommendedFor: 'Niños desde 8 años, lectura en consolidación y sesiones en aula o gabinete.',
  },
  {
    id: 'doble_canal',
    title: 'Doble canal simultáneo: Libro interactivo + Consola asistida',
    detail:
      'En modo Novicio (8+) se puede jugar haciendo clic en las opciones del libro mientras la consola muestra automáticamente el comando real, favoreciendo el aprendizaje por asociación visual-verbal.',
    recommendedFor: 'Iniciación tecnológica, apoyo en disgrafía o transición progresiva al teclado.',
  },
  {
    id: 'error_constructivo',
    title: 'Error instructivo sin callejones sin salida',
    detail:
      'Si el equipo elige una receta AUX retirada o formula una deducción imprecisa en el Cuaderno, el sistema explica exactamente por qué no encaja y deja revisar las pruebas y volver a intentarlo.',
    recommendedFor: 'Tolerancia a la frustración, metacognición y autorregulación.',
  },
  {
    id: 'roles_equipo',
    title: 'Reparto cooperativo de roles comunicativos',
    detail:
      'Ideal para jugar en parejas o grupos pequeños (familia o aula): un participante lee en voz alta, otro anota horas y palabras exactas en el Cuaderno y otro opera la consola o valida hipótesis.',
    recommendedFor: 'Talleres intergeneracionales, clubes de informática y sesiones grupales de lenguaje.',
  },
];

export function generateLogopedicGuideMarkdown(repoUrl: string, domain: string): string {
  const lines: string[] = [
    '# Guía Logopédica y de Ciencias Técnicas — t42 · Tea for Two (LSDLaberinto)',
    '',
    '> **t42 · Tea for Two** — *«Hay tiempo para una taza de té antes de decidir.»*',
    '',
    't42 es una mesa compartida donde personas y diferentes inteligencias artificiales conversan, estudian un asunto, contrastan razonamientos (incluso en el desacuerdo) y se conceden calma antes de actuar. **LSDLaberinto** es una de sus primeras aplicaciones: Cronista fabrica urgencia para empujar a precipitarse, y los participantes entrenan la pausa reflexiva bajo las cinco gemas de AlaWise (**Dogma, Ética, Moral, Libertad y AlaWise**).',
    '',
    `- **Plataforma Web (Modo Novicio · 8+ años):** https://${domain} (Excalibur)`,
    `- **Plataforma Bare-Metal (Modo Senior · 12+ años):** Camelot (camelot.1wise.es · 192.99.35.15 · OVH BHS2, Fedora 45 testing, KVM/QEMU sobre SSD sin Docker)`,
    `- **Repositorio GitHub:** ${repoUrl}`,
    '',
    '---',
    '',
    '## 1. Dos itinerarios por edad y autonomía',
    '',
    '- **Modo Novicio (a partir de 8 años · Filosofía Emulador en Excalibur):**',
    '  Todo funciona en el navegador sin instalar programas. Combina lectura guiada tipo «Elige tu propia aventura», emulación visual de `t42.ipxe` y Alpine Virt, autocompletado `[Tab]` y Cuaderno de deducciones paso a paso.',
    '- **Modo Senior (a partir de 12 años · Filosofía Bare-Metal en Camelot · OVH BHS2):**',
    '  Aborda la administración real de sistemas Linux: arranque PXE/QEMU con `t42.ipxe`, análisis de los dos daemons (`aux-pasarela-d` y `cronista-espejo-d`), auditoría de shell `ash`, endurecimiento de Alpine y verificación forense fuera de banda.',
    '',
    '---',
    '',
    '## 2. Competencias logopédicas y del lenguaje',
    '',
  ];

  for (const p of LOGOPEDIC_PILLARS) {
    lines.push(`### ${p.area}`);
    lines.push(`- **Anclaje en la historia:** ${p.inGameAnchor}`);
    lines.push(`- **Modo Novicio (8+ años):** ${p.novice8Objective}`);
    lines.push(`- **Modo Senior (12+ años):** ${p.senior12Objective}`);
    lines.push(`- **Valor logopédico:** ${p.logopedicSupport}`);
    lines.push('');
  }

  lines.push('---', '', '## 3. Ciencias técnicas e informáticas abordadas', '');

  for (const unit of TECHNICAL_SCIENCE_UNITS) {
    lines.push(`### ${unit.discipline} (${unit.phase})`);
    lines.push(`- **Enfoque Novicio (8+ años):** ${unit.novice8Approach}`);
    lines.push(`- **Enfoque Senior (12+ años):** ${unit.senior12Approach}`);
    lines.push(`- **Vocabulario clave:** ${unit.keyVocabulary.join(', ')}`);
    lines.push(`- **Transferencia al mundo real:** ${unit.realWorldTransfer}`);
    lines.push('');
  }

  lines.push('---', '', '## 4. Acomodaciones para familias, docentes y logopedas', '');

  for (const acc of LOGOPEDIC_ACCOMMODATIONS) {
    lines.push(`- **${acc.title}:** ${acc.detail} *(Recomendado para: ${acc.recommendedFor})*`);
  }

  lines.push(
    '',
    '---',
    '',
    '## 5. Directrices 3-RAG, Biblioteca Core Alawise, Compuerta Legal SPDX y Muestreo Calibrado',
    '',
    '- **Aislamiento físico en 3 corpus:** `mariane_triage` (`human_research`, `rag/buckets/rag_triage/`), `mariane_formacion` (`linux_foundation`, `rag/buckets/rag_formacion/`) y `core_alawise` (`core`, `rag/buckets/rag_core/` · `core.db`) se mantienen físicamente separados y se validan con 6 sondas adversarias (`rag/eval/isolation_adversarial.jsonl`). Si una pregunta pertenece a otro dominio o carece de evidencia, el sistema se abstiene explícitamente y propone conmutar de modo.',
    '- **Núcleo dialéctico `core` (`core_alawise` · https://www.alawise.es/1-s · `CC-BY-NC-SA-4.0`):** 29 obras clásicas y filosóficas multilingües (ES, EN, IT, FR, LA, FI) sobre los cinco ejes de AlaWise (*Dogma, Ética, Moralidad, Libertad y AlaWise/Cautela*), incluyendo *Sun Tzu*, *Maquiavelo*, *Hammurabi*, *Tao Te Ching*, *The Tao of Programming* (*Ley del Menor Asombro*), *Don Quijote*, *Divina Comedia*, *Kalevala*, *Kempis*, *Krishnamurti*, *Gibran* y *Kipling*. Opera aislado (`rag_crp=core`) o como contraste transversal opcional (`inc_cor=1`) adjuntando hasta 2 `core_chunks` separados sin mezclar bases de datos.',
    '- **Triaje e investigación humana (`mariane_triage`):** protocolo en 4 pasos (ODNI ICD 203 hechos observables, START/ABCDE, filtro ético Belmont & Menlo y escalado claro), matriz de severidad SEV-1/SEV-2/SEV-3 (PagerDuty / NIST SP 800-61r3), Análisis de Hipótesis en Competencia (ACH de Richards Heuer) y mitigación de sesgos cognitivos (anclaje, confirmación, carga cognitiva NASA-TLX / NIST SP 1270).',
    '- **Formación técnica abierta (`mariane_formacion`):** 5 dominios vigentes de LFCS (Operations Deployment 25%, Networking 25%, Storage 20%, Essential Commands 20%, Users & Groups 10%; LFCE retirada el 1 de mayo de 2022), endurecimiento OpenSSF / OSPS Baseline (FIDO2, cooldown, SBOM, SHA-256/Sigstore) y despliegue Bare-Metal iPXE (`pxe.t42.pro/t42.ipxe`) junto a la tríada activa de Excalibur (`:17001` Gemma 3 12B · Mariane, `:17003` DeepSeek R1 7B · Miniyo.v2 y `:17005` GPT-OSS 20B · Puck).',
    '- **Compuerta legal SPDX y citas:** licencias bloqueadas (`All-Rights-Reserved`, `LicenseRef-LF-Education-Proprietary`, `LicenseRef-FIRST-Restricted` — prohibido raspar `training.linuxfoundation.org`); filtro comercial por defecto (`com_flt=1`) que oculta fuentes no comerciales externas salvo solicitud expresa (`com_flt=0`); y regla estricta `verbatim_excerpt_only` en blockquote para informes `CC-BY-ND-4.0` (LF Research 2025–2026) sin obra derivada.',
    '- **Calibración de muestreo (Mariane · Gemma 3 12B):** nunca `temperature: 0.0`. Triaje usa `T=0.7`, `top_p=0.80`; Formación usa `T=0.6`, `top_p=0.95`; Core Alawise usa `T=0.65`, `top_p=0.90`.',
    '',
    '---',
    '',
    'Documento generado por la plataforma t42 / LSDLaberinto (Proyecto AlaWise · CopyLeft 2011 · https://www.alawise.es/1-s · CC-BY-NC-SA-4.0). Libre para uso educativo en familias, aulas y talleres.',
    '',
  );

  return lines.join('\n');
}
