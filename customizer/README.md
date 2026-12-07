# FapWall Customizer

Sistema de personalización original (HTML/CSS/JS) construido a partir del análisis de
ingeniería inversa del APK **FapWall v0.7** incluido en el repositorio
(`fapwall-2026-05-23.part*.rar`), siguiendo la metodología documentada en
[AIshihzong/awesome-reverse-engineer-anything](https://github.com/AIshihzong/awesome-reverse-engineer-anything)
(enfoque de casos RE asistidos por IA / REA). El análisis completo y su evidencia están en
[`docs/apk-analysis.md`](../docs/apk-analysis.md).

## Características

| Feature | Descripción |
| --- | --- |
| 🖼️ **Imagen en la pared** | Sube cualquier imagen de tu equipo y se aplica al fondo de la escena, con ajuste *cubrir/contener* y control de escala |
| 🧍 **Modelo base 2D** | Mannequín SVG paramétrico con **color base** configurable y **7 sliders de proporciones**: altura, cabeza, ancho/largo de torso, brazos, piernas y grosor de extremidades |
| 🖌️ **Accesorios y ropa** | Capa de dibujo **encima** del modelo base: pincel con paleta de colores, grosor variable, goma y deshacer (Ctrl+Z) para pintar ropa/accesorios sobre el personaje |
| 💾 **Ranuras de personaje** | «Guardar como nueva ranura» crea una ranura nueva en el navegador (con miniatura generada a partir de la escena), además de guardar/cargar/renombrar/eliminar. Análogo a los presets `DefineBinaryData` del APK original |
| ⬇⬆ **Exportar / Importar** | El diseño completo (pared + modelo + dibujo) se exporta como JSON y se vuelve a importar |
| 🔊 **Sonidos originales** | Los 13 MP3 extraídos del SWF del APK (`scripts/extract_assets.py` → `sfx/`): música de fondo en bucle (botón 🎵) y efectos en cada acción —subir imagen, trazo, deshacer, guardar/cargar/renombrar/eliminar ranura, exportar/importar, errores— con interruptor de efectos (🔊) |

## Ejecución

```bash
cd customizer
python3 -m http.server 8000
# abrir http://localhost:8000
```

O simplemente abre `customizer/index.html` en el navegador (el guardado en ranuras
funciona mejor servido por HTTP).

## Estructura

```
customizer/
├── index.html      # UI (pestañas: Pared, Modelo base, Dibujo, Ranuras)
├── css/style.css   # tema oscuro con la paleta de la app original (#c699cb)
└── js/app.js       # personaje paramétrico, capa de dibujo, ranuras, export
```

## Sonidos

Antes de usarlos, extrae los MP3 del APK (no van en Git):

```bash
python3 scripts/extract_assets.py   # desde la raíz del repo
```

Los efectos se asignan por ID de `DefineSound`: `84` guardar, `85` cargar, `86`
clic, `87` trazo, `88` deshacer, `89` borrar, `90` exportar, `91` importar, `92`
error, `93` eliminar, `94` renombrar, `95` ranura nueva · `83` = música (bucle).
Si el archivo no existe, la app sigue funcionando en silencio.

## Notas

- Las ranuras se guardan en `localStorage` (clave `fapwall.customizer.v1`); si el
  navegador bloquea el almacenamiento, la app lo avisa y las ranuras duran sólo la
  sesión.
- Todo el **código** y el arte del mannequín son **originales**. Los MP3 de `sfx/`
  y el SWF son assets del APK local, extraídos por script y **no commiteados**
  (`.gitignore`); el emulador Ruffle tampoco va en Git (`npm install`).
