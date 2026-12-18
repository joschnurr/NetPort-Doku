# Geräte kopieren, einfügen, duplizieren

Stand 2026-12-18, vom Nutzer freigegeben.

## Warum
Zweiter Roboter mit denselben Verbindungen in derselben Anlage; ganze Zelle in eine andere Anlage, auch aus einem anderen Browserfenster.

## Ansätze
- **Zwischenablage (gewählt):** copy/paste-Ereignisse, geht zwischen Tabs, Fenstern und Browsern, auch über http; Daten verlassen den Rechner nicht.
- Browser-Speicher: nur im selben Browser. Teil-Export als Datei: zu umständlich.

## Entscheidungen
- Mehrfachauswahl: Strg+Klick (Blatt, Liste), Umschalt+Ziehen (Rahmen), Strg+A; gemeinsam verschieben und löschen.
- Strg+C/Strg+V, Strg+D bzw. ⧉ = Duplizieren (Kopieren + Einfügen in einem Schritt); ein Strg+Z.
- Verbindungen untereinander immer; zu Geräten außerhalb: dasselbe Gerät (gleiche ID) bzw. gleicher Name, sonst weg mit Hinweis.
- Vergebener Name → nummeriert; vergebene IP → leer. Symbole und Farben der Verwendungen kommen mit.
- Ablage: eigenes Format, HTML-Tabelle mit den Daten im Attribut (andere Browser, Excel), lesbarer Text.
- In Eingabefeldern, bei markiertem Text und in Dialogen bleibt normales Kopieren/Einfügen.
