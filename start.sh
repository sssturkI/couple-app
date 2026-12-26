#!/usr/bin/env bash
# ============================================================
#   Couple App — запуск на Linux как обычного приложения
#
#   Использование:
#     ./start.sh              # окно-«приложение» (без адресной строки)
#     ./start.sh app          # то же самое
#     ./start.sh dev          # обычная вкладка браузера
#     ./start.sh full         # фронтенд + бэкенд из server/
#     ./start.sh desktop      # ярлык «Couple App» в меню приложений
#     ./start.sh stop         # остановить запущенные части
#
#   Первый запуск:  chmod +x start.sh && ./start.sh
# ============================================================
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CLIENT_DIR="$ROOT/client"
SERVER_DIR="$ROOT/server"
CLIENT_PORT=5173
SERVER_PORT=3000
LOG_DIR="$ROOT/.run"
mkdir -p "$LOG_DIR"

# ---------- оформление вывода ----------
C_PINK='\033[38;5;218m'; C_OK='\033[32m'; C_DIM='\033[90m'; C_ERR='\033[31m'; C_OFF='\033[0m'
say() { echo -e "${C_PINK}[couple-app]${C_OFF} $*"; }
ok()  { echo -e "${C_OK}[готово]${C_OFF} $*"; }
die() { echo -e "${C_ERR}[ошибка]${C_OFF} $*" >&2; exit 1; }

# ---------- проверки окружения ----------
command -v node  >/dev/null 2>&1 || die "Node.js не найден. Установите с https://nodejs.org или: sudo apt install nodejs npm"
command -v npm   >/dev/null 2>&1 || die "npm не найден. Установите Node.js: https://nodejs.org"
command -v curl  >/dev/null 2>&1 || die "curl не найден. Установите: sudo apt install curl"

ensure_deps() {
  if [ ! -d "$1/node_modules" ]; then
    say "Устанавливаю зависимости ($(basename "$1")) — при первом запуске это пару минут…"
    (cd "$1" && npm install --no-fund --no-audit) >/dev/null 2>&1 \
      || die "Не удалось установить зависимости в $1. Попробуйте вручную: cd $1 && npm install"
    ok "Зависимости установлены: $(basename "$1")"
  fi
}

# ждём, пока по адресу начнёт отвечать HTTP 200 (до ~30 сек)
wait_http() {
  local i
  for i in $(seq 1 60); do
    curl -sf -o /dev/null "$1" && return 0
    sleep 0.5
  done
  return 1
}

# ждём именно бэкенд: HTTP 200 + JSON с "ok" (до ~30 сек)
wait_backend() {
  local i
  for i in $(seq 1 60); do
    curl -sf "http://127.0.0.1:$1/api/health" 2>/dev/null | grep -q '"ok"' && return 0
    sleep 0.5
  done
  return 1
}

# ---------- запуск частей ----------
start_client() {
  if curl -sf -o /dev/null "http://127.0.0.1:$CLIENT_PORT"; then
    ok "Фронтенд уже запущен: http://127.0.0.1:$CLIENT_PORT"
    return 0
  fi
  [ -d "$CLIENT_DIR" ] || die "Не найдена папка client/"
  ensure_deps "$CLIENT_DIR"

  say "Запускаю фронтенд (порт $CLIENT_PORT)…"
  # VITE_API_URL пробрасываем, только если просили полный режим (параметр $1)
  ( cd "$CLIENT_DIR" && \
    VITE_API_URL="${1:-}" setsid nohup npx vite --host 127.0.0.1 --port "$CLIENT_PORT" \
    >"$LOG_DIR/client.log" 2>&1 </dev/null & )

  if wait_http "http://127.0.0.1:$CLIENT_PORT"; then
    ok "Фронтенд: http://127.0.0.1:$CLIENT_PORT"
  else
    echo "${C_DIM}--- последние строки лога ---${C_OFF}"
    tail -n 15 "$LOG_DIR/client.log" 2>/dev/null
    die "Фронтенд не поднялся (лог: $LOG_DIR/client.log)"
  fi
}

