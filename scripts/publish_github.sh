#!/usr/bin/env bash
# Publish Gemini Paper Studio to GitHub (minruixu/gemini-paper-studio) and upload Release v1.0.0 media assets.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

REPO="minruixu/gemini-paper-studio"
TAG="v1.0.0"
DESCRIPTION="Turn any academic paper into a cinema-grade explainer video with Gemini 4, DeepMind Scientific Literature, and the Google AI Suite."

ASSETS=(
  "launch-film/exports/Gemini-Paper-Studio-Launch-v2.mp4"
  "launch-film/exports/Gemini-Paper-Studio-Launch-v2.srt"
  "paper-studio/exports/duodiscover-en-2610.17184/DuoDiscover-EN-v1.mp4"
  "paper-studio/exports/duodiscover-en-2610.17184/DuoDiscover-EN-v1.srt"
)

for asset in "${ASSETS[@]}"; do
  if [[ ! -f "$asset" ]]; then
    echo "Error: missing release asset: $asset" >&2
    exit 1
  fi
done

echo "=== 1. Switching GitHub CLI account to minruixu ==="
gh auth switch -h github.com -u minruixu
gh auth status

echo "=== 2. Creating / pushing public repo ${REPO} ==="
if git remote get-url origin >/dev/null 2>&1; then
  echo "Remote 'origin' already configured: $(git remote get-url origin)"
  git push -u origin main
else
  gh repo create "${REPO}" \
    --public \
    --description "${DESCRIPTION}" \
    --source=. \
    --remote=origin \
    --push
fi

echo "=== 3. Creating GitHub Release ${TAG} with 1080p MP4 & SRT assets ==="
RELEASE_NOTES=$(cat <<'EOF'
## Gemini Paper Studio v1.0.0

Initial public release of **Gemini Paper Studio** — an end-to-end academic paper-to-video workbench driven by **Gemini 4**, **Google Antigravity**, **DeepMind Scientific Literature**, **Gemini 3.8 Flash TTS**, **Lyria**, and **Vertex AI Gemini Review**.

### Included Video & Subtitle Assets
- **`Gemini-Paper-Studio-Launch-v2.mp4`** (`2:40.7`, 1920×1080 30fps, −14.18 LUFS) + **`Gemini-Paper-Studio-Launch-v2.srt`** — Product Launch Film V2 showcasing the full 6-stage pipeline, 3D Paper-as-Stage WebGL engine, and Material 3 live workbench.
- **`DuoDiscover-EN-v1.mp4`** (`9:39.8`, 1920×1080 30fps, −14.11 LUFS) + **`DuoDiscover-EN-v1.srt`** — Full 12-module pure-English explainer of *DuoDiscover* (`arXiv:2610.17184`), backed by 14/14 provenance-verified PDF bounding boxes.
EOF
)

if gh release view "${TAG}" --repo "${REPO}" >/dev/null 2>&1; then
  echo "Release ${TAG} already exists; uploading assets with --clobber..."
  gh release upload "${TAG}" "${ASSETS[@]}" --repo "${REPO}" --clobber
else
  gh release create "${TAG}" "${ASSETS[@]}" \
    --repo "${REPO}" \
    --title "Gemini Paper Studio ${TAG}" \
    --notes "${RELEASE_NOTES}"
fi

echo "=== Done! https://github.com/${REPO}/releases/tag/${TAG} ==="
