# Bibliothek, Darstellung, Export, neue Symbole – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** NetPort Doku 0.7.0 – Pool wird Bibliothek mit eigenen Bildern und Zusammenführen, Strichstärken wählbar, Menü „Export“, acht neue Symbole.

**Architecture:** Reine Logik in `src/core/` (Node-testbar), Oberfläche in `src/ui/`; Pool-Objekt bekommt `bilder`, Projekt bekommt `darstellung`; Strichstärken als CSS-Variablen am Blatt-SVG, die der PNG/Druck-Klon mitnimmt.

**Tech Stack:** Vanilla JS (ES-Module), esbuild, node --test + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-13-bibliothek-darstellung-design.md`

## Global Constraints

- Tests: `docker exec -u abc -w /home/johannes/Netzplan code-server npm test` (Node gibt es nur im code-server-Container).
- Alte Pool-Dateien (ohne `bilder`) und PortCheck-`AutoRules.json` müssen laden.
- Alte Anlage-Dateien ohne `darstellung` = „normal“; `formatVersion` bleibt.
- Stufen Rahmen 0,8 / 1,2 / 2,2 – Linien 1,0 / 1,6 / 2,6 (`duenn` / `normal` / `kraeftig`).
- Bibliotheksdatei: `Bibliothek.netport-bibliothek.json`.
- Nichts geht ins Netz; Texte deutsch; Version 0.7.0.

## Review Focus

- Bibliothek mit vielen großen Bildern → localStorage voll: Meldung, laufender Stand bleibt (Task 4/5).
- Hinzuladen derselben Datei zweimal → nichts doppelt, Meldung „0 hinzugefügt“ (Task 4).
- Typ mit eigenem Bild, Bild in der Bibliothek gelöscht → Typ/Gerät behalten ihr Bild (Task 4).
- Kräftige Linien → Pfeilspitzen nicht riesig (Task 3).
- Darstellung „kräftig“ → PNG/Druck zeigen dieselbe Stärke wie das Blatt (Task 3).

---

### Task 1: Neue Symbole

**Files:** Modify `src/core/symbole.js`; Test `test/symbole.test.js`

**Interfaces:** Produces neue Schlüssel in `SYMBOLE`: `roboter, nas, backup, usv, drucker, wlan, leser, antrieb`.

- [ ] Test `neue Symbole vorhanden und gültig`: jeder der acht Schlüssel in `SYMBOLE`, `istSymbol(k)` true, `symbolSvg(k,0,0,24)` enthält `<svg`.
- [ ] Test `rateSymbol erkennt neue Begriffe`: 'NAS Backup-Ziel'→'nas' (NAS vor Backup), 'Synology NAS'→'nas', 'Industrieroboter'→'roboter', 'KUKA Robot'→'roboter', 'Backup-Server'→'backup', 'USV'→'usv', 'Drucker'→'drucker', 'WLAN AP'→'wlan', 'RFID-Leser'→'leser', 'Frequenzumrichter'→'antrieb', weiterhin 'Server'→'server', 'Säge'→'maschine'.
- [ ] Laufen lassen → FAIL.
- [ ] Symbole (24×24-Strichpfade, Stil wie vorhandene) und RATEN-Einträge vor den allgemeinen einfügen; `nas\b` aus der Server-Regel, `roboter|robot` aus der Maschinen-Regel entfernen.
- [ ] Tests → PASS; Commit „Symbole: Industrieroboter, NAS, Backup, USV, Drucker, WLAN-AP, Leser, Antrieb“.

### Task 2: Darstellung – Kern

**Files:** Create `src/core/darstellung.js`; Modify `src/core/io.js`; Test `test/darstellung.test.js`

**Interfaces:** Produces
- `STUFEN = { rahmen: {duenn:0.8, normal:1.2, kraeftig:2.2}, linie: {duenn:1.0, normal:1.6, kraeftig:2.6} }`
- `leseDarstellung(daten) → {rahmen, linie} | undefined` (ungültige Werte → 'normal', kein Objekt → undefined)
- `darstellungsWahl(project) → {rahmen, linie}` (Stufennamen, Standard normal)
- `setzeDarstellung(project, {rahmen?, linie?}) → project` (gleiches Objekt zurück, wenn unverändert)
- `darstellungsWerte(project) → {rahmen:number, linie:number, spitze:number}`; `spitze` = Kantenlänge der Pfeilspitze in px = `Math.round(12.8 * Math.sqrt(linie/1.6) * 10) / 10`.

- [ ] Tests: Standard normal; setzen/lesen; unverändert → selbes Objekt; `spitze` normal 12.8, kräftig < 17; `parseProject` liest `darstellung`, ignoriert Unsinn, alte Datei ohne Feld → `darstellungsWahl` normal; `serializeProject` schreibt es mit (Rundreise).
- [ ] FAIL → implementieren (io.js wie `anordnung`) → PASS; Commit „Darstellung: Strichstärken im Projekt (Kern)“.

### Task 3: Darstellung – Blatt, PNG/Druck, Dialog

**Files:** Modify `src/ui/canvas.js`, `src/ui/print.js`, `src/style.css`, `src/ui/dialogs.js`, `src/ui/texte.js`, `src/main.js`; Test `test/canvas.test.js`, `test/dateien.test.js`

**Interfaces:** Consumes Task 2. Produces `bearbeiteDarstellung(store)` in dialogs.js; Menüeintrag `['darstellung', T.darstellung, …]` im Anordnen-Menü vor „Ansicht einpassen“.

- [ ] Tests: nach `setzeDarstellung(kraeftig, kraeftig)` per Dialog (zwei `<select name="rahmen|linie">`, OK) hat `#blatt svg` Style `--rahmen-breite: 2.2` und `--linien-breite: 2.6`; Marker `markerWidth` = spitze/linie; Strg+Z → wieder 1.2/1.6; PNG-SVG (`bildSvg`) enthält beide Variablen und `BILD_CSS` nutzt `var(--rahmen-breite` / `var(--linien-breite`.
- [ ] FAIL → umsetzen: Variablen in `zeichne()` per `svg.style.setProperty`; CSS `.geraet rect`, `.kante .strich`, `.vorschau` auf die Variablen (Fallback heutige Werte), Auswahl = `calc(var(...) + 1.2px)`; alle Marker `markerWidth/Height` = `spitze / linie`; BILD_CSS gleich.
- [ ] PASS; Commit „Darstellung: Strichstärken für Rahmen und Linien wählbar“.

