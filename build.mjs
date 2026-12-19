// Bündelt src/main.js (samt Importen) zu einem IIFE und schreibt es zusammen mit
// src/style.css inline in src/index.html → dist/netzplan.html. Ergebnis: EINE Datei,
// die per Doppelklick (file://) offline läuft.
import { build as esbuild } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const wurzel = dirname(fileURLToPath(import.meta.url));

// Stand für die Anzeige in der Oberfläche: Version aus package.json, dazu Commit und Datum
// aus git („+“ = mit ungesicherten Änderungen gebaut). Ohne git nur die Version.
function stand() {
  const { version } = JSON.parse(readFileSync(join(wurzel, 'package.json'), 'utf8'));
  const git = (...args) => execFileSync('git', args, { cwd: wurzel, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try {
    const commit = git('rev-parse', '--short', 'HEAD');
    const datum = git('log', '-1', '--format=%cs');
    const geaendert = git('status', '--porcelain', '--untracked-files=no') !== '';
    return { version, commit: commit + (geaendert ? '+' : ''), datum };
  } catch {
    return { version, commit: '', datum: '' };
  }
}

export async function build(outFile = join(wurzel, 'dist', 'netport-doku.html')) {
  const ergebnis = await esbuild({
    define: { __NETZPLAN_STAND__: JSON.stringify(stand()) },
    entryPoints: [join(wurzel, 'src', 'main.js')],
    bundle: true,
    format: 'iife',
    target: 'es2022',
    minify: false,
    write: false,
    charset: 'utf8',
    // Das Handbuch (docs/handbuch.md) wird als Text eingebunden – siehe src/ui/hilfe.js.
    loader: { '.md': 'text' },
  });
  // "</script" im Code würde den Script-Block vorzeitig beenden.
  const js = ergebnis.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const css = readFileSync(join(wurzel, 'src', 'style.css'), 'utf8');
  const vorlage = readFileSync(join(wurzel, 'src', 'index.html'), 'utf8');
  // Icon direkt in der Datei (offline): SVG für den Browser-Tab, PNG 180 px für den Homebildschirm
  // von iPhone/iPad (Safari nimmt dort kein SVG; iOS rundet die Ecken selbst).
  const datenUrl = (datei, typ) => `data:${typ};base64,${readFileSync(join(wurzel, 'src', datei)).toString('base64')}`;
  const icon = `<link rel="icon" type="image/svg+xml" href="${datenUrl('icon.svg', 'image/svg+xml')}">\n<link rel="apple-touch-icon" href="${datenUrl('icon-180.png', 'image/png')}">`;
  // Funktionsform von replace: "$" im Inhalt darf nicht als Ersetzungsmuster gelten.
  const html = vorlage.replace('<!--ICON-->', () => icon).replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, html);
  return html;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ziel = await build().then(() => 'dist/netport-doku.html');
  console.log(`geschrieben: ${ziel}`);
}
