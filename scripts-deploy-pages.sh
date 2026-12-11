#!/usr/bin/env bash
# Build the static demo (frontend in mock mode + deck + assets) and publish it to the gh-pages branch.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
OUT="$(mktemp -d)"
cd "$ROOT/frontend"
npx vite build --base=/phoenix/ --outDir "$OUT/site" --emptyOutDir
mkdir -p "$OUT/site/deck" "$OUT/site/assets-repo"
cp -R "$ROOT/deck/." "$OUT/site/deck/" 2>/dev/null || true
cp -R "$ROOT/assets/." "$OUT/site/assets-repo/" 2>/dev/null || true
# the deck references ../assets/*: make that resolve on Pages as well
mkdir -p "$OUT/site/assets" && cp -R "$ROOT/assets/." "$OUT/site/assets/" 2>/dev/null || true
touch "$OUT/site/.nojekyll"
cd "$OUT/site"
git init -q -b gh-pages
git add -A
git commit -q -m "Deploy PHOENIX static demo"
git push -f "$(cd "$ROOT" && git remote get-url origin)" gh-pages
echo "pushed gh-pages from $OUT/site"
