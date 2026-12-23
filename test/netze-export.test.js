import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, addDevice } from '../src/core/model.js';
import { SPALTEN, GERAETE_SPALTEN, DRUCK_SPALTEN, freigabeSpalten, geraeteSpalten, freigabeZeilen, geraeteZeilen, druckZeilen, NAT_SPALTEN, natZeilen, mappe, toCsv } from '../src/core/exports.js';
import { schreibeXlsx, leseXlsx } from '../src/core/xlsx.js';
import { importiereCsv, importiereMappe } from '../src/core/csvimport.js';
import { STANDARD_POOL } from '../src/core/pool.js';
import { netzeVon, netzMitNamen, aendereNetz } from '../src/core/netze.js';
import { anschluesseVon } from '../src/core/anschluesse.js';
import { halle, geraetVon } from './helfer-netze.js';

const adressen = (p) => p.devices.map((d) => [d.name, anschluesseVon(d).map((a) => [a.name, a.ip, a.ipAussen ?? '', a.maske, a.gateway, a.zone, netzeVon(p).find((n) => n.id === a.netz)?.name ?? ''])]).sort();
const netzwerte = (p) => netzeVon(p).map((n) => [n.name, n.adresse, n.praefix, n.gateway, n.vlan, n.zone, n.lokal, netzeVon(p).find((x) => x.id === n.hinter)?.name ?? '']).sort();

test('Ohne Netze: Spalten und Blätter wie bisher', () => {
  const p = addDevice(createProject(), { name: 'A' }).project;
  assert.equal(freigabeSpalten(p), SPALTEN); assert.equal(geraeteSpalten(p), GERAETE_SPALTEN);
  assert.deepEqual(mappe(p).map((b) => b.name), ['Regel-Freigaben', 'Geräteliste']);
});

test('Freigabeliste: Netzübergang und Ziel-IP für Regel; die IP-Spalten bleiben bei der IP am Gerät', () => {
  const { p } = halle();
  const kopf = freigabeSpalten(p);
  assert.deepEqual(kopf.slice(0, 4), ['Nr.', 'Netzübergang', 'Ziel-IP für Regel', 'Quelle']);
  const w = (z, k) => z[kopf.indexOf(k)];
  const zeilen = freigabeZeilen(p);
  assert.ok(zeilen.every((z) => z.length === kopf.length));
  assert.deepEqual(zeilen.map((z) => ['Netzübergang', 'Ziel-IP für Regel', 'Ziel', 'Ziel-IP', 'Verwendung'].map((k) => w(z, k))).filter((z) => z[2] === 'SPS 1'), [
    ['Server → Prod', '10.10.20.11', 'SPS 1', '10.10.20.11', 'Produktion'],
    ['Server → Maschine 1', '10.10.20.150', 'SPS 1', '192.168.0.1', 'Fernwartung'],
    ['intern', '192.168.0.1', 'SPS 1', '192.168.0.1', 'Bedienung'],
  ]);
  const ohne = halle({ mitAussen: false }).p;
  assert.ok(freigabeZeilen(ohne).some((z) => w(z, 'Ziel-IP für Regel') === 'NAT-IP fehlt'));
});

test('Druck: beim Ziel die Regel-IP, bei NAT mit der inneren dahinter', () => {
  const ziel = (p) => druckZeilen(p).map((z) => z[DRUCK_SPALTEN.indexOf('Ziel-IP')]);
  assert.ok(ziel(halle().p).includes('X2 10.10.20.150 (innen 192.168.0.1)'));
  assert.ok(ziel(halle().p).includes('X2 192.168.0.1/24'));
  assert.ok(ziel(halle({ mitAussen: false }).p).includes('X2 NAT-IP fehlt (innen 192.168.0.1)'));
});

test('NAT-Liste: nur Anschlüsse mit äußerer IP', () => {
  assert.deepEqual(NAT_SPALTEN, ['Lokales Netz', 'Gerät', 'Anschluss', 'IP außen', 'IP innen', 'Netz außen', 'VLAN']);
  assert.deepEqual(natZeilen(halle().p), [['Maschine 1', 'SPS 1', 'X2', '10.10.20.150', '192.168.0.1', 'Prod', '20'], ['Maschine 2', 'SPS 2', 'X2', '10.10.20.250', '192.168.0.1', 'Prod', '20']]);
});

