"""Shared Gemini API client for paper-studio (2026-11-28) — every Gemini call in this workspace goes through here.

Why: the user pays for the key out of a fixed budget (US$100 total). This module keeps one ledger and refuses calls once the
spending cap is reached, so no tool can run the budget down by accident.

- Backends (2026-11-28): Vertex AI first (Google Cloud credits: ~/.config/gemini/vertex_key + vertex.json, key goes in
  the ?key= query because Vertex rejects the header; location global), AI Studio as fallback and for Files API uploads.
  Force one with backend='studio'|'vertex' or env GEMINI_BACKEND=studio. AI Studio is OFF unless GEMINI_ALLOW_STUDIO=1
  (user 2026-11-28: 「不用去用那个 AI Studio 了」).
- Key: ~/.config/gemini/api_key (mode 600) or env GEMINI_API_KEY. Sent only in the x-goog-api-key header — never put it in
  URLs, logs, reports or files.
- Ledger: paper-studio/upgrade-v4/gemini-ledger.jsonl (one line per call: time, purpose, model, tokens by modality, est. USD).
- Cap: env GEMINI_CAP_USD (default 40). A call is refused (GeminiCapError) when the ledger total is already at or above it.
- Prices below are list prices or deliberate over-estimates (unknown models are charged high), so the cap errs on the safe side.
- Only send paper text, our scripts, our frames/videos. Never send the user's email, name or other personal data.

Python API:
    from gemini_api import generate, tts, upload_file, spent
    r = generate("gemini-3.8-flash", [{"role": "user", "parts": [{"text": "..."}]}], purpose="review:stop")
    wav_bytes = tts("要念的文字", voice="Kore", model="gemini-3.8-flash-tts", style="系统指令里的风格说明", purpose="voice-lab")
    f = upload_file("film.mp4", "video/mp4")   # -> {"uri":..., "mimeType":...} for {"fileData": {"fileUri": uri, "mimeType": ...}}
  Vertex media (added 2026-11-28, Vertex lab; see paper-studio/upgrade-v4/vertex/能力清单.md):
    ims, text = gemini_image("prompt", model="gemini-3.1-flash-image", aspect="3:2", size="2K", purpose="icons:x")
    mp4, info = veo("prompt", model="veo-3.1-generate-001", seconds=8, purpose="veo:x")   # us-central1, per-second billing
    resp = vertex_predict("lyria-002", [{"prompt": "..."}], purpose="music:x")            # Imagen 4 is 404 on this project
    media, text, resp = interaction(...)   # Interactions API (Lyria 3, Gemini Omni): Vertex rejects API keys -> 401 today
CLI:
    python3 paper-studio/tools/gemini_api.py spent        # total and per-purpose / per-model spend
"""
import base64, json, os, sys, time, urllib.error, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
# geminicut 副本（2026-12-05）：和 AE-Video 主仓库共用同一本账，花费上限按两边的总额计算。
LEDGER = Path(os.environ.get("GEMINI_LEDGER") or (ROOT / "paper-studio/upgrade-v4/gemini-ledger.jsonl"))
CAP = float(os.environ.get("GEMINI_CAP_USD", "40"))            # AI Studio (prepaid balance, real money)
CAP_VERTEX = float(os.environ.get("GEMINI_VERTEX_CAP_USD", "200"))  # Vertex AI (Google Cloud credits, 2026-11-28)
CFG = Path.home() / ".config/gemini"
ALLOW_STUDIO = os.environ.get("GEMINI_ALLOW_STUDIO") == "1"   # user 2026-11-28: don't use AI Studio; Vertex only
VERTEX_BASE = "https://aiplatform.googleapis.com/v1"
BASE = "https://generativelanguage.googleapis.com"

