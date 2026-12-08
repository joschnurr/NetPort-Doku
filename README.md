# Netzplan

Werkzeug, um Netzwerkverbindungen einer Anlage (Server, SPS, Bedienpanel, Fernwartungsbox …)
grafisch und als Tabelle zu erfassen und daraus Übersichtsbild, Firewall-Freigabeliste und
Dokumentation zu erzeugen. Ergebnis ist **eine einzige HTML-Datei**, die per Doppelklick offline
im Browser läuft – ohne Installation und ohne Internet.

## Entwickeln

```bash
npm install      # einmalig: esbuild
npm test         # Tests (node --test)
npm run build    # erzeugt dist/netzplan.html
```

Anlagen-Dateien (`*.netzplan.json`) gehören nie ins Repo – sie enthalten Kundendaten.
