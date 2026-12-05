#!/usr/bin/env python3
"""Agentic Paper Resolver for Gemini Paper Studio (100% pure English, stdlib Python 3).

Accepts any paper reference:
  - Local PDF path
  - arXiv ID or arXiv URL (abs / pdf / html)
  - DOI, PMCID, PMID, OpenReview, or publisher URL
  - Paper title or free-form natural-language description

Returns structured candidate metadata with PDF/HTML source links and a
suggested short slug so the user can review and confirm before launching
full video production.

CLI usage:
  python3 studio-app/resolver.py "<query>"
"""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

STUDIO_DIR = Path(__file__).resolve().parent
WORKSPACE_ROOT = STUDIO_DIR.parent
PAPERS_DIR = WORKSPACE_ROOT / "paper-studio" / "papers"
TOOLS_DIR = WORKSPACE_ROOT / "paper-studio" / "tools"
PDF_PYTHON = WORKSPACE_ROOT / ".tools" / "pdf" / "bin" / "python"

if str(STUDIO_DIR) not in sys.path:
    sys.path.insert(0, str(STUDIO_DIR))

import tracker  # noqa: E402

ARXIV_ID_RE = re.compile(r"(?:arxiv\.org/(?:abs|pdf|html)/|arxiv:)?\b(\d{4}\.\d{4,5}(?:v\d+)?)\b", re.IGNORECASE)
DOI_RE = re.compile(r"\b(10\.\d{4,9}/[-._;()/:A-Za-z0-9]+)\b")
STOPWORDS = {
    "a", "an", "the", "of", "on", "in", "to", "for", "and", "or", "by", "from", "with",
    "about", "that", "this", "paper", "article", "study", "research", "using", "via",
    "how", "what", "find", "me", "explain", "make", "video", "is", "are", "was", "were",
}
USER_AGENT = "GeminiPaperStudioResolver/1.0 (https://github.com/google)"


def _http_get_text(url: str, timeout: float = 6.0) -> Optional[str]:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "*/*"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.read().decode("utf-8", errors="replace")
    except Exception:
        return None


def _http_get_json(url: str, timeout: float = 6.0) -> Optional[Dict[str, Any]]:
    txt = _http_get_text(url, timeout=timeout)
    if not txt:
        return None
    try:
        data = json.loads(txt)
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def _suggest_short(title: str, identifier: str = "") -> str:
    clean_title = re.sub(r"[^A-Za-z0-9\s:-]+", " ", title or "").strip()
    if ":" in clean_title:
        prefix = clean_title.split(":", 1)[0].strip()
        tokens = [t.lower() for t in re.findall(r"[A-Za-z0-9]+", prefix) if t.lower() not in STOPWORDS]
        if 1 <= len(tokens) <= 3:
            slug = "-".join(tokens)
            if 3 <= len(slug) <= 24:
                return slug
    tokens = [t.lower() for t in re.findall(r"[A-Za-z0-9]+", clean_title) if t.lower() not in STOPWORDS]
    if tokens:
        slug = "-".join(tokens[:2])[:24].strip("-")
        if len(slug) >= 3:
            return slug
    if identifier:
        return re.sub(r"[^a-z0-9]+", "-", identifier.lower()).strip("-")[:24] or "paper"
    return "paper"


def _reconstruct_openalex_abstract(inv_index: Any) -> str:
    if not isinstance(inv_index, dict) or not inv_index:
        return ""
    pos_map: Dict[int, str] = {}
    for word, positions in inv_index.items():
        if isinstance(positions, list):
            for p in positions:
                if isinstance(p, int):
                    pos_map[p] = str(word)
    if not pos_map:
        return ""
    words = [pos_map[i] for i in sorted(pos_map)]
    text = " ".join(words)
    return text[:600] + ("..." if len(text) > 600 else "")


def _clean_whitespace(text: str, limit: int = 520) -> str:
    s = re.sub(r"\s+", " ", (text or "")).strip()
    if len(s) > limit:
        return s[: limit - 3].rstrip() + "..."
    return s


