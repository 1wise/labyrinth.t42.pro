#!/usr/bin/env python3
"""
Timestamp: 2026-12-19
Version: 1.1.0
Author and Credits: https://www.alawise.es/1-s

Isolated SQLite (FTS5 + optional sqlite-vec) ingester for labyrinth.t42.pro.
Builds separate database files for human_research, linux_foundation, and core
while enforcing the fail-closed SPDX blocked-license gate.
"""

from __future__ import annotations

import argparse
import hashlib
import os
import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import yaml


def val_lic(lic_spdx: str, lst_blq: set[str]) -> bool:
    """Reject empty or blocked SPDX licenses before chunking."""
    val_lim = (lic_spdx or "").strip()
    return bool(val_lim) and val_lim not in lst_blq


def prt_sec(txt_md: str, nom_arc: str, max_chr: int = 1600) -> list[tuple[str, str]]:
    """Split Markdown/YAML text into heading-scoped chunks."""
    txt_lim = txt_md.replace("\r\n", "\n")
    mat_fm = re.match(r"^---\n([\s\S]*?)\n---\n?([\s\S]*)$", txt_lim)
    cpo_txt = mat_fm.group(2) if mat_fm else txt_lim
    tit_doc = nom_arc
    enc_act = nom_arc
    buf_lin: list[str] = []
    lst_sec: list[tuple[str, str]] = []

    def vcr_buf() -> None:
        cpo = "\n".join(buf_lin).strip()
        if cpo:
            for pos_i in range(0, len(cpo), max_chr):
                frg = cpo[pos_i : pos_i + max_chr].strip()
                if frg:
                    lst_sec.append((enc_act, frg))
        buf_lin.clear()

    for lin_act in cpo_txt.split("\n"):
        if lin_act.startswith("# "):
            vcr_buf()
            tit_doc = lin_act[2:].strip()
            enc_act = tit_doc
        elif lin_act.startswith("## ") or lin_act.startswith("### "):
            vcr_buf()
            enc_act = f"{tit_doc} > {lin_act.lstrip('#').strip()}"
        else:
            buf_lin.append(lin_act)
    vcr_buf()
    return lst_sec


def crg_bd(fil_bd: Path, id_crp: str, mod_emb: str, dim_vec: int, tok_fts: str) -> sqlite3.Connection:
    """Create a fresh isolated SQLite database with FTS5 and metadata contract."""
    fil_bd.parent.mkdir(parents=True, exist_ok=True)
    if fil_bd.exists():
        fil_bd.unlink()
    cnx_bd = sqlite3.connect(str(fil_bd))
    cnx_bd.executescript(
        f"""
        CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        CREATE TABLE documents (
            doc_id TEXT PRIMARY KEY,
            corpus_id TEXT NOT NULL,
            source_id TEXT NOT NULL,
            title TEXT NOT NULL,
            source_url TEXT NOT NULL,
            subdomain TEXT NOT NULL,
            license_spdx TEXT NOT NULL,
            commercial_ok INTEGER NOT NULL,
            allow_derivatives INTEGER NOT NULL,
            citation_mode TEXT NOT NULL
        );
        CREATE TABLE chunks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            doc_id TEXT NOT NULL REFERENCES documents(doc_id),
            heading_path TEXT NOT NULL,
            body TEXT NOT NULL,
            lfcs_or_topic_tags TEXT NOT NULL
        );
        CREATE VIRTUAL TABLE chunks_fts USING fts5(
            heading_path, body, content='chunks', content_rowid='id', tokenize='{tok_fts}'
        );
        """
    )
    met_ini = [
        ("corpus_id", id_crp),
        ("embedding_model", mod_emb),
        ("embedding_dim", str(dim_vec)),
        ("built_at", datetime.now(timezone.utc).isoformat()),
    ]
    cnx_bd.executemany("INSERT INTO meta(key, value) VALUES (?, ?)", met_ini)
    return cnx_bd


