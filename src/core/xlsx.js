// Excel-Arbeitsmappen (.xlsx) schreiben und lesen – ohne Bibliothek, offline. Eine .xlsx ist
// ein ZIP mit XML-Dateien: Geschrieben wird unkomprimiert, gelesen auch komprimiert (das
// Entpacken macht der Browser selbst: DecompressionStream, Chrome/Edge ab 103, Firefox ab 113).
// Gelesen werden nur die Zellwerte; Formeln zählen mit ihrem zuletzt berechneten Ergebnis.
import { tr } from './sprache.js';

export const FEHLER_XLSX = {
  KEINE: tr('Keine lesbare Excel-Datei (.xlsx) – die Datei ist beschädigt oder hat ein anderes Format.', 'Not a readable Excel file (.xlsx) – it is damaged or has a different format.'),
  ALT: tr('Altes Excel-Format (.xls) oder mit Kennwort geschützt – bitte in Excel ohne Kennwort als „Excel-Arbeitsmappe (.xlsx)“ speichern.', 'Old Excel format (.xls) or password-protected – please save it in Excel as “Excel Workbook (.xlsx)” without a password.'),
  BROWSER: tr('Dieser Browser kann .xlsx nicht entpacken – bitte den Browser aktualisieren oder die Tabelle als CSV speichern.', 'This browser cannot unpack .xlsx – please update the browser or save the table as CSV.'),
  GROSS: tr('Die Excel-Datei ist zu groß zum Importieren.', 'The Excel file is too large to import.'),
};
const MAX_ENTPACKT = 100 * 1024 * 1024; // Schutz vor ZIP-Dateien, die sich riesig aufblasen

const beginnt = (b, ...muster) => muster.every((m, i) => b[i] === m);
export const istXlsx = (b) => beginnt(b, 0x50, 0x4b, 0x03, 0x04);
export const istAltesExcel = (b) => beginnt(b, 0xd0, 0xcf, 0x11, 0xe0);

// ---- ZIP -------------------------------------------------------------------------------

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// dateien: [[Pfad (ASCII), Text]] → ZIP als Uint8Array (Methode 0 = unkomprimiert).
function packe(dateien) {
  const enc = new TextEncoder();
  const teile = []; const verzeichnis = [];
  let ort = 0;
  const kopf = (signatur, laenge, felder) => {
    const v = new DataView(new ArrayBuffer(laenge));
    v.setUint32(0, signatur, true);
    for (const [stelle, wert, breite] of felder) { if (breite === 4) v.setUint32(stelle, wert, true); else v.setUint16(stelle, wert, true); }
    return new Uint8Array(v.buffer);
  };
  for (const [pfad, text] of dateien) {
    const name = enc.encode(pfad); const daten = enc.encode(text);
    // ab Versionsfeld: Version, Flags, Methode, Zeit, Datum (1.1.1980), CRC, Größen, Namenslänge
    const gemeinsam = (o) => [[o, 20], [o + 8, 0x21], [o + 10, crc32(daten), 4], [o + 14, daten.length, 4], [o + 18, daten.length, 4], [o + 22, name.length]];
    teile.push(kopf(0x04034b50, 30, gemeinsam(4)), name, daten);
    verzeichnis.push(kopf(0x02014b50, 46, [[4, 20], ...gemeinsam(6), [42, ort, 4]]), name);
    ort += 30 + name.length + daten.length;
  }
  const groesse = verzeichnis.reduce((n, t) => n + t.length, 0);
  const alle = [...teile, ...verzeichnis, kopf(0x06054b50, 22, [[8, dateien.length], [10, dateien.length], [12, groesse, 4], [16, ort, 4]])];
  const aus = new Uint8Array(alle.reduce((n, t) => n + t.length, 0));
  let i = 0;
  for (const t of alle) { aus.set(t, i); i += t.length; }
  return aus;
}

