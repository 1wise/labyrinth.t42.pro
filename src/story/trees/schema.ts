/*
 * Timestamp: 2026-12-19
 * Version: 2.9.2
 * Typed contract for narrative script trees (T42ArbGui)
 * Author and Credits: https://www.alawise.es/1-s
 */

export interface T42RamTab {
  id: string;
  lbl_tab: string;
  cst_opr: number;
  nod_dst: string;
  rec_emite?: string[];
  ret_raiz: boolean;
}

export interface T42NodEsc {
  id: string;
  titulo: string;
  jrn_act: number;
  rev_arb: number;
  txt_base: string;
  ram_tab: T42RamTab[];
  rec_ind?: string[];
  vis_voz?: {
    miniyo?: string;
    miniyo_v2?: string;
    mariane?: string;
    maria?: string;
  };
}

export interface T42ArbGui {
  tr_id: string;
  titulo: string;
  jrn_act: number;
  rev_arb: number;
  nod_ini: string;
  presupuesto: number;
  nodos: T42NodEsc[];
}
