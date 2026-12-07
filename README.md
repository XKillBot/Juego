# Juego — FapWall: APK original + sistema de personalización

Contiene las 3 partes del RAR con el APK de **FapWall v0.7**, una **app híbrida en
HTML** con dos pestañas:

1. 🕹️ **Juego original (APK)** — el `fapwall-mobile.swf` (69 MB) embebido tal cual con
   [Ruffle](https://github.com/ruffle-rs/ruffle) (emulador de Flash en WebAssembly):
   sus **animaciones, sonidos, arte y lógica originales**, sin rehacer nada.
2. 🎨 **Personalizador** — sistema de personalización nuevo (HTML/CSS/JS) con los
   **sonidos originales extraídos del APK**: imagen en la pared, color y proporciones
   del modelo base, capa de dibujo encima del personaje y ranuras de guardado.

Metodología del análisis de ingeniería inversa según
[awesome-reverse-engineer-anything](https://github.com/AIshihzong/awesome-reverse-engineer-anything).

## Arranque rápido

```bash
npm install                 # instala Ruffle (~30 MB, una sola vez)
python3 scripts/extract_assets.py   # extrae SWF + 13 sonidos del APK (no se commitean)
python3 -m http.server 8000 --bind 0.0.0.0
# abrir http://localhost:8000   →  launcher con las dos pestañas
```

> Si ya ejecutaste `extract_assets.py`, sólo necesitas `npm install` (si no está
> hecho) y el servidor.

## Archivos del APK (RAR)

Los originales venían con un `.txt` sobrante que impide descomprimirlos; ya fueron
renombrados para poder extraerlos:

```
fapwall-2026-05-23.part1.rar   (20 MB)
fapwall-2026-05-23.part2.rar   (20 MB)
fapwall-2026-05-23.part3.rar   (11 MB)
```

Descompresión (RAR5 multivolumen): apunta a la parte 1 con cualquier extractor
(`7z x fapwall-2026-05-23.part1.rar`, `unrar x …` o `node-unrar-js`). Contiene
`fapwall-2026-05-23.apk` (53 MB).

## Estructura

```
index.html                 # launcher con las dos pestañas (iframes)
original/index.html        # reproductor Ruffle del APK original
customizer/                # sistema de personalización (HTML/CSS/JS)
scripts/extract_assets.py  # extrae SWF + MP3s del APK
docs/apk-analysis.md       # análisis RE completo con evidencia
```

Los assets extraídos (`original/*.swf`, `customizer/sfx/*.mp3`) y `node_modules/`
**no se commitean** (`.gitignore`); se regeneran con `scripts/extract_assets.py`
y `npm install`.

## Sistema de personalización

- 🖼️ **Imagen en la pared** — sube cualquier imagen al fondo (ajuste/escala).
- 🧍 **Modelo base 2D** — color del modelo + 7 sliders de proporciones.
- 🖌️ **Accesorios/ropa encima** del modelo — capa de pincel/goma/deshacer.
- 💾 **Ranuras de personaje** — «Guardar como nueva ranura» + cargar/renombrar/
  eliminar, con miniaturas; exportar/importar JSON.
- 🔊 **Sonidos originales** — los 13 MP3 del SWF original: música de fondo
  (bucle) + efectos en cada acción (guardar, cargar, deshacer…), con interruptores.

## Documentación

- [`docs/apk-analysis.md`](docs/apk-analysis.md) — análisis RE: manifest, descriptor
  AIR, estructura del SWF, `SymbolClass`, configs `DefineBinaryData` y mapeo
  feature ⇄ arquitectura original.
- [`customizer/README.md`](customizer/README.md) — detalle del personalizador.
