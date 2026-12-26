import type {
  Top144AlertsCatalog,
  Top144CriticalAlert,
  Top144Disciplina,
  Top144LinuxCatalog,
  Top144LinuxPiece,
  Top144Prioridad,
} from '../engine/foxTop144Matrix.ts';

const DISCIPLINES: readonly Top144Disciplina[] = [
  'datos',
  'sistemas',
  'monitorizacion',
  'analisis_riesgos',
] as const;

const LINUX_ARCHETYPES: Record<Top144Disciplina, readonly string[]> = {
  datos: [
    'PostgreSQL',
    'MySQL',
    'rsync/backup',
    'SQLite',
    'OpenLDAP',
    'Redis/Valkey',
  ],
  sistemas: [
    'systemd',
    'Linux Kernel',
    'OpenSSH',
    'glibc',
    'SELinux/AppArmor',
    'iptables/nftables',
  ],
  monitorizacion: [
    'Prometheus',
    'journald/rsyslog',
    'auditd',
    'node_exporter',
    'Grafana/Loki',
    'chrony/NTP',
  ],
  analisis_riesgos: [
    'OpenSSL/TLS',
    'GnuPG/rpm-gpg',
    'fail2ban/crowdsec',
    'WireGuard',
    'sudo/polkit',
    'clamav/ossec',
  ],
};

const ALERT_ARCHETYPES: Record<Top144Disciplina, readonly string[]> = {
  datos: [
    'Integridad de copia no verificada',
    'Dato crítico sin respaldo reciente',
    'Esquema de datos desactualizado',
    'Retención de volcados sin cifrado comprobado',
    'Permisos amplios en directorio de respaldos',
    'Desfase de replicación sin confirmación',
  ],
  sistemas: [
    'Servicio expuesto sin aislamiento de unidad',
    'Paquete base pendiente de parche LTS',
    'Configuración SSH con parámetros heredados',
    'Política SELinux en modo permisivo no documentado',
    'Regla de cortafuegos sin revisión de alcance',
    'Dependencia crítica sin responsable de relevo',
  ],
  monitorizacion: [
    'Retraso en ingestión de registros de auditoría',
    'Deriva horaria detectada entre nodos',
    'Alerta silenciosa por caída de recolector',
    'Rotación de logs sobrescribiendo evidencias',
    'Métrica de saturación sin umbral de aviso',
    'Duplicación de eventos entre espejos',
  ],
  analisis_riesgos: [
    'Certificado próximo a caducidad sin inventario',
    'Eco mimético duplicando incidente previo',
    'Clave de servicio compartida entre entornos',
    'Privilegio temporal sin fecha de revocación',
    'Cambio no trazado en cadena de confianza',
    'Falsa urgencia sin evidencia independiente',
  ],
};

const PRIORIDADES: readonly Top144Prioridad[] = ['alta', 'media', 'baja'] as const;

export function buildBuiltinTop144LinuxCatalog(): Top144LinuxCatalog {
  const piezas: Top144LinuxPiece[] = [];
  let seq = 1;

  for (const disciplina of DISCIPLINES) {
    const names = LINUX_ARCHETYPES[disciplina];
    for (let i = 0; i < 36; i++) {
      const baseName = names[i % names.length];
      const busFactor = (i % 5) + 1; // 1..5 -> exact 15 per discipline <=2 -> 60 total <=2
      const estadoMantenimiento = i % 4 === 0 ? 'lts' : 'activo'; // 9 per discipline -> 36 total lts
      const planSucesion = busFactor <= 2 ? 'informal' : 'documentado'; // 60 informal total
      const codigo = `LINUX-${String(seq).padStart(3, '0')}`;
      seq += 1;

      piezas.push({
        schema: 'fox-guild.linux-critica.v1',
        codigo,
        disciplina,
        nombre: `${baseName} (${disciplina})`,
        categoria: disciplina,
        estadoMantenimiento,
        factorSucesion: {
          busFactor,
          planSucesion,
        },
        riesgosPrincipales: [
          `Riesgo de mantenimiento en ${disciplina}`,
          'Dependencia de pocos mantenedores o de backports',
        ],
        accionesEducativas: [
          'Identificar versión y ciclo de vida',
          'Comprobar parches y evidencia',
          `Contrastar con la disciplina ${disciplina}`,
        ],
      });
    }
  }

  return {
    formato: 'fox-guild.top144-linux-mantenimiento.v1',
    descripcion:
      '144 piezas críticas Linux (12x12). Distribución exacta 36 por disciplina: datos, sistemas, monitorizacion, analisis_riesgos.',
    fecha: '2026-12-26',
    total: piezas.length,
    distribucion: {
      datos: 36,
      sistemas: 36,
      monitorizacion: 36,
      analisis_riesgos: 36,
    },
    piezas,
  };
}

export function buildBuiltinTop144AlertsCatalog(): Top144AlertsCatalog {
  const avisos: Top144CriticalAlert[] = [];
  let seq = 1;

  for (const disciplina of DISCIPLINES) {
    const titles = ALERT_ARCHETYPES[disciplina];
    for (let i = 0; i < 36; i++) {
      const baseTitle = titles[i % titles.length];
      const prioridadEditorial = PRIORIDADES[i % PRIORIDADES.length]; // 12 alta/media/baja per discipline -> 48 alta total
      const codigo = `CRIT-${String(seq).padStart(3, '0')}`;
      seq += 1;

      avisos.push({
        formato: 'fox-guild.alert.v1',
        demo: true,
        codigo,
        disciplina,
        prioridadEditorial,
        categoria: disciplina,
        titulo: `${baseTitle} (${disciplina})`,
        resumen: `Caso formativo de ${disciplina}: ${baseTitle.toLowerCase()}. Entorno de laboratorio controlado.`,
        pendiente:
          '¿Cuál es la comprobación reproducible más directa para confirmar o descartar el problema?',
        hecho: 'Se observa la condición en un sistema de laboratorio.',
        medida:
          'Ejecutar la verificación defensiva, registrar evidencia y contrastar con la política de la disciplina.',
        fecha: '2026-12-26',
      });
    }
  }

  return {
    formato: 'fox-guild.top144-alertas-criticas.v1',
    descripcion:
      '144 alertas educativas (12x12). Distribución exacta 36 por disciplina: datos, sistemas, monitorizacion, analisis_riesgos.',
    fecha: '2026-12-26',
    total: avisos.length,
    distribucion: {
      datos: 36,
      sistemas: 36,
      monitorizacion: 36,
      analisis_riesgos: 36,
    },
    avisos,
  };
}
