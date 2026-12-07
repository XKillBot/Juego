@echo off
cd /d "%~dp0"
echo Iniciando FapWall en http://localhost:8000 ...
start "FapWall server" /min cmd /c "python -m http.server 8000 --bind 127.0.0.1 || py -m http.server 8000 --bind 127.0.0.1"
timeout /t 2 /nobreak >nul
start "" http://localhost:8000/
echo Listo. Cierra la ventana minima del servidor para detenerlo.
