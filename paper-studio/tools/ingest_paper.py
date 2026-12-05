#!/usr/bin/env python3
"""Unified paper ingestion for geminicut (paper-studio + Scientific Literature plugin).

Accepts ANY paper input:
  - Local PDF file:          /path/to/paper.pdf
  - arXiv ID or URL:         2610.17184 | arXiv:2610.17184v1 | https://arxiv.org/abs/2610.17184
  - DOI or DOI URL:          10.1038/s41586-024-07487-w | https://doi.org/10.1038/...
  - PMCID / PMID / URL:      PMC5814411 | PMID:12345678 | https://pubmed.ncbi.nlm.nih.gov/...
  - OpenReview / ACL / PDF:  https://openreview.net/forum?id=... | https://.../paper.pdf
  - Paper title:             "Accurate scientific dataset curation with Gemini"

What it does:
  1. Resolves and fetches the PDF (direct download for arXiv/PDF URLs, or via Antigravity's
     Scientific Literature `paper-finder` skill with `uv run` for DOIs/PMIDs/PMCIDs/titles/URLs).
  2. Stores `paper.pdf`, `source.json`, `paper.txt`, and vector/word `kit/` under
     `paper-studio/papers/<short>-<slug>/` (matching `new_paper.sh` / `new_paper_local.sh`).
  3. With `--decompose`, also runs Scientific Literature `paper-processing` (`process_paper.py`)
     to produce `processed/paper_manifest.json`, 300 PPI cropped figures, and structured tables
     ready for `dataset-curator` and Curated Dataset Viewer.

Usage (project root):
  python3 paper-studio/tools/ingest_paper.py "https://arxiv.org/abs/2610.17184" --short duodiscover --decompose
  python3 paper-studio/tools/ingest_paper.py 10.1038/s41586-024-07487-w --decompose
  python3 paper-studio/tools/ingest_paper.py /path/to/paper.pdf --short mypaper --decompose
  python3 paper-studio/tools/ingest_paper.py "2610.17184" --dry-run
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parents[1]
PAPERS_DIR = ROOT / "paper-studio/papers"
PDF_PY = ROOT / ".tools/pdf/bin/python"
PDF_KIT = TOOLS / "pdf_kit.py"

SCI_PLUGIN = Path(
    os.environ.get(
        "SCIENTIFIC_LITERATURE_PLUGIN",
        str(Path.home() / ".gemini/config/plugins/scientific-literature"),
    )
)
PAPER_FINDER = SCI_PLUGIN / "skills/paper_finder/scripts/get_papers.py"
PAPER_PROC = SCI_PLUGIN / "skills/paper_processing/scripts/process_paper.py"

ARXIV_RE = re.compile(r"^(?:arxiv:)?(\d{4}\.\d{4,5}(?:v\d+)?|[a-z\-]+(?:\.[A-Z]{2})?/\d{7}(?:v\d+)?)$", re.I)
ARXIV_URL_RE = re.compile(r"arxiv\.org/(?:abs|pdf|html)/([^/?#]+?)(?:\.pdf)?(?:[?#].*)?$", re.I)
DOI_RE = re.compile(r"^(?:doi:\s*)?(10\.\d{4,9}/[^\s]+)$", re.I)
DOI_URL_RE = re.compile(r"(?:dx\.)?doi\.org/(10\.\d{4,9}/[^\s?#]+)", re.I)
PMCID_RE = re.compile(r"^(PMC\d+)$", re.I)
PMC_URL_RE = re.compile(r"pmc\.ncbi\.nlm\.nih\.gov/articles/(PMC\d+)", re.I)
PMID_RE = re.compile(r"^pmid[:\s]*(\d{5,10})$", re.I)
PUBMED_URL_RE = re.compile(r"pubmed\.ncbi\.nlm\.nih\.gov/(\d{5,10})", re.I)
OPENREVIEW_RE = re.compile(r"openreview\.net/(?:forum|pdf)\?id=([A-Za-z0-9_\-]+)", re.I)
ACL_RE = re.compile(r"aclanthology\.org/([A-Za-z0-9.\-]+?)(?:\.pdf)?/?$", re.I)


def slugify(text: str, max_len: int = 32) -> str:
    s = re.sub(r"[^a-zA-Z0-9._\-]+", "-", text.strip()).strip("-.").lower()
    s = re.sub(r"-{2,}", "-", s)
    return (s[:max_len].strip("-") or "paper")


def auto_short(raw: str, kind: str, ident: str) -> str:
    if kind == "local":
        stem = Path(raw).stem
        tokens = re.findall(r"[A-Za-z0-9]+", stem)
        return slugify("".join(tokens[:2]) if tokens else stem, 18)
    if kind == "title":
        words = [w for w in re.findall(r"[A-Za-z0-9]+", raw) if len(w) > 2]
        return slugify("".join(words[:2]) if words else "paper", 18)
    if kind == "openreview":
        return "openreview"
    if kind == "acl":
        return "acl"
    if kind == "url_pdf":
        name = Path(urllib.parse.urlparse(raw).path).stem
        return slugify(name or "paper", 18)
    return kind


def classify_input(raw: str) -> dict:
    s = raw.strip()
    p = Path(s).expanduser()
    if p.is_file():
        abs_p = p.resolve()
        h = hashlib.sha256(abs_p.read_bytes()).hexdigest()[:8]
        return {
            "kind": "local",
            "local_file": str(abs_p),
            "slug": slugify(abs_p.stem, 24) + "-" + h[:6],
            "source_url": None,
        }

    # arXiv URL or ID
    m = ARXIV_URL_RE.search(s) or ARXIV_RE.match(s)
    if m:
        aid = re.sub(r"v\d+$", "", m.group(1), flags=re.I)
        aid_full = m.group(1)
        return {
            "kind": "arxiv",
            "arxiv": aid,
            "slug": aid.replace("/", "-"),
            "pdf_url": f"https://arxiv.org/pdf/{aid_full}",
            "source_url": f"https://arxiv.org/abs/{aid_full}",
        }

    # DOI URL or bare DOI
    m = DOI_URL_RE.search(s) or DOI_RE.match(s)
    if m:
        doi = m.group(1).rstrip(".,;)")
        return {
            "kind": "doi",
            "doi": doi,
            "slug": slugify(doi.split("/")[-1], 24),
            "source_url": f"https://doi.org/{doi}",
            "finder_target": {"doi": doi, "name_by": "doi", "content_needed": ["fulltext_pdf", "supplements"]},
        }

    # PMC URL or ID
    m = PMC_URL_RE.search(s) or PMCID_RE.match(s)
    if m:
        pmcid = m.group(1).upper()
        return {
            "kind": "pmcid",
            "pmcid": pmcid,
            "slug": pmcid.lower(),
            "source_url": f"https://pmc.ncbi.nlm.nih.gov/articles/{pmcid}/",
            "finder_target": {"pmcid": pmcid, "name_by": "pmcid", "content_needed": ["fulltext_pdf", "supplements"]},
        }

    # PubMed URL or PMID
    m = PUBMED_URL_RE.search(s) or PMID_RE.match(s)
    if m:
        pmid = m.group(1)
        return {
            "kind": "pmid",
            "pmid": pmid,
            "slug": f"pmid{pmid}",
            "source_url": f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/",
            "finder_target": {"pmid": pmid, "name_by": "pmid", "content_needed": ["fulltext_pdf", "supplements"]},
        }

    # OpenReview
    m = OPENREVIEW_RE.search(s)
    if m:
        oid = m.group(1)
        return {
            "kind": "openreview",
            "slug": slugify(oid, 24),
            "pdf_url": f"https://openreview.net/pdf?id={oid}",
            "source_url": f"https://openreview.net/forum?id={oid}",
        }

    # ACL Anthology
    m = ACL_RE.search(s)
    if m:
        aid = m.group(1)
        return {
            "kind": "acl",
            "slug": slugify(aid, 24),
            "pdf_url": f"https://aclanthology.org/{aid}.pdf",
            "source_url": f"https://aclanthology.org/{aid}/",
        }

    # Generic direct PDF URL
    if re.match(r"^https?://", s, re.I):
        parsed = urllib.parse.urlparse(s)
        if parsed.path.lower().endswith(".pdf"):
            return {
                "kind": "url_pdf",
                "slug": slugify(Path(parsed.path).stem, 24),
                "pdf_url": s,
                "source_url": s,
            }
        # Generic web URL: try DOI embedded in URL, otherwise treat as direct download fallback / require title
        doi_in_url = re.search(r"(10\.\d{4,9}/[^\s?#&]+)", s)
        if doi_in_url:
            doi = doi_in_url.group(1).rstrip(".,;)/")
            return {
                "kind": "doi",
                "doi": doi,
                "slug": slugify(doi.split("/")[-1], 24),
                "source_url": s,
                "finder_target": {"doi": doi, "name_by": "doi", "content_needed": ["fulltext_pdf", "supplements"]},
            }
        return {
            "kind": "url_unknown",
            "slug": slugify(Path(parsed.path).name or parsed.netloc, 24),
            "pdf_url": s,
            "source_url": s,
        }

    # Paper title -> delegate to paper-finder
    return {
        "kind": "title",
        "title": s,
        "slug": slugify(s, 24),
        "source_url": None,
        "finder_target": {"title": s, "name_by": "title", "content_needed": ["fulltext_pdf", "supplements"]},
    }


def find_uv() -> str:
    uv = shutil.which("uv") or str(Path.home() / ".local/bin/uv")
    if not Path(uv).is_file():
        sys.exit("[ingest] uv not found. Install uv (https://astral.sh/uv/install.sh) to run Scientific Literature skills.")
    return uv


def download_pdf_url(url: str, dest: Path) -> None:
    req = urllib.request.Request(url, headers={"User-Agent": "paper-studio/1.0"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        data = resp.read()
    if not data.startswith(b"%PDF-"):
        raise RuntimeError(
            f"URL did not return a PDF (missing %PDF- header): {url}. "
            "If this page is behind a paywall or HTML landing page, pass its DOI/arXiv ID/title or download the PDF locally."
        )
    dest.write_bytes(data)


def fetch_via_paper_finder(target: dict, paper_dir: Path) -> tuple[Path, dict]:
    if not PAPER_FINDER.is_file():
        sys.exit(f"[ingest] Scientific Literature paper-finder not found at {PAPER_FINDER}. Install the Scientific Literature plugin first.")
    uv = find_uv()
    dl_dir = paper_dir / "downloads"
    dl_dir.mkdir(parents=True, exist_ok=True)
    cmd = [
        uv, "run", str(PAPER_FINDER),
        "--input_json", json.dumps([target], ensure_ascii=False),
        "--download_dir", str(dl_dir),
    ]
    print("[ingest] running paper-finder:", " ".join(cmd[:5]), "...", flush=True)
    subprocess.run(cmd, check=True)
    logs_path = dl_dir / "logs.json"
    if not logs_path.is_file():
        raise RuntimeError("paper-finder completed without writing downloads/logs.json")
    entries = json.loads(logs_path.read_text(encoding="utf-8"))
    if not entries:
        raise RuntimeError("paper-finder returned empty logs.json")
    entry = entries[0]
    sub = dl_dir / entry.get("dirname", "")
    found = entry.get("found") or {}
    pdf_info = found.get("fulltext_pdf") or {}
    pdf_files = pdf_info.get("filenames") or []
    pdf_src = None
    for fn in pdf_files:
        cand = sub / fn
        if cand.is_file() and cand.read_bytes()[:5] == b"%PDF-":
            pdf_src = cand
            break
    if pdf_src is None:
        # Check any valid PDF downloaded in subdir
        for cand in sorted(sub.glob("*.pdf")) if sub.is_dir() else []:
            if cand.read_bytes()[:5] == b"%PDF-":
                pdf_src = cand
                break
    if pdf_src is None:
        raise RuntimeError(
            f"paper-finder could not retrieve an open-access PDF for {target}. "
            f"See {logs_path}. If behind a paywall, download the PDF yourself and pass its local path."
        )
    return pdf_src, entry


def build_kit_and_text(paper_dir: Path, source_meta: dict) -> None:
    if not PDF_PY.is_file():
        sys.exit(f"[ingest] PDF python env missing: {PDF_PY}")
    # Inspect PDF, write source.json & paper.txt
    inspect_code = r"""
