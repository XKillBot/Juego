#!/usr/bin/env python3
"""Extrae del APK de FapWall los assets que usa la app híbrida:

  · assets/fapwall-mobile.swf  → original/fapwall-mobile.swf   (para Ruffle)
  · DefineSound (MP3) del SWF  → customizer/sfx/<id>.mp3       (sonidos originales)

Uso:
  python3 scripts/extract_assets.py [ruta/al.apk]

Por defecto busca extracted/fapwall-2026-05-23.apk (ver README: extraer el RAR
fapwall-2026-05-23.part*.rar antes de ejecutar esto).

NOTA: los archivos generados NO se commitean (.gitignore); son assets del APK
original que sólo se reproducen localmente.
"""
import json
import struct
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def extract_swf(apk: zipfile.ZipFile, out: Path) -> Path:
    data = apk.read("assets/fapwall-mobile.swf")
    assert data[:3] in (b"FWS", b"CWS", b"ZWS"), "no es un SWF válido"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(data)
    print(f"SWF   → {out.relative_to(ROOT)}  ({len(data):,} bytes)")
    return out


def swf_body(swf: bytes) -> bytes:
    if swf[:3] == b"CWS":
        import zlib
        return zlib.decompress(swf[8:])
    return swf[8:]


def extract_sounds(swf: bytes, out_dir: Path) -> list[Path]:
    """DefineSound (tag 14): header SoundId u16 + flags u8 + sampleCount u32,
    y para MP3 (fmt=2): SeekSamples i16 + frames MP3."""
    body = swf_body(swf)
    nbits = body[0] >> 3
    pos = ((5 + nbits * 4) + 7) // 8 + 4  # rect + framerate + framecount
    out_dir.mkdir(parents=True, exist_ok=True)
    written = []
    while pos < len(body):
        cl = struct.unpack("<H", body[pos:pos + 2])[0]
        tag, length = cl >> 6, cl & 0x3F
        pos += 2
        if length == 0x3F:
            length = struct.unpack("<I", body[pos:pos + 4])[0]
            pos += 4
        if tag == 14:
            sid = struct.unpack("<H", body[pos:pos + 2])[0]
            fmt = body[pos + 2] >> 4
            if fmt == 2:  # MP3
                mp3 = body[pos + 9:pos + length]  # 7 header + 2 SeekSamples
                p = out_dir / f"{sid}.mp3"
                p.write_bytes(mp3)
                written.append(p)
                print(f"MP3   → {p.relative_to(ROOT)}  ({len(mp3):,} bytes, id={sid})")
        pos += length
        if tag == 0:
            break
    return written


def main() -> int:
    apk_path = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "extracted" / "fapwall-2026-05-23.apk"
    if not apk_path.exists():
        print(f"ERROR: no existe {apk_path}\n"
              f"Extrae primero el RAR: 7z x fapwall-2026-05-23.part1.rar", file=sys.stderr)
        return 1
    with zipfile.ZipFile(apk_path) as apk:
        swf = extract_swf(apk, ROOT / "original" / "fapwall-mobile.swf")
        sounds = extract_sounds(swf.read_bytes(), ROOT / "customizer" / "sfx")
    manifest = {
        "swf": "original/fapwall-mobile.swf",
        "sounds": [str(p.relative_to(ROOT)) for p in sounds],
    }
    print(json.dumps(manifest, indent=2))
    print(f"OK: {len(sounds)} sonidos + 1 SWF extraídos (no se commitean)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
