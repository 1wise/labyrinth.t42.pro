import React, { useState } from 'react';
import {
  X,
  Download,
  Upload,
  FileCode2,
  Coins,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import {
  EI_GO_RELEASE,
  exportPhase2SaveJson,
  generatePortableOfflineHtml,
  importPhase2SaveJson,
  type Phase2SessionState,
  type StoryTreeSpec,
} from '../engine/phase2Engine';

export interface InsertCoinConfig {
  enabled: boolean;
  provider: 'gemini' | 'openai' | 'deepseek' | 'claude' | 'grok' | 'mistral' | 'qwen';
  apiKeyInRam: string;
  disclosureAccepted: boolean;
}

interface PortableGatewayModalProps {
  open: boolean;
  onClose: () => void;
  session: Phase2SessionState;
  extraTrees: Record<string, StoryTreeSpec>;
  insertCoin: InsertCoinConfig;
  onChangeInsertCoin: (next: InsertCoinConfig) => void;
  onImportSession: (next: Phase2SessionState, notice: string, restoredTree?: StoryTreeSpec) => void;
}

const INSERT_COIN_PROVIDERS: Array<{
  id: InsertCoinConfig['provider'];
  label: string;
  endpointHint: string;
}> = [
  { id: 'gemini', label: 'Google Gemini', endpointHint: 'generativelanguage.googleapis.com' },
  { id: 'openai', label: 'OpenAI', endpointHint: 'api.openai.com' },
  { id: 'deepseek', label: 'DeepSeek Cloud', endpointHint: 'api.deepseek.com' },
  { id: 'claude', label: 'Anthropic Claude', endpointHint: 'api.anthropic.com' },
  { id: 'grok', label: 'xAI Grok', endpointHint: 'api.x.ai' },
  { id: 'mistral', label: 'Mistral AI', endpointHint: 'api.mistral.ai' },
  { id: 'qwen', label: 'Qwen / DashScope', endpointHint: 'dashscope-intl.aliyuncs.com' },
];

export const PortableGatewayModal: React.FC<PortableGatewayModalProps> = ({
  open,
  onClose,
  session,
  extraTrees,
  insertCoin,
  onChangeInsertCoin,
  onImportSession,
}) => {
  const [importText, setImportText] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  if (!open) return null;

  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportHtml = () => {
    const html = generatePortableOfflineHtml(session, extraTrees);
    triggerDownload(`labyrinth-${EI_GO_RELEASE.toLowerCase()}-${session.treeId}-offline.html`, html, 'text/html;charset=utf-8');
    setFeedback({
      kind: 'ok',
      text: 'Archivo HTML offline exportado (cero claves API, jugable en local sin conexión con las 4 ramas).',
    });
  };

  const handleExportJson = () => {
    const json = exportPhase2SaveJson(session, extraTrees);
    triggerDownload(`labyrinth-${EI_GO_RELEASE.toLowerCase()}-partida.json`, json, 'application/json;charset=utf-8');
    setFeedback({
      kind: 'ok',
      text: 'Partida JSON versionada exportada con el expediente íntegro (sin claves, sin datos personales).',
    });
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImportText(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleApplyImport = () => {
    setFeedback(null);
    const res = importPhase2SaveJson(importText, session, extraTrees);
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error || 'Formato JSON incompatible.' });
      return;
    }
    onImportSession(res.state, res.notice || 'Partida importada correctamente.', res.restoredTree);
    setFeedback({ kind: 'ok', text: res.notice || 'Partida importada.' });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Pasarela Portátil e Insert Coin"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-stone-300 bg-[#FAF7F0] text-stone-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 bg-[#F3EDE0] px-6 py-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-widest text-amber-800">
              Pasarela Portátil · {EI_GO_RELEASE}
            </div>
            <h2 className="mt-0.5 font-serif text-2xl font-semibold text-stone-900">
              Exportación Offline, Partidas JSON e Insert Coin Voluntario
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-300 bg-white/80 p-2 text-stone-700 hover:bg-stone-200"
            aria-label="Cerrar pasarela portátil"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6 overflow-y-auto p-6">
          {/* Offline Export & JSON Save */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                <FileCode2 className="h-4 w-4 text-emerald-700" />
                <span>HTML Portátil Offline (1 archivo)</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                Descarga un HTML autocontenido con las 4 ramas, tus evidencias vistas, la Linterna de Sigilo de Mariane
                y el reloj con Ausencia. Cero claves API y cero dependencias de red.
              </p>
              <button
                type="button"
                onClick={handleExportHtml}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-900 px-3.5 py-2 text-xs font-semibold text-emerald-50 hover:bg-emerald-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Descargar HTML offline ({EI_GO_RELEASE})</span>
              </button>
            </div>

            <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                <Download className="h-4 w-4 text-amber-800" />
                <span>Partida JSON Versionada</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                Guarda tu cuaderno, cerco en las 4 ramas y métricas duales de Defensa Perfecta. Compatible también al
                importar libros antiguos de Fox (sin inventar ceros).
              </p>
              <button
                type="button"
                onClick={handleExportJson}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-semibold text-amber-50 hover:bg-stone-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Exportar partida JSON</span>
              </button>
            </div>
          </div>

          {/* Import JSON */}
          <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                <Upload className="h-4 w-4 text-amber-800" />
                <span>Importar partida JSON ({EI_GO_RELEASE} o libro Fox v2)</span>
              </div>
              <label className="cursor-pointer rounded-md border border-stone-300 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100">
                Cargar archivo .json
                <input type="file" accept="application/json,.json" onChange={handleImportJsonFile} className="hidden" />
              </label>
            </div>
            <textarea
              rows={4}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="Pega aquí el JSON exportado..."
              className="mt-2.5 w-full rounded-lg border border-stone-300 p-2.5 font-mono text-xs text-stone-800 focus:border-amber-700 focus:outline-none"
            />
            <button
              type="button"
              disabled={!importText.trim()}
              onClick={handleApplyImport}
              className="mt-2 rounded-lg border border-amber-800/40 bg-amber-50 px-4 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
            >
              Validar e importar partida
            </button>
          </div>

          {/* Voluntary Insert Coin (RAM only) */}
          <div className="rounded-xl border border-amber-300/80 bg-[#FDF9EF] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                <Coins className="h-4 w-4 text-amber-700" />
                <span>Insert Coin Voluntario · Multi-API (solo RAM de esta pestaña)</span>
              </div>
              <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-900">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Nunca se guarda ni se usa por defecto</span>
              </span>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-stone-700">
              El juego funciona al 100 % con los motores locales de Excalibur o el guion local offline. Si voluntariamente
              deseas usar tu propia API comercial en esta pestaña, la clave permanece exclusivamente en memoria volátil
              (nunca en <code className="font-mono">localStorage</code>, ni en el JSON ni en el HTML exportado) y jamás
              se activa automáticamente si falla un modelo local.
            </p>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-stone-700">
                Proveedor externo opcional
                <select
                  value={insertCoin.provider}
                  onChange={(e) =>
                    onChangeInsertCoin({
                      ...insertCoin,
                      provider: e.target.value as InsertCoinConfig['provider'],
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-900"
                >
                  {INSERT_COIN_PROVIDERS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} ({p.endpointHint})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs text-stone-700">
                Clave API en RAM volátil (se borra al cerrar la pestaña)
                <input
                  type="password"
                  autoComplete="off"
                  value={insertCoin.apiKeyInRam}
                  onChange={(e) =>
                    onChangeInsertCoin({
                      ...insertCoin,
                      apiKeyInRam: e.target.value,
                    })
                  }
                  placeholder="Opcional · dejar vacío para 100% local"
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-mono text-xs text-stone-900"
                />
              </label>
            </div>

            <label className="mt-3 flex items-start gap-2 text-xs text-stone-700">
              <input
                type="checkbox"
                checked={insertCoin.disclosureAccepted}
                onChange={(e) =>
                  onChangeInsertCoin({
                    ...insertCoin,
                    disclosureAccepted: e.target.checked,
                    enabled: e.target.checked && Boolean(insertCoin.apiKeyInRam.trim()),
                  })
                }
                className="mt-0.5 rounded border-stone-400"
              />
              <span>
                <strong>Aviso previo al envío:</strong> confirmo que deseo habilitar el envío voluntario únicamente del
                extracto visible del turno al proveedor elegido y que mi clave vive solo en la RAM de esta pestaña.
              </span>
            </label>

            {insertCoin.apiKeyInRam.trim() && (
              <div className="mt-2.5 flex items-center justify-between text-xs">
                <span className="text-amber-900">
                  Estado Insert Coin:{' '}
                  <strong>
                    {insertCoin.disclosureAccepted ? `Preparado (${insertCoin.provider})` : 'Falta aceptar el aviso previo'}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChangeInsertCoin({
                      ...insertCoin,
                      enabled: false,
                      apiKeyInRam: '',
                      disclosureAccepted: false,
                    })
                  }
                  className="text-xs font-semibold text-rose-700 underline"
                >
                  Vaciar RAM ahora
                </button>
              </div>
            )}
          </div>

          {feedback && (
            <div
              className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
                feedback.kind === 'ok'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : 'border-rose-300 bg-rose-50 text-rose-900'
              }`}
            >
              {feedback.kind === 'ok' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
