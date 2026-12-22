// Zwecke der Verbindungen: Vorschlagsliste und Farbe je Zweck. Die Farben stehen im Projekt
// (project.zweckFarben), damit sie beim Öffnen, Drucken und im PNG gleich bleiben. Ein neuer
// Zweck bekommt automatisch die nächste freie Palettenfarbe; ändern lässt sie sich über die
// Legende. Rein und ohne DOM wie das übrige Modell.
import { tr } from './sprache.js';

// Kräftig genug für hellen und dunklen Hintergrund; Grau bleibt Verbindungen ohne Zweck.
export const PALETTE = ['#d1242f', '#1a7f37', '#0969da', '#bc4c00', '#8250df', '#bf3989', '#1b7c83', '#9a6700', '#57534e'];

const FARBE = /^#[0-9a-f]{6}$/i;
const schluessel = (zweck) => String(zweck ?? '').trim();
const vergleich = (a, b) => a.localeCompare(b, 'de', { sensitivity: 'base', numeric: true });

// Alle verwendeten Zwecke, ohne leere und ohne Doppelte (Groß/Klein zählt als verschieden,
// damit „VPN“ und „vpn“ sichtbar zwei Einträge bleiben und man sie angleichen kann).
export function zweckListe(project) {
  return [...new Set(project.connections.map((c) => schluessel(c.zweck)).filter(Boolean))].sort(vergleich);
}

export function zweckFarbe(project, zweck) {
  return project.zweckFarben?.[schluessel(zweck)] ?? null;
}

// Ergänzt Farben für Zwecke, die noch keine haben. Gibt dasselbe Objekt zurück, wenn
// nichts fehlt – so entsteht kein leerer Rückgängig-Schritt.
export function mitZweckFarben(project) {
  const farben = project.zweckFarben ?? {};
  const fehlend = zweckListe(project).filter((z) => !farben[z]);
  if (!fehlend.length && project.zweckFarben) return project;
  const neu = { ...farben };
  for (const z of fehlend) {
    const belegt = new Set(Object.values(neu).map((f) => f.toLowerCase()));
    neu[z] = PALETTE.find((f) => !belegt.has(f.toLowerCase())) ?? PALETTE[Object.keys(neu).length % PALETTE.length];
  }
  return { ...project, zweckFarben: neu };
}

export function setzeZweckFarbe(project, zweck, farbe) {
  const z = schluessel(zweck);
  if (!z) return { error: tr('Verbindungen ohne Zweck haben keine eigene Farbe.', 'Connections without a purpose have no colour of their own.') };
  if (!FARBE.test(String(farbe))) return { error: tr(`Ungültige Farbe „${farbe}“ – erwartet wird z. B. #1a7f37.`, `Invalid colour “${farbe}” – expected e.g. #1a7f37.`) };
  if (project.zweckFarben?.[z]?.toLowerCase() === farbe.toLowerCase()) return project;
  return { ...project, zweckFarben: { ...project.zweckFarben, [z]: farbe.toLowerCase() } };
}

// Beim Lesen einer Datei: nur gültige Einträge übernehmen.
export function leseZweckFarben(daten) {
  if (!daten || typeof daten !== 'object' || Array.isArray(daten)) return {};
  return Object.fromEntries(Object.entries(daten)
    .filter(([z, f]) => schluessel(z) && FARBE.test(String(f)))
    .map(([z, f]) => [schluessel(z), String(f).toLowerCase()]));
}
