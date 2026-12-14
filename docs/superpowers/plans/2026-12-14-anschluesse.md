# Anschlüsse je Gerät und Pfeil-Ziel ziehen – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** NetPort Doku 0.8.0 – Geräte mit mehreren Anschlüssen (eigene IP/Netz/Ports), Verbindungen je Anschluss, Pfeilende auf neues Ziel ziehen.

**Architecture:** Neues Kernmodul `src/core/anschluesse.js` kapselt Anschlüsse (Normalisieren, Sicht je Anschluss, Vorschlag). Modell/IO/Exporte lesen IP & Ports nur noch über dieses Modul; die UI bekommt einen wiederverwendbaren Anschluss-Editor.

**Tech Stack:** Vanilla JS, esbuild, node --test + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-14-anschluesse-design.md`

## Global Constraints

- Tests: `docker exec -u abc -w /home/johannes/Netzplan code-server npm test`.
- Alte Anlagen (Gerätefelder ip/maske/gateway/zone/ports/ausgangsports), Bibliotheken, AutoRules, CSVs laden weiter → Anschluss „X1“.
- Ein Gerät hat immer ≥ 1 Anschluss. Anschluss-IDs `a-…` (newId('a')).
- Geräte mit einem Anschluss: Kasten, Dialog-Bedienung und CSV-Werte wie in 0.7 (kein „X1“-Präfix im Kasten).
- Version 0.8.0.

## Review Focus

- Anlage aus 0.7 öffnen, speichern, wieder öffnen → identische Verbindungen/IPs (Task 1).
- Anschluss mit Verbindungen löschen → Verbindungen hängen am ersten Anschluss, keine Leiche (Task 1).
- Zwei Verbindungen gleicher Port, gleiche Geräte, verschiedene Anschlüsse → beide erlaubt; gleiche Anschlüsse → Duplikat (Task 1).
- Pfeilende auf dasselbe Gerät oder auf die Quelle ziehen → nichts passiert, Meldung (Task 8).
- CSV-Geräteliste mit zwei Zeilen gleichen Namens, eine ohne IP → ein Gerät, zwei Anschlüsse (Task 3).

---

### Task 1: Kern – Anschlüsse im Modell und in der Datei

**Files:** Create `src/core/anschluesse.js`; Modify `src/core/model.js`, `src/core/io.js`; Test `test/anschluesse.test.js`

**Interfaces – Produces (anschluesse.js):**
- `ALT_FELDER = ['ip','maske','gateway','zone','ports','ausgangsports']`
- `neuerAnschluss(felder = {}, name = 'X1') → {id,name,ip,maske,gateway,zone,ports,ausgangsports}`
- `anschluesseVon(d) → Array` (immer ≥1; altes Gerät → [X1 aus Altfeldern])
- `anschlussVon(d, id) → Anschluss` (unbekannt/leer → erster)
- `sicht(d, id) → {...d, ...anschlussFelder, anschluss: name}` (gerät-ähnlich für Export/Dienst)
- `naechsterName(d) → 'X2'…`
- `zoneVon(d) → zone des ersten Anschlusses`
**model.js:** `addDevice(p, felder)` (anschluesse oder Altfelder → X1), `updateDevice(p, id, patch)` (Altfelder → erster Anschluss; `patch.anschluesse` ersetzt Liste, Verbindungen auf entfernte IDs → erster Anschluss), `dupliziereGeraet` (Anschlüsse neue IDs, IP leer), `addConnection/updateConnection` mit `vonAnschluss/nachAnschluss` (fehlend → erster), Duplikat inkl. Anschlüsse, `zonenListe` über alle Anschlüsse. **io.js:** Migration + Validierung (ungültige Maske/Gateway/Ports wie bisher mit Hinweis), Verbindungsanschlüsse prüfen.

- [ ] Tests: Migration 0.7-Datei → X1 mit allen Werten, Rundreise; addDevice Altfelder; updateDevice Altfelder; Anschluss entfernen hängt Verbindungen um; Duplikat mit/ohne verschiedene Anschlüsse; dupliziere; zonenListe; sicht.
- [ ] FAIL → umsetzen → bestehende Suite anpassen, wo sie Gerätefelder direkt liest (Ruling ledgern) → PASS; Commit.

### Task 2: Vorschlag, Dienst und Exporte

**Files:** Modify `src/core/anschluesse.js`, `src/core/pool.js` (portVorschlaege), `src/core/exports.js`; Test `test/anschluesse.test.js`, `test/exports.test.js`

**Produces:** `schlageAnschluesseVor(quelle, ziel, {port, protokoll} = {}) → {vonAnschluss, nachAnschluss}` (Regeln aus Spec); `portVorschlaege(quelle, ziel, vonA, nachA)`; SPALTEN mit 'Quell-Anschluss' nach 'Quell-Typ', 'Ziel-Anschluss' nach 'Ziel-Typ'; GERAETE_SPALTEN mit 'Anschluss' nach 'Typ', Zeile je Anschluss; druckZeilen IP-Zelle „X2 ip/präfix“ nur bei >1 Anschluss.

- [ ] Tests → FAIL → umsetzen → PASS; Commit.

### Task 3: CSV-Import

**Files:** Modify `src/core/csvimport.js`; Test `test/csvimport.test.js`
- Geräteliste: gleiche Namen → Anschlüsse (Spalte „Anschluss“, sonst X1/X2…); Freigabeliste: Anschluss über Spalte, sonst IP, sonst erster; genannter fehlender Anschluss wird angelegt.
- [ ] Tests → FAIL → umsetzen → PASS; Commit.

### Task 4: Gerätetypen mit Anschlüssen

**Files:** Modify `src/core/pool.js`, `src/ui/pool-panel.js` (legeGeraetAn); Test `test/pool.test.js`
- Typ `{name, symbol, anschluesse:[{name,ports,ausgangsports}]}`; setzeTyp akzeptiert Altform; `anschluesseFuerTyp(pool,name)`; parse/serialize; AutoRules → X1; fuehreZusammen vergleicht Anschlüsse.
- [ ] Tests → FAIL → umsetzen → PASS; Commit.

### Task 5: Blatt – Kasten und Pfeile je Anschluss

**Files:** Modify `src/core/geometry.js`, `src/ui/canvas.js`, `src/core/anordnung.js`; Test `test/geometry.test.js`, `test/canvas.test.js`
**Produces:** `geraetLayout(d)` Zeilen mit `anschluss`-ID; `anschlussRechteck(d, id) → {x,y,w,h}` (ganzes Gerät bei 1 Anschluss); `gruppiereVerbindungen` Schlüssel von+vonA+nach+nachA, Gruppe trägt `vonAnschluss/nachAnschluss`; Gruppieren nach Zone via `zoneVon`.
- [ ] Tests (Kasten zeigt „X2 192.168.125.2“, Pfeil-y im X2-Streifen) → FAIL → umsetzen → PASS; Commit.

### Task 6: Anschluss-Editor in Geräte- und Typ-Dialog, Gerätetabelle

**Files:** Create `src/ui/anschluss-editor.js`; Modify `src/ui/dialogs.js`, `src/ui/geraete-tabelle.js`, `src/ui/texte.js`, `src/style.css`; Test `test/ui.test.js`
**Produces:** `anschlussEditor(anschluesse, {mitNetz}) → html`, `leseAnschluesse(dlg, {mitNetz}) → {anschluesse}|{error}`, `verdrahteAnschlussEditor(dlg, {mitNetz})`.
- [ ] Tests (Anschluss hinzufügen, X2 mit IP/Port speichern; Typ mit 2 Anschlüssen; Gerätetabelle Zusammenfassung) → FAIL → umsetzen → PASS; Commit.

### Task 7: Verbinden-Dialog, Verbindungsdialog, Verbindungstabelle

**Files:** Modify `src/ui/dialogs.js`, `src/ui/table.js`, `src/ui/canvas.js` (Ziel-Anschluss unter dem Zeiger); Test `test/canvas.test.js`, `test/ui.test.js`
- [ ] Tests (Ziehen auf X2-Streifen → Dialog mit X2 vorgewählt und dessen Ports; Tabelle zeigt Anschluss-Spalten nur bei >1) → FAIL → umsetzen → PASS; Commit.

### Task 8: Pfeil-Ziel ziehen

**Files:** Modify `src/ui/canvas.js`, `src/core/model.js` (`verschiebeZiel(p, ids, nach, nachAnschluss) → {project, uebersprungen}`), `src/style.css`; Test `test/model.test.js`, `test/canvas.test.js`
- [ ] Tests (Griff am ausgewählten Pfeil, Ziehen auf drittes Gerät → alle Verbindungen des Pfeils dort, Strg+Z; auf Quelle → Meldung, unverändert) → FAIL → umsetzen → PASS; Commit.

### Task 9: Version 0.8.0, Doku, Build

- [ ] package.json 0.8.0, README, Prüfliste (Abschnitt Anschlüsse, Pfeil-Ziel), `npm test` grün, `npm run build`, Homer-Kopie; Commit.