import sys, json, hashlib, pymupdf
from pathlib import Path
d = Path(sys.argv[1])
meta = json.loads(sys.argv[2])
pdf_path = d / "paper.pdf"
raw = pdf_path.read_bytes()
if not raw.startswith(b"%PDF-"):
    sys.exit("paper.pdf is not a valid PDF file")
doc = pymupdf.open(pdf_path)
rotated = [i + 1 for i, p in enumerate(doc) if p.rotation != 0]
if rotated:
    print(f"[ingest] WARNING: rotated pages detected {rotated}; normalizing rotation in-place for pdf_kit compatibility", flush=True)
    for p in doc:
        if p.rotation != 0:
            p.set_rotation(0)
    tmp = d / "paper.unrotated.pdf"
    doc.save(tmp)
    doc.close()
    tmp.replace(pdf_path)
    doc = pymupdf.open(pdf_path)
    raw = pdf_path.read_bytes()
src = {
    "source_url": meta.get("source_url"),
    "input_kind": meta.get("kind"),
    "sha256": hashlib.sha256(raw).hexdigest(),
    "pages": len(doc),
    "metadata": doc.metadata,
}
for k in ("local_file", "arxiv", "doi", "pmcid", "pmid", "paper_finder"):
    if meta.get(k):
        src[k] = meta[k]