def _inspect_local_pdf(pdf_path: Path) -> Dict[str, Any]:
    """Extract title, authors, page count, and first-page abstract snippet via PyMuPDF."""
    py_bin = str(PDF_PYTHON) if PDF_PYTHON.exists() else sys.executable
    code = (
        "import json, sys, fitz; "
        "doc = fitz.open(sys.argv[1]); "
        "meta = doc.metadata or {}; "
        "p1 = doc[0].get_text('text') if len(doc) else ''; "
        "print(json.dumps({'pages': len(doc), 'meta': meta, 'p1': p1[:2400]}))"
    )
    info: Dict[str, Any] = {"pages": None, "meta": {}, "p1": ""}
    try:
        proc = subprocess.run(
            [py_bin, "-I", "-c", code, str(pdf_path)],
            capture_output=True,
            text=True,
            timeout=8,
            check=False,
        )
        if proc.returncode == 0 and proc.stdout.strip():
            parsed = json.loads(proc.stdout.strip())
            if isinstance(parsed, dict):
                info = parsed
    except Exception:
        pass

    meta = info.get("meta") if isinstance(info.get("meta"), dict) else {}
    p1 = str(info.get("p1") or "")
    lines = [ln.strip() for ln in p1.splitlines() if ln.strip()]
    title = str(meta.get("title") or "").strip()
    if not title and lines:
        title = lines[0][:180]
    if not title:
        title = pdf_path.stem

    author_raw = str(meta.get("author") or "").strip()
    authors = [a.strip() for a in re.split(r"[;,]\s*", author_raw) if a.strip()][:8] if author_raw else []

    abstract = ""
    m_abs = re.search(r"(?:^|\n)\s*abstract\s*[:.\-]?\s*(.+)", p1, re.IGNORECASE | re.DOTALL)
    if m_abs:
        abstract = _clean_whitespace(m_abs.group(1), limit=520)
    elif p1:
        abstract = _clean_whitespace(p1, limit=420)

    rel_or_abs = str(pdf_path)
    pdf_url: Optional[str] = None
    try:
        rel = pdf_path.resolve().relative_to(WORKSPACE_ROOT.resolve()).as_posix()
        rel_or_abs = rel
        pdf_url = tracker.file_url(rel)
    except ValueError:
        try:
            rel = pdf_path.relative_to(WORKSPACE_ROOT).as_posix()
            rel_or_abs = rel
            pdf_url = tracker.file_url(rel)
        except ValueError:
            pass

    pages = info.get("pages")
    venue = f"Local PDF ({pages} pages)" if pages else "Local PDF"
    arxiv_m = ARXIV_ID_RE.search(str(pdf_path) + " " + p1[:400])
    cand_id = arxiv_m.group(1) if arxiv_m else pdf_path.stem

    return {
        "id": cand_id,
        "title": title,
        "authors": authors,
        "year": None,
        "venue": venue,
        "abstract": abstract,
        "source_input": rel_or_abs,
        "pdf_url": pdf_url,
        "html_url": f"https://arxiv.org/abs/{arxiv_m.group(1)}" if arxiv_m else None,
        "local_pdf": rel_or_abs,
        "suggested_short": _suggest_short(title, cand_id),
        "confidence": "high",
    }


def _find_local_pdf(query: str) -> Optional[Path]:
    q = query.strip().strip("'\"")
    if not q or "\n" in q or q.startswith("http://") or q.startswith("https://"):
        return None
    candidates = [Path(q).expanduser(), WORKSPACE_ROOT / q]
    for p in candidates:
        try:
            if p.is_file() and p.suffix.lower() == ".pdf":
                return p
        except OSError:
            continue
    return None


