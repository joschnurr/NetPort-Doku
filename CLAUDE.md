# NetPort Doku – Hinweise für Claude Code

Werkzeug, um Netzwerkverbindungen einer Anlage grafisch und als Tabelle zu dokumentieren. Ergebnis ist
**eine HTML-Datei**, die per Doppelklick offline läuft. Überblick: `README.md`, Bedienung: `docs/handbuch.md`.

## Befehle

    npm ci
    npm test                              # alle Tests (node --test, jsdom)
    node --test test/netze.test.js        # eine Testdatei
    npm run build                         # → dist/netport-doku.html (nicht eingecheckt)

Node 22 wie in der CI. Ist Node auf dem Rechner nur in einem Container vorhanden, dort ausführen.

## Veröffentlichung

- Branch und Pull Request, nicht direkt auf `main`. Die CI testet und baut bei jedem Push und Pull Request.
- Neue Version: `package.json` und `package-lock.json` anheben, oben in `CHANGELOG.md` einen Abschnitt
  `## x.y.z – TT.MM.JJJJ` ergänzen, nach dem Merge Tag und GitHub-Release `vX.Y.Z` mit `netport-doku.html` als Anhang.
- **Jedes Release geht über `pages.yml` automatisch auf GitHub Pages live.**

## Aufbau

- `src/core/`: Logik ohne Oberfläche (Modell, Datei lesen/schreiben, Anordnung, Linien, Exporte, Prüfung).
- `src/ui/`: Oberfläche (Blatt, Tabellen, Dialoge, Dateien, Druck, Hilfe). `src/main.js` ist der Einstieg.
- `build.mjs`: bündelt Code, Stil, Icon und beide Handbücher in die eine HTML-Datei.
- `test/helfer-ui.js` startet die Oberfläche in jsdom.
- Reines JavaScript (ES-Module) ohne Framework.

## Regeln

- **Keine echten Anlagen im Repo.** `*.netport.json` enthält Kundendaten und ist in `.gitignore`. Beispiele,
  Bilder, Commits und Release-Notizen ohne Firmen-, Kunden- und firmenspezifische Produktnamen.
- **Gespeicherte Dateien müssen lesbar bleiben.** Ändert sich das Format, ältere Stände in `parseProject`
  (`src/core/io.js`) nachziehen und testen. Eine beschädigte Datei darf den aktuellen Stand nie überschreiben.
- **Texte immer deutsch und englisch:** Oberfläche in `src/ui/texte.js` und `texte-en.js`, im Kern über `tr(de, en)`.
- **`docs/handbuch.md` und `docs/manual.md` gemeinsam pflegen**, mit gleichem Aufbau. Sie sind in die App eingebaut,
  der Umsetzer (`src/core/markdown.js`) kann nur einfaches Markdown.
- Felder mit Vorschlägen über `vorschlagAttribute()` (`src/ui/vorschlaege.js`), nie über `list=`.
- Kein Netzzugriff zur Laufzeit, alles steckt in der einen Datei.
- Code, Kommentare, Commits und Doku auf Deutsch.

## Vor dem Abschluss

- Zu geänderter Logik gehört ein Test.
- jsdom zeigt weder Layout noch Druck, PNG oder Bildschirmtastatur. Das in echten Browsern prüfen, auch mit
  Touch (iPad), oder die passenden Punkte aus `docs/test-checkliste.md` nennen. Nicht als geprüft melden.

## Mehr dazu

- `docs/superpowers/specs/`: Entwürfe. Ältere sind teils überholt (z. B. NAT); im Zweifel gilt der Code.
