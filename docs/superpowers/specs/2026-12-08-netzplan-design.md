# Netzplan – Verbindungen grafisch und als Tabelle dokumentieren

Stand: 08.12.2026 · Arbeitstitel „Netzplan“ · Konzept vom User freigegeben (08.12.2026), noch nicht gebaut

## Wozu

Johannes richtet im Beruf Anlagen ein: Server, SPSen, Bedienpanels (ProControl, EasyControl …),
die Fernwartungsbox Genubox und anderes. Für jede Anlage muss er festhalten, **wer mit wem über
welchen Port spricht**. Typische Beispiele:

- Server → SPS, Port 2001/TCP, Produktionsverbindung
- Genubox → SPS, Port 102/TCP, Fernwartung (S7)
- Genubox → SPS, Port 443/TCP, Webserver der SPS

Daraus braucht er drei Dinge:

1. **Übersicht** – ein Bild der Anlage mit allen Geräten und Verbindungen.
2. **Firewall-Freigabe** – eine Liste für die IT des Kunden: Quelle, Ziel, Port, Protokoll, Zweck.
3. **Dokumentation** – beides zum Ablegen, Ausdrucken und Weitergeben.

Heute gibt es dafür kein Werkzeug. Das bestehende **PortCheck** prüft Ports live, hält aber nicht
fest, welche Verbindungen es geben *soll*.

## Ziele

- Geräte und Verbindungen **grafisch** anlegen: Gerät aufs Blatt ziehen, Pfeil von Gerät zu Gerät
  ziehen, Port wählen.
- Dieselben Daten **als Tabelle** sehen und bearbeiten. Grafik und Tabelle sind zwei Ansichten auf
  denselben Datenbestand; eine Änderung in einer erscheint sofort in der anderen.
- **Gerätepool mit Vorlagen**: Gerätetypen mit vorbelegten Eingangsports, z. B.
  ProControl = 5900/TCP (VNC) + 102/TCP (S7), Server = 3389/TCP (RDP). Beim Ziehen einer
  Verbindung auf ein Gerät werden dessen Eingangsports zur Auswahl angeboten; ein freier Port
  (z. B. 2001) ist trotzdem möglich.