async function entpacke(daten, budget) {
  if (typeof DecompressionStream === 'undefined') throw new Error(FEHLER_XLSX.BROWSER);
  const strom = new DecompressionStream('deflate-raw');
  const schreiber = strom.writable.getWriter();
  // Fehler beim Schreiben kommen auch beim Lesen an – hier nur nicht unbehandelt lassen.
  schreiber.write(daten).catch(() => {});
  schreiber.close().catch(() => {});
  const leser = strom.readable.getReader();
  const stuecke = [];
  let n = 0;
  for (;;) {
    const { done, value } = await leser.read();
    if (done) break;
    n += value.length;
    if (n > budget.rest) { leser.cancel().catch(() => {}); throw new Error(FEHLER_XLSX.GROSS); }
    stuecke.push(value);
  }
  budget.rest -= n;
  const aus = new Uint8Array(n);
  let i = 0;
  for (const s of stuecke) { aus.set(s, i); i += s.length; }
  return aus;
}

// ZIP-Verzeichnis lesen → lies(pfad): Text der Datei oder null.
// Nur für Tests: Dateien einer geschriebenen Mappe lesen.
export const oeffneZipFuerTests = (bytes) => oeffneZip(bytes);

function oeffneZip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let ende = bytes.length - 22;
  while (ende >= 0 && v.getUint32(ende, true) !== 0x06054b50) ende -= 1;
  if (ende < 0) throw new Error(FEHLER_XLSX.KEINE);
  const dec = new TextDecoder('utf-8');
  const eintraege = new Map();
  let i = v.getUint32(ende + 16, true);
  for (let n = v.getUint16(ende + 10, true); n > 0; n -= 1) {
    if (v.getUint32(i, true) !== 0x02014b50) throw new Error(FEHLER_XLSX.KEINE);
    const laenge = v.getUint16(i + 28, true);
    eintraege.set(dec.decode(bytes.subarray(i + 46, i + 46 + laenge)).toLowerCase(),
      { methode: v.getUint16(i + 10, true), gepackt: v.getUint32(i + 20, true), ort: v.getUint32(i + 42, true) });
    i += 46 + laenge + v.getUint16(i + 30, true) + v.getUint16(i + 32, true);
  }
  const budget = { rest: MAX_ENTPACKT };
  return async (pfad) => {
    const e = eintraege.get(pfad.toLowerCase());
    if (!e) return null;
    const start = e.ort + 30 + v.getUint16(e.ort + 26, true) + v.getUint16(e.ort + 28, true);
    const roh = bytes.subarray(start, start + e.gepackt);
    if (e.methode !== 0 && e.methode !== 8) throw new Error(FEHLER_XLSX.KEINE);
    return dec.decode(e.methode === 0 ? roh : await entpacke(roh, budget));
  };
}

// ---- Schreiben -------------------------------------------------------------------------

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const xml = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const spalte = (n) => (n < 26 ? '' : spalte(Math.floor(n / 26) - 1)) + String.fromCharCode(65 + (n % 26));

// Als Zahl gehen nur diese Spalten in die Datei; alles andere ist ausdrücklich Text – so deutet
// Excel nichts um (Port „102“ in einer Liste, „/24“, Texte mit „=“ am Anfang).
const ZAHLENSPALTEN = new Set(['Nr.', 'No.', 'Port']);

// Zelle = Text oder { formel, wert }: Formel ohne „=“, wert = zuletzt berechnetes Ergebnis (für
// Programme, die nicht rechnen, und für unseren eigenen Leser). Excel rechnet beim Öffnen neu.
const zellText = (w) => (w && typeof w === 'object' ? w.wert ?? '' : w);
// Auswahllisten (Datenüberprüfung) bis zu dieser Zeile – auch für Zeilen, die erst in Excel dazukommen.
export const AUSWAHL_BIS = 1000;