def _search_local_library(query: str, arxiv_id: Optional[str] = None) -> List[Dict[str, Any]]:
    if not PAPERS_DIR.is_dir():
        return []
    q_tokens = list(
        dict.fromkeys(
            t.lower() for t in re.findall(r"[A-Za-z0-9]+", query) if len(t) >= 2 and t.lower() not in STOPWORDS
        )
    )
    scored: List[Tuple[float, Dict[str, Any]]] = []
    seen_titles = set()

    for entry in sorted(PAPERS_DIR.iterdir()):
        if not entry.is_dir():
            continue
        pdf = entry / "paper.pdf"
        src_path = entry / "source.json"
        if not pdf.is_file():
            continue
        src: Dict[str, Any] = {}
        if src_path.is_file():
            try:
                src = json.loads(src_path.read_text(encoding="utf-8"))
            except Exception:
                src = {}
        meta = src.get("metadata") if isinstance(src.get("metadata"), dict) else {}
        title = str(meta.get("title") or entry.name).strip()
        norm_title = re.sub(r"[^a-z0-9]+", "", title.lower())
        if norm_title in seen_titles:
            continue

        source_url = str(src.get("source_url") or "")
        author_raw = str(meta.get("author") or "")
        authors = [a.strip() for a in re.split(r"[;,]\s*", author_raw) if a.strip()][:8]
        txt_path = entry / "paper.txt"
        snippet = ""
        if txt_path.is_file():
            try:
                snippet = txt_path.read_text(encoding="utf-8", errors="replace")[:4000]
            except OSError:
                snippet = ""

        title_slug = f"{entry.name} {title}".lower()
        haystack = f"{title_slug} {source_url} {author_raw} {snippet}".lower()
        score = 0.0
        if arxiv_id:
            if arxiv_id.lower() in haystack:
                score += 20.0
            else:
                continue
        else:
            for tok in q_tokens:
                wb = re.compile(rf"\b{re.escape(tok)}\b")
                if wb.search(title_slug):
                    score += 6.0 if len(tok) >= 6 else 4.0
                elif tok in title_slug:
                    score += 2.0
                elif wb.search(haystack):
                    score += 1.5

        if score <= 0:
            continue

        seen_titles.add(norm_title)
        rel_pdf = pdf.relative_to(WORKSPACE_ROOT).as_posix()
        am = ARXIV_ID_RE.search(source_url + " " + entry.name)
        aid = am.group(1) if am else entry.name
        m_abs = re.search(r"abstract\s*[:.\-]?\s*(.+)", snippet, re.IGNORECASE | re.DOTALL)
        abstract = _clean_whitespace(m_abs.group(1) if m_abs else snippet, limit=520)

        year = None
        if am and len(aid) >= 2 and aid[:2].isdigit():
            year = 2000 + int(aid[:2])

        cand = {
            "id": aid,
            "title": title,
            "authors": authors,
            "year": year,
            "venue": f"Local Library ({src.get('pages', '?')} pages)" + (f" · arXiv:{aid}" if am else ""),
            "abstract": abstract,
            "source_input": rel_pdf,
            "pdf_url": tracker.file_url(rel_pdf),
            "html_url": f"https://arxiv.org/abs/{aid}" if am else (source_url or None),
            "local_pdf": rel_pdf,
            "suggested_short": _suggest_short(title, aid),
            "confidence": "high" if score >= 6.0 else "medium",
        }
        scored.append((score, cand))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [c for _, c in scored[:3]]


def _parse_arxiv_atom(xml_text: str) -> List[Dict[str, Any]]:
    if not xml_text:
        return []
    ns = {"atom": "http://www.w3.org/2005/Atom"}
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return []
    out: List[Dict[str, Any]] = []
    for entry in root.findall("atom:entry", ns):
        id_el = entry.find("atom:id", ns)
        title_el = entry.find("atom:title", ns)
        sum_el = entry.find("atom:summary", ns)
        pub_el = entry.find("atom:published", ns)
        if id_el is None or title_el is None:
            continue
        raw_id = (id_el.text or "").strip()
        m = ARXIV_ID_RE.search(raw_id)
        aid = m.group(1) if m else raw_id.rsplit("/", 1)[-1]
        base_aid = re.sub(r"v\d+$", "", aid)
        title = _clean_whitespace(title_el.text or "", limit=240)
        if not title or title.lower() == "error":
            continue
        authors = [
            _clean_whitespace(a.text or "", limit=80)
            for a in entry.findall("atom:author/atom:name", ns)
            if a.text and a.text.strip()
        ][:8]
        year = None
        if pub_el is not None and pub_el.text and len(pub_el.text) >= 4 and pub_el.text[:4].isdigit():
            year = int(pub_el.text[:4])
        abstract = _clean_whitespace(sum_el.text or "", limit=520) if sum_el is not None else ""
        out.append(
            {
                "id": base_aid,
                "title": title,
                "authors": authors,
                "year": year,
                "venue": f"arXiv:{base_aid}",
                "abstract": abstract,
                "source_input": base_aid,
                "pdf_url": f"https://arxiv.org/pdf/{base_aid}",
                "html_url": f"https://arxiv.org/html/{base_aid}",
                "local_pdf": None,
                "suggested_short": _suggest_short(title, base_aid),
                "confidence": "high",
            }
        )
    return out