- Ausgaben: Grafik als **PNG** und druckbar/**PDF** (über den Druckdialog des Browsers),
  Freigabeliste als **CSV** (öffnet in Excel) und als druckbare Tabelle.
- Läuft **offline**, ohne Installation und ohne Admin-Rechte am Firmen-Laptop.
- Datenformat so, dass später eine **Brücke zu PortCheck** möglich ist (siehe unten).

## Nicht-Ziele (diese Version)

- Keine Live-Aufzeichnung tatsächlicher Verbindungen, kein Netzwerk-Scan, kein Port-Test – das
  macht PortCheck.
- Kein gleichzeitiges Arbeiten mehrerer Personen, kein Server, kein Benutzerkonto.
- Keine automatische Erzeugung von Firewall-Regeln für bestimmte Hersteller.
- Die PortCheck-Brücke selbst wird **noch nicht** gebaut, nur vorbereitet (Datenformat, Import der
  AutoRules).

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch läuft)

- Das Werkzeug braucht Internet, eine Installation oder Admin-Rechte → beim Kunden unbrauchbar.
- Kundendaten (IP-Adressen, Anlagennamen) verlassen den Rechner: kein Laden aus dem Netz, keine
  Telemetrie, keine eingebetteten Kundendaten in der Programmdatei.
- Grafik und Tabelle laufen auseinander (zwei Datenbestände).
- Das Ergebnis ist für die Kunden-IT nicht ohne Erklärung lesbar.

## Rahmenbedingungen

- Zielrechner: Windows-Firmen-Laptop, aktueller Edge oder Chrome. Firefox soll funktionieren, ist
  aber nicht Pflicht.
- Muss über `file://` laufen (Doppelklick auf die HTML-Datei) – keine Funktion darf einen Webserver
  voraussetzen.
- Oberflächensprache Deutsch. (PortCheck ist dreisprachig; Mehrsprachigkeit ist hier vorerst
  nicht gefordert, Texte aber zentral halten, damit sie nachrüstbar ist.)

## Ansätze (betrachtet und entschieden)

| Ansatz | Vorteile | Nachteile |
|---|---|---|
| **A) Eine HTML-Datei, offline im Browser** – *gewählt* | Doppelklick, keine Installation, kein Internet; Anlagen als Dateien zum Ablegen/Mailen | gemeinsames Arbeiten nur durch Weiterreichen der Datei |
| B) Erweiterung von PortCheck (PowerShell/WinForms) | ein Werkzeug, Live-Prüfung direkt möglich | Zeicheneditor mit Ziehen/Pfeilen in WinForms mühsam, PortCheck wächst stark |
| C) Web-App auf einem Server mit Datenbank | gemeinsamer Stand, zentraler Pool | braucht Netz zum Server, Kundendaten lägen auf einem Server |

Entscheidung des Users (08.12.2026): **A**, mit der Absicht, später eine Brücke zu PortCheck zu bauen,
um Daten teilweise weiterzuverwenden.

## Was der User entschieden hat

- Grafische Darstellung **und** grafische Eingabe, zusätzlich zur Tabelle.
- Gerätepool mit vorbelegten Eingangsports (Beispiele oben).
- Zwecke: Übersichten, Firewall-Freigaben, Dokumentation.
- Bauweise A (einzelne HTML-Datei, offline).
- Spätere Brücke zu PortCheck.

## Fachliches Modell

**Gerätetyp (Pool-Eintrag)** – Vorlage: Name (z. B. „ProControl“), Liste der Eingangsports, je Port:
Nummer, Protokoll (TCP/UDP, Standard TCP), Bezeichnung (z. B. „VNC“, „S7“), optional Farbe/Symbol.

**Gerät (in einer Anlage)** – Instanz eines Gerätetyps oder frei: Name (z. B. „SPS Säge 1“),
Gerätetyp, IP-Adresse (optional; darf auch ein Netz oder Bereich sein, z. B. `10.0.0.0/24`, damit
„Büronetz → Server RDP“ als eine Freigabe erfasst werden kann – *Festlegung von Claude*), Netz/Zone (optional, Freitext, z. B. „Produktion“, „Büro“),
Bemerkung, Position auf dem Blatt. Der Standard-Pool enthält zusätzlich einen Typ „Extern/Internet“
ohne Eingangsports, für Ziele außerhalb der Anlage (z. B. Genubox → Fernwartungsportal 443) –
*Festlegung von Claude*. Die Eingangsports werden beim Anlegen aus dem Typ übernommen
und können je Gerät ergänzt oder entfernt werden.

**Verbindung** – Quelle (Gerät), Ziel (Gerät), Port, Protokoll, Zweck (Freitext, z. B.
„Produktion“, „Fernwartung“), Bemerkung. Richtung = vom Verbindungsaufbauer zum Ziel (so, wie die
Firewall die Freigabe braucht). Mehrere Verbindungen zwischen denselben zwei Geräten sind möglich
(z. B. 102 und 443 von der Genubox zur SPS); in der Grafik dürfen sie zu einem Pfeil mit mehreren
Port-Beschriftungen zusammengefasst werden.

**Anlage (Projekt)** – Name, Kunde/Standort (Freitext), Bearbeiter, Datum, Geräte, Verbindungen.

## Dateien

- **Anlage**: eine JSON-Datei je Anlage (`<Name>.netzplan.json`). Öffnen/Speichern über
  Datei-Dialoge des Browsers. Das Format bekommt ein Feld `formatVersion`, damit spätere Versionen
  alte Dateien lesen können.
- **Gerätepool**: eigene JSON-Datei, unabhängig von den Anlagen, damit Kollegen denselben Pool
  nutzen können. Ein eingebauter Standard-Pool ist in der HTML-Datei enthalten (nur Gerätetypen,
  keine Kundendaten).
- **AutoRules-Import**: Der Pool kann die `AutoRules.json` von PortCheck einlesen
  (Felder `Name`, `Ports`; `Pattern` wird ignoriert oder mitgeführt). Fehlende Angaben werden
  ergänzt: Protokoll TCP, Bezeichnung aus einer kleinen Liste bekannter Ports
  (22 SSH, 80 HTTP, 102 S7, 443 HTTPS, 3389 RDP, 5631 pcAnywhere, 5900 VNC, 10010 PNOZ …), sonst leer.
- Arbeitsstand geht beim Schließen des Tabs nicht still verloren: Warnung bei ungespeicherten
  Änderungen; zusätzlich darf der letzte Stand im Browser-Speicher (localStorage) als Notfallkopie
  liegen.

## Ausgaben

1. **Übersichtsbild**: PNG-Export des Blatts; Druckansicht (Bild + Kopfzeile mit Anlage, Kunde,
   Datum, Bearbeiter), die über „Drucken → Als PDF speichern“ ein PDF ergibt.
2. **Firewall-Freigabeliste**: Tabelle mit den Spalten
   Nr. · Quelle (Name) · Quell-IP · Quell-Zone · Ziel (Name) · Ziel-IP · Ziel-Zone · Port ·
   Protokoll · Dienst/Bezeichnung · Zweck · Bemerkung.
   Als CSV (Semikolon-getrennt, UTF-8 mit BOM, damit Excel Umlaute richtig zeigt) und als
   Druckansicht mit derselben Kopfzeile.
3. **Dokumentation**: Druckansicht, die Bild und Freigabeliste zusammen enthält.

## Bedienung (Skizze)

```
┌ Gerätepool ┐┌─────────────── Blatt ───────────────────────┐
│ ProControl ││  [Server]──2001/TCP──▶[SPS Säge]             │
│ Server     ││                 102,443 ▲                     │
│ Genubox    ││  [Genubox]──────────────┘                     │
│ SPS        │└──────────────────────────────────────────────┘
│ …          │┌─────────────── Tabelle ─────────────────────┐
└────────────┘│ Quelle │ Ziel │ Port │ Prot │ Zweck │ …      │
              └──────────────────────────────────────────────┘
```

- Gerät aus dem Pool aufs Blatt ziehen → Gerät angelegt, Name vorgeschlagen, editierbar.
- Von einem Gerät zum anderen ziehen → Auswahl der Eingangsports des Ziels (Mehrfachauswahl), oder
  freier Port.
- Klick auf Gerät/Verbindung → Eigenschaften bearbeiten; Entfernen-Taste löscht (mit Rückgängig).
- Tabelle: Zeilen hinzufügen, bearbeiten, löschen; Quelle/Ziel als Auswahl aus den Geräten;
  sortieren nach Spalten.
- Rückgängig/Wiederholen für alle Änderungen.

## Vorbereitung der PortCheck-Brücke (nicht in dieser Version umgesetzt)

Das Datenmodell muss erlauben, später für ein gewähltes **Quellgerät** eine Zielliste zu erzeugen:
„alle Ziele, zu denen dieses Gerät Verbindungen hat, mit IP und Ports“. Genau das prüft PortCheck
vom Laptop aus (PortCheck läuft auf dem Rechner, der die Rolle der Quelle hat, z. B. als Genubox-
Ersatz). Dafür reicht es, dass jedes Gerät eine IP haben kann und Ports als Zahlen gespeichert sind.
Das konkrete Austauschformat für PortCheck wird festgelegt, wenn die Brücke gebaut wird.

## Festlegungen von Claude (bitte prüfen)

- Netz/Bereich statt Einzel-IP bei einem Gerät erlaubt (siehe oben).
- Typ „Extern/Internet“ im Standard-Pool.
- Richtung einer Verbindung = vom Verbindungsaufbauer zum Ziel.
- CSV mit Semikolon und UTF-8-BOM (für deutsches Excel).
- PDF über den Druckdialog des Browsers statt eigener PDF-Erzeugung.
- Oberfläche nur Deutsch, Texte zentral gehalten.
- Standard-Pool = die 13 Gerätetypen aus PortCheck-AutoRules plus „Extern/Internet“.

## Dem Bauenden überlassen

- Wahl der Zeichenbibliothek oder Eigenbau (SVG). Bedingung: komplett in die eine HTML-Datei
  eingebettet, keine Nachlade-Requests, Lizenz verträgt die Weitergabe.
- Layout-Details, Farben, Symbole je Gerätetyp.
- Ob Verbindungen zwischen denselben Geräten zu einem Pfeil zusammengefasst werden.
- Aufteilung des Quellcodes (z. B. getrennte Dateien, die beim Bauen zu einer HTML-Datei
  zusammengefügt werden) und Testansatz.

## Offene Punkte

- Ablageort/Repo: `/home/johannes` ist von hier nicht beschreibbar; das Konzept liegt vorerst unter
  `smarthome/docs/superpowers/specs/`. Für den Bau braucht das Projekt einen eigenen persistenten
  Ordner (z. B. eigenes Git-Repo neben PortCheck). **User-Entscheidung 08.12.:** Repo vorerst
  **privat**, später eventuell öffentlich → von Anfang an keine Kundendaten ins Repo (Anlagen-Dateien
  per `.gitignore` ausschließen, Beispiele erfunden).
