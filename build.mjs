// Bündelt src/main.js (samt Importen) zu einem IIFE und schreibt es zusammen mit
// src/style.css inline in src/index.html → dist/netzplan.html. Ergebnis: EINE Datei,
// die per Doppelklick (file://) offline läuft.
import { build as esbuild } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const wurzel = dirname(fileURLToPath(import.meta.url));

export async function build(outFile = join(wurzel, 'dist', 'netzplan.html')) {
  const ergebnis = await esbuild({
    entryPoints: [join(wurzel, 'src', 'main.js')],
    bundle: true,
    format: 'iife',
    target: 'es2022',
    minify: false,
    write: false,
    charset: 'utf8',
  });
  // "</script" im Code würde den Script-Block vorzeitig beenden.
  const js = ergebnis.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const css = readFileSync(join(wurzel, 'src', 'style.css'), 'utf8');
  const vorlage = readFileSync(join(wurzel, 'src', 'index.html'), 'utf8');
  // Funktionsform von replace: "$" im Inhalt darf nicht als Ersetzungsmuster gelten.
  const html = vorlage.replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, html);
  return html;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ziel = await build().then(() => 'dist/netzplan.html');
  console.log(`geschrieben: ${ziel}`);
}