# USD per 1M tokens: (input text/image/video, input audio, output text, output audio). Over-estimate when unsure.
PRICES = {
    "gemini-3.8-flash-tts": (0.5, 1.0, 0, 9.0),        # list price through 2026-12-31 (18.0 from 2027-01-01)
    "gemini-3.8-flash-lite-tts": (0.5, 1.0, 0, 6.0),
    "gemini-3.1-flash-tts-preview": (1.0, 1.0, 0, 20.0),
    "gemini-2.5-pro-preview-tts": (1.0, 1.0, 0, 20.0),
    "gemini-2.5-flash-preview-tts": (0.5, 1.0, 0, 10.0),
}
DEFAULT_FLASH = (1.0, 2.0, 6.0, 20.0)   # any *flash* multimodal model (over-estimate)
DEFAULT_PRO = (4.0, 4.0, 24.0, 40.0)    # any *pro* model (over-estimate)
DEFAULT_OTHER = (5.0, 5.0, 30.0, 40.0)
PER_CALL_FLOOR = {"lyria": 0.20}        # music models: charge a flat over-estimate per call


class GeminiCapError(RuntimeError):
    pass


def vertex_conf():
    """(key, project, location) for Vertex AI, or None. Key: ~/.config/gemini/vertex_key; project: vertex.json."""
    kf, cf = CFG / "vertex_key", CFG / "vertex.json"
    if os.environ.get("GEMINI_BACKEND") == "studio" or not (kf.exists() and cf.exists()):
        return None
    c = json.loads(cf.read_text())
    return kf.read_text().strip(), c["project"], c.get("location", "global")


def load_key():
    k = os.environ.get("GEMINI_API_KEY")
    if not k:
        p = Path.home() / ".config/gemini/api_key"
        k = p.read_text().strip() if p.exists() else ""
    if not k:
        raise RuntimeError("no Gemini key: ~/.config/gemini/api_key or GEMINI_API_KEY")
    return k


def _rows():
    if not LEDGER.exists():
        return []
    out = []
    for line in LEDGER.read_text().splitlines():
        try:
            out.append(json.loads(line))
        except json.JSONDecodeError:
            pass
    return out


def spent(backend=None):
    return sum(r.get("usd", 0) for r in _rows() if backend is None or r.get("backend", "studio") == backend)


def _price(model):
    if model in PRICES:
        return PRICES[model]
    m = model.lower()
    if "pro" in m:
        return DEFAULT_PRO
    if "flash" in m:
        return DEFAULT_FLASH
    return DEFAULT_OTHER


def _cost(model, usage):
    pin, pin_audio, pout, pout_audio = _price(model)
    usd = 0.0
    for d in usage.get("promptTokensDetails", []) or [{"modality": "TEXT", "tokenCount": usage.get("promptTokenCount", 0)}]:
        usd += d.get("tokenCount", 0) * (pin_audio if d.get("modality") == "AUDIO" else pin) / 1e6
    cand = usage.get("candidatesTokensDetails")
    if cand:
        for d in cand:
            usd += d.get("tokenCount", 0) * (pout_audio if d.get("modality") == "AUDIO" else pout) / 1e6
    else:
        usd += usage.get("candidatesTokenCount", 0) * pout / 1e6
    usd += usage.get("thoughtsTokenCount", 0) * pout / 1e6
    for k, floor in PER_CALL_FLOOR.items():
        if k in model.lower():
            usd = max(usd, floor)
    return usd


def _log(row):
    LEDGER.parent.mkdir(parents=True, exist_ok=True)
    with LEDGER.open("a") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")


def _check_cap(backend="studio"):
    cap = CAP_VERTEX if backend == "vertex" else CAP
    s = spent(backend)
    if s >= cap:
        raise GeminiCapError(f"Gemini {backend} spending cap reached: ledger {s:.2f} USD >= cap {cap:.2f} USD — ask the lead")


