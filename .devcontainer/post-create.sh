#!/usr/bin/env bash
set -e
# The app lives in web/. The root install runs web's install via postinstall.
if [ -f package.json ]; then
  npm install
  (cd web && npx playwright install --with-deps chromium) || true
  npm run setup || true
fi
echo "NeuroLearn devcontainer ready. Start with: npm run dev  (or: npm run demo)"
