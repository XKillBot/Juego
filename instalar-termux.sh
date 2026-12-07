#!/data/data/com.termux/files/usr/bin/bash
# ============================================================
# FapWall — instalador para Termux (Android)
#   Uso:  bash instalar-termux.sh
# Instala dependencias, clona el repo (si hace falta), Ruffle
# y extrae el SWF + sonidos originales desde las partes .rar.
# ============================================================
set -euo pipefail
cd "$(dirname "$0")"

REPO_URL="https://github.com/XKillBot/Juego.git"
BRANCH="arena/87e56558-juego"
APK="extracted/fapwall-2026-05-23.apk"
RAR="fapwall-2026-05-23.part1.rar"

step() { printf '\n==> %s\n' "$1"; }

step "1/5 · Dependencias (python, node, git, wget)"
if command -v pkg >/dev/null 2>&1; then
  pkg install -y python git wget unzip ca-certificates || true
  if ! command -v npm >/dev/null 2>&1; then
    pkg install -y nodejs-lts || pkg install -y nodejs || true
  fi
else
  echo "AVISO: no encontré 'pkg'. Instala a mano: python git nodejs wget unzip"
fi
command -v python3 >/dev/null || { echo "FALTA python3  →  pkg install python -y"; exit 1; }
command -v npm     >/dev/null || { echo "FALTA npm      →  pkg install nodejs-lts -y"; exit 1; }

step "2/5 · Repositorio"
if [ -f package.json ]; then
  echo "Ya estás dentro del repo — nada que clonar."
elif [ -d Juego ]; then
  cd Juego
  echo "Usando carpeta Juego/ existente."
else
  echo "Clonando $REPO_URL (rama $BRANCH)…"
  git clone --depth 1 -b "$BRANCH" "$REPO_URL" Juego
  cd Juego
fi

step "3/5 · Ruffle (emulador Flash, ~30 MB la primera vez)"
if [ -d node_modules/@ruffle-rs/ruffle ]; then
  echo "Ruffle ya instalado."
else
  npm install --no-audit --no-fund
fi

step "4/5 · SWF original + 13 sonidos (desde las partes .rar)"
if [ -f original/fapwall-mobile.swf ] && [ -f customizer/sfx/83.mp3 ]; then
  echo "Assets ya extraídos — nada que hacer."
else
  mkdir -p extracted
  if [ ! -f "$APK" ]; then
    [ -f "$RAR" ] || { echo "FALTA $RAR — ¿clonaste la rama completa?"; exit 1; }
    echo "Extrayendo el APK del RAR multivolumen…"
    if command -v 7z >/dev/null 2>&1; then
      7z x -y -oextracted "$RAR"
    elif command -v unar >/dev/null 2>&1; then
      unar -f -o extracted "$RAR"
    elif command -v unrar >/dev/null 2>&1; then
      unrar x -y "$RAR" extracted/
    else
      echo "Sin extractor nativo — usando node-unrar-js (WASM)…"
      npm install --no-save --no-audit --no-fund node-unrar-js >/dev/null
      node scripts/unrar_helper.js "$RAR" extracted
    fi
  fi
  echo "Extrayendo SWF y sonidos del APK…"
  python3 scripts/extract_assets.py "$APK"
fi

step "5/5 · ¡Listo! Para ejecutar:"
cat <<'TXT'

    python3 -m http.server 8000

  Y abre en el navegador del teléfono:   http://localhost:8000
  (o desde otra pestaña de Termux:       termux-open-url http://localhost:8000)

  Consejo: no cierres Termux mientras juegas; si la pantalla se apaga,
  el servidor sigue en segundo plano con:  termux-wake-lock
TXT