def _post(url, body, timeout, extra_headers=None, raw=False, header_key=True):
    """POST and read the whole reply inside the connection. Returns (bytes, headers)."""
    h = {"Content-Type": "application/json"}
    if header_key:
        h["x-goog-api-key"] = load_key()
    h.update(extra_headers or {})
    data = body if raw else json.dumps(body).encode()
    for attempt in range(6):
        req = urllib.request.Request(url, data=data, headers=h)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read(), dict(r.headers)
        except urllib.error.HTTPError as e:
            msg = e.read()[:800].decode("utf-8", "replace")
            if e.code in (429, 500, 503) and attempt < 5 and "limit: 0" not in msg and "per day" not in msg.lower():
                time.sleep(min(60, 8 * (attempt + 1)))
                continue
            raise RuntimeError(f"Gemini HTTP {e.code}: {msg}") from None
        except (urllib.error.URLError, TimeoutError) as e:
            if attempt < 5:
                time.sleep(5 * (attempt + 1)); continue
            raise


def _uses_studio_files(contents):
    return "generativelanguage.googleapis.com" in json.dumps(contents)


def generate(model, contents, generation_config=None, system_instruction=None, purpose="", timeout=600, extra=None,
             backend=None):
    """POST <model>:generateContent. Logs usage + estimated cost. Raises GeminiCapError at the cap.
    backend: None = Vertex AI when configured (Google Cloud credits) else AI Studio; 'studio' / 'vertex' to force.
    Contents that reference AI Studio Files API uploads always go to AI Studio. On Vertex, a model that is not
    available there (404) falls back to AI Studio."""
    vc = vertex_conf()
    if backend is None:
        backend = "vertex" if vc and not _uses_studio_files(contents) else "studio"
    if backend == "studio" and not ALLOW_STUDIO:
        raise RuntimeError("AI Studio is off (user 2026-11-28: use Vertex / Google Cloud credits). "
                           "Set GEMINI_ALLOW_STUDIO=1 only if the lead says so.")
    if backend == "vertex" and not vc:
        raise RuntimeError("Vertex AI not configured (~/.config/gemini/vertex_key + vertex.json)")
    _check_cap(backend)
    body = {"contents": contents}
    if generation_config:
        body["generationConfig"] = generation_config
    if system_instruction:
        body["systemInstruction"] = {"parts": [{"text": system_instruction}]}
    if extra:
        body.update(extra)
    t = time.time()
    if backend == "vertex":
        key, project, loc = vc
        host = VERTEX_BASE if loc == "global" else f"https://{loc}-aiplatform.googleapis.com/v1"
        url = f"{host}/projects/{project}/locations/{loc}/publishers/google/models/{model}:generateContent?key={key}"
        try:
            raw, _ = _post(url, body, timeout, header_key=False)
        except RuntimeError as e:
            if "HTTP 404" in str(e) and ALLOW_STUDIO:
                return generate(model, contents, generation_config, system_instruction, purpose, timeout, extra, "studio")
            raise
    else:
        raw, _ = _post(f"{BASE}/v1beta/models/{model}:generateContent", body, timeout)
    resp = json.loads(raw)
    usage = resp.get("usageMetadata", {})
    usd = _cost(model, usage)
    _log({"t": time.strftime("%Y-%m-%dT%H:%M:%S"), "purpose": purpose, "model": model, "backend": backend,
          "usage": usage, "usd": round(usd, 5), "wall_s": round(time.time() - t, 1)})
    return resp


def text_of(resp):
    return "".join(p.get("text", "") for c in resp.get("candidates", []) for p in c.get("content", {}).get("parts", []))


