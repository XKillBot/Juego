# Juego — FapWall Customizer

Contiene las 3 partes del RAR con el APK de **FapWall v0.7** y un **sistema de
personalización** en HTML/CSS/JS construido a partir de su análisis de ingeniería
inversa (metodología según
[awesome-reverse-engineer-anything](https://github.com/AIshihzong/awesome-reverse-engineer-anything)).

## Archivos del APK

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

## Sistema de personalización

```bash
cd customizer && python3 -m http.server 8000   # → http://localhost:8000
```

Funciones:

1. **Imagen en la pared** — sube cualquier imagen al fondo de la escena.
2. **Modelo base 2D** — elegir el color del modelo + cambiar proporciones
   (altura, cabeza, torso, brazos, piernas, grosor).
3. **Dibujar accesorios/ropa encima** del modelo base (capa de pincel/goma
   superpuesta al personaje).
4. **Guardado en ranuras** — «Guardar como nueva ranura» crea una ranura de
   personaje nueva con miniatura (además de cargar/renombrar/eliminar y
   exportar/importar JSON).

## Documentación

- [`docs/apk-analysis.md`](docs/apk-analysis.md) — análisis RE completo del APK:
  manifest, descriptor Adobe AIR, estructura del SWF, símbolos, JSON de configs y
  mapeo feature ⇄ arquitectura original.
- [`customizer/README.md`](customizer/README.md) — detalle del customizer.