def _query_arxiv_by_id(arxiv_id: str) -> List[Dict[str, Any]]:
    url = f"https://export.arxiv.org/api/query?id_list={urllib.parse.quote(arxiv_id)}"
    return _parse_arxiv_atom(_http_get_text(url, timeout=6.0) or "")


def _query_arxiv_search(search_q: str, max_results: int = 3) -> List[Dict[str, Any]]:
    if not search_q.strip():
        return []
    url = (
        "https://export.arxiv.org/api/query?"
        f"search_query=all:{urllib.parse.quote(search_q.strip())}&start=0&max_results={max_results}"
    )
    items = _parse_arxiv_atom(_http_get_text(url, timeout=6.0) or "")
    for item in items:
        item["confidence"] = "medium"
    return items


def _openalex_work_to_candidate(work: Dict[str, Any], confidence: str = "medium") -> Optional[Dict[str, Any]]:
    title = _clean_whitespace(str(work.get("display_name") or work.get("title") or ""), limit=240)
    if not title:
        return None
    authors: List[str] = []
    for auth in (work.get("authorships") or [])[:8]:
        a_obj = auth.get("author") if isinstance(auth, dict) else None
        if isinstance(a_obj, dict) and a_obj.get("display_name"):
            authors.append(str(a_obj["display_name"]))
    year = work.get("publication_year")
    doi_raw = str(work.get("doi") or "")
    doi_clean = doi_raw.replace("https://doi.org/", "").replace("http://doi.org/", "").strip()

    primary_loc = work.get("primary_location") if isinstance(work.get("primary_location"), dict) else {}
    src = primary_loc.get("source") if isinstance(primary_loc.get("source"), dict) else {}
    venue = str(src.get("display_name") or "OpenAlex")
    pdf_url = primary_loc.get("pdf_url") or (work.get("open_access") or {}).get("oa_url")
    html_url = primary_loc.get("landing_page_url") or (f"https://doi.org/{doi_clean}" if doi_clean else None)

    abstract = _reconstruct_openalex_abstract(work.get("abstract_inverted_index"))
    aid_match = ARXIV_ID_RE.search(f"{doi_clean} {pdf_url or ''} {html_url or ''}")
    cand_id = aid_match.group(1) if aid_match else (doi_clean or str(work.get("id") or "").rsplit("/", 1)[-1])
    source_input = aid_match.group(1) if aid_match else (doi_clean or pdf_url or html_url or title)

    return {
        "id": cand_id,
        "title": title,
        "authors": authors,
        "year": int(year) if isinstance(year, int) else None,
        "venue": venue,
        "abstract": abstract,
        "source_input": source_input,
        "pdf_url": pdf_url,
        "html_url": html_url,
        "local_pdf": None,
        "suggested_short": _suggest_short(title, cand_id),
        "confidence": confidence,
    }


def _query_openalex_search(search_q: str, per_page: int = 3) -> List[Dict[str, Any]]:
    if not search_q.strip():
        return []
    url = f"https://api.openalex.org/works?search={urllib.parse.quote(search_q.strip())}&per-page={per_page}"
    data = _http_get_json(url, timeout=6.0)
    if not data or not isinstance(data.get("results"), list):
        return []
    out: List[Dict[str, Any]] = []
    for w in data["results"]:
        if isinstance(w, dict):
            c = _openalex_work_to_candidate(w, confidence="medium")
            if c:
                out.append(c)
    return out