def tts(text, voice="Kore", model="gemini-3.8-flash-tts", style=None, purpose="tts", speakers=None, timeout=600,
        style_mode="prefix", language_code=None, backend=None):
    """Speech for `text`. Returns WAV bytes (3.8 models already return RIFF/WAV; raw PCM is wrapped, 24 kHz mono 16-bit).
    style_mode: 'prefix' (default) = '<style>：<text>' in the prompt — check the style is not read aloud;
                'system' = system instruction: NOT supported by gemini-3.8-flash-tts on either backend (2026-11-28: AI Studio
                400 'Developer instruction is not enabled for this model', Vertex 400) — only for models that accept it."""
    speech = {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}
    if speakers:
        speech = {"multiSpeakerVoiceConfig": {"speakerVoiceConfigs": speakers}}
    if language_code:
        speech["languageCode"] = language_code
    if backend is None:
        backend = "vertex" if vertex_conf() and style_mode != "system" else "studio"
    mode = style_mode
    prompt = f"{style}：{text}" if (style and mode == "prefix") else text
    resp = generate(model, [{"role": "user", "parts": [{"text": prompt}]}],
                    {"responseModalities": ["AUDIO"], "speechConfig": speech},
                    system_instruction=style if mode == "system" else None, purpose=purpose, timeout=timeout,
                    backend=backend)
    part = resp["candidates"][0]["content"]["parts"][0]["inlineData"]
    data = base64.b64decode(part["data"])
    if data[:4] == b"RIFF":
        return data
    import io, wave
    rate = 24000
    mt = part.get("mimeType", "")
    if "rate=" in mt:
        rate = int(mt.split("rate=")[1].split(";")[0])
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(data)
    return buf.getvalue()


def upload_file(path, mime, display_name=None, wait=True, timeout=600):
    """AI Studio Files API resumable upload (for video / long audio review; Vertex has no Files API, so contents that
    reference these uploads are sent to AI Studio). Returns the file resource dict (uri, mimeType, state)."""
    if not ALLOW_STUDIO:
        raise RuntimeError("AI Studio Files API is off (user 2026-11-28). Send video to Vertex inline in short "
                           "low-res chunks, or review with Codex.")
    _check_cap("studio")
    p = Path(path)
    size = p.stat().st_size
    meta = {"file": {"display_name": display_name or p.name}}
    _, hdr = _post(f"{BASE}/upload/v1beta/files", meta, timeout, {
        "X-Goog-Upload-Protocol": "resumable", "X-Goog-Upload-Command": "start",
        "X-Goog-Upload-Header-Content-Length": str(size), "X-Goog-Upload-Header-Content-Type": mime})
    hl = {k.lower(): v for k, v in hdr.items()}
    up = hl.get("x-goog-upload-url")
    raw, _ = _post(up, p.read_bytes(), timeout, {"Content-Length": str(size), "X-Goog-Upload-Offset": "0",
                                                "X-Goog-Upload-Command": "upload, finalize", "Content-Type": mime},
                   raw=True)
    f = json.loads(raw)["file"]
    while wait and f.get("state") == "PROCESSING":
        time.sleep(5)
        req = urllib.request.Request(f"{BASE}/v1beta/{f['name']}", headers={"x-goog-api-key": load_key()})
        with urllib.request.urlopen(req, timeout=60) as r:
            f = json.load(r)
    _log({"t": time.strftime("%Y-%m-%dT%H:%M:%S"), "purpose": f"upload:{p.name}", "model": "files", "usd": 0,
          "bytes": size})
    return f


# ---------------------------------------------------------------------------------------------------------------------
# Vertex media endpoints (added 2026-11-28 by the Vertex + Codex lab, upgrade-v4/vertex/; nothing above was changed).
# Prices: Vertex pricing page 2026-11-28 (cloud.google.com/vertex-ai/generative-ai/pricing). Veo is billed per second of
# output; the ledger charges the 1080p rate (or 4k) even for 720p, and always charges a finished Veo / Imagen job.
# Every row: backend "vertex", purpose as given, usd = estimate. Same caps as generate() (GEMINI_VERTEX_CAP_USD).
MEDIA_PRICES = {
    "imagen-4.0-ultra-generate-001": 0.06, "imagen-4.0-generate-001": 0.04, "imagen-4.0-fast-generate-001": 0.02,
    "lyria-002": 0.06,
}
VEO_PRICES = {  # USD per output second: (video only, video + audio) at 720p/1080p; 4k separately
    "veo-3.1-generate-001": (0.20, 0.40), "veo-3.1-fast-generate-001": (0.10, 0.12),
    "veo-3.1-lite-generate-001": (0.05, 0.08), "veo-3.0-generate-001": (0.20, 0.40), "veo-3.0-fast-generate-001": (0.10, 0.12),
}
VEO_PRICES_4K = {"veo-3.1-generate-001": (0.40, 0.60), "veo-3.1-fast-generate-001": (0.25, 0.30)}
IMAGE_TOKEN_PRICES = {  # Gemini image models, USD per 1M tokens: (input, text/thinking output, image output)
    "gemini-3-pro-image-preview": (2.0, 12.0, 120.0), "gemini-3.1-flash-image-preview": (0.5, 3.0, 60.0),
    "gemini-nano-banana-2.1": (1.5, 7.5, 30.0), "gemini-3.1-flash-lite-image-preview": (0.25, 1.5, 30.0),
    "gemini-3-pro-image": (2.0, 12.0, 120.0), "gemini-3.1-flash-image": (0.5, 3.0, 60.0),   # Vertex IDs (no -preview)
    "gemini-3.1-flash-lite-image": (0.25, 1.5, 30.0),
}


