# NetPort Doku

Werkzeug, um Netzwerkverbindungen einer Anlage (Server, SPS, Bedienpanel, Fernwartungsbox …)
grafisch und als Tabelle zu erfassen und daraus Übersichtsbild, Regel-Freigabeliste (für die Firewall) und
Dokumentation zu erzeugen. Ergebnis ist **eine einzige HTML-Datei**, die per Doppelklick offline
im Browser läuft – ohne Installation und ohne Internet.

## Bedienung

1. `netport-doku.html` per Doppelklick öffnen (Chrome oder Edge), oben Anlage, Kunde, Bearbeiter, Datum eintragen.
2. Geräte anlegen: Typ in der linken Pool-Leiste anklicken oder aufs Blatt ziehen; ✎ ändert Name, IP, Subnetzmaske (Eingabe /24, 24 oder 255.255.255.0 – angezeigt wird beides, dazu die Netzadresse), Gateway (Warnung, wenn es nicht im Netz liegt), Zone (schon verwendete Zonen werden vorgeschlagen), Symbol, Eingangsports und Ausgangsports (Verbindungen, die das Gerät selbst nach außen aufbaut – sie werden beim Verbinden zusätzlich vorgeschlagen), „Als Gerätetyp speichern“ übernimmt Ports und Symbol in den Pool. In der Liste links: ⧉ dupliziert, × löscht, Doppelklick auf den Namen benennt um. Reiter „Geräte“ unter dem Blatt: alle Geräte als Tabelle zum direkten Bearbeiten. Symbole: 22 eingebaute (u. a. Maschine, Datenbank, Industrieroboter, NAS, Backup, USV, Drucker, WLAN-AP, Barcode-/RFID-Leser, Antrieb) oder ein eigenes Bild (PNG/JPG wird auf 64 px verkleinert, SVG bis 100 KB); eigene Bilder landen in der Bibliothek und stehen danach bei jedem Gerät zur Auswahl.
3. Verbindungen: vom Kreis rechts am Gerät auf das Zielgerät ziehen und Ports ankreuzen – oder unten in der Tabelle eintragen. Schon verwendete Verwendungen werden zur Auswahl angeboten; jede Verwendung bekommt eine Farbe, die sich in der Legende unten links auf dem Blatt ändern lässt.
4. Pfeil, Gerät oder Tabellenzeile anklicken wählt aus, Entf löscht, Doppelklick bearbeitet, Strg+Z/Strg+Y. Hat ein Pfeil mehrere Ports, wählt ein Klick auf die Portnummer genau diese Verbindung. Mit der Maus über einer Portnummer am Pfeil erscheinen Dienst, Richtung, Verwendung und die Bemerkung der Verbindung.
5. **Anordnen** ordnet alle Geräte automatisch: Datenfluss links → rechts oder oben → unten, Spalten je Gruppe, Raster oder Kreis; Strg+Z stellt die vorige Anordnung wieder her. Mit „Gruppen nach Zone“ bzw. „Gruppen nach Verwendung“ stehen zusammengehörige Geräte räumlich beieinander (ein Gerät zählt zu der Verwendung, die die meisten seiner Verbindungen haben); „Reihenfolge der Gruppen …“ legt fest, welche Gruppe zuerst kommt; „Rahmen um Gruppen anzeigen“ zeichnet auf Wunsch einen beschrifteten Rahmen um jede Gruppe (auch in PNG und Druck); im selben Dialog lassen sich Gruppenabstand und Abstand Gerät – Rahmen einstellen. „Rechtwinklige Linien (mit Ecken)“ führt die Pfeile nur waagerecht und senkrecht und weicht dabei anderen Geräten aus. Optional fächert „Pfeile im selben Gang auffächern“ übereinanderliegende Pfeile nebeneinander auf. Gruppierung und Reihenfolge werden in der Anlage-Datei mitgespeichert. „Ansicht einpassen“ zeigt alle Geräte. **Darstellung (Strichstärken)** wählt für Geräterahmen und Verbindungslinien je dünn / normal / kräftig – gilt für die Anlage, auch in PNG und Druck, und wird mit ihr gespeichert.
6. ◐ oben rechts schaltet zwischen Hell, Dunkel und „wie das System“ um (Druck und PNG bleiben hell).
7. Mausrad zoomt, Ziehen auf leerer Fläche verschiebt das Blatt. Mit dem Finger: ziehen wie mit der Maus, zwei Finger zoomen, Doppeltipp bearbeitet.
8. **Speichern** / **Speichern unter …** (Strg+S / Strg+Umschalt+S): In Chrome und Edge öffnet „Speichern unter …“ den Dateidialog des Systems; danach – und nach „Öffnen“ – schreibt „Speichern“ direkt wieder in diese Datei. Ohne diesen Dialog – Firefox, oder Chrome/Edge bei Aufruf über http statt lokal/https – ist Speichern ein Download, „Speichern unter …“ fragt nach dem Dateinamen (den Ort fragt der Browser, wenn in seinen Einstellungen „Vor dem Herunterladen nach dem Speicherort fragen“ an ist). Der gewählte bzw. geöffnete Dateiname gilt danach auch für „Speichern“ und steht oben rechts; darunter die Version mit Commit-Stand. **Öffnen** lädt eine Anlage; ungespeicherter Stand wird beim nächsten Start angeboten.
9. **Import**: Regel-Freigabeliste oder Geräteliste aus CSV einlesen (Excel-Tabellen in Excel mit „Speichern unter → CSV“ speichern; Trennzeichen ; , Tab und Zeichensatz UTF-8/Windows werden erkannt; Spaltennamen wie beim Export, auch Varianten wie „Source“, „Ziel IP“, „Netzmaske“). Geräte werden über den Namen zugeordnet, neue erscheinen unter den vorhandenen; doppelte Verbindungen werden übersprungen, fehlerhafte Zeilen mit Zeilennummer gemeldet; Strg+Z nimmt den ganzen Import zurück. Leere Vorlagen gibt es im selben Menü.
10. **Bibliothek**: eigene Gerätetypen und eigene Bilder in einer Datei (`Bibliothek.netport-bibliothek.json`) – zum Weitergeben an Kollegen oder für den anderen Rechner. „Bibliothek hinzuladen“ führt die Datei mit der eigenen zusammen (Identisches wird übersprungen, ein abweichender Typ gleichen Namens heißt „Name (2)“), „Bibliothek ersetzen“ tauscht sie aus (auch PortCheck-`AutoRules.json`). „Bilder aus dieser Anlage übernehmen“ holt die Bilder einer geöffneten Anlage, „Bilder verwalten“ benennt um und löscht. Die Bibliothek liegt im Browser; wird der Speicher dort zu knapp, erscheint ein Hinweis – dann als Datei sichern.
11. **Export**: Regel-Freigabeliste als CSV (Excel; je Seite Typ, IP, Subnetzmaske, Gateway, Zone), Geräteliste als CSV (alle Geräte mit Ports, auch ohne Verbindung), Grafik als PNG, Druckansichten Übersicht/Regel-Freigabeliste/Dokumentation – PDF über „Als PDF speichern“ im Druckdialog (ohne Kopf-/Fußzeile des Browsers, vorgeschlagener Dateiname = Anlagenname).
12. Die Datei schickt nichts ins Netz; alles bleibt auf dem Rechner.
13. Manuelle Prüfliste für neue Versionen: `docs/test-checkliste.md`.

## Entwickeln

```bash
npm install      # einmalig: dagre (Anordnen, wird mit eingebaut), esbuild, jsdom (nur für Tests)
npm test         # Tests (node --test)
npm run build    # erzeugt dist/netport-doku.html
```

Anlagen-Dateien (`*.netport.json`, ältere `*.netzplan.json`) gehören nie ins Repo – sie enthalten Kundendaten.
