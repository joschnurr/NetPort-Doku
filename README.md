# <img src="src/icon.svg" width="40" height="40" alt="" align="top"> NetPort Doku

Werkzeug, um Netzwerkverbindungen einer Anlage (Server, SPS, Bedienpanel, Fernwartungsbox …)
grafisch und als Tabelle zu erfassen und daraus Übersichtsbild, Regel-Freigabeliste (für die Firewall) und
Dokumentation zu erzeugen. Ergebnis ist **eine einzige HTML-Datei**, die per Doppelklick offline
im Browser läuft – ohne Installation und ohne Internet.

![Blatt mit Geräten, Zonen und Verbindungen, darunter die Tabelle](docs/bilder/uebersicht-de.png)

## Bedienung

`netport-doku.html` per Doppelklick in Chrome oder Edge öffnen – fertig. Die ausführliche Anleitung steht im
**[Handbuch](docs/handbuch.md)**; dasselbe Handbuch ist in die App eingebaut (Knopf **?** oben rechts oder **F1**).
Oberfläche und Handbuch gibt es auch auf Englisch / The app and the **[manual](docs/manual.md)** are also available in English (button **DE/EN**).

Kurz: Gerätetypen links anklicken oder aufs Blatt ziehen, vom Kreis rechts am Gerät auf ein anderes ziehen und
Ports ankreuzen, mit **Anordnen** aufräumen, mit **Speichern** als `*.netport.json` sichern, mit **Export** Excel,
CSV, PNG oder PDF erzeugen. Die Datei schickt nichts ins Netz; alles bleibt auf dem Rechner.

Änderungen je Version: [CHANGELOG.md](CHANGELOG.md). Manuelle Prüfliste für neue Versionen: `docs/test-checkliste.md`.

## Entwickeln

```bash
npm install      # einmalig: dagre (Anordnen, wird mit eingebaut), esbuild, jsdom (nur für Tests)
npm test         # Tests (node --test)
npm run build    # erzeugt dist/netport-doku.html
```

Anlagen-Dateien (`*.netport.json`, ältere `*.netzplan.json`) gehören nie ins Repo – sie enthalten Kundendaten.

## Lizenz

MIT – siehe [LICENSE](LICENSE).
