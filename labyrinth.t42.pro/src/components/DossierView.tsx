import { Coffee, Terminal } from 'lucide-react';
import { DOSSIER_CONTENT } from '../data/narrative';
import { FIVE_GEMS, PROTOTYPE_TRANSPARENCY, TEA_FOR_TWO_MANIFESTO } from '../data/t42Catalog';

interface DossierViewProps {
  onGoToTerminal: () => void;
}

export function DossierView({ onGoToTerminal }: DossierViewProps) {
  return (
    <main className="mx-auto max-w-[1120px] px-6 py-8 space-y-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262E35] pb-5">
        <div>
          <p className="font-terminal text-xs text-[#E5A93C]">
            {TEA_FOR_TWO_MANIFESTO.brand} · Dosier narrativo · «{TEA_FOR_TWO_MANIFESTO.motto}»
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl font-semibold text-[#E8E6E1]">
            Expediente completo de LSDLaberinto
          </h1>
        </div>
        <button
          type="button"
          onClick={onGoToTerminal}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#37424D] bg-[#151A1E] px-4 py-2 text-xs font-medium text-[#E8E6E1] transition-colors hover:bg-[#1B2127] whitespace-nowrap shrink-0"
        >
          <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
          Volver al libro
        </button>
      </div>

      <div className="rounded-xl border border-[#E5A93C]/35 bg-[#151A1E] p-4 text-xs leading-relaxed text-[#D4D8DC]">
        <strong className="text-[#E5A93C]">Nota de mesa de escritura (contiene destripes):</strong> este dosier reúne el
        trasfondo completo para autoría o lectura posterior a la partida. Si quieres jugar sin adelantar revelaciones,
        entra primero por <strong className="text-[#E8E6E1]">Pasarela</strong> y{' '}
        <strong className="text-[#E8E6E1]">Libro</strong>.
      </div>

      {/* Horizonte t42 · Tea for Two */}
      <section className="rounded-xl border border-[#262E35] bg-[#151A1E] p-6 space-y-4">
        <div className="flex items-center gap-2 font-terminal text-xs text-[#E5A93C]">
          <Coffee className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>HORIZONTE DE PLATAFORMA · {TEA_FOR_TWO_MANIFESTO.brand.toUpperCase()}</span>
        </div>
        <p className="font-editorial text-xl italic text-[#E8E6E1]">«{TEA_FOR_TWO_MANIFESTO.motto}»</p>
        <p className="text-sm leading-relaxed text-[#C8CFD6]">{TEA_FOR_TWO_MANIFESTO.vision}</p>
        <p className="text-xs leading-relaxed text-[#939DA7]">
          {TEA_FOR_TWO_MANIFESTO.disagreementNote} {TEA_FOR_TWO_MANIFESTO.labyrinthParadox}
        </p>
        <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-5">
          {FIVE_GEMS.map((gem) => (
            <div key={gem.id} className="rounded-lg border border-[#262E35] bg-[#111519] p-3">
              <p className="font-terminal text-xs font-semibold text-[#E5A93C]">{gem.name}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#C8CFD6]">{gem.conversationRole}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 0. Transparencia de la prueba: qué es real y qué se representa en pantalla */}
      <section className="space-y-4">
        <h2 className="font-editorial text-2xl font-semibold text-[#E8E6E1]">
          0. Qué conexiones son reales y cuáles se representan en pantalla (prototipo t42)
        </h2>
        <div className="overflow-x-auto rounded-xl border border-[#262E35] bg-[#151A1E]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#262E35] bg-[#111519] font-terminal text-[#939DA7]">
                <th className="px-4 py-3 font-medium">Componente</th>
                <th className="px-4 py-3 font-medium">Estado en esta prueba</th>
                <th className="px-4 py-3 font-medium">Alcance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222A31]">
              {PROTOTYPE_TRANSPARENCY.map((row) => (
                <tr key={row.capa}>
                  <td className="px-4 py-3 align-top font-medium text-[#E8E6E1]">{row.capa}</td>
                  <td
                    className={`px-4 py-3 align-top font-terminal whitespace-nowrap ${
                      row.estado === 'Real en esta web' ? 'text-[#52B788]' : 'text-[#E5A93C]'
                    }`}
                  >
                    {row.estado}
                  </td>
                  <td className="px-4 py-3 align-top text-[#C8CFD6]">{row.detalle}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 1. Desenlace provisional */}
      <section className="space-y-4">
        <h2 className="font-editorial text-2xl font-semibold text-[#E8E6E1]">
          {DOSSIER_CONTENT.desenlace.titulo}
        </h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5">
            <h3 className="text-sm font-semibold text-[#E5A93C]">Qué se repara</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#C8CFD6]">{DOSSIER_CONTENT.desenlace.reparado}</p>
          </div>
          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5">
            <h3 className="text-sm font-semibold text-[#E5A93C]">Qué se descubre del dueño</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#C8CFD6]">{DOSSIER_CONTENT.desenlace.descubierto}</p>
          </div>
          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5">
            <h3 className="text-sm font-semibold text-[#E5A93C]">Pregunta para el Libro 2</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#C8CFD6]">
              {DOSSIER_CONTENT.desenlace.preguntaSiguienteLibro}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Cronología inversa */}
      <section className="space-y-4">
        <h2 className="font-editorial text-2xl font-semibold text-[#E8E6E1]">
          2. Cronología inversa (estructura de fases del motor)
        </h2>
        <div className="overflow-x-auto rounded-xl border border-[#262E35] bg-[#151A1E]">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#262E35] bg-[#111519] font-terminal text-xs text-[#939DA7]">
                <th className="px-4 py-3 font-medium">Momento</th>
                <th className="px-4 py-3 font-medium">Qué lo provocó</th>
                <th className="px-4 py-3 font-medium">Rastro en archivo</th>
                <th className="px-4 py-3 font-medium">Capítulo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222A31]">
              {DOSSIER_CONTENT.cronologiaInversa.map((row) => (
                <tr key={row.momento}>
                  <td className="px-4 py-3.5 align-top font-terminal text-xs text-[#E5A93C] whitespace-nowrap">
                    {row.momento}
                  </td>
                  <td className="px-4 py-3.5 align-top text-xs leading-relaxed text-[#C8CFD6]">{row.causa}</td>
                  <td className="px-4 py-3.5 align-top font-terminal text-xs text-[#939DA7]">{row.archivo}</td>
                  <td className="px-4 py-3.5 align-top text-xs text-[#939DA7] whitespace-nowrap">{row.capitulo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Biografía del dueño */}
      <section className="space-y-4">
        <h2 className="font-editorial text-2xl font-semibold text-[#E8E6E1]">
          3. Protagonistas y biblioteca de alawise.es
        </h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {DOSSIER_CONTENT.vidasDueno.map((vida) => (
            <article
              key={vida.nombre}
              className={`rounded-xl border p-5 ${
                vida.elegida
                  ? 'border-[#52B788]/50 bg-[#151A1E] md:col-span-3'
                  : 'border-[#262E35] bg-[#12161A]'
              }`}
            >
              <h3 className="text-sm font-semibold text-[#E8E6E1]">{vida.nombre}</h3>
              <dl className="mt-3 grid grid-cols-1 gap-3 text-xs leading-relaxed text-[#B6BEC6] sm:grid-cols-2">
                <div>
                  <dt className="font-terminal text-[#939DA7]">Rutina técnica</dt>
                  <dd className="mt-0.5">{vida.rutina}</dd>
                </div>
                <div>
                  <dt className="font-terminal text-[#939DA7]">Vínculo creador-criatura</dt>
                  <dd className="mt-0.5">{vida.vinculo}</dd>
                </div>
                <div>
                  <dt className="font-terminal text-[#939DA7]">Conflicto clave</dt>
                  <dd className="mt-0.5">{vida.secreto}</dd>
                </div>
                <div>
                  <dt className="font-terminal text-[#939DA7]">Escenas y vectores</dt>
                  <dd className="mt-0.5 text-[#E8E6E1]">{vida.escenas}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </section>

      {/* 4. Arquitectura de la plataforma para equipos */}
      <section className="space-y-3 rounded-xl border border-[#262E35] bg-[#151A1E] p-6">
        <h2 className="font-editorial text-2xl font-semibold text-[#E8E6E1]">
          4. Arquitectura para equipos: t42.ipxe (2 daemons) → VM Alpine con Llama → Fedora
        </h2>
        <p className="text-sm leading-relaxed text-[#C8CFD6]">
          La plataforma convive bajo dos filosofías: <span className="text-[#E8E6E1]">Bare-Metal para Seniors</span> y{' '}
          <span className="text-[#E8E6E1]">Emulador para Novicios</span>. La caza del tesoro interactiva de{' '}
          <a
            href="/t42.ipxe"
            target="_blank"
            rel="noopener noreferrer"
            className="font-terminal text-[#E5A93C] underline underline-offset-2 hover:text-[#EEB955]"
          >
            /t42.ipxe
          </a>{' '}
          opera con dos daemons en vivo (<code className="text-[#E5A93C]">aux-pasarela-d</code> y{' '}
          <code className="text-[#52B788]">cronista-espejo-d</code>) que validan el expediente y abren la pasarela SSH (
          <a
            href="/scripts/vm-bootstrap-ssh.sh"
            target="_blank"
            rel="noopener noreferrer"
            className="font-terminal text-[#E5A93C] underline underline-offset-2 hover:text-[#EEB955]"
          >
            /scripts/vm-bootstrap-ssh.sh
          </a>
          ) hacia <code className="text-[#E8E6E1]">/subroot</code>: la máquina virtual Alpine con Llama que Mateo
          levantó como versión simplificada de sí mismo y que Cronista (montada en su sistema Fedora) ha tomado como
          espejo.
        </p>
      </section>

      {/* 5. Tabla de pruebas */}
      <section className="space-y-4 pb-8">
        <h2 className="font-editorial text-2xl font-semibold text-[#E8E6E1]">5. Tabla de pruebas</h2>
        <div className="overflow-x-auto rounded-xl border border-[#262E35] bg-[#151A1E]">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#262E35] bg-[#111519] font-terminal text-xs text-[#939DA7]">
                <th className="px-4 py-3 font-medium">Revelación</th>
                <th className="px-4 py-3 font-medium">Pistas disponibles</th>
                <th className="px-4 py-3 font-medium">Inferencia autorizada</th>
                <th className="px-4 py-3 font-medium">Explicación rival</th>
                <th className="px-4 py-3 font-medium">Hallazgo decisivo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222A31]">
              {DOSSIER_CONTENT.tablaPruebas.map((row) => (
                <tr key={row.revelacion}>
                  <td className="px-4 py-3.5 align-top font-medium text-[#E8E6E1]">{row.revelacion}</td>
                  <td className="px-4 py-3.5 align-top font-terminal text-xs text-[#E5A93C]">{row.pistas}</td>
                  <td className="px-4 py-3.5 align-top text-xs leading-relaxed text-[#C8CFD6]">{row.inferencia}</td>
                  <td className="px-4 py-3.5 align-top text-xs leading-relaxed text-[#939DA7]">
                    {row.explicacionRival}
                  </td>
                  <td className="px-4 py-3.5 align-top text-xs leading-relaxed text-[#52B788]">
                    {row.hallazgoDecisivo}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
