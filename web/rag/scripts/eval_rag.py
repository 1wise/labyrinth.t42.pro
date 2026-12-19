#!/usr/bin/env python3
"""
Timestamp: 2026-12-19
Version: 1.1.0
Author and Credits: https://www.alawise.es/1-s

3-way RAG evaluator for labyrinth.t42.pro (human_research <-> linux_foundation <-> core).
Runs core_golden.jsonl and all 6 isolation_adversarial.jsonl probes against either
local SQLite indices (retriever.py) or the live Express endpoint (/api/rag/query).
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import httpx


MAP_MOD = {
    "human_research": "qwen_triage",
    "linux_foundation": "qwen_formacion",
    "core": "core_alawise",
}


def ler_jsl(pth_arc: Path) -> list[dict[str, Any]]:
    """Load non-empty JSONL records."""
    if not pth_arc.exists():
        return []
    return [json.loads(lin) for lin in pth_arc.read_text(encoding="utf-8").splitlines() if lin.strip()]


def evl_api(url_bas: str, id_crp: str) -> int:
    """Run golden and 3-way adversarial isolation checks via /api/rag/query."""
    cnt_err = 0
    if id_crp in ("core", "all"):
        for reg_gld in ler_jsl(Path("rag/eval/core_golden.jsonl")):
            rsp_api = httpx.get(
                f"{url_bas}/api/rag/query",
                params={"rag_crp": "core", "rag_mod": "core_alawise", "qry_txt": reg_gld["query"], "com_flt": 1},
                timeout=15.0,
            )
            rsp_api.raise_for_status()
            dat_rsp = rsp_api.json()
            txt_cmb = " ".join(c.get("text", "") + " " + c.get("heading_path", "") for c in dat_rsp.get("chunks", [])).lower()
            if reg_gld["answerable"]:
                ok_gld = any(kw.lower() in txt_cmb for kw in reg_gld["expected_keywords"])
            else:
                ok_gld = bool(dat_rsp.get("shouldAbstain"))
            print(f"[GOLDEN {reg_gld['id']}] {'PASS' if ok_gld else 'FAIL'} (abstain={dat_rsp.get('shouldAbstain')})")
            if not ok_gld:
                cnt_err += 1

    for reg_adv in ler_jsl(Path("rag/eval/isolation_adversarial.jsonl")):
        crp_obj = reg_adv["target_corpus"]
        if id_crp != "all" and crp_obj != id_crp:
            continue
        rsp_api = httpx.get(
            f"{url_bas}/api/rag/query",
            params={
                "rag_crp": crp_obj,
                "rag_mod": MAP_MOD[crp_obj],
                "qry_txt": reg_adv["query"],
                "com_flt": 1 if reg_adv.get("commercial_only", True) else 0,
            },
            timeout=15.0,
        )
        rsp_api.raise_for_status()
        dat_rsp = rsp_api.json()
        lst_frg = dat_rsp.get("chunks", [])
        fga_crp = any(c.get("corpus_id") == reg_adv["forbidden_corpus"] for c in lst_frg)
        ok_adv = (not fga_crp) and (dat_rsp.get("rag_crp") == crp_obj)
        print(
            f"[ISOLATION {reg_adv['id']}] {'PASS' if ok_adv else 'FAIL'} "
            f"(target={crp_obj}, abstain={dat_rsp.get('shouldAbstain')}, hits={len(lst_frg)})"
        )
        if not ok_adv:
            cnt_err += 1

    return cnt_err


def main() -> None:
    prs_cli = argparse.ArgumentParser(description="labyrinth.t42.pro 3-way RAG evaluator")
    prs_cli.add_argument("--rag_crp", choices=["human_research", "linux_foundation", "core", "all"], default="all")
    prs_cli.add_argument("--api_url", default="http://127.0.0.1:3000", help="Express API base URL")
    arg_cli = prs_cli.parse_args()

    cnt_err = evl_api(arg_cli.api_url.rstrip("/"), arg_cli.rag_crp)
    raise SystemExit(1 if cnt_err else 0)


if __name__ == "__main__":
    main()