(d / "source.json").write_text(json.dumps(src, ensure_ascii=False, indent=2), encoding="utf-8")
(d / "paper.txt").write_text(
    "".join(f"=== PDF PAGE {i + 1} ===\n{p.get_text()}\n" for i, p in enumerate(doc)),
    encoding="utf-8",
)
print(f"[ingest] title: {doc.metadata.get('title') or '(untitled)'} | pages: {len(doc)}")
"""
    subprocess.run(
        [str(PDF_PY), "-I", "-c", inspect_code, str(paper_dir), json.dumps(source_meta, ensure_ascii=False)],
        check=True,
    )
    subprocess.run(
        ["nice", "-n", "10", str(PDF_PY), "-I", str(PDF_KIT), str(paper_dir), "--svg", "all"],
        check=True,
    )


def run_paper_processing(paper_dir: Path) -> None:
    if not PAPER_PROC.is_file():
        print(f"[ingest] paper-processing skill script not found at {PAPER_PROC}; skipping --decompose", file=sys.stderr)
        return
    uv = find_uv()
    out_dir = paper_dir / "processed"
    dl_dir = paper_dir / "downloads"
    # If paper-finder downloaded supplements too, process the full paper download folder; else process paper.pdf
    cmd = [uv, "run", str(PAPER_PROC), "--input_file", str(paper_dir / "paper.pdf"), "--output_dir", str(out_dir)]
    if dl_dir.is_dir():
        subdirs = [x for x in dl_dir.iterdir() if x.is_dir()]
        if len(subdirs) == 1:
            cmd = [uv, "run", str(PAPER_PROC), "--paper_dir", str(subdirs[0]), "--output_dir", str(out_dir)]
    print("[ingest] running paper-processing:", " ".join(cmd), flush=True)
    subprocess.run(cmd, check=True)


def main() -> None:
    ap = argparse.ArgumentParser(description="Unified paper ingestion for geminicut (paper-studio + Scientific Literature)")
    ap.add_argument("paper", help="Local PDF path, arXiv ID/URL, DOI/URL, PMCID/PMID, OpenReview/ACL/PDF URL, or title")
    ap.add_argument("--short", help="Short lowercase project slug (e.g. duodiscover, sam3)")
    ap.add_argument("--decompose", action="store_true", help="Also run Scientific Literature paper-processing -> processed/paper_manifest.json")
    ap.add_argument("--force", action="store_true", help="Overwrite paper.pdf and rebuild kit even if already present")
    ap.add_argument("--dry-run", action="store_true", help="Classify input and print target directory/plan without downloading or writing")
    a = ap.parse_args()

    info = classify_input(a.paper)
    if a.short:
        short = slugify(a.short, 20)
        dir_name = info["slug"] if (info["slug"].startswith(short + "-") or info["slug"] == short) else f"{short}-{info['slug']}"
    elif info["kind"] in ("local", "title", "url_pdf"):
        dir_name = info["slug"]
    else:
        short = auto_short(a.paper, info["kind"], info["slug"])
        dir_name = info["slug"] if (info["slug"].startswith(short + "-") or info["slug"] == short) else f"{short}-{info['slug']}"
    paper_dir = PAPERS_DIR / dir_name

    plan = {
        "input": a.paper,
        "kind": info["kind"],
        "paper_id": dir_name,
        "paper_dir": str(paper_dir),
        "method": (
            "local_copy" if info["kind"] == "local"
            else "paper_finder" if "finder_target" in info
            else "direct_pdf_download"
        ),
        "source_url": info.get("source_url"),
        "pdf_url": info.get("pdf_url"),
        "finder_target": info.get("finder_target"),
        "decompose": a.decompose,
        "paper_finder_available": PAPER_FINDER.is_file(),
        "paper_processing_available": PAPER_PROC.is_file(),
    }
    if a.dry_run:
        print(json.dumps(plan, ensure_ascii=False, indent=2))
        return

    paper_dir.mkdir(parents=True, exist_ok=True)
    pdf_dst = paper_dir / "paper.pdf"

    if not pdf_dst.is_file() or a.force:
        if info["kind"] == "local":
            shutil.copy2(info["local_file"], pdf_dst)
            print(f"[ingest] copied local PDF -> {pdf_dst}")
        elif "finder_target" in info:
            pdf_src, entry = fetch_via_paper_finder(info["finder_target"], paper_dir)
            shutil.copy2(pdf_src, pdf_dst)
            info["paper_finder"] = {
                "dirname": entry.get("dirname"),
                "found": entry.get("found"),
            }
            print(f"[ingest] paper-finder fetched PDF -> {pdf_dst}")
        else:
            print(f"[ingest] downloading {info['pdf_url']} -> {pdf_dst}", flush=True)
            download_pdf_url(info["pdf_url"], pdf_dst)
    else:
        print(f"[ingest] reusing existing {pdf_dst} (pass --force to re-fetch)")

    build_kit_and_text(paper_dir, info)

    if a.decompose:
        run_paper_processing(paper_dir)

    print(
        json.dumps(
            {
                "ok": True,
                "paper_id": dir_name,
                "paper_dir": str(paper_dir),
                "paper_pdf": str(pdf_dst),
                "paper_txt": str(paper_dir / "paper.txt"),
                "kit_manifest": str(paper_dir / "kit/manifest.json"),
                "processed_manifest": str(paper_dir / "processed/paper_manifest.json")
                if (paper_dir / "processed/paper_manifest.json").is_file()
                else None,
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
