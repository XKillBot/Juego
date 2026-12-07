#!/bin/sh
# FapWall — inicio rápido (Linux/macOS)
cd "$(dirname "$0")" || exit 1
echo "Iniciando FapWall en http://localhost:8000 ..."
python3 -m http.server 8000 --bind 127.0.0.1 &
SERVER_PID=$!
sleep 1
(xdg-open http://localhost:8000/ >/dev/null 2>&1 || open http://localhost:8000/ >/dev/null 2>&1) &
echo "Servidor PID $SERVER_PID — pulsa Ctrl+C para detenerlo."
wait $SERVER_PID
