"""Lyria music generation for paper-studio (2026-11-28) — goes through gemini_api.py (key, spending cap, ledger).

Official docs (checked 2026-11-28, https://aistudio.google.com/docs/music-generation): Lyria is NOT called with
generateContent but with the Interactions API:
    POST https://generativelanguage.googleapis.com/v1beta/interactions
    headers  x-goog-api-key, Api-Revision: 2026-05-20, Content-Type: application/json
    body     {"model": "lyria-3-pro-preview" | "lyria-3.5" | "lyria-3-clip-preview", "input": "<prompt>",
              "response_format": {"type": "audio"}}           # optional; default output is MP3
    audio    steps[] (type "model_output") -> content[] (type "audio") -> data (base64); text blocks = structure notes
Prices (pricing page 2026-11-28): Pro Preview / 3.5 full song US$0.08, Clip (30 s) US$0.04. The ledger charges a flat
US$0.20 per call (gemini_api.PER_CALL_FLOOR) so the cap errs on the safe side. Every output carries a SynthID watermark.
2026-11-28 status: this workspace's key is on the FREE tier — every Lyria model answers HTTP 429 "limit: 0" (no charge;
the ledger rows say so). Lyria needs a paid-tier (billing-enabled) key; a Google AI Ultra app subscription does not lift
API limits. Changing billing is the user's call. Prompts ready to run: assets/music/v4/prompts/.
Vocals are on by default: always say "Instrumental only, no vocals" in the prompt. Only send music descriptions —
never personal data.

    python3 paper-studio/tools/lyria.py --name lecture-bed --prompt-file p.txt --out assets/music/v4/x [--model lyria-3-pro-preview]
writes x.<mp3|wav> and x.response.json (the response without the audio bytes).
"""
import argparse, base64, json, sys, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gemini_api as G

API_REVISION = "2026-05-20"


def _post_json(url, body, timeout):
    if "generativelanguage.googleapis.com" in url and not G.ALLOW_STUDIO:
        raise RuntimeError("AI Studio is off (user 2026-11-28). The v4 music is already generated "
                           "(assets/music/v4); set GEMINI_ALLOW_STUDIO=1 only if the lead says so, or port to Vertex Lyria.")
    """Like gemini_api._post but reads the body inside the `with` (gemini_api._post returns an already-closed
    response, 2026-11-28). Same key handling and 429/5xx retries."""
    import urllib.error, urllib.request
    h = {"Content-Type": "application/json", "x-goog-api-key": G.load_key(), "Api-Revision": API_REVISION}
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers=h)
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            msg = e.read()[:500].decode("utf-8", "replace")
            if e.code in (429, 500, 503) and attempt < 3 and "limit: 0" not in msg:
                time.sleep(5 * (attempt + 1))
                continue
            raise RuntimeError(f"Gemini HTTP {e.code}: {msg}") from None


def music(prompt, model="lyria-3-pro-preview", purpose="music", response_format=None, timeout=900):
    """Returns (audio_bytes, mime, response_without_audio). Logs the call (flat >= US$0.20) in the shared ledger."""
    G._check_cap()
    body = {"model": model, "input": prompt}
    if response_format:
        body["response_format"] = response_format
    t = time.time()
    try:
        resp = _post_json(f"{G.BASE}/v1beta/interactions", body, timeout)
    except RuntimeError as e:
        G._log({"t": time.strftime("%Y-%m-%dT%H:%M:%S"), "purpose": purpose, "model": model, "usage": {}, "usd": 0.0,
                "wall_s": round(time.time() - t, 1), "error": str(e)[:300]})
        raise
    usage = resp.get("usage") or resp.get("usageMetadata") or {}
    usd = G._cost(model, usage if isinstance(usage, dict) else {})
    G._log({"t": time.strftime("%Y-%m-%dT%H:%M:%S"), "purpose": purpose, "model": model, "usage": usage,
            "usd": round(usd, 5), "wall_s": round(time.time() - t, 1)})
    audio, mime = b"", None
    for st in resp.get("steps", []) or []:
        if st.get("type") != "model_output":
            continue
        for c in st.get("content", []) or []:
            if c.get("type") == "audio" and c.get("data"):
                audio += base64.b64decode(c["data"])
                mime = c.get("mime_type") or c.get("mimeType") or mime
                c["data"] = f"<{len(c['data'])} base64 chars>"
    return audio, mime, resp


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", required=True, help="short track name; ledger purpose becomes music:<name>")
    ap.add_argument("--prompt-file", required=True)
    ap.add_argument("--out", required=True, help="output path without extension")
    ap.add_argument("--model", default="lyria-3-pro-preview")
    ap.add_argument("--wav", action="store_true", help="ask for WAV (response_format type audio, mime audio/wav)")
    a = ap.parse_args()
    prompt = Path(a.prompt_file).read_text(encoding="utf-8").strip()
    rf = {"type": "audio", "mime_type": "audio/wav"} if a.wav else None
    audio, mime, resp = music(prompt, a.model, purpose=f"music:{a.name}", response_format=rf)
    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.with_suffix(".response.json").write_text(json.dumps(resp, ensure_ascii=False, indent=1), encoding="utf-8")
    if not audio:
        sys.exit(f"[lyria] no audio in the response — see {out.with_suffix('.response.json')}")
    ext = ".wav" if (mime and "wav" in mime) or audio[:4] == b"RIFF" else ".mp3"
    out.with_suffix(ext).write_bytes(audio)
    print(f"[lyria] {a.model} -> {out.with_suffix(ext)} ({len(audio) / 1e6:.2f} MB, mime {mime}); ledger total {G.spent():.2f} USD")


if __name__ == "__main__":
    main()