def _vurl(model, method, location=None):
    key, project, loc = vertex_conf() or (None, None, None)
    if not key:
        raise RuntimeError("Vertex AI not configured (~/.config/gemini/vertex_key + vertex.json)")
    loc = location or loc
    host = VERTEX_BASE if loc == "global" else f"https://{loc}-aiplatform.googleapis.com/v1"
    return f"{host}/projects/{project}/locations/{loc}/publishers/google/models/{model}:{method}?key={key}"


def _check_room(usd_next):
    s = spent("vertex")
    if s + usd_next > CAP_VERTEX:
        raise GeminiCapError(f"Vertex cap: ledger {s:.2f} + this job {usd_next:.2f} USD > cap {CAP_VERTEX:.2f} USD")


def vertex_predict(model, instances, parameters=None, purpose="", location="us-central1", timeout=600, usd_each=None):
    """POST <model>:predict on Vertex (Imagen, lyria-002, ...). Returns the response dict; logs usd = per-output price x
    number of predictions (MEDIA_PRICES, or usd_each)."""
    each = usd_each if usd_each is not None else MEDIA_PRICES.get(model, 0.10)
    n = max(1, int((parameters or {}).get("sampleCount", 1))) * max(1, len(instances))
    _check_room(each * n)
    t = time.time()
    raw, _ = _post(_vurl(model, "predict", location), {"instances": instances, "parameters": parameters or {}},
                   timeout, header_key=False)
    resp = json.loads(raw)
    got = len(resp.get("predictions", []) or [])
    _log({"t": time.strftime("%Y-%m-%dT%H:%M:%S"), "purpose": purpose, "model": model, "backend": "vertex",
          "outputs": got, "usd": round(each * max(got, 1 if got else 0), 5), "wall_s": round(time.time() - t, 1)})
    return resp


def imagen(prompt, model="imagen-4.0-generate-001", n=1, aspect="1:1", purpose="imagen", location="us-central1",
           negative=None, **params):
    """Imagen 4 text-to-image. Returns a list of PNG bytes (may be fewer than n: safety filter). No alpha channel."""
    p = {"sampleCount": n, "aspectRatio": aspect, **params}
    if negative:
        p["negativePrompt"] = negative
    resp = vertex_predict(model, [{"prompt": prompt}], p, purpose=purpose, location=location)
    return [base64.b64decode(x["bytesBase64Encoded"]) for x in resp.get("predictions", []) if x.get("bytesBase64Encoded")]


