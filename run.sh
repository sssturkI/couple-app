#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
#  S & N · Couple — запуск как настольного приложения (Linux)
#
#  Приоритет:
#    1) нативный бинарник Tauri        (если собран:  npm run tauri:build)
#    2) AppImage из bundle             (src-tauri/target/release/bundle/appimage)
#    3) PWA-версия через vite preview  (офлайн, порт 4173)
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail
cd "$(dirname "$0")/client"

# 1. Нативный бинарник (имя = productName из tauri.conf.json)
BIN="$(ls -1 src-tauri/target/release/couple* 2>/dev/null | grep -v -E '\.(d|so)$' | head -n1 || true)"
if [[ -n "$BIN" && -x "$BIN" ]]; then
  exec "$BIN"
fi

# 2. AppImage
APPIMAGE="$(ls src-tauri/target/release/bundle/appimage/*.AppImage 2>/dev/null | head -n1 || true)"
if [[ -n "$APPIMAGE" ]]; then
  exec "$APPIMAGE"
fi

# 3. PWA (офлайн)
command -v npm >/dev/null 2>&1 || { echo "npm не найден — установите Node.js 18+"; exit 1; }
[[ -d node_modules ]] || npm install
[[ -f dist/index.html ]] || npm run build
echo "Запускаю PWA-версию: http://localhost:4173 (Ctrl+C — выход)"
exec npm run preview -- --host
