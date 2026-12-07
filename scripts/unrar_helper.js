#!/usr/bin/env node
/* Extrae un RAR multivolumen con node-unrar-js (WASM, sin binarios del sistema).
 * Uso: node scripts/unrar_helper.js archivo.part1.rar [destino]
 * (resuelve node-unrar-js desde node_modules del repo: npm install --no-save node-unrar-js)
 */
const path = require('path');
const { createExtractorFromFile } = require('node-unrar-js');

(async () => {
  const src = process.argv[2];
  const dest = process.argv[3] || 'extracted';
  if (!src) {
    console.error('Uso: node scripts/unrar_helper.js archivo.part1.rar [destino]');
    process.exit(1);
  }
  const ex = await createExtractorFromFile({
    filepath: path.resolve(src),
    targetPath: path.resolve(dest)
  });
  const { files } = ex.extract();
  let n = 0, bytes = 0;
  for (const f of files) {
    n++;
    bytes += f.fileHeader.unpackedSize || 0;
    console.log('  +', f.fileHeader.name);
  }
  console.log(`OK: ${n} archivo(s), ${bytes} bytes → ${dest}/`);
})().catch(e => {
  console.error('ERROR:', e.message || e);
  process.exit(1);
});
