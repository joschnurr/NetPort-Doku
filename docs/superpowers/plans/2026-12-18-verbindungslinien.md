# Verbindungslinien (v0.10.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Einstellbarer Knickabstand, Linienarten „abgerundet“ und „geschwungen“, Menü „Anordnen“ kurz mit Dialogen „Gruppen einstellen“ und „Verbindungslinien“ (mit Vorschau).

**Architecture:** Wahl in `project.anordnung` (`linien`, `knick`, `radius`). Kern rein: Knick in der Linienführung, neues Modul `linienform.js` für SVG-Pfade. Das Blatt zeichnet `<path>` für runde/geschwungene Linien, sonst wie bisher `<polyline>`. Vorschau über ein vorläufiges Projekt im Blatt (`blatt.vorschau(fn|null)`), der Store bekommt erst bei OK einen Schritt.

**Tech Stack:** Vanilla JS (ES-Module), esbuild, node --test + jsdom.

**Spec:** docs/superpowers/specs/2026-12-18-verbindungslinien-design.md

## Global Constraints

- `linien`: `'gerade' | 'eckig' | 'rund' | 'schwung'`, Unbekanntes → `'gerade'`.
- `knick`: Ganzzahl, Standard 24, 12–80. `radius`: Ganzzahl, Standard 10, 2–40. Ungültig → Standard.
- Ausweichabstand um Hindernisse bleibt `ABSTAND = 12`.
- Auffächern wirkt bei `eckig` und `rund`.
- Alle Texte in `src/ui/texte.js` (`T`). Anlage-Dateien nie ins Repo.
- Kernfunktionen behalten ihre bisherigen Standardwerte als Parameter-Default (bestehende Tests bleiben gültig); das Blatt übergibt die Wahl.

## Review Focus

- Knickpunkt fiele in ein Nachbargerät (Geräte eng beieinander) → Knick rückt zurück bis 12 px, Linie wird gefunden (Test in Task 2).
- Abgerundete Linie mit sehr kurzen Stücken (Auffächern, kleiner Versatz) → Bogen höchstens halbe Stücklänge, kein Überschießen (Task 3).
- Geschwungene Linie, wenn Ziel links hinter der Quelle liegt → Kurve bleibt endlich, Endtangente zeigt ins Ziel (Task 3).
- Abbrechen/Esc im Dialog „Verbindungslinien“ → Blatt sieht aus wie vorher, kein Undo-Schritt (Task 5).
- Ältere Datei ohne neue Felder / mit `linien:'eckig'` → unverändert gelesen, knick 24 (Task 1).

---

### Task 1: Wahl im Kern

**Files:** Modify `src/core/anordnung.js`; Test `test/anordnung.test.js`

**Produces:** `LINIEN_ARTEN = [['gerade',…],['eckig',…],['rund',…],['schwung',…]]`, `LINIEN_WERTE = { knick:{standard:24,min:12,max:80}, radius:{standard:10,min:2,max:40} }`, `anordnungsWahl(p)` liefert zusätzlich `knick`, `radius`; `setzeLinienWahl(project, aenderung)` mit Schlüsseln aus `{linien, knick, radius, auffaechern, seitlich}` → gleiches Objekt, wenn nichts anders; `faechertAuf(wahl)` = auffaechern && linien in {eckig, rund}.

- [ ] Test: `anordnungsWahl({anordnung:{linien:'rund',knick:40,radius:6}})` → rund/40/6; `knick:5`, `knick:'x'`, `radius:99` → Standards; Rundreise über serialize/parse behält `schwung`, `knick`.
- [ ] Test: `setzeLinienWahl(p,{linien:'rund',knick:30})` setzt beides; erneuter Aufruf → dasselbe Objekt.
- [ ] Implementieren, Tests laufen lassen (`node --test test/anordnung.test.js`), Commit.

### Task 2: Knickabstand in der Linienführung

