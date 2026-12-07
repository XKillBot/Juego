# Análisis de ingeniería inversa — FapWall v0.7 (APK)

> Metodología siguiendo el enfoque de [AIshihzong/awesome-reverse-engineer-anything](https://github.com/AIshihzong/awesome-reverse-engineer-anything)
> (ola de casos RE asistida por IA / REA de morluto/rea, que orquesta JADX y demás
> herramientas para analizar APKs). En este entorno no hay JVM/JADX, así que se usó
> un flujo equivalente con herramientas ligeras: `node-unrar-js` (libunrar oficinal
> vía WASM), `pyaxmlparser` (decodificador de `AndroidManifest.xml` binario) y un
> parser propio de tags SWF.

## 1. Artefacto de entrada

| Archivo | Detalle |
| --- | --- |
| `fapwall-2026-05-23.part{1,2,3}.rar` | RAR5 multivolumen (3 partes, ~52 MB). Los nombres originales traían un `.txt` sobraante que impide la descompresión; se renombraron a `.rar` |
| → `extracted/fapwall-2026-05-23.apk` | 53 885 774 bytes, ZIP válido (`PK\x03\x04`) |

Extracción con `node-unrar-js` apuntando a la parte 1 (busca el resto de volúmenes automáticamente).

## 2. Estructura del APK (36 entradas)

```
AndroidManifest.xml          (binario AXML, 4 820 B)
classes.dex                  (488 440 B — sólo el wrapper nativo de AIR)
resources.arsc
assets/META-INF/AIR/application.xml        ← descriptor Adobe AIR
assets/fapwall-mobile.swf    (68 929 697 B) ← contenido real de la app
lib/armeabi-v7a/libCore.so   (18 608 396 B) ← runtime Adobe AIR (ANEs)
lib/armeabi-v7a/libc++_shared.so, libysshared.so
res/...                      (iconos, layouts AIR, sin lógica)
```

**Hallazgo clave:** no es una app Android convencional. Es un **contenedor Adobe AIR**:
todo el producto vive en un SWF de Flash; `classes.dex` sólo arranca `AppEntry`.

### 2.1 Descriptor AIR (`assets/META-INF/AIR/application.xml`)

```xml
<id>com.crazyseman.fapwall</id>
<filename>FapWall</filename>
<name>FapWall | v0.7</name>
<versionNumber>0.7.0</versionNumber>
<content>fapwall-mobile.swf</content>
<!-- permisos: INTERNET, READ/WRITE_EXTERNAL_STORAGE -->
```

### 2.2 AndroidManifest (vía pyaxmlparser)

| Campo | Valor |
| --- | --- |
| package | `air.com.crazyseman.fapwall` |
| application | `FapWall \| v0.7` |
| version | 0.7.0 (code 7000) |
| min/target SDK | 14 / 27 |
| activity principal | `air.com.crazyseman.fapwall.AppEntry` |
| permisos | `INTERNET`, `READ/WRITE_EXTERNAL_STORAGE` |

## 3. Análisis del SWF (`fapwall-mobile.swf`)

- Firma `FWS` (sin comprimir), **SWF 15**, 30 fps, 2 frames.
- Histograma de tags (los relevantes):

| Tag | Cantidad | Qué revela |
| --- | --- | --- |
| `DefineShape` (2) | 4 940 | arte vectorial del personaje |
| `DefineShape2` (22) | 4 854 | ídem |
| `DefineSprite` (39) | 4 648 | animaciones/partes modulares |
| `DefineShape3/4` (32/83) | 2 077 / 638 | capas con alpha |
| `DefineSound` (14) | 13 | audio MP3 (fmt 2) |
| `DefineEditText` (37) | 12 | campos de UI (sliders 100 %, botones) |
| `SymbolClass` (76) | 1 (171 símbolos) | **nombres de clases AS3 por symbol id** |
| `DoABC` (82) | 1 | bytecode ActionScript 3 (237 637 B) |
| `DefineBinaryData` (87) | 9 | **presets JSON de personaje** |
| `DefineBitsJPEG3` + `Lossless2` | 4 + 15 | fotos/texturas embebidas |

### 3.1 SymbolClass — arquitectura del personaje (muestra de 171)

```
MenuCharacterView_Inner, MenuSliderView, MenuCategoryView, ColorizeButtonView,
MenuToolButtonView, MenuElementView, MenuInnerCategoryView…
ViewFace_*, ViewBody_*, ViewStomach_*, ViewAss_*, ViewBoobs_*, ViewRingBody_*
View*_Painter_Mask (ViewBackground_Painter_Mask, ViewBoobs_Painter_Mask, …)
Animation_ViewFace_Tongue/Mouth/Suck, Animation_ViewAss_Leg_Up/Down, …
```

→ Personaje **2D modular por partes del cuerpo**, con **painter masks** (pintura por
máscara) incluida una para el **fondo/pared**, y un **menú de personalización**
(sliders, categorías, botón *colorize*, herramientas de painter).

### 3.2 DefineBinaryData — JSON de configuración (las 9 ranuras)

Los 9 blobs (ids 74–82, ~1.2 KB c/u) son JSON del tipo:

```json
{ "content": { "common": {
  "menu_character": { "character_tone": 11 },
  "menu_face":      { "face_color": 1, "face_photo": 1062,
                      "face_settings": { "mouth_width": 1, "head_tilt": 0, "photo_scale": 1 } },
  "menu_stomach":   { "stomach_over_colorize": 1121315,
                      "stomach_settings": { "stomach_scale_x": 1, "stomach_scale_y": 1 } },
  "menu_boobs":     { "boobs_over": "iVBORw0KGgoAAAANSUhEUg… (PNG en base64)",
                      "boobs_settings": { "boobs_scale_x": 1.139, "boobs_scale_y": 1.260 } },
  "menu_ass":       { "ass_butt_colorize": 8026746,
                      "ass_settings": { "legs_scale": 1.057, "hips_scale": 1.124 } }
}}}
```

### 3.3 UI — textos visibles (`DefineEditText`)

`patreon.com/CrazySemAn`, `x-seman.newgrounds.com`, `MENU CONTENT`, `SIMPLE BUTTON`,
sliders con `100 %`, paleta `#c699cb` / `#75576c`.

## 4. Mapeo: sistema pedido ↔ arquitectura original

| Feature solicitada | Evidencia en el APK |
| --- | --- |
| Imagen propia en la pared | `ViewBackground_Painter_Mask` + `face_settings.photo_x/photo_y/photo_scale` (colocación de imagen) |
| Color del modelo base | `character_tone` (1–57 tonos) + `*_colorize` (RGB entero, p. ej. `8026746`) |
| Cambiar proporciones | `*_settings`: `*_scale_x/_y`, `legs_scale`, `hips_scale`, `mouth_width/height`, `head_tilt`, posiciones |
| Accesorios/ropa sobre el modelo base | capas `*_over` (PNG base64 superpuesto a cada parte) + `*_Painter_Mask` (dibujo por máscara) |
| Guardado en nueva ranura de personaje | los 9 `DefineBinaryData` son presets serializados = ranuras de personaje |

## 5. Implementación derivada: `customizer/`

 parchear el binario Flash no es práctico (SWF de 69 MB con AS3 bytecode, sin toolchain
JVM en este entorno), así que —como se autoriza en la petición— el sistema nuevo se
implementa como **app HTML/CSS/JS original** (`customizer/index.html`) que replica la
misma arquitectura de datos:

- **Pared**: cualquier imagen del usuario (upload → dataURL, escala/ajuste).
- **Modelo base**: mannequín SVG paramétrico (arte original, sin assets del APK):
  color base + 7 sliders de proporciones (altura, cabeza, torso, brazos, piernas, grosor).
- **Capa de dibujo**: canvas por encima del modelo base (pincel, goma, paleta, grosor,
  deshacer) para pintar accesorios/ropa encima del personaje — análogo a `*_over` + painter.
- **Ranuras**: slots en `localStorage` con miniatura; «Guardar como nueva ranura» crea
  una ranura nueva, como los `DefineBinaryData` originales. Exportar/importar JSON.

**Nota legal:** no se redistribuye ningún asset extraído del APK; el SWF, el APK y las
imágenes extraídas quedan fuera de Git (`.gitignore`). Todo el código y el arte del
customizer son originales.

## 6. Reproducción

```bash
# 1) quitar el .txt y descomprimir (ya hecho; ver README)
#    node + node-unrar-js: createExtractorFromFile({filepath:'fapwall-2026-05-23.part1.rar'})
# 2) manifest: pip install pyaxmlparser → APK('fapwall-…​.apk').get_package()
# 3) SWF: parser de tags (FWS → rect → tags); SymbolClass(76), DoABC(82), DefineBinaryData(87)
# 4) customizer: cd customizer && python3 -m http.server 8000
```
