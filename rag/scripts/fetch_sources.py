#!/usr/bin/env python3
"""
Timestamp: 2026-12-19
Version: 1.1.0
Author and Credits: https://www.alawise.es/1-s

Idempotent SPDX-gated fetcher for labyrinth.t42.pro (human_research, linux_foundation, core).
Supports shallow Git clones, sparse checkouts (Linux Kernel docs), HTTP PDF/HTML downloads,
and WordPress REST API pagination for the full www.alawise.es book library.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import httpx
import yaml


def cal_sha(pth_fil: Path) -> str:
    """Compute SHA-256 digest in streaming 64 KB blocks."""
    obj_hsh = hashlib.sha256()
    with pth_fil.open("rb") as flj_arc:
        for blq_dat in iter(lambda: flj_arc.read(65536), b""):
            obj_hsh.update(blq_dat)
    return obj_hsh.hexdigest()


def val_lic(dat_fnt: dict[str, Any], lst_blq: set[str]) -> bool:
    """Fail-closed SPDX gate: block proprietary or restricted upstream sources."""
    lic_spdx = str(dat_fnt.get("license_spdx", "")).strip()
    if not lic_spdx or lic_spdx in lst_blq:
        return False
    return True


def cln_git(url_app: str, pth_dst: Path, rma_git: str | None = None, rut_spr: list[str] | None = None) -> str:
    """Perform shallow git clone or fast-forward pull; sparse checkout keeps Kernel docs lean."""
    if (pth_dst / ".git").exists():
        subprocess.run(["git", "-C", str(pth_dst), "pull", "--ff-only"], check=True)
    else:
        pth_dst.parent.mkdir(parents=True, exist_ok=True)
        cmd_git = ["git", "clone", "--depth", "1"]
        if rma_git:
            cmd_git += ["--branch", rma_git]
        if rut_spr:
            cmd_git += ["--filter=blob:none", "--sparse"]
        cmd_git += [url_app, str(pth_dst)]
        subprocess.run(cmd_git, check=True)
        if rut_spr:
            subprocess.run(["git", "-C", str(pth_dst), "sparse-checkout", "set", *rut_spr], check=True)

    sal_rev = subprocess.check_output(["git", "-C", str(pth_dst), "rev-parse", "HEAD"], text=True).strip()
    return sal_rev


def dsc_url(url_app: str, pth_fil: Path) -> str:
    """Download a remote PDF or HTML artifact with polite headers and return its SHA-256."""
    pth_fil.parent.mkdir(parents=True, exist_ok=True)
    hdr_req = {"User-Agent": "labyrinth.t42.pro-rag-fetcher/1.1 (+https://www.alawise.es/1-s)"}
    with httpx.stream("GET", url_app, headers=hdr_req, follow_redirects=True, timeout=60.0) as rsp_api:
        rsp_api.raise_for_status()
        with pth_fil.open("wb") as flj_arc:
            for blq_dat in rsp_api.iter_bytes():
                flj_arc.write(blq_dat)
    return cal_sha(pth_fil)


def dsc_wpr(url_wpr: str, pth_dst: Path, lst_fbk: list[str]) -> list[dict[str, str]]:
    """
    Crawl all published WordPress pages from www.alawise.es via WP REST API.
    Falls back cleanly to verified direct HTML book URLs if REST API is disabled.
    """
    pth_dst.mkdir(parents=True, exist_ok=True)
    hdr_req = {"User-Agent": "labyrinth.t42.pro-rag-fetcher/1.1 (+https://www.alawise.es/1-s)"}
    lst_hsh: list[dict[str, str]] = []
    pag_wpr = 1
    try:
        while True:
            rsp_api = httpx.get(
                url_wpr,
                params={"per_page": 100, "page": pag_wpr, "_fields": "id,slug,link,title,content"},
                headers=hdr_req,
                follow_redirects=True,
                timeout=60.0,
            )
            if rsp_api.status_code == 400:  # Past last WP page
                break
            rsp_api.raise_for_status()
            lst_pag = rsp_api.json()
            if not lst_pag:
                break
            for obj_pag in lst_pag:
                slg_pag = str(obj_pag.get("slug") or f"page_{obj_pag.get('id', pag_wpr)}")
                tit_pag = str((obj_pag.get("title") or {}).get("rendered") or slg_pag)
                cpo_htm = str((obj_pag.get("content") or {}).get("rendered") or "")
                url_pag = str(obj_pag.get("link") or url_wpr)
                if not cpo_htm.strip():
                    continue
                pth_arc = pth_dst / f"{slg_pag}.html"
                pth_arc.write_text(
                    f"<!doctype html><html><head><title>{tit_pag}</title>"
                    f"<meta name=\"source_url\" content=\"{url_pag}\"></head>"
                    f"<body><h1>{tit_pag}</h1>{cpo_htm}</body></html>",
                    encoding="utf-8",
                )
                lst_hsh.append({"slug": slg_pag, "url": url_pag, "path": str(pth_arc), "sha256": cal_sha(pth_arc)})
            pag_wpr += 1
        if lst_hsh:
            return lst_hsh
    except Exception as err_wpr:
        print(f"[WARN] WP REST API unavailable ({err_wpr}); falling back to direct book URLs.")

    for idx_i, url_itm in enumerate(lst_fbk, start=1):
        slg_pag = url_itm.rstrip("/").split("/")[-1] or f"book_{idx_i:02d}"
        pth_arc = pth_dst / f"{slg_pag}.html"
        hsh_sha = dsc_url(url_itm, pth_arc)
        lst_hsh.append({"slug": slg_pag, "url": url_itm, "path": str(pth_arc), "sha256": hsh_sha})
    return lst_hsh


def ejc_dsc(id_crp: str, fil_man: Path, pth_raw: Path, solo_loc: bool = False) -> None:
    """Fetch all approved sources for the selected corpus and emit a lockfile."""
    cfg_rag = yaml.safe_load(fil_man.read_text(encoding="utf-8"))
    lst_blq = set(cfg_rag.get("blocked_licenses", []))
    dat_crp = cfg_rag["corpora"][id_crp]

    reg_lck: dict[str, Any] = {
        "corpus_id": id_crp,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "sources": {},
    }

    for dat_fnt in dat_crp["sources"]:
        id_fnt = dat_fnt["id"]
        if not val_lic(dat_fnt, lst_blq):
            print(f"[BLOCKED-SPDX] Skipping {id_fnt} ({dat_fnt.get('license_spdx')})")
            continue

        tip_fnt = dat_fnt["type"]
        if tip_fnt == "local_dir":
            reg_lck["sources"][id_fnt] = {"type": "local_dir", "path": dat_fnt["path"], "status": "ready"}
            print(f"[LOCAL] {id_fnt} -> {dat_fnt['path']}")
            continue

        if solo_loc:
            print(f"[SKIP-REMOTE] {id_fnt} (--local_only enabled)")
            continue

        pth_fnt = pth_raw / id_crp / id_fnt
        try:
            if tip_fnt in ("git", "git_sparse"):
                hsh_sha = cln_git(
                    dat_fnt["repo"],
                    pth_fnt,
                    rma_git=dat_fnt.get("branch"),
                    rut_spr=dat_fnt.get("sparse_paths"),
                )
                reg_lck["sources"][id_fnt] = {"type": tip_fnt, "commit": hsh_sha, "path": str(pth_fnt)}
                print(f"[GIT-OK] {id_fnt} @ {hsh_sha[:10]}")
            elif tip_fnt == "wp_rest_pages":
                lst_hsh = dsc_wpr(dat_fnt["wp_api_url"], pth_fnt, dat_fnt.get("fallback_urls", []))
                reg_lck["sources"][id_fnt] = {"type": tip_fnt, "items": lst_hsh}
                print(f"[WP-OK] {id_fnt} ({len(lst_hsh)} books/pages)")
            elif tip_fnt in ("http_pdf", "http_html"):
                ext_fil = ".pdf" if tip_fnt == "http_pdf" else ".html"
                pth_arc = pth_fnt / f"{id_fnt}{ext_fil}"
                hsh_sha = dsc_url(dat_fnt["url"], pth_arc)
                reg_lck["sources"][id_fnt] = {"type": tip_fnt, "sha256": hsh_sha, "path": str(pth_arc)}
                print(f"[HTTP-OK] {id_fnt} sha256={hsh_sha[:12]}")
            elif tip_fnt in ("http_pdf_bundle", "http_html_bundle"):
                ext_fil = ".pdf" if "pdf" in tip_fnt else ".html"
                lst_hsh = []
                for idx_i, url_itm in enumerate(dat_fnt["urls"], start=1):
                    pth_arc = pth_fnt / f"{id_fnt}_{idx_i:02d}{ext_fil}"
                    hsh_sha = dsc_url(url_itm, pth_arc)
                    lst_hsh.append({"url": url_itm, "path": str(pth_arc), "sha256": hsh_sha})
                reg_lck["sources"][id_fnt] = {"type": tip_fnt, "items": lst_hsh}
                print(f"[BUNDLE-OK] {id_fnt} ({len(lst_hsh)} files)")
        except Exception as err_dsc:
            reg_lck["sources"][id_fnt] = {"type": tip_fnt, "status": "error", "detail": str(err_dsc)}
            print(f"[WARN] Failed fetching {id_fnt}: {err_dsc}")

    fil_lck = pth_raw / id_crp / "fetch_lock.json"
    fil_lck.parent.mkdir(parents=True, exist_ok=True)
    fil_lck.write_text(json.dumps(reg_lck, indent=2), encoding="utf-8")
    print(f"[DONE] Lock manifest written to {fil_lck}")


def main() -> None:
    prs_cli = argparse.ArgumentParser(description="SPDX-gated RAG source fetcher")
    prs_cli.add_argument("--rag_crp", choices=["human_research", "linux_foundation", "core", "all"], default="all")
    prs_cli.add_argument("--manifest", type=Path, default=Path("rag/manifests/sources.yaml"))
    prs_cli.add_argument("--raw_dir", type=Path, default=Path("rag/data/raw"))
    prs_cli.add_argument("--local_only", action="store_true", help="Validate local Studio buckets without network calls")
    arg_cli = prs_cli.parse_args()

    lst_crp = ["human_research", "linux_foundation", "core"] if arg_cli.rag_crp == "all" else [arg_cli.rag_crp]
    for id_crp in lst_crp:
        ejc_dsc(id_crp, arg_cli.manifest, arg_cli.raw_dir, solo_loc=arg_cli.local_only)


if __name__ == "__main__":
    main()
