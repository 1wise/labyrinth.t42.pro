/*
 * Timestamp: 2026-12-19
 * Version: 2.9.2
 * Adapter: FoxBookBundle -> initial script tree state (gui_rec)
 * Author and Credits: https://www.alawise.es/1-s
 */

import type { FoxBookBundle } from '../types/game';
import { obtenerArbol } from '../story/trees';

export function construirArbolDesdeLibro(
  lib_dat: FoxBookBundle,
  tr_id = 'dar-el-pie',
  mod_eqp = false,
) {
  const arbol = obtenerArbol(tr_id);
  if (!arbol) return null;

  return {
    clv_lec: lib_dat.bookKey || '',
    chr_ts: new Date().toISOString(),
    jrn_act: arbol.jrn_act,
    rev_arb: arbol.rev_arb,
    tr_id,
    mod_eqp,
    txt_val: lib_dat.bookFullText || '',
    cap_lib: lib_dat.bookChapters || [],
    def_grm: (lib_dat.extraData as any)?.def_grm || '',
    nod_ini: arbol.nod_ini,
  };
}