def _query_doi(doi: str) -> List[Dict[str, Any]]:
    out: List[Dict[str, Any]] = []
    oa = _http_get_json(f"https://api.openalex.org/works/https://doi.org/{urllib.parse.quote(doi)}", timeout=6.0)
    if oa:
        c = _openalex_work_to_candidate(oa, confidence="high")
        if c:
            out.append(c)
            return out
    cr = _http_get_json(f"https://api.crossref.org/works/{urllib.parse.quote(doi)}", timeout=6.0)
    msg = cr.get("message") if isinstance(cr, dict) else None
    if isinstance(msg, dict):
        titles = msg.get("title") or []
        title = _clean_whitespace(str(titles[0]) if titles else doi, limit=240)
        authors = []
        for a in (msg.get("author") or [])[:8]:
            if isinstance(a, dict):
                full = f"{a.get('given', '')} {a.get('family', '')}".strip()
                if full:
                    authors.append(full)
        year = None
        for key in ("published-print", "published-online", "created"):
            parts = ((msg.get(key) or {}).get("date-parts") or [[]])[0]
            if parts and isinstance(parts[0], int):
                year = parts[0]
                break
        containers = msg.get("container-title") or []
        venue = str(containers[0]) if containers else "CrossRef"
        out.append(
            {
                "id": doi,
                "title": title,
                "authors": authors,
                "year": year,
                "venue": venue,
                "abstract": _clean_whitespace(re.sub(r"<[^>]+>", " ", str(msg.get("abstract") or "")), limit=520),
                "source_input": doi,
                "pdf_url": None,
                "html_url": f"https://doi.org/{doi}",
                "local_pdf": None,
                "suggested_short": _suggest_short(title, doi),
                "confidence": "high",
            }
        )
    return out


def _interpret_freeform_with_gemini(query: str) -> Tuple[str, str]:
    """Use Gemini Flash via paper-studio/tools/gemini_api.py to parse natural-language paper queries.

    Falls back gracefully to deterministic keyword cleanup if unavailable or slow.
    """
    keywords = [t for t in re.findall(r"[A-Za-z0-9._-]+", query) if t.lower() not in STOPWORDS]
    fallback_q = " ".join(keywords[:10]) or query.strip()
    fallback_intent = f"Searching academic indexes and local library for: {fallback_q}"

    # Skip LLM call for short direct queries (<= 4 words) to keep response snappy
    if len(query.split()) <= 4:
        return fallback_intent, fallback_q

    try:
        if str(TOOLS_DIR) not in sys.path:
            sys.path.insert(0, str(TOOLS_DIR))
        import gemini_api  # type: ignore

        prompt = (
            "You are a scientific paper resolver. Convert the user's free-form paper request into strict JSON "
            "with two English fields:\n"
            '  "interpreted_intent": short 1-sentence summary of which paper the user is looking for,\n'
            '  "search_query": concise 3-8 word academic search query (title/system name + key terms, no filler).\n'
            f"User query: {query}\n"
            "Return ONLY valid JSON."
        )
        resp = gemini_api.generate(
            "gemini-3.8-flash",
            [{"role": "user", "parts": [{"text": prompt}]}],
            purpose="studio:resolve",
            config={"temperature": 0.1, "maxOutputTokens": 180, "responseMimeType": "application/json"},
        )
        text = ""
        for cand in resp.get("candidates") or []:
            for part in (cand.get("content") or {}).get("parts") or []:
                if isinstance(part, dict) and part.get("text"):
                    text += part["text"]
        parsed = json.loads(text.strip())
        intent = _clean_whitespace(str(parsed.get("interpreted_intent") or fallback_intent), limit=180)
        sq = _clean_whitespace(str(parsed.get("search_query") or fallback_q), limit=120)
        if sq:
            return intent, sq
    except Exception:
        pass

    return fallback_intent, fallback_q


def _dedupe_candidates(items: List[Dict[str, Any]], limit: int = 5) -> List[Dict[str, Any]]:
    seen_ids = set()
    seen_titles = set()
    result: List[Dict[str, Any]] = []
    for c in items:
        cid = str(c.get("id") or "").lower().strip()
        norm_title = re.sub(r"[^a-z0-9]+", "", str(c.get("title") or "").lower())
        if cid and cid in seen_ids:
            # Merge missing pdf_url / html_url / local_pdf into existing match
            for ex in result:
                if str(ex.get("id") or "").lower().strip() == cid:
                    for field in ("pdf_url", "html_url", "local_pdf", "abstract", "year"):
                        if not ex.get(field) and c.get(field):
                            ex[field] = c[field]
                    if not ex.get("authors") and c.get("authors"):
                        ex["authors"] = c["authors"]
                    break
            continue
        if norm_title and norm_title in seen_titles:
            continue
        if cid:
            seen_ids.add(cid)
        if norm_title:
            seen_titles.add(norm_title)
        result.append(c)
        if len(result) >= limit:
            break
    return result