test('Excel-Mappe und zurück: keine IP, kein Netz ändert sich; NAT-Liste wird nicht als Geräteliste gelesen', async () => {
  const { p } = halle();
  assert.deepEqual(mappe(p).map((b) => b.name), ['Regel-Freigaben', 'Geräteliste', 'Netze', 'NAT-Liste']);
  const blaetter = await leseXlsx(schreibeXlsx(mappe(p)));
  const leer = importiereMappe(createProject(), blaetter, STANDARD_POOL);
  assert.deepEqual(leer.bericht.fehler, []);
  assert.equal(leer.bericht.hinweise, undefined);
  assert.equal(leer.bericht.netzeNeu, 4);
  assert.deepEqual(adressen(leer.project), adressen(p));
  assert.deepEqual(netzwerte(leer.project), netzwerte(p));
  assert.equal(leer.project.connections.length, p.connections.length);
  const nochmal = importiereMappe(p, blaetter, STANDARD_POOL);
  assert.deepEqual([nochmal.bericht.geraeteNeu, nochmal.bericht.geraeteGeaendert, nochmal.bericht.verbindungenNeu, nochmal.bericht.netzeNeu, nochmal.bericht.netzeGeaendert], [0, 0, 0, 0, 0]);
  assert.deepEqual(adressen(nochmal.project), adressen(p));
});

test('Freigabeliste als CSV zurück in dieselbe Anlage: innere IPs bleiben', () => {
  const { p } = halle();
  const r = importiereCsv(p, toCsv(freigabeSpalten(p), freigabeZeilen(p)), STANDARD_POOL);
  assert.deepEqual(r.bericht.fehler, []);
  assert.deepEqual(adressen(r.project), adressen(p));
});

test('Excel: Blatt „Netze“ ändert Netze, VLAN landet nicht in der Zone, falsche Zeilen werden gemeldet', async () => {
  const { p } = halle();
  const m = mappe(p).filter((b) => b.name === 'Netze');
  const k = (n) => m[0].kopf.indexOf(n);
  const z = m[0].zeilen.find((x) => x[0] === 'Prod'); z[k('Gateway')] = '10.10.20.254'; z[k('VLAN')] = '21';
  m[0].zeilen.push(['Kaputt', 'abc', '', '', '', '', ''], ['Neu', '172.16.0.0/16', '', '5', '', 'ja', 'Prod']);
  const r = importiereMappe(p, await leseXlsx(schreibeXlsx(m)), STANDARD_POOL);
  assert.equal(r.bericht.art, 'netze');
  assert.deepEqual([r.bericht.netzeNeu, r.bericht.netzeGeaendert, r.bericht.fehler.length], [1, 1, 1]);
  const prod = netzMitNamen(r.project, 'Prod');
  assert.deepEqual([prod.gateway, prod.vlan, prod.zone], ['10.10.20.254', 21, 'Produktion']);
  assert.equal(geraetVon(r.project, 'SPS 1').gateway, '10.10.20.254');
  assert.equal(netzMitNamen(r.project, 'Neu').hinter, prod.id);
});

test('Geräteliste: unbekanntes Netz wird gemeldet, das Gerät kommt trotzdem; ungültige IP außen ist ein Fehler', () => {
  const { p } = halle();
  const r = importiereCsv(p, 'Name;IP;Netz;IP außen\nNeu;10.10.20.77;prod;\nFremd;10.9.9.9;Keller;\nSchlecht;192.168.0.9;Maschine 1;abc\nLokal;192.168.0.9;Maschine 1;10.10.20.99\n', STANDARD_POOL);
  assert.equal(geraetVon(r.project, 'Neu').maske, 24);
  assert.equal(geraetVon(r.project, 'Fremd').netz, undefined);
  assert.match(r.bericht.hinweise.join(), /Keller/);
  assert.deepEqual(r.bericht.fehler.map((f) => f.zeile), [4]);
  assert.equal(geraetVon(r.project, 'Lokal').ipAussen, '10.10.20.99');
});

