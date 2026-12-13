# Bibliothek, Darstellung, Export-Menü, neue Symbole – Design

Stand 13.12.2026, Grundlage: NetPort Doku 0.6.0.

## Absicht

Vier Erweiterungen aus einem Wunsch des Anwenders:

1. **Eigene Objekte und Bilder weitergeben** – an Kollegen und auf einen anderen eigenen Rechner,
   als *eine* Datei. Beim Empfänger darf dabei nichts von seinem eigenen Bestand verloren gehen.
2. **Strichstärken wählbar** – Rahmen der Geräte-Kästen und Verbindungslinien.
3. **Menü „Ausgabe“ besser benennen.**
4. **Mehr Symbole** – Industrieroboter, NAS, Backup u. a.

## Ziele / Nicht-Ziele / Anti-Ziele

- Ziel: Eine Bibliotheksdatei enthält Gerätetypen **und** eigene Bilder; Hinzuladen führt zusammen.
- Ziel: Einmal hochgeladene Bilder sind in jeder Symbolauswahl wiederverwendbar.
- Ziel: Strichstärken gelten gleich auf Blatt, PNG und Druck und reisen mit der Anlage-Datei.
- Nicht-Ziel: Strichstärke je einzelnem Gerät oder je Verbindung (nur je Anlage).
- Nicht-Ziel: Synchronisation über Netz/Cloud – die Datei bleibt offline, nichts geht ins Netz.
- Anti-Ziel: Bestehende Pool-Dateien und PortCheck-`AutoRules.json` laden nicht mehr.
- Anti-Ziel: Die Bibliothek geht still verloren (z. B. weil der Browserspeicher voll ist).

## Ansätze (Bibliothek)

- **A – Pool wird „Bibliothek“, eine Datei für Typen + Bilder, mit Hinzuladen (gewählt).**
  Eine Datei zum Weitergeben, Zusammenführen schützt den Bestand des Empfängers, alte Formate bleiben lesbar.
- B – Getrennte Symbol-Bibliothek neben dem Pool: zwei Dateien, Empfänger braucht beide – verworfen.
- C – Nur „Pool speichern“ um Gerätebilder ergänzen: keine Wiederverwendung in der Symbolauswahl,
  Laden überschreibt weiter – verworfen, weil gerade das Weitergeben ein Zusammenführen braucht.

## 1. Bibliothek

**Datenmodell.** Der bisherige Pool `{ formatVersion, typen }` bekommt ein Feld
`bilder: [{ name, bild }]` (`bild` = data:-URL wie heute im Symbol, `name` frei, eindeutig).
`parsePool` akzeptiert weiterhin Dateien ohne `bilder` (alte Pools) und AutoRules-Arrays.
Bilder, die ein Typ als Symbol nutzt, stehen beim Speichern automatisch auch in `bilder`
(dedupliziert nach Inhalt), damit jede Bibliotheksdatei vollständig ist.

**Menü „Bibliothek“** (ersetzt „Pool“; die linke Leiste heißt weiter Gerätepool):
- *Bibliothek speichern …* – Datei `Bibliothek.netport-bibliothek.json`.
- *Bibliothek hinzuladen …* – führt zusammen: neue Typen/Bilder kommen dazu; bei gleichem Typnamen
  mit **anderem** Inhalt wird der hinzugeladene als „Name (2)“ angelegt; identische werden übersprungen;
  Bilder werden über ihren Inhalt erkannt. Danach Meldung „x Typen, y Bilder hinzugefügt, z übersprungen“.
- *Bibliothek ersetzen …* – heutiges „Pool laden“ (mit Rückfrage).
- *Bilder aus dieser Anlage übernehmen* – alle eigenen Bilder der geöffneten Anlage in die Bibliothek.
- *Standard-Gerätetypen wiederherstellen* – setzt wie heute die Typen auf den Standard zurück (mit
  Rückfrage); die eigenen **Bilder bleiben erhalten** (Anti-Ziel: nichts still verlieren).
  *Entscheidung beim Schreiben, vom Anwender zu prüfen.*

„Bibliothek speichern“ enthält wie das heutige „Pool speichern“ **alle** Typen (auch die
Standard-Typen) – so ist die Datei für sich vollständig. Eine AutoRules-Datei lässt sich auch
hinzuladen (Typen ohne Bilder). Erkennt das Speichern einen vollen Browserspeicher, meldet
`store.setPool` das an den Aufrufer (heute wird der Fehler verschluckt).