def resolve_paper(query: str) -> Dict[str, Any]:
    raw_q = (query or "").strip()
    if not raw_q:
        return {
            "ok": False,
            "error": "Missing paper query.",
            "query": "",
            "interpreted_intent": "",
            "candidates": [],
        }

    # 1. Local PDF path
    local_pdf = _find_local_pdf(raw_q)
    if local_pdf is not None:
        cand = _inspect_local_pdf(local_pdf)
        return {
            "ok": True,
            "query": raw_q,
            "interpreted_intent": f"Inspected local PDF file: {local_pdf.name}",
            "candidates": [cand],
        }

    # 2. Direct arXiv ID or arXiv URL
    arxiv_m = ARXIV_ID_RE.search(raw_q)
    if arxiv_m:
        aid = re.sub(r"v\d+$", "", arxiv_m.group(1))
        local_hits = _search_local_library(raw_q, arxiv_id=aid)
        arxiv_hits = _query_arxiv_by_id(aid)
        merged = _dedupe_candidates(local_hits + arxiv_hits, limit=5)
        if not merged:
            merged = [
                {
                    "id": aid,
                    "title": f"arXiv:{aid}",
                    "authors": [],
                    "year": 2000 + int(aid[:2]) if aid[:2].isdigit() else None,
                    "venue": f"arXiv:{aid}",
                    "abstract": "Direct arXiv identifier ready for ingestion.",
                    "source_input": aid,
                    "pdf_url": f"https://arxiv.org/pdf/{aid}",
                    "html_url": f"https://arxiv.org/abs/{aid}",
                    "local_pdf": None,
                    "suggested_short": f"arxiv-{aid.replace('.', '-')}",
                    "confidence": "high",
                }
            ]
        return {
            "ok": True,
            "query": raw_q,
            "interpreted_intent": f"Resolved direct arXiv paper identifier {aid}.",
            "candidates": merged,
        }

    # 3. Direct DOI
    doi_m = DOI_RE.search(raw_q)
    if doi_m:
        doi = doi_m.group(1).rstrip(".,;)")
        doi_hits = _query_doi(doi)
        local_hits = _search_local_library(raw_q)
        merged = _dedupe_candidates(doi_hits + local_hits, limit=5)
        return {
            "ok": True,
            "query": raw_q,
            "interpreted_intent": f"Resolved DOI {doi} via OpenAlex and CrossRef.",
            "candidates": merged,
        }

    # 4. Paper title or free-form natural language description
    intent, search_q = _interpret_freeform_with_gemini(raw_q)
    local_hits = _search_local_library(raw_q + " " + search_q)

    oa_hits: List[Dict[str, Any]] = []
    ax_hits: List[Dict[str, Any]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        f_oa = pool.submit(_query_openalex_search, search_q, 3)
        f_ax = pool.submit(_query_arxiv_search, search_q, 3)
        try:
            oa_hits = f_oa.result(timeout=7.0)
        except Exception:
            oa_hits = []
        try:
            ax_hits = f_ax.result(timeout=7.0)
        except Exception:
            ax_hits = []

    merged = _dedupe_candidates(local_hits + oa_hits + ax_hits, limit=5)
    # If the top non-local hit matches the query closely, elevate its confidence
    if merged and not local_hits and len(merged[0].get("title") or "") > 0:
        q_words = set(w.lower() for w in re.findall(r"[A-Za-z0-9]+", search_q) if len(w) >= 3)
        t_words = set(w.lower() for w in re.findall(r"[A-Za-z0-9]+", merged[0]["title"]))
        if q_words and len(q_words & t_words) / max(1, len(q_words)) >= 0.5:
            merged[0]["confidence"] = "high"

    return {
        "ok": True,
        "query": raw_q,
        "interpreted_intent": intent,
        "candidates": merged,
    }


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Gemini Paper Studio Agentic Paper Resolver")
    parser.add_argument("query", help="Paper title, arXiv ID/URL, DOI, local PDF path, or free-form description")
    args = parser.parse_args(argv)
    result = resolve_paper(args.query)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result.get("ok") else 1


if __name__ == "__main__":
    raise SystemExit(main())