// Kleiner Formelrechner: genügt für die erzeugten Formeln (IF, AND, OR, IFERROR, INDEX/MATCH, &, Vergleiche).
function rechne(blaetter, blatt, r, c) {
  const nr = (s) => [...s].reduce((n, z) => n * 26 + z.charCodeAt(0) - 64, 0) - 1;
  const zellwert = (b, z, s) => { const B = blaetter.find((x) => x.name === b); const w = z === 1 ? B.kopf[s] : B.zeilen[z - 2]?.[s]; return w && typeof w === 'object' ? werte(w.formel, b) : String(w ?? ''); };
  const spalteWerte = (b, s) => { const B = blaetter.find((x) => x.name === b); return Array.from({ length: B.zeilen.length + 1 }, (_, i) => zellwert(b, i + 1, s)); };
  function werte(formel, hier) {
    let i = 0;
    const ist = (t) => formel.startsWith(t, i);
    const nimm = (t) => { assert.ok(ist(t), `${t} erwartet bei ${formel.slice(i, i + 30)}`); i += t.length; };
    const lw = (fn) => { try { return fn(); } catch (e) { if (e?.nv) return e; throw e; } };
    const text = (v) => (v?.nv ? (() => { throw v; })() : Array.isArray(v) ? v[0] : v);
    const vgl = () => { let a = verk(); while (/^(<>|=)/.test(formel.slice(i))) { const op = ist('<>') ? '<>' : '='; nimm(op); const b = verk(); if (a?.nv || b?.nv) { a = a?.nv ? a : b; continue; } const g = (x, y) => (String(x).toLowerCase() === String(y).toLowerCase()) === (op === '='); a = Array.isArray(a) ? a.map((x) => g(x, b)) : g(a, b); } return a; };
    const verk = () => { let a = mal(); while (ist('&')) { nimm('&'); const b = mal(); a = a?.nv ? a : b?.nv ? b : String(text(a)) + String(text(b)); } return a; };
    const mal = () => { let a = atom(); while (ist('*')) { nimm('*'); const b = atom(); a = a.map((x, k) => (x && b[k] ? 1 : 0)); } return a; };
    const atom = () => {
      if (ist('"')) { const m = /^"((?:[^"]|"")*)"/.exec(formel.slice(i)); i += m[0].length; return m[1].replaceAll('""', '"'); }
      if (ist('(')) { nimm('('); const v = vgl(); nimm(')'); return v; }
      let m = /^(IF|AND|OR|IFERROR|INDEX|MATCH)\(/.exec(formel.slice(i));
      if (m) {
        i += m[0].length; const a = [vgl()]; while (ist(',')) { nimm(','); a.push(vgl()); } nimm(')');
        if (m[1] === 'IFERROR') return a[0]?.nv ? a[1] : a[0];
        const nv = a.find((x) => x?.nv);
        if (m[1] === 'IF') return a[0]?.nv ? a[0] : a[0] ? a[1] : a[2];
        if (nv) return nv;
        if (m[1] === 'AND') return a.every(Boolean); if (m[1] === 'OR') return a.some(Boolean);
        if (m[1] === 'INDEX') return Number(a[1]) === 0 ? a[0] : a[0][Number(a[1]) - 1] ?? '';
        const k = a[1].findIndex((x) => String(x).toLowerCase() === String(a[0]).toLowerCase()); return k < 0 ? { nv: true } : k + 1;
      }
      m = /^'([^']+)'!\$([A-Z]+)(?:\$\d+)?:\$[A-Z]+(?:\$\d+)?/.exec(formel.slice(i));
      if (m) { i += m[0].length; return spalteWerte(m[1], nr(m[2])); }
      m = /^\$([A-Z]+)(\d+)/.exec(formel.slice(i));
      if (m) { i += m[0].length; return zellwert(hier, Number(m[2]), nr(m[1])); }
      m = /^\d+/.exec(formel.slice(i)); assert.ok(m, `unbekannt: ${formel.slice(i, i + 40)}`); i += m[0].length; return m[0];
    };
    const v = lw(vgl); assert.equal(i, formel.length, formel.slice(i));
    return v?.nv ? '#NV' : v;
  }
  return zellwert(blatt, r, c);
}

test('Excel-Formeln ergeben dieselben Werte wie die gespeicherten, auch nach einer Änderung in der Geräteliste', () => {
  for (const p of [halle().p, halle({ mitAussen: false }).p, aendereNetz(halle().p, halle().ids.Prod, {})]) {
    const m = mappe(p);
    m[0].zeilen.forEach((z, r) => z.forEach((w, c) => { if (w?.formel) assert.equal(rechne(m, m[0].name, r + 2, c), w.wert, `${m[0].kopf[c]} Zeile ${r + 2}`); }));
  }
  const m = mappe(halle().p);
  const g = m[1]; const i = (n) => g.kopf.indexOf(n);
  g.zeilen.find((z) => z[0] === 'SPS 1' && z[i('Anschluss')] === 'X2')[i('IP außen')] = '10.10.20.199';
  const regel = m[0].kopf.indexOf('Ziel-IP für Regel');
  assert.ok(m[0].zeilen.some((_, r) => rechne(m, m[0].name, r + 2, regel) === '10.10.20.199'));
});
