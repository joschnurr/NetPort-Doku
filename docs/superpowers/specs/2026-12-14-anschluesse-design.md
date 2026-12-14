# Anschlüsse je Gerät (mehrere IPs) und Pfeil-Ziel ziehen – Design

Stand 14.12.2026, Grundlage NetPort Doku 0.7.0, Ziel 0.8.0. Vom Anwender abgestimmt (Variante A,
Verhaltensbeschreibung „passt so“).

## Absicht

Geräte haben in Anlagen oft mehrere Netzwerkanschlüsse in verschiedenen Netzen, z. B. ein IPC mit
X1 = LAN 192.168.241.70, X2 = Roboter-Netz 192.168.125.2, X3 = Profinet 192.168.1.1/24. Über jeden
Anschluss laufen andere Dienste. Doku und Regel-Freigabeliste müssen zeigen, **über welchen Anschluss**
eine Verbindung läuft – mit dessen IP. Dazu: einen bestehenden Pfeil grafisch auf ein neues Ziel ziehen.

## Ziele / Nicht-Ziele / Anti-Ziele

- Ziel: Gerät mit 1…n Anschlüssen (Bezeichnung, IP, Maske, Gateway, Zone, Eingangs-/Ausgangsports).
- Ziel: Verbindung kennt Quell- und Ziel-Anschluss; Freigabeliste nimmt deren IP/Maske/Gateway/Zone.
- Ziel: Pfeile setzen am Streifen des Anschlusses im Gerätekasten an.
- Ziel: Pfeilende auf ein anderes Gerät (oder dessen Anschluss) ziehen ändert das Ziel.
- Nicht-Ziel: VLANs, mehrere IPs auf demselben Anschluss, Routing zwischen Anschlüssen.
- Anti-Ziel: Bestehende Anlagen, Bibliotheken, CSVs oder PortCheck-AutoRules laden nicht mehr.
- Anti-Ziel: Geräte mit nur einem Anschluss werden umständlicher als in 0.7.

## Ansätze

- **A – Anschlüsse als Teil des Geräts (gewählt).** Einzige Variante, bei der die Freigabeliste je
  Verbindung die richtige IP liefert.
- B – Jeder Anschluss ein eigenes Gerät im gemeinsamen Rahmen: zerlegt das Gerät (Duplizieren, Typen,
  Geräteliste je Anschluss) – verworfen.
- C – Weitere IPs nur als Text: Ports nicht zuordenbar, falsche IP in der Freigabeliste – verworfen.

## Datenmodell

- Gerät: `anschluesse: [{ id, name, ip, maske, gateway, zone, ports, ausgangsports }]`, mindestens einer.
  Die bisherigen Gerätefelder `ip, maske, gateway, zone, ports, ausgangsports` bleiben als **Spiegel des
  ersten Anschlusses** erhalten (nur das Modell schreibt sie). *Entscheidung beim Bauen:* so laufen alle
  Leser für Ein-Anschluss-Geräte unverändert, und 0.7 kann 0.8-Dateien noch öffnen (zeigt X1).
- Verbindung: zusätzlich `vonAnschluss`, `nachAnschluss` (IDs). Fehlend/ungültig → erster Anschluss.
- Doppelte Verbindung = gleiche Geräte **und** Anschlüsse, Port, Protokoll.
- Alte Anlage-Dateien: Gerätefelder werden zum Anschluss „X1“; `formatVersion` bleibt (Zusatzfeld wie
  `anordnung`). Gespeichert wird nur noch das neue Format.
- *Entscheidung beim Schreiben:* `addDevice`/`updateDevice` nehmen weiterhin die alten Felder an und
  wenden sie auf den **ersten** Anschluss an – so bleiben CSV-Import, Gerätetabelle und Pool einfach.
- *Entscheidung:* Wird ein Anschluss gelöscht, wandern seine Verbindungen auf den ersten verbleibenden
  Anschluss (Hinweis im Dialog).

## Oberfläche

- **Gerätedialog:** Abschnitt „Anschlüsse“, je Anschluss ein Block (Bezeichnung, IP, Maske, Gateway,
  Zone, Eingangs-, Ausgangsports, ×), „+ Anschluss“ legt X2, X3 … an. Netz-/Gateway-Hinweis je Anschluss.
  Bei nur einem Anschluss sieht der Dialog fast aus wie bisher (Bezeichnung X1 vorbelegt).
- **Blatt:** Ein Anschluss → Kasten wie bisher. Mehrere → je Anschluss ein Block „X2 192.168.125.2/24“,
  darunter GW, ⇢ Eingangs-, ↗ Ausgangsports. Pfeile setzen am Streifen ihres Anschlusses an (gerade und
  rechtwinklig): die Linienführung bekommt statt des Geräterechtecks das Anschluss-Rechteck.
  Ein Pfeil je Paar (Quelle+Anschluss → Ziel+Anschluss).