start_server() {
  [ -d "$SERVER_DIR" ] || { say "Папка server/ не найдена — пропускаю бэкенд"; return 0; }
  # проверяем не просто 200, а именно JSON от бэкенда
  # (за портом может скрываться другой сервис, отдающий HTML)
  if curl -sf "http://127.0.0.1:$SERVER_PORT/api/health" 2>/dev/null | grep -q '"ok"'; then
    ok "Бэкенд уже запущен: http://127.0.0.1:$SERVER_PORT"
    return 0
  fi
  ensure_deps "$SERVER_DIR"

  say "Запускаю бэкенд (порт $SERVER_PORT)…"
  ( cd "$SERVER_DIR" && setsid nohup npm run dev >"$LOG_DIR/server.log" 2>&1 </dev/null & )

  if wait_backend "$SERVER_PORT"; then
    ok "Бэкенд: http://127.0.0.1:$SERVER_PORT"
  else
    say "Бэкенд не поднялся — приложение продолжит работать в офлайн-режиме (лог: $LOG_DIR/server.log)"
  fi
}

# ---------- открытие интерфейса ----------
app_browser() {
  for b in chromium chromium-browser google-chrome google-chrome-stable vivaldi; do
    command -v "$b" >/dev/null 2>&1 && { echo "$b"; return 0; }
  done
  echo ""
}

open_app_window() {
  local url="$1" b
  b="$(app_browser)"
  if [ -n "$b" ]; then
    # отдельное окно «как приложение»: без панели браузера, размер телефона
    setsid "$b" --app="$url" --window-size=420,880 >/dev/null 2>&1 &
    ok "Открыл окно приложения ($b)"
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$url" >/dev/null 2>&1
    ok "Открыл в браузере по умолчанию"
  else
    say "Откройте вручную: $url"
  fi
}

# ---------- команды ----------
cmd_stop() {
  say "Останавливаю couple-app…"
  pkill -f "vite --host 127.0.0.1 --port $CLIENT_PORT" 2>/dev/null && ok "Фронтенд остановлен" || say "Фронтенд не был запущен"
  pkill -f "tsx watch src/index.ts" 2>/dev/null && ok "Бэкенд остановлен" || true
  pkill -f "node dist/index.js" 2>/dev/null || true
  exit 0
}

cmd_desktop() {
  local DESK="$HOME/.local/share/applications/couple-app.desktop"
  mkdir -p "$(dirname "$DESK")"
  cat > "$DESK" <<EOF
[Desktop Entry]
Type=Application
Name=Couple App
Comment=Приложение для пар: дни вместе, настроение, задачи и дневник
Exec=$ROOT/start.sh app
Icon=$ROOT/client/public/favicon.svg
Terminal=false
Categories=Utility;Network;
StartupWMClass=couple-app
EOF
  update-desktop-database "$(dirname "$DESK")" >/dev/null 2>&1 || true
  ok "Ярлык создан: $DESK"
  say "Найдите «Couple App» в меню приложений (может потребоваться перелогин)."
  exit 0
}

case "${1:-app}" in
  app)
    start_client
    open_app_window "http://127.0.0.1:$CLIENT_PORT"
    echo ""
    say "Приложение запущено. Остановить: ${C_DIM}./start.sh stop${C_OFF}  Логи: ${C_DIM}$LOG_DIR${C_OFF}"
    ;;
  dev)
    start_client
    command -v xdg-open >/dev/null 2>&1 && xdg-open "http://127.0.0.1:$CLIENT_PORT" >/dev/null 2>&1
    say "Открыл http://127.0.0.1:$CLIENT_PORT в браузере. Остановить: ./start.sh stop"
    ;;
  full)
    start_server
    start_client "http://127.0.0.1:$SERVER_PORT"
    open_app_window "http://127.0.0.1:$CLIENT_PORT"
    echo ""
    say "Полный режим: фронтенд + бэкенд. Остановить: ${C_DIM}./start.sh stop${C_OFF}"
    ;;
  desktop) cmd_desktop ;;
  stop)   cmd_stop ;;
  help|-h|--help)
    sed -n '2,15p' "$0" | sed 's/^# \{0,2\}//'
    ;;
  *)
    echo "Неизвестная команда: $1"
    echo "Доступно: app | dev | full | desktop | stop"
    exit 1
    ;;
esac
