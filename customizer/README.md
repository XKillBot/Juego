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

## Notas

- Las ranuras se guardan en `localStorage` (clave `fapwall.customizer.v1`); si el
  navegador bloquea el almacenamiento, la app lo avisa y las ranuras duran sólo la
  sesión.
- Todo el arte (mannequín) y el código son **originales**: no se distribuye ningún
  asset extraído del APK (el SWF, el APK y las imágenes extraídas quedan fuera de Git
  vía `.gitignore`).
