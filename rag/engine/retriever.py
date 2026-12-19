#!/usr/bin/env python3
"""
Timestamp: 2026-12-19
Version: 1.1.0
Author and Credits: https://www.alawise.es/1-s

Hybrid local-first RAG retriever (sqlite-vec + FTS5 + domain-weighted RRF + llama-server rerank).
Supports 3 physically isolated corpora (human_research, linux_foundation, core) plus optional
transverse core context injection (inc_cor=True) without ever merging database files.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sqlite3
import struct
from pathlib import Path
from typing import Any

import httpx
import yaml

try:
    import sqlite_vec
except ImportError:
    sqlite_vec = None


def crg_cfg(fil_man: Path = Path("rag/manifests/sources.yaml")) -> dict[str, Any]:
    """Load the declarative YAML source manifest. No magic constants hiding in the dark."""
    return yaml.safe_load(fil_man.read_text(encoding="utf-8"))


def ser_f32(lst_val: list[float]) -> bytes:
    """Pack float list into little-endian float32 bytes for sqlite-vec."""
    return struct.pack(f"<{len(lst_val)}f", *lst_val)


def nrm_l2(lst_val: list[float]) -> list[float]:
    """Normalize embedding vector to unit L2 length before cosine comparisons."""
    nrm_val = math.sqrt(sum(v * v for v in lst_val))
    return [v / nrm_val for v in lst_val] if nrm_val > 0.0 else lst_val


def san_fts(txt_cns: str) -> str:
    """Escape FTS5 special operators (C++, --flags, stray quotes) so queries never crash."""
    lst_tok = [t.strip().replace('"', '""') for t in txt_cns.split() if t.strip()]
    return " OR ".join(f'"{t}"' for t in lst_tok)


def abr_bd(
    id_crp: str,
    cfg_rag: dict[str, Any],
    mod_emb: str,
    dim_vec: int,
    hab_vec: bool = True,
) -> sqlite3.Connection:
    """Open the isolated SQLite index and enforce embedding contract before any read."""
    dat_crp = cfg_rag["corpora"].get(id_crp)
    if not dat_crp:
        raise ValueError(f"Unknown RAG corpus (fail-closed): {id_crp}")

    fil_bd = Path(dat_crp["db_path"])
    if not fil_bd.exists():
        raise FileNotFoundError(f"SQLite index missing for {id_crp}: {fil_bd}")

    cnx_bd = sqlite3.connect(str(fil_bd))
    cnx_bd.row_factory = sqlite3.Row

    if hab_vec:
        if sqlite_vec is None:
            cnx_bd.close()
            raise RuntimeError("sqlite-vec is required for vector retrieval; run pip install -r requirements-rag.txt")
        cnx_bd.enable_load_extension(True)
        sqlite_vec.load(cnx_bd)
        cnx_bd.enable_load_extension(False)

    met_bd = dict(cnx_bd.execute("SELECT key, value FROM meta").fetchall())
    if met_bd.get("corpus_id") != id_crp:
        cnx_bd.close()
        raise RuntimeError(f"Corpus mismatch inside {fil_bd}: found {met_bd.get('corpus_id')}, expected {id_crp}")
    if met_bd.get("embedding_model") != mod_emb or int(met_bd.get("embedding_dim", 0)) != dim_vec:
        cnx_bd.close()
        raise RuntimeError(
            f"Embedding contract drift in {id_crp}: expected {mod_emb}/{dim_vec}, "
            f"found {met_bd.get('embedding_model')}/{met_bd.get('embedding_dim')}"
        )
    return cnx_bd


def gen_emb(txt_cns: str, prx_cns: str, nod_emb: str, mod_emb: str) -> list[float]:
    """Request query-side embedding from local llama-server (asymmetric instruction applied here only)."""
    rsp_api = httpx.post(
        nod_emb,
        json={"model": mod_emb, "input": [f"{prx_cns}{txt_cns}"]},
        timeout=30.0,
    )
    rsp_api.raise_for_status()
    return nrm_l2(rsp_api.json()["data"][0]["embedding"])


def rnk_frg(
    txt_cns: str,
    lst_txt: list[str],
    nod_rnk: str,
    mod_rnk: str,
    hab_sig: bool = True,
) -> list[tuple[int, float]]:
    """Call local llama-server /v1/rerank endpoint; project BERT logits through sigmoid when needed."""
    rsp_api = httpx.post(
        nod_rnk,
        json={"model": mod_rnk, "query": txt_cns, "documents": lst_txt},
        timeout=60.0,
    )
    rsp_api.raise_for_status()
    lst_pts: list[tuple[int, float]] = []
    for dat_itm in rsp_api.json()["results"]:
        val_cru = float(dat_itm["relevance_score"])
        pts_rnk = 1.0 / (1.0 + math.exp(-val_cru)) if hab_sig else val_cru
        lst_pts.append((int(dat_itm["index"]), pts_rnk))
    return sorted(lst_pts, key=lambda x: x[1], reverse=True)


def bsc_hib(
    rag_crp: str,
    qry_txt: str,
    *,
    rag_sub: str | None = None,
    com_flt: bool = True,
    top_k: int = 5,
    cnt_cnd: int = 40,
    fil_man: Path = Path("rag/manifests/sources.yaml"),
    hab_rnk: bool = True,
    hab_vec: bool = True,
) -> list[dict[str, Any]]:
    """Execute domain-isolated hybrid retrieval (vec0 + FTS5 + weighted RRF + optional neural rerank)."""
    cfg_rag = crg_cfg(fil_man)
    def_emb = cfg_rag["embedding_defaults"]
    dat_crp = cfg_rag["corpora"][rag_crp]

    mod_emb = os.getenv("T42_EMBED_MODEL", def_emb["server_alias"])
    dim_vec = int(os.getenv("T42_EMBED_DIM", def_emb["dimensions"]))
    nod_emb = os.getenv("T42_EMBED_URL", def_emb["embed_endpoint"])
    nod_rnk = os.getenv("T42_RERANK_URL", def_emb["rerank_endpoint"])
    mod_rnk = os.getenv("T42_RERANK_MODEL", def_emb["rerank_alias"])
    hab_sig = bool(def_emb.get("rerank_apply_sigmoid", True))

    pes_vec = float(dat_crp["rrf_weights"]["vector"])
    pes_lex = float(dat_crp["rrf_weights"]["bm25"])
    cte_rrf = int(dat_crp["rrf_weights"].get("k", 60))
    prx_cns = dat_crp.get("query_instruction_en", "")

    cnx_bd = abr_bd(rag_crp, cfg_rag, mod_emb, dim_vec, hab_vec=hab_vec)
    try:
        lst_vec: list[int] = []
        if hab_vec:
            bin_vec = ser_f32(gen_emb(qry_txt, prx_cns, nod_emb, mod_emb))
            cl_vec = ["embedding MATCH ?", "k = ?"]
            prm_vec: list[Any] = [bin_vec, cnt_cnd]
            if rag_sub:
                cl_vec.append("subdomain = ?")
                prm_vec.append(rag_sub)
            if com_flt:
                cl_vec.append("commercial_ok = 1")
            sql_vec = f"SELECT chunk_id FROM chunks_vec WHERE {' AND '.join(cl_vec)} ORDER BY distance"
            lst_vec = [int(r["chunk_id"]) for r in cnx_bd.execute(sql_vec, prm_vec).fetchall()]

        fts_cns = san_fts(qry_txt)
        lst_lex: list[int] = []
        if fts_cns:
            cl_fts = ["chunks_fts MATCH ?"]
            prm_fts: list[Any] = [fts_cns]
            if rag_sub:
                cl_fts.append("d.subdomain = ?")
                prm_fts.append(rag_sub)
            if com_flt:
                cl_fts.append("d.commercial_ok = 1")
            prm_fts.append(cnt_cnd)
            sql_fts = f"""
                SELECT c.id
                FROM chunks_fts
                JOIN chunks c ON c.id = chunks_fts.rowid
                JOIN documents d ON d.doc_id = c.doc_id
                WHERE {' AND '.join(cl_fts)}
                ORDER BY bm25(chunks_fts)
                LIMIT ?
            """
            lst_lex = [int(r["id"]) for r in cnx_bd.execute(sql_fts, prm_fts).fetchall()]

        pts_rrf: dict[int, float] = {}
        for pos_i, id_frg in enumerate(lst_vec, start=1):
            pts_rrf[id_frg] = pts_rrf.get(id_frg, 0.0) + pes_vec / (cte_rrf + pos_i)
        for pos_i, id_frg in enumerate(lst_lex, start=1):
            pts_rrf[id_frg] = pts_rrf.get(id_frg, 0.0) + pes_lex / (cte_rrf + pos_i)

        lst_top = [cid for cid, _ in sorted(pts_rrf.items(), key=lambda x: x[1], reverse=True)[:20]]
        if not lst_top:
            return []

        mrk_sql = ",".join("?" for _ in lst_top)
        fil_res = cnx_bd.execute(
            f"""
            SELECT c.id, c.heading_path, c.body, c.lfcs_or_topic_tags,
                   d.title, d.source_url, d.subdomain, d.license_spdx,
                   d.commercial_ok, d.allow_derivatives, d.citation_mode, d.corpus_id
            FROM chunks c
            JOIN documents d ON d.doc_id = c.doc_id
            WHERE c.id IN ({mrk_sql})
            """,
            lst_top,
        ).fetchall()
        map_frg = {int(r["id"]): dict(r) for r in fil_res}
        lst_frg = [map_frg[cid] for cid in lst_top if cid in map_frg]

        assert all(d["corpus_id"] == rag_crp for d in lst_frg), "Corpus isolation breach detected!"
        if com_flt:
            assert all(int(d["commercial_ok"]) == 1 for d in lst_frg), "Non-commercial chunk leaked!"

        res_fin: list[dict[str, Any]] = []
        if hab_rnk and lst_frg:
            lst_txt = [f"{d['heading_path']}\n{d['body']}" for d in lst_frg]
            lst_rnk = rnk_frg(qry_txt, lst_txt, nod_rnk, mod_rnk, hab_sig=hab_sig)[:top_k]
            for idx_i, pts_rnk in lst_rnk:
                dat_itm = lst_frg[idx_i]
                dat_itm["rrf_score"] = round(pts_rrf[dat_itm["id"]], 5)
                dat_itm["rerank_score"] = round(pts_rnk, 4)
                res_fin.append(dat_itm)
        else:
            for dat_itm in lst_frg[:top_k]:
                dat_itm["rrf_score"] = round(pts_rrf[dat_itm["id"]], 5)
                dat_itm["rerank_score"] = None
                res_fin.append(dat_itm)

        return res_fin
    finally:
        cnx_bd.close()


def bsc_qwn(
    rag_mod: str,
    qry_txt: str,
    *,
    com_flt: bool = True,
    inc_cor: bool = False,
    fil_man: Path = Path("rag/manifests/sources.yaml"),
    hab_rnk: bool = True,
    hab_vec: bool = True,
) -> dict[str, Any]:
    """
    Route Qwen profiles (qwen_triage | qwen_formacion | core_alawise) to their isolated corpus.
    When inc_cor=True on triage/formacion, returns up to 2 separate core_chunks from core.db
    for AlaWise dialectical framing without ever cross-contaminating the primary corpus.
    """
    cfg_rag = crg_cfg(fil_man)
    prf_qwn = cfg_rag["qwen_profiles"].get(rag_mod)
    if not prf_qwn:
        raise ValueError(f"Unknown Qwen profile (fail-closed): {rag_mod}")

    lst_res = bsc_hib(
        rag_crp=prf_qwn["corpus_id"],
        qry_txt=qry_txt,
        com_flt=com_flt,
        top_k=int(prf_qwn["top_k"]),
        fil_man=fil_man,
        hab_rnk=hab_rnk,
        hab_vec=hab_vec,
    )

    lst_cor: list[dict[str, Any]] = []
    if inc_cor and prf_qwn["corpus_id"] != "core":
        fil_cor = Path(cfg_rag["corpora"]["core"]["db_path"])
        if fil_cor.exists():
            lst_cor = bsc_hib(
                rag_crp="core",
                qry_txt=qry_txt,
                com_flt=com_flt,
                top_k=2,
                fil_man=fil_man,
                hab_rnk=hab_rnk,
                hab_vec=hab_vec,
            )

    return {
        "rag_mod": rag_mod,
        "rag_crp": prf_qwn["corpus_id"],
        "inc_cor": inc_cor,
        "sampling": {
            "temperature": prf_qwn["temperature"],
            "top_p": prf_qwn["top_p"],
            "top_k": prf_qwn["top_k_sampling"],
            "presence_penalty": prf_qwn["presence_penalty"],
            "enable_thinking": prf_qwn["enable_thinking"],
        },
        "chunks": lst_res,
        "core_chunks": lst_cor,
    }


def main() -> None:
    prs_cli = argparse.ArgumentParser(description="labyrinth.t42.pro 3-corpus hybrid RAG retriever CLI")
    prs_cli.add_argument("--rag_crp", choices=["human_research", "linux_foundation", "core"], help="Target RAG corpus")
    prs_cli.add_argument("--rag_mod", choices=["qwen_triage", "qwen_formacion", "core_alawise"], help="Shortcut profile")
    prs_cli.add_argument("--rag_sub", default=None, help="Optional subdomain filter")
    prs_cli.add_argument("--qry_txt", required=True, help="Query text (ES/EN/IT/FR/LA/FI)")
    prs_cli.add_argument("--top_k", type=int, default=5, help="Final chunk count")
    prs_cli.add_argument("--allow_nc", action="store_true", help="Include non-commercial sources (com_flt=0)")
    prs_cli.add_argument("--inc_cor", action="store_true", help="Attach up to 2 separate core_chunks from core.db")
    prs_cli.add_argument("--no_rerank", action="store_true", help="Skip neural reranker")
    prs_cli.add_argument("--fts_only", action="store_true", help="Lexical-only fallback (offline debug)")
    arg_cli = prs_cli.parse_args()

    com_flt = not arg_cli.allow_nc
    if arg_cli.rag_mod:
        sal_jsn = bsc_qwn(
            arg_cli.rag_mod,
            arg_cli.qry_txt,
            com_flt=com_flt,
            inc_cor=arg_cli.inc_cor,
            hab_rnk=not arg_cli.no_rerank,
            hab_vec=not arg_cli.fts_only,
        )
    else:
        if not arg_cli.rag_crp:
            raise SystemExit("Pass either --rag_crp or --rag_mod.")
        sal_jsn = bsc_hib(
            rag_crp=arg_cli.rag_crp,
            qry_txt=arg_cli.qry_txt,
            rag_sub=arg_cli.rag_sub,
            com_flt=com_flt,
            top_k=arg_cli.top_k,
            hab_rnk=not arg_cli.no_rerank,
            hab_vec=not arg_cli.fts_only,
        )
    print(json.dumps(sal_jsn, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
