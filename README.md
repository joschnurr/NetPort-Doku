# Netzplan

Werkzeug, um Netzwerkverbindungen einer Anlage (Server, SPS, Bedienpanel, Fernwartungsbox …)
grafisch und als Tabelle zu erfassen und daraus Übersichtsbild, Firewall-Freigabeliste und
Dokumentation zu erzeugen. Ergebnis ist **eine einzige HTML-Datei**, die per Doppelklick offline
im Browser läuft – ohne Installation und ohne Internet.

## Bedienung

1. `netzplan.html` per Doppelklick öffnen (Chrome oder Edge), oben Anlage, Kunde, Bearbeiter, Datum eintragen.
2. Geräte anlegen: Typ in der linken Pool-Leiste anklicken oder aufs Blatt ziehen; ✎ ändert Name, IP, Zone und Eingangsports.
3. Verbindungen: vom Kreis rechts am Gerät auf das Zielgerät ziehen und Ports ankreuzen – oder unten in der Tabelle eintragen.
4. Pfeil, Gerät oder Tabellenzeile anklicken wählt aus, Entf löscht, Doppelklick bearbeitet, Strg+Z/Strg+Y. Hat ein Pfeil mehrere Ports, wählt ein Klick auf die Portnummer genau diese Verbindung.
5. Mausrad zoomt, Ziehen auf leerer Fläche verschiebt das Blatt. Mit dem Finger: ziehen wie mit der Maus, zwei Finger zoomen, Doppeltipp bearbeitet.
6. **Speichern** lädt `<Anlage>.netzplan.json` herunter, **Öffnen** lädt sie wieder; ungespeicherter Stand wird beim nächsten Start angeboten.
7. **Pool**: eigene Gerätetypen speichern/laden, auch die `AutoRules.json` aus PortCheck.
8. **Ausgabe**: Freigabeliste als CSV (Excel), Grafik als PNG, Druckansichten Übersicht/Freigabeliste/Dokumentation – PDF über „Als PDF speichern“ im Druckdialog.
9. Die Datei schickt nichts ins Netz; alles bleibt auf dem Rechner.
10. Manuelle Prüfliste für neue Versionen: `docs/test-checkliste.md`.

## Entwickeln

```bash
npm install      # einmalig: esbuild, jsdom (nur für Tests)
npm test         # Tests (node --test)
npm run build    # erzeugt dist/netzplan.html
```

Anlagen-Dateien (`*.netzplan.json`) gehören nie ins Repo – sie enthalten Kundendaten.