**Files:** Modify `src/core/linienfuehrung.js`, `src/core/geometry.js`; Test `test/linienfuehrung.test.js`, `test/geometry.test.js`

**Produces:** `umgehePunkte(a, b, hindernisse, versatz = 0, knick = ABSTAND)`, `einfachePunkte(a, b, versatz = 0, knick = STUMMEL)`, `geradePunkte(a, b, versatz = 0, stummel = STUMMEL)`.

- Anschlusspunkt (`punkt`) liegt `knick` vor dem Rand. Länge je Anschluss = min(knick, Abstand bis zur ersten fremden Hülle in Austrittsrichtung, deren Querbereich den Strahl echt enthält), mindestens ABSTAND. Fremd = Hülle enthält den Randpunkt nicht.
- [ ] Test: zwei Geräte nebeneinander, 200 px Lücke, `knick 40` → erstes Stück vom Rand gerade 40 px lang, letztes ebenso (bei Knick-Weg, d. h. Geräte in der Höhe versetzt).
- [ ] Test: drittes Gerät 20 px rechts neben der Quelle, knick 60 → Weg gefunden (kein Fallback durch das Gerät), erstes Stück ≤ Abstand bis Hülle und ≥ 12.
- [ ] Test: `geradePunkte` mit Andock und `stummel 30` → zweiter Punkt 30 px neben dem Andockpunkt.
- [ ] Implementieren, Tests, Commit.

### Task 3: Linienformen (SVG-Pfad)

**Files:** Create `src/core/linienform.js`; Test `test/linienform.test.js`

**Produces:**
- `rundPfad(punkte, radius) → string`: `M` Start, je innerer Ecke `L` bis r' vor der Ecke und `Q` (Ecke als Kontrollpunkt) bis r' danach, `r' = min(radius, halbe Länge beider Nachbarstücke)`; `L` zum Ende. Zahlen auf 2 Stellen.
- `schwungVerlauf(a, b, versatz = 0, knick = 24) → { punkte, pfad, lx, ly }`: Endpunkte = Andockpunkt (Richtung aus `andock.richtung`) oder Seitenmitte (+versatz quer) der Seite zur Gegenseite (waagerecht, wenn die waagerechte Lücke ≥ die senkrechte, sonst oben/unten). Kubische Bézier `C`, Tangentenlänge `max(knick, halbe Entfernung entlang der Austrittsachse)`. `punkte` = 24 Stützpunkte der Kurve (für Beschriftung, Treffer, Griff); `lx, ly` = Kurvenpunkt bei t = 0,5.
- [ ] Test `rundPfad`: L-Form `[[0,0],[100,0],[100,100]]`, r 10 → `'M0,0 L90,0 Q100,0 100,10 L100,100'`; r 80 → Bogen bei 50 begrenzt; zwei Punkte → nur `M…L…`.
- [ ] Test `schwungVerlauf`: Quelle links, Ziel rechts → Pfad beginnt am rechten Rand der Quelle, endet am linken Rand des Ziels; erster Kontrollpunkt rechts vom Start; Ziel links hinter Quelle → alle Zahlen endlich, letzter Kontrollpunkt links vom Endpunkt (Tangente zeigt ins Ziel).
- [ ] Implementieren, Tests, Commit.

### Task 4: Blatt zeichnet Wahl, Vorschau

**Files:** Modify `src/ui/canvas.js`; Test `test/canvas.test.js`

**Consumes:** Task 1–3. **Produces:** Rückgabe von `mountCanvas` zusätzlich `vorschau(fn | null)`: `fn(project) → project` wird beim Zeichnen statt des Store-Projekts genutzt; neu zeichnen.