**Symbolauswahl.** Zeigt nach den eingebauten Symbolen alle Bibliotheksbilder. Ein neu
hochgeladenes Bild wird sofort in die Bibliothek aufgenommen (Name = Dateiname ohne Endung).
Bilder lassen sich in einem kleinen Dialog *Bibliothek → Bilder verwalten …* umbenennen und löschen;
ein gelöschtes Bild bleibt an Geräten, die es schon nutzen, erhalten (es steht ja im Gerät).

**Browserspeicher.** Die Bibliothek bleibt wie der Pool im localStorage. Schlägt das Speichern
fehl (voll), erscheint eine Meldung „Bibliothek zu groß für den Browserspeicher – bitte als Datei
speichern“; der Stand im laufenden Fenster bleibt erhalten.

## 2. Darstellung (Strichstärken)

Neuer Menüpunkt **Anordnen → Darstellung …** mit zwei Auswahlen je *dünn / normal / kräftig*:

| | dünn | normal (heute) | kräftig |
|---|---|---|---|
| Geräterahmen | 0,8 | 1,2 | 2,2 |
| Verbindungslinien | 1,0 | 1,6 | 2,6 |

Gespeichert in der Anlage als `project.darstellung = { rahmen, linie }` (Werte `'duenn'|'normal'|'kraeftig'`),
fehlend = normal; Rückgängig-fähig (über `store.apply`). Umgesetzt über CSS-Variablen
(`--rahmen-breite`, `--linien-breite`) am Blatt **und** in `BILD_CSS` von PNG/Druck. Die Auswahl-
Hervorhebung bleibt etwas stärker als die gewählte Stufe (Rahmen/Linie + 1,2). Pfeilspitzen
skalieren mit (markerUnits strokeWidth bzw. angepasste Größe).

## 3. Menü „Export“

„Ausgabe“ heißt künftig **„Export“** (Gegenstück zu „Import“). Inhalt unverändert: CSV
Regel-Freigabeliste, CSV Geräteliste, PNG, drei Druckansichten (Druck → „Als PDF speichern“).

## 4. Neue Symbole

Acht neue Strichsymbole im Stil der vorhandenen (24×24, nur Linien, Farbe vom Thema):
**Industrieroboter, NAS, Backup, USV, Drucker, WLAN-Access-Point, Barcode-/RFID-Leser,
Antrieb/Frequenzumrichter.** `rateSymbol` erkennt „nas“ künftig als NAS (statt Server),
„roboter/robot“ als Industrieroboter, „backup/sicherung“ als Backup, „usv/ups“, „drucker/printer“,
„wlan/access point/ap“, „barcode/rfid/scanner“, „umrichter/fu\b/antrieb/drive“.

## Entscheidungen beim Schreiben (vom Anwender zu prüfen)

- Stufenwerte der Strichstärken (Tabelle oben).
- Die fünf zusätzlichen Symbole über Roboter/NAS/Backup hinaus.
- Eigene Bilder bleiben bei „Standard-Gerätetypen wiederherstellen“ erhalten.
- Namenskonflikt beim Hinzuladen → „Name (2)“ statt Rückfrage je Eintrag.

## Was beim Bauen offen bleibt

- Genaue Pfade der Symbole (Stil wie die vorhandenen, im Test nur Vorhandensein/Gültigkeit).
- Platzierung des Dialogs „Bilder verwalten“ (eigener Dialog im vorhandenen Dialog-Muster).
- Dateiendung `.netport-bibliothek.json`; Öffnen akzeptiert weiter jede `.json`.

## Tests

Kern (Node): parsePool mit/ohne `bilder`, AutoRules; Zusammenführen (neu, identisch, Namenskonflikt,
Bild-Dedupe); Darstellung lesen/schreiben inkl. alter Dateien; rateSymbol für neue Begriffe.
UI (jsdom): Menütexte, Hinzuladen-Meldung, Bild aus Upload erscheint in zweiter Symbolauswahl,
Darstellung ändert CSS-Variablen am Blatt und im PNG-SVG, Strg+Z nimmt Darstellung zurück,
Speicherfehler zeigt Meldung. Prüfliste um alle Punkte ergänzen. Version 0.7.0.