function auswahlXml(auswahl = []) {
  if (!auswahl.length) return '';
  const eine = (a) => {
    const bereich = `${spalte(a.spalte)}2:${spalte(a.spalte)}${AUSWAHL_BIS}`;
    const quelle = a.werte ? `"${a.werte.join(',')}"` : a.bezug;
    // Warnung statt Sperre: ein Name, der (noch) nicht in der Liste steht, bleibt möglich.
    const art = a.streng ? '' : ' errorStyle="warning"';
    return `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1"${art} sqref="${bereich}"${a.hinweis ? ` promptTitle="${xml(a.hinweis.titel)}" prompt="${xml(a.hinweis.text)}"` : ''}><formula1>${xml(quelle)}</formula1></dataValidation>`;
  };
  return `<dataValidations count="${auswahl.length}">${auswahl.map(eine).join('')}</dataValidations>`;
}

function blattXml({ kopf, zeilen, auswahl }) {
  const zelle = (wert, r, c, stil) => {
    const ort = `${spalte(c)}${r}`;
    if (wert && typeof wert === 'object') return `<c r="${ort}" s="${stil}" t="str"><f>${xml(wert.formel)}</f><v>${xml(wert.wert ?? '')}</v></c>`;
    if (wert === '' || wert == null) return `<c r="${ort}" s="${stil}"/>`;
    if (stil === 2 && ZAHLENSPALTEN.has(kopf[c]) && /^\d{1,9}$/.test(wert)) return `<c r="${ort}" s="${stil}"><v>${wert}</v></c>`;
    return `<c r="${ort}" s="${stil}" t="inlineStr"><is><t xml:space="preserve">${xml(wert)}</t></is></c>`;
  };
  const zeile = (werte, r, stil) => `<row r="${r}">${werte.map((w, c) => zelle(w, r, c, stil)).join('')}</row>`;
  // Spaltenbreite nach dem längsten Text, höchstens 45 Zeichen – Längeres bricht in der Zelle um.
  const breiten = kopf.map((k, c) => Math.min(45, Math.max(k.length + 4, ...zeilen.map((z) => String(zellText(z[c]) ?? '').length + 2))));
  return `${XML}<worksheet xmlns="${NS}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${breiten.map((b, c) => `<col min="${c + 1}" max="${c + 1}" width="${b}" customWidth="1"/>`).join('')}</cols>
<sheetData>${zeile(kopf, 1, 1)}${zeilen.map((z, i) => zeile(z, i + 2, 2)).join('')}</sheetData>
<autoFilter ref="A1:${spalte(kopf.length - 1)}${zeilen.length + 1}"/>${auswahlXml(auswahl)}
<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}

// Formate: 0 Standard, 1 Kopfzeile (fett, grau), 2 Inhalt (oben ausgerichtet, Umbruch).
const STILE = `${XML}<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE7EBF0"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

// blaetter: [{ name, kopf: [Text], zeilen: [[Text | { formel, wert }]], auswahl?: [{ spalte, werte | bezug, streng?, hinweis? }] }]
// → Bytes der .xlsx
export function schreibeXlsx(blaetter) {
  const typ = (pfad, t) => `<Override PartName="${pfad}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${t}+xml"/>`;
  return packe([
    ['[Content_Types].xml', `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${typ('/xl/workbook.xml', 'sheet.main')}${typ('/xl/styles.xml', 'styles')}${blaetter.map((_, i) => typ(`/xl/worksheets/sheet${i + 1}.xml`, 'worksheet')).join('')}</Types>`],
    ['_rels/.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${XML}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${blaetter.map((b, i) => `<sheet name="${xml(b.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr fullCalcOnLoad="1"/></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${blaetter.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${blaetter.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STILE],
    ...blaetter.map((b, i) => [`xl/worksheets/sheet${i + 1}.xml`, blattXml(b)]),
  ]);
}

// ---- Lesen -----------------------------------------------------------------------------

const ZEICHEN = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const entschluessle = (s) => s
  .replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (m, hex, dez, name) => (name ? ZEICHEN[name] ?? m : String.fromCodePoint(hex ? parseInt(hex, 16) : Number(dez))))
  .replace(/_x([0-9a-f]{4})_/gi, (_, h) => String.fromCharCode(parseInt(h, 16))); // Excel-eigene Schreibweise, z. B. _x000D_
// Elemente eines Namens (mit beliebigem Namensraum-Präfix): [{ attr, inhalt }]
const elemente = (text, name) => [...text.matchAll(new RegExp(`<(?:\\w+:)?${name}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`, 'g'))]
  .map((m) => ({ attr: m[1] ?? '', inhalt: m[2] ?? '' }));
const attribut = (attr, name) => { const m = new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)')`).exec(attr); return m ? entschluessle(m[1] ?? m[2]) : ''; };
// Text aus <t>-Stücken (formatierter Text hat mehrere); Lautschrift (<rPh>) zählt nicht.
const textAus = (inhalt) => elemente(inhalt.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, ''), 't').map((t) => entschluessle(t.inhalt)).join('');
const spaltenNr = (ort) => [...ort.replace(/\d+$/, '')].reduce((n, z) => n * 26 + z.charCodeAt(0) - 64, 0) - 1;