def ing_crp(id_crp: str, fil_man: Path) -> None:
    """Ingest local bucket documents for a single isolated corpus."""
    cfg_rag = yaml.safe_load(fil_man.read_text(encoding="utf-8"))
    lst_blq = set(cfg_rag.get("blocked_licenses", []))
    def_emb = cfg_rag["embedding_defaults"]
    dat_crp = cfg_rag["corpora"][id_crp]

    mod_emb = os.getenv("T42_EMBED_MODEL", def_emb["server_alias"])
    dim_vec = int(os.getenv("T42_EMBED_DIM", def_emb["dimensions"]))
    tok_fts = dat_crp.get("fts_tokenizer", "unicode61 remove_diacritics 2")
    fil_bd = Path(dat_crp["db_path"])

    cnx_bd = crg_bd(fil_bd, id_crp, mod_emb, dim_vec, tok_fts)
    cnt_doc = 0
    cnt_frg = 0
    try:
        for dat_fnt in dat_crp["sources"]:
            if not val_lic(str(dat_fnt.get("license_spdx", "")), lst_blq):
                print(f"[BLOCKED-SPDX] Skipping {dat_fnt['id']}")
                continue
            if dat_fnt.get("type") != "local_dir":
                continue

            dir_loc = Path(dat_fnt["path"])
            if not dir_loc.exists():
                continue

            for pth_arc in sorted(dir_loc.rglob("*")):
                if not pth_arc.is_file() or pth_arc.name.lower() == "readme.md":
                    continue
                if pth_arc.suffix.lower() not in (".md", ".yaml", ".yml", ".txt"):
                    continue

                txt_cru = pth_arc.read_text(encoding="utf-8")
                id_doc = hashlib.sha256(f"{id_crp}:{pth_arc}".encode("utf-8")).hexdigest()[:16]
                url_src = dat_fnt.get("url") or f"https://www.alawise.es/1-s#{id_crp}"
                cnx_bd.execute(
                    """
                    INSERT OR REPLACE INTO documents
                    (doc_id, corpus_id, source_id, title, source_url, subdomain, license_spdx,
                     commercial_ok, allow_derivatives, citation_mode)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        id_doc,
                        id_crp,
                        dat_fnt["id"],
                        pth_arc.stem,
                        url_src,
                        dat_fnt.get("subdomain", id_crp),
                        dat_fnt["license_spdx"],
                        1 if dat_fnt.get("commercial_ok", True) else 0,
                        1 if dat_fnt.get("allow_derivatives", True) else 0,
                        dat_fnt.get("citation_mode", "standard"),
                    ),
                )
                cnt_doc += 1
                for enc_sec, cpo_sec in prt_sec(txt_cru, pth_arc.stem):
                    cur_ins = cnx_bd.execute(
                        "INSERT INTO chunks(doc_id, heading_path, body, lfcs_or_topic_tags) VALUES (?, ?, ?, ?)",
                        (id_doc, enc_sec, cpo_sec, dat_fnt.get("subdomain", id_crp)),
                    )
                    cnx_bd.execute(
                        "INSERT INTO chunks_fts(rowid, heading_path, body) VALUES (?, ?, ?)",
                        (cur_ins.lastrowid, enc_sec, cpo_sec),
                    )
                    cnt_frg += 1
        cnx_bd.commit()
        print(f"[INGEST-OK] {id_crp}: {cnt_doc} docs, {cnt_frg} chunks -> {fil_bd}")
    finally:
        cnx_bd.close()


def main() -> None:
    prs_cli = argparse.ArgumentParser(description="labyrinth.t42.pro 3-corpus RAG ingester")
    prs_cli.add_argument("--rag_crp", choices=["human_research", "linux_foundation", "core", "all"], default="all")
    prs_cli.add_argument("--manifest", type=Path, default=Path("rag/manifests/sources.yaml"))
    arg_cli = prs_cli.parse_args()

    lst_crp = ["human_research", "linux_foundation", "core"] if arg_cli.rag_crp == "all" else [arg_cli.rag_crp]
    for id_crp in lst_crp:
        ing_crp(id_crp, arg_cli.manifest)


if __name__ == "__main__":
    main()