### Task 4: Bibliothek – Kern

**Files:** Modify `src/core/pool.js`, `src/core/store.js`; Test `test/pool.test.js`, `test/store.test.js`

**Interfaces:** Produces
- Pool `{ formatVersion, typen, bilder: [{name, bild}] }`; `STANDARD_POOL.bilder = []`.
- `parsePool(text)` liest `bilder` (ungültige weg, fehlend → []).
- `serializePool(pool)` schreibt `bilder` inkl. Typ-Bilder, die noch nicht drin sind (Name = Typname).
- `bildHinzufuegen(pool, {name, bild}) → pool` (gleicher Inhalt → unverändert; gleicher Name anderer Inhalt → „Name (2)“ …).
- `bildUmbenennen(pool, alterName, neuerName) → pool | {error}`; `bildEntfernen(pool, name) → pool`.
- `fuehreZusammen(eigen, fremd) → { pool, typen:number, bilder:number, uebersprungen:number }` (Typ gleicher Name+gleicher Inhalt überspringen, anderer Inhalt → „Name (2)“; Bilder über `bildHinzufuegen`).
- `bilderAusProjekt(pool, project) → { pool, anzahl }` (Gerätesymbole, die Bilder sind; Name = Gerätename).
- `standardTypenBehalteBilder(pool) → { ...STANDARD_POOL, bilder: pool.bilder }`.
- `store.setPool(pool) → { gespeichert: boolean }` (false, wenn localStorage-Schreiben wirft).

- [ ] Tests für jede Funktion inkl.: zweimal Hinzuladen → zweites Mal 0/0; alter Pool ohne `bilder`; AutoRules; Bild entfernen lässt Typ-Symbol unverändert; Storage mit werfendem `setItem` → `{gespeichert:false}`, Pool im Zustand trotzdem neu.
- [ ] FAIL → implementieren → PASS; Commit „Bibliothek: eigene Bilder im Pool, Zusammenführen (Kern)“.

### Task 5: Bibliothek – Oberfläche

**Files:** Modify `src/ui/files.js`, `src/main.js`, `src/ui/symbolwahl.js`, `src/ui/dialogs.js`, `src/ui/texte.js`; Test `test/dateien.test.js`, `test/ui.test.js`

**Interfaces:** Consumes Task 4. Produces in files.js `bibliothekSpeichern(store)`, `bibliothekHinzuladen(store)`, `bibliothekErsetzen(store)`, `bilderAusAnlage(store)`, `standardTypen(store)`; dialogs.js `verwalteBilder(store)`; `symbolWahl(aktuell, bilder = [])`, `verdrahteSymbolWahl(dlg, store)` (Upload → `bildHinzufuegen` + `setPool`).

- [ ] Tests (jsdom): Menüknopf heißt „Bibliothek“ mit den fünf Einträgen + „Bilder verwalten …“; Speichern lädt `Bibliothek.netport-bibliothek.json` mit `bilder`; Hinzuladen einer Datei mit 1 Typ + 1 Bild → Meldung „1 Gerätetyp, 1 Bild hinzugefügt“ und Typ in der Pool-Leiste; Bild-Upload im Gerätedialog → im Dialog eines zweiten Geräts als Option sichtbar; „Bilder aus dieser Anlage übernehmen“ zählt richtig; Bilder verwalten: Umbenennen/Löschen; `setPool` mit `gespeichert:false` → Meldung `T.bibliothekZuGross`.
- [ ] FAIL → umsetzen (Texte: `bibliothek: 'Bibliothek'`, `bibliothekSpeichern`, `bibliothekHinzuladen`, `bibliothekErsetzen`, `bilderAusAnlage`, `bilderVerwalten`, `standardTypen`, `bibliothekZuGross: 'Bibliothek zu groß für den Browserspeicher – bitte über „Bibliothek speichern …“ als Datei sichern.'`, `hinzugeladen: (t,b,u) => …`) → PASS; Commit „Bibliothek: Menü, Hinzuladen, Bilder in der Symbolauswahl“.

### Task 6: Menü „Export“, Version, Doku, Build

**Files:** Modify `src/ui/texte.js`, `src/main.js` (Schlüssel `ausgabe`→`export`), `package.json` (0.7.0), `README.md`, `docs/test-checkliste.md`; Test `test/ui.test.js`

- [ ] Test: Kopfknopf `[data-aktion="export"]` mit Text „Export“, Menü enthält CSV/PNG/Druck-Einträge.
- [ ] FAIL → umsetzen → `npm test` komplett grün, `npm run build`.
- [ ] README (Punkte Bibliothek, Darstellung, Export, Symbole), Prüfliste (Abschnitte Bibliothek, Darstellung, Symbole), Commit „Version 0.7.0“, Build nach `stacks/homer/assets/netport-doku.html` kopieren.