- `eckig`-Weg für `eckig` und `rund` (mit `knick`); `gerade` → `geradePunkte(…, knick)`; `schwung` → `schwungVerlauf(…, knick)`; beim Ziehen `einfachePunkte(…, knick)` (schwung: schwungVerlauf).
- Auffächern über `faechertAuf(wahl)`; danach bei `rund` `pfad = rundPfad(punkte, radius)`.
- Mit `pfad`: `<path class="treffer|strich" d>` statt `<polyline>`; Wegecache-Schlüssel enthält `knick`.
- [ ] UI-Test: Anlage mit 2 versetzten Geräten + Verbindung, `linien:'rund'` → `.kante path.strich` mit `Q` im `d`; `schwung` → `C` im `d`; `eckig` → weiterhin `polyline` mit `points`.
- [ ] UI-Test: `blatt.vorschau` über den Dialog folgt in Task 5; hier: Projekt mit knick 60 → erstes Stück der polyline 60 lang.
- [ ] Implementieren, Tests, Commit.

### Task 5: Menü und Dialoge

**Files:** Modify `src/main.js`, `src/ui/dialogs.js`, `src/ui/texte.js`; Tests `test/anordnung.test.js`, `test/dateien.test.js`

**Produces:** `bearbeiteLinien(store, blatt)`, `bearbeiteGruppen(store, danach)` (ersetzt `bearbeiteReihenfolge`), `oeffne(titel, inhalt, beiOk, extraKnoepfe = '', beimSchliessen)` – `beimSchliessen()` läuft bei jedem Schließen (OK, Abbrechen, Esc).

- Menü: 5 Anordnungen, `-`, 3 Gruppierungen (aktiv-Haken), `gruppen` („Gruppen einstellen …“), `-`, `linien` („Verbindungslinien …“), `darstellung` („Darstellung (Rahmen, Bemerkungen) …“), `einpassen` = 11 Knöpfe.
- Gruppen-Dialog: ohne Gruppen statt Liste ein Hinweis; Abstände; Haken `rahmen`. OK → ein Schritt (`waehleAnordnung` mit Reihenfolge/Abständen + `setzeGruppenRahmen`), danach einpassen.
- Linien-Dialog: `select[name=linien]`, `input[name=knick|radius]` (number, Grenzen aus `LINIEN_WERTE`), Haken `auffaechern`, `seitlich`, `select[name=linie]` (Stärke). `radius` disabled außer bei rund, `auffaechern` disabled bei gerade/schwung. Jede Eingabe → `blatt.vorschau(p => setzeDarstellung(setzeLinienWahl(p, …), {linie}))` (ungültige Zahl: Vorschau ignoriert sie); OK prüft Zahlen (Fehler `abstandFehler`), wendet in einem `store.apply` an; Schließen → `vorschau(null)`.
- Darstellung-Dialog ohne Linienstärke. Texte `linienEckig`, `auffaechernNurEckig`, `ersteGruppenWaehlen`-Meldung im Menü entfallen.
- [ ] Tests anpassen: Menüzählung 11; Linienumschaltung, Auffächern, seitlich, Rahmen über Dialoge; Darstellungstest setzt Linienstärke im Linien-Dialog.
- [ ] Neuer Test: Linien-Dialog `linien=rund` wählen → Blatt hat sofort `path`; Abbrechen → wieder `polyline`, `canUndo` unverändert; erneut, OK → `path`, Strg+Z → `polyline`.
- [ ] Neuer Test: Gruppen-Dialog ohne Gruppen zeigt Hinweis und Rahmen-Haken.
- [ ] Implementieren, Tests, Commit.

### Task 6: Abschluss

**Files:** `README.md`, `docs/test-checkliste.md`, `package.json` (0.10.0)

- [ ] README/Checkliste: Menü, Dialoge, Linienarten, Knickabstand.
- [ ] `npm test` vollständig (Timeout 600000) → alle grün; `npm run build`.
- [ ] Chromium (Scratchpad-Playwright): Screenshot je Linienart, Dialog-Vorschau, PNG-Export.
- [ ] Commit (Version 0.10.0). Push/Merge/Release erst nach Freigabe.
