# Verbindungslinien: Knickabstand, abgerundete und geschwungene Linien, aufgeräumtes Menü (v0.10.0)

## Wozu

Die Linien knicken heute sehr nah am Gerät ab (12 px rechtwinklig, 14 px Stummel bei geraden
Linien mit festem Anschluss) – das wirkt gedrängt. Der Abstand soll größer und einstellbar sein.
Dazu zwei weichere Linienarten. Das Menü „Anordnen“ (17 Einträge, Linieneinstellungen an drei
Stellen verteilt) soll kurz und übersichtlich werden.

## Ziele

- **Knickabstand** einstellbar je Anlage: wie weit die Linie gerade aus dem Gerät herausläuft,
  bevor sie das erste Mal abbiegt – ankommend und abgehend gleich.
- **Vier Linienarten:** gerade, rechtwinklig, abgerundet, geschwungen.
  - *Abgerundet:* Weg wie „rechtwinklig“ (weicht Geräten aus, Auffächern wirkt), jede Ecke ein
    Kreisbogen mit einstellbarem Radius.
  - *Geschwungen:* weiche S-Kurve (kubische Bézier) direkt von Anschluss zu Anschluss; die
    Tangenten zeigen senkrecht aus der Geräteseite, ihre Länge folgt dem Knickabstand
    (mindestens) bzw. dem halben Abstand der Endpunkte. Weicht nicht aus, kein Auffächern.
- **Menü „Anordnen“ kurz:**
  ```
  Anordnung: Datenfluss → · Datenfluss ↓ · Spalten · Raster · Kreis
  ──
  ✓ Ohne Gruppen · Gruppen nach Zone · Gruppen nach Verwendung · Gruppen einstellen …
  ──
  Verbindungslinien … · Darstellung … · Ansicht einpassen
  ```
- **Dialog „Gruppen einstellen“** = bisheriger Reihenfolge-Dialog + Haken „Rahmen um Gruppen“.
  Ohne gewählte Gruppen: Reihenfolge-Liste entfällt mit Hinweis, Abstände und Rahmen bleiben
  einstellbar (statt der heutigen Meldung „erst Gruppen wählen“).
- **Dialog „Verbindungslinien“:** Linienart (Auswahl), Knickabstand (px), Eckenradius (px, nur bei
  „abgerundet“ aktiv), Haken Auffächern (nur bei rechtwinklig/abgerundet aktiv), Haken „Pfeile
  links ein, rechts aus“, Linienstärke (dünn/normal/kräftig – zieht aus „Darstellung“ hierher).
  - Das Blatt zeigt Änderungen sofort, solange der Dialog offen ist (Vorschau).
  - OK = ein Rückgängig-Schritt; Abbrechen/Esc = alles wie vorher.
- **Dialog „Darstellung“** behält Geräterahmen-Stärke und Bemerkung.
- Alles gilt auch für PNG-Export und Druck (die nutzen das Blatt-SVG).

## Nicht-Ziele

- Kein Knickabstand je einzelner Verbindung, keine von Hand ziehbaren Knickpunkte.
- Geschwungene Linien weichen nicht aus.
- Keine Änderung am Dateiformat außer den neuen Feldern unten.

## Daten

In `project.anordnung` (wie die übrigen Linienschalter):
- `linien`: `'gerade' | 'eckig' | 'rund' | 'schwung'` (Unbekanntes → `'gerade'`, wie heute).
- `knick`: Ganzzahl px, Standard **24**, Bereich 12–80 (unter 12 läge der Knick im Ausweichrand des eigenen Geräts).
- `radius`: Ganzzahl px, Standard **10**, Bereich 2–40.

Fehlen sie, gelten die Standards. Ältere Versionen lesen `rund`/`schwung` als gerade – sie
verlieren nichts, zeigen nur gerade Linien.

Die Linienstärke bleibt in `project.darstellung.linie`; der Dialog schreibt beide Stellen in
einem Schritt.

**Standard 24 statt 12:** Bestehende Anlagen sehen nach dem Update luftiger aus. Das ist gewollt;
wer es eng mag, stellt 12 ein.

## Wie (Kern)

- `linienfuehrung.js`: Der Ausweichabstand um Hindernisse bleibt 12 px (sonst finden Linien
  zwischen eng stehenden Geräten keinen Weg mehr). Nur der Startpunkt vor dem Anschluss
  (`punkt`) rückt auf den Knickabstand. Liegt dieser Punkt in einem anderen Hindernis oder
  außerhalb, wird er schrittweise bis auf 12 px gekürzt – die Linie knickt dann wie heute früher.
- `geometry.js`: `STUMMEL` (gerade Linien mit Andockpunkt) und der einfache rechtwinklige Weg
  beim Ziehen nehmen den Knickabstand als Parameter.
- Neues reines Modul für das Zeichnen: Punkte → SVG-Pfad (`d`): Polylinie, abgerundet (Bögen,
  Radius höchstens die halbe Länge der beiden anliegenden Stücke) oder Bézier. Das Blatt zeichnet
  `<path>` statt `<polyline>` (Treffer-Linie und Strich). Pfeilspitze bleibt `marker-end`.
- Beschriftung bei „geschwungen“: auf der Kurvenmitte (t = 0,5); Platzierung wie heute.
- Auffächern: bei `eckig` und `rund`.

## Ansätze (gewählt)

- Kurven: **beide** – abgerundete Ecken (behält Ausweichen) und freier Schwung (organisch).
- Menü: **kurzes Menü mit Dialogen** statt eines langen Menüs mit Überschriften – alle
  Linieneinstellungen an einer Stelle, Hinweismeldungen („Auffächern nur bei rechtwinklig“)
  entfallen, weil der Dialog es direkt zeigt.

## Dem Umsetzer überlassen

- Wie die Vorschau technisch läuft (z. B. vorläufiges Projekt im Blatt statt im Store).
- Feinheiten der Bézier-Tangenten und der Bogen-Begrenzung.
- Tests: Kernfunktionen (Wahl/Grenzen, Knickpunkt-Abstand, Pfad-Erzeugung) und UI (Menü,
  beide Dialoge, Vorschau/Abbrechen, Undo in einem Schritt).
