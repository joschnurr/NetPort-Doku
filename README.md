# Netzplan

Werkzeug, um Netzwerkverbindungen einer Anlage (Server, SPS, Bedienpanel, Fernwartungsbox …)
grafisch und als Tabelle zu erfassen und daraus Übersichtsbild, Firewall-Freigabeliste und
Dokumentation zu erzeugen. Ergebnis ist **eine einzige HTML-Datei**, die per Doppelklick offline
im Browser läuft – ohne Installation und ohne Internet.

## Bedienung

1. `netzplan.html` per Doppelklick öffnen (Chrome oder Edge), oben Anlage, Kunde, Bearbeiter, Datum eintragen.
2. Geräte anlegen: Typ in der linken Pool-Leiste anklicken oder aufs Blatt ziehen; ✎ ändert Name, IP, Zone, Symbol, Eingangsports und Ausgangsports (Verbindungen, die das Gerät selbst nach außen aufbaut – sie werden beim Verbinden zusätzlich vorgeschlagen), „Als Gerätetyp speichern“ übernimmt Ports und Symbol in den Pool. In der Liste links: ⧉ dupliziert, × löscht, Doppelklick auf den Namen benennt um. Reiter „Geräte“ unter dem Blatt: alle Geräte als Tabelle zum direkten Bearbeiten. Symbole: 14 eingebaute (u. a. Maschine, Datenbank) oder ein eigenes Bild (PNG/JPG wird auf 64 px verkleinert, SVG bis 100 KB).
3. Verbindungen: vom Kreis rechts am Gerät auf das Zielgerät ziehen und Ports ankreuzen – oder unten in der Tabelle eintragen. Schon verwendete Zwecke werden zur Auswahl angeboten; jeder Zweck bekommt eine Farbe, die sich in der Legende unten links auf dem Blatt ändern lässt.
4. Pfeil, Gerät oder Tabellenzeile anklicken wählt aus, Entf löscht, Doppelklick bearbeitet, Strg+Z/Strg+Y. Hat ein Pfeil mehrere Ports, wählt ein Klick auf die Portnummer genau diese Verbindung.
5. **Anordnen** ordnet alle Geräte automatisch: Datenfluss links → rechts oder oben → unten, nach Zonen, Raster oder Kreis; Strg+Z stellt die vorige Anordnung wieder her. „Ansicht einpassen“ zeigt alle Geräte.
6. ◐ oben rechts schaltet zwischen Hell, Dunkel und „wie das System“ um (Druck und PNG bleiben hell).
7. Mausrad zoomt, Ziehen auf leerer Fläche verschiebt das Blatt. Mit dem Finger: ziehen wie mit der Maus, zwei Finger zoomen, Doppeltipp bearbeitet.
8. **Speichern** lädt `<Anlage>.netzplan.json` herunter, **Öffnen** lädt sie wieder; ungespeicherter Stand wird beim nächsten Start angeboten.
9. **Pool**: eigene Gerätetypen speichern/laden, auch die `AutoRules.json` aus PortCheck.
10. **Ausgabe**: Freigabeliste als CSV (Excel), Grafik als PNG, Druckansichten Übersicht/Freigabeliste/Dokumentation – PDF über „Als PDF speichern“ im Druckdialog.
11. Die Datei schickt nichts ins Netz; alles bleibt auf dem Rechner.
12. Manuelle Prüfliste für neue Versionen: `docs/test-checkliste.md`.

## Entwickeln

```bash
npm install      # einmalig: dagre (Anordnen, wird mit eingebaut), esbuild, jsdom (nur für Tests)
npm test         # Tests (node --test)
npm run build    # erzeugt dist/netzplan.html
```

Anlagen-Dateien (`*.netzplan.json`) gehören nie ins Repo – sie enthalten Kundendaten.