function zellwert({ attr, inhalt }, texte) {
  const art = attribut(attr, 't');
  if (art === 'inlineStr') return textAus(inhalt);
  const wert = entschluessle(elemente(inhalt, 'v')[0]?.inhalt ?? '');
  if (art === 's') return texte[Number(wert)] ?? '';
  if (art === 'e') return ''; // Fehlerwert wie #NV
  if (art === '' || art === 'n') return wert.trim() === '' || !Number.isFinite(Number(wert)) ? wert : String(Number(wert));
  return wert;
}

// Bytes → [{ name, zeilen: [{ nr, felder }] }] (Form wie leseCsv, nr = Excel-Zeile; leere
// Zeilen entfallen). Wirft Error mit einem Text für die Oberfläche.
export async function leseXlsx(bytes) {
  try {
    const lies = oeffneZip(bytes);
    const mappe = await lies('xl/workbook.xml');
    const bezuege = await lies('xl/_rels/workbook.xml.rels');
    if (!mappe || !bezuege) throw new Error(FEHLER_XLSX.KEINE);
    const ziele = new Map(elemente(bezuege, 'Relationship').map(({ attr }) => [attribut(attr, 'Id'), attribut(attr, 'Target')]));
    const texte = elemente(await lies('xl/sharedStrings.xml') ?? '', 'si').map((s) => textAus(s.inhalt));
    const blaetter = [];
    for (const { attr } of elemente(mappe, 'sheet')) {
      const ziel = ziele.get(attribut(attr, '\\w+:id')) ?? '';
      const inhalt = await lies(ziel.startsWith('/') ? ziel.slice(1) : `xl/${ziel}`);
      if (inhalt === null) continue; // z. B. Diagrammblatt
      const zeilen = [];
      let nr = 0;
      for (const z of elemente(inhalt, 'row')) {
        nr = Number(attribut(z.attr, 'r')) || nr + 1;
        const felder = [];
        for (const c of elemente(z.inhalt, 'c')) {
          const ort = attribut(c.attr, 'r');
          felder[ort ? spaltenNr(ort) : felder.length] = zellwert(c, texte);
        }
        const voll = Array.from(felder, (f) => f ?? '');
        if (voll.some((f) => f.trim() !== '')) zeilen.push({ nr, felder: voll });
      }
      blaetter.push({ name: attribut(attr, 'name'), zeilen });
    }
    return blaetter;
  } catch (e) {
    throw Object.values(FEHLER_XLSX).includes(e?.message) ? e : new Error(FEHLER_XLSX.KEINE);
  }
}