def gemini_image(prompt, model="gemini-3-pro-image-preview", images=None, aspect=None, size=None, purpose="image",
                 location="global", timeout=600, text_too=False):
    """Gemini image models (Nano Banana Pro = gemini-3-pro-image-preview, ...) via generateContent on Vertex.
    images: list of (bytes, mime) to edit / use as reference. Returns (list of image bytes, text). Cost from token usage
    with IMAGE_TOKEN_PRICES (image output tokens at the image rate)."""
    parts = [{"inlineData": {"mimeType": m, "data": base64.b64encode(b).decode()}} for b, m in (images or [])]
    parts.append({"text": prompt})
    gc = {"responseModalities": ["TEXT", "IMAGE"] if text_too else ["IMAGE"]}
    ic = {}
    if aspect:
        ic["aspectRatio"] = aspect
    if size:
        ic["imageSize"] = size
    if ic:
        gc["imageConfig"] = ic
    pin, ptxt, pimg = IMAGE_TOKEN_PRICES.get(model, (2.0, 12.0, 120.0))
    _check_room(0.3)
    t = time.time()
    raw, _ = _post(_vurl(model, "generateContent", location),
                   {"contents": [{"role": "user", "parts": parts}], "generationConfig": gc}, timeout, header_key=False)
    resp = json.loads(raw)
    u = resp.get("usageMetadata", {})
    usd = u.get("promptTokenCount", 0) * pin / 1e6 + u.get("thoughtsTokenCount", 0) * ptxt / 1e6
    det = u.get("candidatesTokensDetails")
    if det:
        for d in det:
            usd += d.get("tokenCount", 0) * (pimg if d.get("modality") == "IMAGE" else ptxt) / 1e6
    else:
        usd += u.get("candidatesTokenCount", 0) * pimg / 1e6
    _log({"t": time.strftime("%Y-%m-%dT%H:%M:%S"), "purpose": purpose, "model": model, "backend": "vertex", "usage": u,
          "usd": round(usd, 5), "wall_s": round(time.time() - t, 1)})
    out, txt = [], []
    for c in resp.get("candidates", []):
        for p in c.get("content", {}).get("parts", []):
            if "inlineData" in p:
                out.append(base64.b64decode(p["inlineData"]["data"]))
            elif p.get("text") and not p.get("thought"):
                txt.append(p["text"])
    return out, "".join(txt)


def veo(prompt, model="veo-3.1-fast-generate-001", seconds=8, aspect="16:9", resolution="1080p", audio=False,
        image=None, negative=None, seed=None, purpose="veo", location="us-central1", poll=10, timeout=1200):
    """Veo text/image-to-video via predictLongRunning + fetchPredictOperation. image: (bytes, mime) first frame.
    Returns (mp4 bytes, info dict). Charged in the ledger per output second (VEO_PRICES, 1080p rate) once the job ends."""
    table = VEO_PRICES_4K if resolution == "4k" else VEO_PRICES
    rate = table.get(model, (0.40, 0.60))[1 if audio else 0]
    est = rate * seconds
    _check_room(est)
    inst = {"prompt": prompt}
    if image:
        inst["image"] = {"bytesBase64Encoded": base64.b64encode(image[0]).decode(), "mimeType": image[1]}
    par = {"durationSeconds": seconds, "aspectRatio": aspect, "resolution": resolution, "generateAudio": audio,
           "sampleCount": 1}
    if negative:
        par["negativePrompt"] = negative
    if seed is not None:
        par["seed"] = seed
    t = time.time()
    raw, _ = _post(_vurl(model, "predictLongRunning", location), {"instances": [inst], "parameters": par}, 120,
                   header_key=False)
    op = json.loads(raw)["name"]
    row = {"t": time.strftime("%Y-%m-%dT%H:%M:%S"), "purpose": purpose, "model": model, "backend": "vertex",
           "seconds": seconds, "audio": audio, "resolution": resolution}
    while True:
        time.sleep(poll)
        raw, _ = _post(_vurl(model, "fetchPredictOperation", location), {"operationName": op}, 120, header_key=False)
        o = json.loads(raw)
        if o.get("done"):
            break
        if time.time() - t > timeout:
            _log({**row, "usd": round(est, 4), "wall_s": round(time.time() - t, 1), "note": "timeout, may be billed"})
            raise RuntimeError(f"Veo timeout after {timeout}s: {op.split('/')[-1]}")
    r = o.get("response", {})
    vids = r.get("videos", []) or []
    info = {"filtered": r.get("raiMediaFilteredCount", 0), "reasons": r.get("raiMediaFilteredReasons"),
            "error": o.get("error"), "wall_s": round(time.time() - t, 1)}
    billed = est if vids else 0.0
    _log({**row, "usd": round(billed, 4), "wall_s": info["wall_s"], "outputs": len(vids),
          **({"note": str(info["error"] or info["reasons"])[:300]} if not vids else {})})
    if not vids:
        raise RuntimeError(f"Veo returned no video: {info}")
    return base64.b64decode(vids[0]["bytesBase64Encoded"]), info