- **Verbinden (Ziehen vom Kreis):** Dialog zeigt bei Geräten mit mehreren Anschlüssen Auswahlen
  „Anschluss Quelle/Ziel“, vorbelegt per Vorschlag: Ziel-Anschluss, der den Port anbietet bzw. im Netz
  eines Quell-Anschlusses liegt; Quell-Anschluss im selben Netz wie das Ziel, sonst der, dessen
  Ausgangsports passen, sonst X1. Die Port-Haken folgen den gewählten Anschlüssen.
  Endet der Zug auf einem bestimmten Anschluss-Streifen, ist dieser vorgewählt.
- **Verbindungsdialog und Tabelle:** Auswahl Quell-/Ziel-Anschluss. *Entscheidung:* Die Tabellenspalten
  „Quell-Anschl.“/„Ziel-Anschl.“ erscheinen nur, wenn ein Gerät mehr als einen Anschluss hat.
- **Gerätetabelle:** *Entscheidung:* eine Zeile je Gerät; bei einem Anschluss editierbar wie bisher,
  bei mehreren zeigen IP-/Netz-/Port-Zellen eine Zusammenfassung („3 Anschlüsse“) und verweisen auf
  den Gerätedialog.
- **Pfeil-Ziel ziehen:** Am ausgewählten Pfeil erscheint an der Spitze ein Griff. Ziehen auf ein anderes
  Gerät setzt `nach` (und `nachAnschluss`: Streifen unter dem Zeiger, sonst Vorschlag) für **alle**
  Verbindungen dieses Pfeils; ein Strg+Z-Schritt. Duplikate beim neuen Ziel werden übersprungen und gemeldet.
  *Entscheidung:* nur das Ziel-Ende (Quelle wie bisher über Dialog/Tabelle).

## Ausgaben und Import

- Regel-Freigabeliste CSV: neue Spalten „Quell-Anschluss“ (nach Quell-Typ) und „Ziel-Anschluss“
  (nach Ziel-Typ); IP/Maske/Gateway/Zone vom jeweiligen Anschluss. Druck: IP-Zelle „X2 192.168.125.2/24“,
  wenn das Gerät mehrere Anschlüsse hat, sonst wie bisher.
- Geräteliste CSV: Spalte „Anschluss“ nach „Typ“, **eine Zeile je Anschluss**.
- CSV-Import: Geräteliste – Zeilen mit gleichem Namen ergeben ein Gerät mit mehreren Anschlüssen
  (ohne Spalte „Anschluss“ → X1). Freigabeliste – Anschluss über die Spalte, sonst über die IP, sonst X1;
  ein genannter, aber fehlender Anschluss wird am Gerät angelegt.
- Dienstname einer Verbindung aus den Ports des Ziel-Anschlusses (und Ausgangsports des Quell-Anschlusses).

## Bibliothek / Gerätetypen

- Typ: `anschluesse: [{ name, ports, ausgangsports }]` (ohne IP); Typen/AutoRules/Bibliotheken mit
  `ports`/`ausgangsports` → ein Anschluss X1. Typ-Dialog nutzt denselben Anschluss-Editor ohne Netzfelder.
  „Als Gerätetyp speichern“ übernimmt alle Anschlüsse mit Ports. Gerät aus Typ → Anschlüsse ohne IP.

## Sonstiges

- Gruppieren „nach Zone“: Zone des ersten Anschlusses. Zonen-Vorschläge aus allen Anschlüssen.
- Duplizieren: Anschlüsse ohne IP (wie bisher ohne IP).
- Version 0.8.0; README, Prüfliste.

## Tests

Kern: Migration alter Dateien, addDevice/updateDevice mit alten Feldern, Anschluss löschen → Verbindungen
umgehängt, Duplikatprüfung mit Anschlüssen, Vorschlagslogik, Freigabe-/Geräte-/Druckzeilen, CSV-Import
(gleiche Namen → Anschlüsse, Anschluss über Spalte/IP/neu), Pool mit Anschlüssen/AutoRules,
gruppiereVerbindungen je Anschlusspaar, Anschluss-Rechteck. UI (jsdom): Gerätedialog + Anschluss, Kasten
zeigt X1/X2, Pfeil setzt im X2-Streifen an, Verbinden-Dialog mit Anschluss-Auswahl, Tabelle-Spalten,
Pfeilende ziehen ändert Ziel (Strg+Z), alte Datei öffnen → X1.
