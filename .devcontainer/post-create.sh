#!/usr/bin/env bash
set -e
mkdir -p data/uploads
[ -f .env.local ] || cp .env.example .env.local
if [ -f package.json ]; then
  npm install
  npx playwright install --with-deps chromium || true
fi
echo "NeuroLearn devcontainer ready. Start with: npm run dev"