INTERACTION_FLAT = {"lyria-3-pro-preview": 0.08, "lyria-3-clip-preview": 0.04}   # USD per call (pricing page)
OMNI_PRICES = {"gemini-omni-1.2-flash": (1.5, 9.0, 12.0), "gemini-omni-1.1-flash-preview": (1.5, 9.0, 17.5),
               "gemini-omni-flash-preview": (1.5, 9.0, 17.5)}   # per 1M tokens: input, text out, video out


def interaction(model, input, purpose="interaction", response_modalities=None, timeout=900, usd_guess=1.0, extra=None):
    """Vertex Interactions API (POST .../locations/global/interactions, store=false): Lyria 3 music, Gemini Omni video.
    input: a string or a list of content blocks ({"type": "text"|"image"|"video", ...}). Returns (media list of
    (bytes, mime, type), text, response without media data). Cost: flat for Lyria, token usage for Omni (video out at the
    video rate), else usd_guess."""
    key, project, _ = vertex_conf() or (None, None, None)
    if not key:
        raise RuntimeError("Vertex AI not configured")
    _check_room(usd_guess)
    body = {"model": model, "input": input, "store": False}
    if response_modalities:
        body["response_modalities"] = response_modalities
    body.update(extra or {})
    t = time.time()
    raw, _ = _post(f"{VERTEX_BASE}/projects/{project}/locations/global/interactions?key={key}", body, timeout,
                   header_key=False)
    resp = json.loads(raw)
    media, text = [], []
    for st in resp.get("steps", []) or []:
        if st.get("type") != "model_output":
            continue
        for c in st.get("content", []) or []:
            if c.get("type") in ("audio", "video", "image") and c.get("data"):
                media.append((base64.b64decode(c["data"]), c.get("mime_type"), c["type"]))
                c["data"] = f"<{len(c['data'])} base64 chars>"
            elif c.get("type") == "text":
                text.append(c.get("text", ""))
    u = resp.get("usage") or {}
    if model in INTERACTION_FLAT:
        usd = INTERACTION_FLAT[model] if media else 0.0
    elif model in OMNI_PRICES and u:
        pin, ptxt, pvid = OMNI_PRICES[model]
        usd = (u.get("total_input_tokens", 0) * pin + u.get("total_thought_tokens", 0) * ptxt) / 1e6
        outs = u.get("output_tokens_by_modality") or []
        if outs:
            for d in outs:
                usd += d.get("tokens", 0) * (pvid if d.get("modality") in ("video", "VIDEO") else ptxt) / 1e6
        else:
            usd += u.get("total_output_tokens", 0) * pvid / 1e6
    else:
        usd = usd_guess if media else 0.0
    _log({"t": time.strftime("%Y-%m-%dT%H:%M:%S"), "purpose": purpose, "model": model, "backend": "vertex", "usage": u,
          "usd": round(usd, 5), "wall_s": round(time.time() - t, 1), "outputs": len(media)})
    return media, "".join(text), resp


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "spent":
        rows = _rows()
        by = {}
        for r in rows:
            k = (r.get("purpose", "").split(":")[0], r.get("model"))
            by[k] = by.get(k, 0) + r.get("usd", 0)
        print(f"total {spent():.3f} USD | AI Studio {spent('studio'):.3f} of cap {CAP:.0f} | Vertex (GCP credits) "
              f"{spent('vertex'):.3f} of cap {CAP_VERTEX:.0f} | {len(rows)} calls")
        for (pur, m), u in sorted(by.items(), key=lambda x: -x[1]):
            print(f"  {u:8.3f}  {pur:20s} {m}")
    else:
        print(__doc__)
