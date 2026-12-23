# NetPort Doku – Handbuch

NetPort Doku erfasst die Netzwerkverbindungen einer Anlage: welche Geräte es gibt, welche Adressen sie haben und wer mit wem über welchen Port spricht. Daraus entstehen ein Übersichtsbild, eine Regel-Freigabeliste für die Firewall und eine Dokumentation zum Drucken oder als PDF.

Das Programm ist **eine einzige HTML-Datei** (`netport-doku.html`). Sie läuft per Doppelklick im Browser, ohne Installation und ohne Internet. Es werden keine Daten ins Netz geschickt; alles bleibt auf dem eigenen Rechner.

> Empfohlen sind Chrome oder Edge. Firefox funktioniert auch, speichert aber immer als Download (siehe „Speichern und Öffnen“).

## Schnellstart

1. `netport-doku.html` per Doppelklick öffnen.
2. Oben **Anlage**, **Kunde**, **Bearbeiter** und **Datum** eintragen.
3. Links im **Gerätepool** einen Typ anklicken (z. B. „Server“) oder aufs Blatt ziehen. Das Gerät erscheint auf dem Blatt und in der Geräteliste.
4. Gerät doppelt anklicken und IP-Adresse, Subnetzmaske und Zone eintragen.
5. Vom **Kreis rechts am Gerät** auf ein anderes Gerät ziehen, im Dialog die Ports ankreuzen und eine **Verwendung** eintragen (z. B. „Fernwartung“).
6. **Anordnen** → „Datenfluss links → rechts“ ordnet alles übersichtlich an.
7. **Prüfen** zeigt doppelte Adressen und fehlende Angaben.
8. **Speichern** (Strg+S) sichert die Anlage als Datei `*.netport.json`.
9. **Export** erzeugt Excel-Mappe, CSV, PNG oder die Druckansichten.

## Die Oberfläche

- **Kopfzeile:** Felder für Anlage, Kunde, Bearbeiter und Datum; daneben die Knöpfe Neu, Öffnen (mit ▾ für die zuletzt geöffneten Dateien), Speichern, Speichern unter …, Import, Bibliothek, Anordnen, Prüfen und Export, dann ↶/↷ (Rückgängig/Wiederholen), ◐ (Hell/Dunkel), DE/EN (Sprache) und **?** (dieses Handbuch). Ganz rechts stehen der Dateiname der Anlage und die Programmversion.
- **Linke Leiste:** oben der **Gerätepool** (die Gerätetypen), darunter die **Geräte** der Anlage. Mit ⇤ wird die Leiste ausgeblendet, das Blatt bekommt den Platz; ein schmaler Streifen bleibt am Rand und klappt die Leiste beim Darüberfahren wieder auf. 📌 pinnt sie wieder an.
- **Blatt:** die Grafik mit Geräten und Pfeilen. Unten links die Legende der Verwendungen, unten rechts die Zoomleiste.
- **Tabellen unter dem Blatt:** Reiter **Verbindungen** (jede Verbindung eine Zeile), **Geräte** (alle Geräte zum direkten Bearbeiten) und **Netze**.
- **Meldungen** erscheinen kurz unten in der Mitte: blau als Hinweis, rot als Fehler.

### Sprache

Der Knopf **DE/EN** wechselt zwischen Deutsch und Englisch. „Automatisch“ folgt der Sprache des Browsers. Die Umstellung gilt für Oberfläche, Excel, CSV, Druck und dieses Handbuch; die Seite lädt dabei kurz neu, dein Stand bleibt erhalten. Die Anlage-Datei selbst hat keine Sprache: Kollegen können dieselbe Datei auf Deutsch oder Englisch öffnen. Eigene Texte (Namen, Verwendungen, Bemerkungen, Gerätetypen) werden nicht übersetzt.

## Geräte

### Anlegen

- Typ im Gerätepool **anklicken**: Das Gerät wird angelegt und ausgewählt. Ein zweites Gerät desselben Typs heißt automatisch „Server 2“.
- Typ aufs Blatt **ziehen**: Das Gerät landet an der Abwurfstelle.
- Im Reiter **Geräte** unten: Typ wählen und „Gerät hinzufügen“.

Ein neues Gerät übernimmt die Ports und das Symbol seines Typs.

### Bearbeiten

Doppelklick auf das Gerät (Blatt oder Liste) oder ✎ öffnet den **Gerätedialog**:

- **Name** und **Typ**.
- **Hostname:** der Name des Geräts im Netz, z. B. `srv01` oder `srv01.firma.local`. Er steht auf dem Blatt, in den Exporten und in der gedruckten Freigabeliste.
- **IP**, **Subnetzmaske** und **Gateway**. Die Maske darf als `/24`, `24` oder `255.255.255.0` eingegeben werden; darunter stehen die andere Schreibweise und die Netzadresse. Liegt das Gateway nicht im Netz, erscheint eine Warnung.
- **IP per DHCP:** ankreuzen, wenn das Gerät seine Adresse vom DHCP-Server bekommt. Blatt und Listen zeigen dann „DHCP“. Vergibt der Server immer dieselbe Adresse (Reservierung), trag sie zusätzlich ein: „192.168.1.50/24 (DHCP)“. Ohne feste Adresse gehört ein Hostname dazu, damit die Firewall-Regel ein Ziel hat.
- **Zone** (z. B. „Büro-LAN“, „Maschinennetz“). Schon verwendete Zonen werden vorgeschlagen.
- **Symbol:** eines der 22 eingebauten Symbole (u. a. Server, SPS / Steuerung, Bedienpanel, Maschine, Router, Switch, Firewall, Fernwartung / VPN, Kamera, Industrieroboter, NAS, USV, Drucker, WLAN-Access-Point, Barcode-/RFID-Leser, Antrieb / Umrichter) oder ein **eigenes Bild** (PNG/JPG wird auf 64 px verkleinert, SVG bis 100 KB). Eigene Bilder landen in der Bibliothek und stehen danach bei jedem Gerät zur Auswahl.
- **Eingangsports:** Ports, auf die andere Geräte zugreifen (z. B. 3389 RDP, 102 S7). Ohne Bezeichnung trägt das Programm bekannte Dienste selbst ein.
- **Ausgangsports:** Verbindungen, die das Gerät selbst nach außen aufbaut (z. B. 443 zu einem Update-Server). Sie werden beim Verbinden zusätzlich vorgeschlagen.
- **Bemerkung:** freier Text; auf Wunsch auch im Kasten auf dem Blatt (siehe „Darstellung“).
- **Als Gerätetyp speichern** übernimmt Ports und Symbol als Typ in den Gerätepool. Gibt es den Typ schon, wird vorher gefragt.

In der Geräteliste links gilt außerdem: **Doppelklick auf den Namen** benennt direkt um (Enter übernimmt, Esc bricht ab), ⧉ dupliziert, × löscht.

### Mehrere Anschlüsse

Hat ein Gerät mehrere Netzwerkanschlüsse (z. B. X1 = Büro-LAN, X2 = Roboternetz, X3 = Feldbus), legt **+ Anschluss** im Gerätedialog je Anschluss einen eigenen Block an: Bezeichnung, IP, DHCP, Maske, Gateway, Zone sowie Eingangs- und Ausgangsports. Der Hostname gilt für das ganze Gerät.

- Auf dem Blatt zeigt der Kasten je Anschluss eine Zeile, z. B. „X2 192.168.125.2/24“. Pfeile setzen an der Zeile ihres Anschlusses an.
- Wird ein Anschluss entfernt, wandern seine Verbindungen auf einen verbleibenden Anschluss; der Dialog sagt vorher, wohin.
- Auch Gerätetypen können mehrere Anschlüsse haben (mit Ports, ohne IP).

### Gerätetabelle

Der Reiter **Geräte** unter dem Blatt zeigt alle Geräte als Tabelle. Name, Typ, Hostname, IP, DHCP, Zone und Bemerkung lassen sich direkt ändern, mit Tab geht es zum nächsten Feld. Felder mit einem kleinen Pfeil (Typ, Zone, Port, Verwendung) klappen beim Anklicken eine Liste mit allen vorhandenen Werten auf, auch wenn schon etwas im Feld steht. Beim Tippen rücken passende Werte nach oben; mit ↑ ↓ und Enter geht die Wahl ohne Maus. Freier Text bleibt immer möglich; ein neuer Wert steht danach auch in den anderen Feldern zur Auswahl. Ein Klick auf einen Spaltenkopf sortiert. Je Zeile gibt es ✎, ⧉ und ×. Geräte mit mehreren Anschlüssen werden im Gerätedialog bearbeitet.

## Netze

Der Reiter **Netze** unter dem Blatt verwaltet die Netze der Anlage, z. B. Server, Produktion und je Maschine ein lokales Profinet. Netze sind freiwillig: Ohne sie arbeitet das Programm mit den Angaben an jedem Anschluss.

### Netze anlegen und zuordnen

- **+ Netz:** Name und Bereich eintragen (z. B. `10.10.20.0/24`), danach auf Wunsch Gateway, VLAN und Zone.
- **Aus vorhandenen Adressen vorschlagen …** erkennt Netze aus IP, Subnetzmaske und Zone der Geräte. Im Dialog lassen sie sich ankreuzen, umbenennen und als lokal markieren.
- **Zuordnen:** im Gerätedialog je Anschluss das Feld **Netz** wählen, bei Geräten mit einem Anschluss auch in der Gerätetabelle.

Das Netz ist führend: Maske und Zone kommen von dort und sind am Anschluss nur Anzeige. Hat das Netz keine Zone, bleibt sie am Anschluss frei. Das Gateway wird vorbelegt und darf abweichen. Ändert sich das Gateway des Netzes, ändern sich alle Anschlüsse, die noch das alte hatten. Beim Löschen eines Netzes bleiben Maske, Gateway und Zone an den Anschlüssen stehen.

### Lokale Maschinennetze und NAT

Der Haken **Lokal** kennzeichnet ein Netz innerhalb einer Maschine. Mehrere lokale Netze dürfen denselben Bereich und dieselben IPs haben. Unter **Hinter** steht das normale Netz, aus dem die Maschine über **1:1-NAT** erreichbar ist, z. B. für die Fernwartung.

Unter **NAT-Adressen** steht jeder Anschluss in einem solchen Netz. Trag dort die **IP außen** ein, unter der er erreichbar ist. Sie erscheint auch auf dem Blatt und im Gerätedialog. Ein leeres Feld heißt: von außen nicht erreichbar.

Beispiel: Die SPS hat X1 `10.10.20.11` im Netz „Prod“ und X2 `192.168.0.1` im lokalen Netz „Maschine 1“ mit IP außen `10.10.20.150`. Der Leitrechner spricht X1 an, die Fernwartung X2. In der Freigabeliste steht für die Fernwartung als Ziel `10.10.20.150`.

NAT gilt nur für Zugriffe von außen auf die Maschine. Portweiterleitung (eine IP außen für mehrere Geräte) wird nicht abgebildet.

### Maschine duplizieren

Alle Geräte eines lokalen Netzes auswählen, auch den NAT-Router, und **Strg+D** drücken. Die Kopie bekommt ein eigenes lokales Netz („Maschine 2“) und behält die internen IPs. Adressen im normalen Netz und IPs außen, die schon vergeben sind, bleiben leer und lassen sich danach unter „NAT-Adressen“ und am Gerät eintragen. Ist nur ein Teil der Maschine ausgewählt, bleibt die Kopie im selben Netz, und ihre vergebenen IPs sind leer.

> Ältere Versionen als 0.15 öffnen eine Anlage mit Netzen, kennen die Netze aber nicht. Speichern sie die Datei, sind Netze und IPs außen verloren.

## Verbindungen

### Anlegen

- **Auf dem Blatt:** vom **Kreis rechts am Quellgerät** auf das Zielgerät ziehen. Es erscheint eine gestrichelte Vorschaulinie, danach der Dialog „Quelle → Ziel“. Dort sind die Eingangsports des Ziels und die Ausgangsports der Quelle zum Ankreuzen aufgeführt; weitere Ports lassen sich unten eintragen.
- **In der Tabelle:** im Reiter **Verbindungen** Quelle, Ziel, Port, Protokoll, Verwendung und Bemerkung eintragen und „Hinzufügen“ klicken. Das Port-Feld schlägt die passenden Ports vor.

Hat ein Gerät mehrere Anschlüsse, wählt der Dialog den Anschluss mit aus: den Streifen, auf dem der Zug endet, sonst einen Vorschlag nach Port und Netz.

Eine Verbindung, die es schon gibt, wird nicht doppelt angelegt; das Programm meldet es.

### Verwendungen und Farben

Jede Verbindung kann eine **Verwendung** haben (z. B. „Fernwartung“, „Backup“, „Produktion“). Schon verwendete Verwendungen werden zur Auswahl angeboten, freier Text geht immer.

Jede Verwendung bekommt eine eigene Farbe. Die Legende unten links auf dem Blatt zeigt sie; ein Klick auf das Farbfeld ändert die Farbe. Hat ein Pfeil Ports mit verschiedenen Verwendungen, ist die Linie grau und die Portnummern stehen in ihrer jeweiligen Farbe.

### Bearbeiten und umhängen

- Doppelklick auf einen Pfeil öffnet den Verbindungsdialog.
- Hat ein Pfeil mehrere Ports, wählt ein Klick auf eine **Portnummer** genau diese Verbindung; ein Doppelklick darauf öffnet ihren Dialog.
- Mit der Maus über einer Portnummer erscheinen Dienst, Richtung, Verwendung und Bemerkung.
- Am ausgewählten Pfeil erscheint an der Spitze ein **Griff**. Ihn auf ein anderes Gerät (oder dessen Anschluss) ziehen hängt alle Verbindungen des Pfeils dorthin um.

### Verbindungstabelle

Im Reiter **Verbindungen** lassen sich alle Felder direkt ändern. Ein Klick auf einen Spaltenkopf sortiert (▲/▼). Eine geänderte Zeile springt erst an ihren neuen Platz, wenn das Feld verlassen wird, damit der Cursor nicht verloren geht. Ein Klick in eine Zeile markiert den passenden Pfeil auf dem Blatt und umgekehrt.

## Anlage prüfen

Der Knopf **Prüfen** sucht in der Anlage nach Fehlern, die sonst unbemerkt in der Freigabeliste für die Firewall landen. Ein Klick auf einen Eintrag springt zum Gerät oder zur Verbindung.

| Gruppe | Was gemeldet wird |
|---|---|
| Fehler | IP mehrfach vergeben, ungültige IP, Netz- oder Broadcast-Adresse als IP, Gateway außerhalb des Netzes, doppelte Geräte- oder Hostnamen, ungültiger Hostname; mit Netzen: IP oder IP außen liegt nicht im Netz, IP außen doppelt, normale Netze überschneiden sich |
| Warnungen | Verbindung ohne Verwendung, verbundenes Gerät ohne IP, DHCP ohne Hostname, Ziel in einem anderen Netz, aber die Quelle hat kein Gateway; mit Netzen: Zugriff von außen ohne IP außen, Verbindung nach außen über einen lokalen Anschluss |
| Hinweise | Gerät ohne Verbindung, fehlende Subnetzmaske, gleiche IP in verschiedenen Zonen, „DHCP“ als Text im IP-Feld, IP gleich Gateway |

Gleiche IP in verschiedenen Zonen ist nur ein Hinweis, weil baugleiche Maschinenzellen hinter NAT oft dieselben Adressen nutzen. Sind die Maschinennetze als lokale Netze angelegt (siehe „Netze“), entfällt auch der Hinweis. Die Prüfung ändert nichts.

## Auswählen, Kopieren, Rückgängig

- **Auswählen:** Klick auf Gerät, Pfeil oder Tabellenzeile. Klick auf leere Fläche hebt die Auswahl auf.
- **Mehrere Geräte:** Strg+Klick (Blatt oder Liste), Umschalt+Ziehen auf leerer Fläche (Rahmen) oder Strg+A für alle. Gewählte Geräte lassen sich gemeinsam verschieben und löschen.
- **Löschen:** Entf löscht die Auswahl; bei Geräten verschwinden ihre Verbindungen mit.
- **Kopieren und Einfügen:** Strg+C kopiert die gewählten Geräte samt ihren Verbindungen, Strg+V fügt sie ein. Das geht in derselben Anlage, in einer anderen Anlage und sogar in einem anderen Browserfenster oder Browser (über die Zwischenablage des Rechners).
- **Duplizieren:** Strg+D oder ⧉ verdoppelt die Auswahl in einem Schritt.

Beim Einfügen gilt:

- Verbindungen zwischen den kopierten Geräten kommen immer mit.
- Verbindungen zu anderen Geräten hängen in derselben Anlage am selben Gerät, in einer anderen Anlage an einem Gerät gleichen Namens. Gibt es das nicht, entfallen sie; die Meldung nennt die Anzahl.
- Schon vergebene Namen werden nummeriert („Roboter 2“), schon vergebene IP-Adressen und Hostnamen bleiben leer.
- In Excel eingefügt ergibt die Kopie eine Tabelle mit Name, Typ, Hostname, Anschluss, IP, Zone und Bemerkung.

**Rückgängig/Wiederholen:** Strg+Z und Strg+Y (oder ↶/↷). Das gilt für fast alles: Geräte, Verbindungen, Verschieben, Anordnen, Import, Farben und die Felder der Kopfzeile.

## Anordnen und Darstellung

### Anordnen

Das Menü **Anordnen** stellt alle Geräte automatisch auf. Strg+Z stellt die vorige Anordnung wieder her.

| Anordnung | Wirkung |
|---|---|
| Datenfluss links → rechts | Quellen links, Ziele rechts; gut für die meisten Anlagen |
| Datenfluss oben → unten | wie oben, aber von oben nach unten |
| Spalten je Gruppe | eine Spalte je Zone bzw. Verwendung |
| Raster (nach Typ) | gleichmäßiges Raster, sortiert nach Gerätetyp |
| Kreis | alle Geräte im Kreis |

Mit **Gruppen nach Zone** oder **Gruppen nach Verwendung** stehen zusammengehörige Geräte beieinander. Ein Gerät zählt zu der Verwendung, die die meisten seiner Verbindungen haben. **Ohne Gruppen** schaltet das wieder ab.

**Gruppen einstellen …** legt fest:

- die Reihenfolge der Gruppen (oben nach unten im Dialog = auf dem Blatt von oben nach unten bzw. links nach rechts),
- den Abstand zwischen den Gruppen und den Abstand Gerät – Rahmen,
- ob ein beschrifteter **Rahmen um jede Gruppe** gezeichnet wird (auch in PNG und Druck).

Gruppierung und Reihenfolge werden mit der Anlage gespeichert.

### Verbindungslinien

**Anordnen → Verbindungslinien …** fasst alles zu den Pfeilen zusammen. Das Blatt zeigt jede Änderung sofort; Abbrechen stellt den vorigen Zustand wieder her.

- **Linienart:** gerade, rechtwinklig (weicht anderen Geräten aus), rechtwinklig mit abgerundeten Ecken (Eckenradius 2–40 px) oder geschwungen (weiche Kurve von Anschluss zu Anschluss).
- **Knickabstand vom Gerät:** wie weit eine Linie gerade aus dem Gerät herausläuft, bevor sie abbiegt (12–80 px, Standard 24).
- **Pfeile im selben Gang auffächern:** parallele rechtwinklige Linien liegen nebeneinander statt übereinander.
- **Pfeile links ein, rechts aus:** Pfeile kommen bei allen Geräten links an und gehen rechts ab.
- **Linienstärke:** dünn, normal oder kräftig.

### Darstellung

**Anordnen → Darstellung …** wählt die Stärke der Geräterahmen und blendet die **Bemerkung** jedes Geräts in seinem Kasten ein (höchstens drei Zeilen, der Rest erscheint als Tooltip). Die Kästen werden dadurch höher; danach am besten neu anordnen.

Alle Einstellungen zu Linien und Darstellung gelten für die Anlage, werden mit ihr gespeichert und wirken auch in PNG und Druck.

### Ansicht, Zoom, Hell/Dunkel

- **Mausrad** zoomt um den Mauszeiger, **Ziehen auf leerer Fläche** verschiebt das Blatt.
- Die **Zoomleiste** unten rechts: −, Prozentzahl (Klick = zurück auf 100 %), +, einpassen.
- **Anordnen → Ansicht einpassen** zeigt alle Geräte.
- **◐** schaltet zwischen Hell, Dunkel und „Wie das System“ um. Druck und PNG bleiben immer hell.

### Bedienung mit dem Finger

Auf Tablets und Touch-Laptops: ziehen wie mit der Maus, zwei Finger zoomen, Doppeltipp bearbeitet. Gerätetypen werden mit einem Tipp angelegt (Ziehen aus dem Pool geht mit dem Finger nicht).

## Speichern und Öffnen

Eine Anlage wird als Datei `Name.netport.json` gespeichert. Ältere Dateien `*.netzplan.json` lassen sich weiterhin öffnen.

- **Speichern** (Strg+S) und **Speichern unter …** (Strg+Umschalt+S).
- In **Chrome und Edge** öffnet „Speichern unter …“ den Dateidialog des Systems. Danach, und nach „Öffnen“, schreibt „Speichern“ direkt wieder in dieselbe Datei.
- In **Firefox**, oder wenn die Datei in Chrome/Edge über `http://` statt lokal bzw. über `https://` geöffnet wurde, ist Speichern ein **Download**. „Speichern unter …“ fragt dann nur nach dem Dateinamen. Damit der Browser auch nach dem Ort fragt, in seinen Einstellungen „Vor dem Herunterladen nach dem Speicherort fragen“ einschalten.
- **Zuletzt geöffnet:** Das **▾** neben „Öffnen“ listet die letzten fünf Dateien. Der Browser merkt sich nur, wo die Datei liegt, nicht ihren Inhalt; du bekommst also immer den aktuellen Stand von der Platte. Eventuell fragt der Browser vorher um Erlaubnis. Wurde die Datei verschoben oder gelöscht, verschwindet der Eintrag. Das geht in Chrome und Edge, lokal oder über `https://`. „Liste leeren“ entfernt alle Einträge.
- Der Dateiname steht oben rechts in der Kopfzeile.
- Kennt das Programm den Ordner der Anlage, öffnen auch Import, Export, Vorlagen und Bibliothek ihren Dialog dort; sonst landen Exporte im Download-Ordner.
- **Neu** beginnt eine leere Anlage, **Öffnen** lädt eine Datei. Bei ungespeicherten Änderungen fragt das Programm vorher.
- **Notfallkopie:** Ein ungespeicherter Stand bleibt im Browser erhalten und wird beim nächsten Start zur Wiederherstellung angeboten. Jeder Tab hat seine eigene Kopie. Ist der Browserspeicher voll oder gesperrt, erscheint ein Hinweis; dann regelmäßig speichern.

> Anlagen-Dateien enthalten Adressen und Namen echter Anlagen. Sie gehören nicht in öffentliche Ablagen.

## Import

**Import → Aus Excel (.xlsx) oder CSV importieren …** liest eine **Regel-Freigabeliste** und/oder eine **Geräteliste** ein.

### Mit der Excel-Vorlage: Gerätedaten nur einmal

Am einfachsten geht es mit **Import → Vorlage: Excel-Mappe mit beiden Listen**:

1. Im ersten Blatt **Geräteliste** jedes Gerät einmal eintragen: Name, Typ, Hostname, Anschluss, IP, DHCP, Subnetzmaske, Gateway, Zone, Ports. Ein Gerät mit mehreren Anschlüssen bekommt je Anschluss eine Zeile mit demselben Namen.
2. Im Blatt **Regel-Freigaben** je Verbindung nur **Quelle** und **Ziel** aus der Aufklappliste wählen (sie zeigt die Namen der Geräteliste), dazu Port, Protokoll und Verwendung. Den Anschluss nur angeben, wenn das Gerät mehrere hat; leer bedeutet den ersten.
3. Die Mappe über **Import** einlesen.

Enthält eine Mappe eine Geräteliste, ist sie **führend**: IP, DHCP, Maske, Gateway, Zone, Typ und Hostname kommen nur aus ihr. Entsprechende Spalten im Blatt „Regel-Freigaben“ werden dann nicht übernommen. Ein Name, der nicht in der Geräteliste steht, ist trotzdem erlaubt (Excel warnt nur); das Gerät wird dann ohne weitere Daten angelegt.

### Allgemein


- Eine Excel-Mappe darf beide Listen auf eigenen Blättern enthalten; andere Blätter werden ignoriert.
- Bei CSV werden Trennzeichen (`;` `,` Tab) und Zeichensatz (UTF-8 oder Windows) selbst erkannt.
- Die Listen werden an den Spaltenköpfen erkannt, auf **Deutsch oder Englisch**, unabhängig von der Sprache des Programms; dazu übliche Varianten wie „Ziel IP“ oder „Netzmaske“.
- In der Spalte **DHCP** heißt „ja“ DHCP und „nein“ feste Adresse. „DHCP“ in der IP-Spalte geht auch.
- Geräte werden über den **Namen** zugeordnet. Neue Geräte erscheinen unter den vorhandenen; danach hilft „Anordnen“.
- Zeilen mit gleichem Gerätenamen und verschiedenem **Anschluss** ergeben ein Gerät mit mehreren Anschlüssen.
- Ein Blatt **Netze** (aus dem Excel-Export) wird mit eingelesen, Geräte finden ihr Netz über den Namen. Das Blatt „NAT-Liste“ wird ignoriert; die IP außen kommt aus der Geräteliste.
- Doppelte Verbindungen werden übersprungen, fehlerhafte Zeilen mit Blatt und Zeilennummer gemeldet.
- Strg+Z nimmt den ganzen Import in einem Schritt zurück.

Leere **Vorlagen** gibt es im selben Menü: eine Excel-Mappe mit beiden Listen oder je eine CSV.

## Export und Druck

| Menüpunkt | Ergebnis |
|---|---|
| Excel-Mappe (.xlsx) | Blätter „Regel-Freigaben“ und „Geräteliste“; in den Regel-Freigaben holen Formeln Typ, Hostname, IP, DHCP, Maske, Gateway und Zone aus der Geräteliste, Quelle und Ziel sind Aufklapplisten; mit Netzen dazu „Netze“ und „NAT-Liste“ |
| Regel-Freigabeliste als CSV | je Verbindung eine Zeile mit Quelle und Ziel (Typ, Hostname, Anschluss, IP, DHCP, Maske, Gateway, Zone), Port, Protokoll, Dienst, Verwendung, Bemerkung |
| Geräteliste als CSV | je Anschluss eine Zeile: Name, Typ, Hostname, Anschluss, IP, DHCP, Maske, Gateway, Zone, Eingangs- und Ausgangsports, Bemerkung; auch Geräte ohne Verbindung |
| NAT-Liste als CSV | nur mit lokalen Netzen: je IP außen eine Zeile mit Maschine, Gerät, Anschluss, IP außen und IP innen, zum Einrichten der NAT-Router |
| Grafik als PNG | das Blatt als Bild, mit Legende der Verwendungen |
| Drucken/PDF: Übersicht | die Grafik auf einer Seite |
| Drucken/PDF: Regel-Freigabeliste | die Tabelle, kompakt für A4 quer; der Hostname steht neben der IP |
| Drucken/PDF: Dokumentation | Grafik und Tabelle zusammen |

Hat die Anlage Netze, beginnt die Regel-Freigabeliste mit **Netzübergang** („Server → Prod“; „intern“ läuft normalerweise nicht über die Firewall) und **Ziel-IP für Regel**. Das ist die Adresse, die in die Firewall gehört, bei NAT also die IP außen. Die Spalten Quell-IP und Ziel-IP nennen weiter die Adresse am Gerät. „NAT-IP fehlt“ heißt, dass die IP außen noch nicht eingetragen ist.

Die Excel-Mappe lässt sich in Excel weiterbearbeiten und wieder importieren. Eine IP wird dort nur in der **Geräteliste** geändert; die Regel-Freigaben zeigen die neue Adresse sofort mit an.

Auf Deutsch trennen CSV-Dateien mit Semikolon, auf Englisch mit Komma. Landet in Excel alles in einer Spalte, nimm die Excel-Mappe.

Für ein **PDF** im Druckdialog „Als PDF speichern“ bzw. „Microsoft Print to PDF“ wählen. Kopf- und Fußzeile des Browsers sind ausgeschaltet, als Dateiname wird der Anlagenname vorgeschlagen.

> Ist eine Exportdatei noch in Excel geöffnet, kann sie nicht überschrieben werden. Das Programm meldet das; Excel schließen und erneut exportieren.

## Bibliothek

Die **Bibliothek** enthält die Gerätetypen des Pools und die eigenen Bilder. Sie liegt im Browser und gilt für alle Anlagen.

- **Bibliothek speichern …** schreibt sie in die Datei `Bibliothek.netport-bibliothek.json`, zum Sichern, für einen anderen Rechner oder für Kollegen.
- **Bibliothek hinzuladen …** führt eine solche Datei mit der eigenen zusammen. Identisches wird übersprungen, ein abweichender Typ gleichen Namens heißt danach „Name (2)“.
- **Bibliothek ersetzen …** tauscht die eigene Bibliothek gegen die Datei aus. Das geht auch mit einer `AutoRules.json` aus PortCheck.
- **Bilder aus dieser Anlage übernehmen** holt die eigenen Bilder einer geöffneten Anlage in die Bibliothek.
- **Bilder verwalten …** benennt Bilder um und löscht sie. Geräte, die ein gelöschtes Bild nutzen, behalten es.
- **Standard-Gerätetypen wiederherstellen** setzt die Typen auf den eingebauten Standard zurück. Eigene Bilder bleiben, vorhandene Geräte behalten ihre Ports.

Im Gerätepool selbst: **+ Typ** legt einen Typ an, ✎ bearbeitet, ⧉ kopiert („Name (Kopie)“), × löscht. Mit der Maus über einem Typ erscheinen seine Ports.

> „Standard-Gerätetypen wiederherstellen“ ersetzt die eigenen Typen. Vorher die Bibliothek speichern. Wird der Browserspeicher knapp, meldet das Programm es; dann die Bibliothek als Datei sichern.

Der eingebaute Standard enthält allgemeine Typen: Server, SPS, SPS mit Webserver, Router, Bedienpanel, Webcam, Datenbank, PC / Bediener und Extern/Internet. Eigene, firmenspezifische Typen pflegt man in der eigenen Bibliotheksdatei. Typen, die schon in deiner Bibliothek stehen, behalten beim Sprachwechsel ihren Namen.

## Tastenkürzel

| Taste | Wirkung |
|---|---|
| Strg+S | Speichern |
| Strg+Umschalt+S | Speichern unter … |
| Strg+Z / Strg+Y | Rückgängig / Wiederholen |
| Strg+A | alle Geräte auswählen |
| Strg+Klick | Gerät zur Auswahl hinzufügen oder entfernen |
| Umschalt+Ziehen | Rahmen um mehrere Geräte ziehen |
| Strg+C / Strg+V | Geräte mit Verbindungen kopieren / einfügen |
| Strg+D | Auswahl duplizieren |
| Entf | Auswahl löschen |
| Doppelklick | Gerät oder Verbindung bearbeiten |
| F1 | dieses Handbuch |
| Esc | Dialog schließen |

Strg+Z, Strg+A, Strg+D und Entf wirken nicht, solange der Cursor in einem Eingabefeld steht; dort gelten die normalen Tasten der Texteingabe.

## Fragen und Probleme

**„Speichern unter …“ zeigt keinen Ordner-Dialog.**
Den Dialog des Systems gibt es nur in Chrome und Edge, und nur, wenn die Datei lokal (Doppelklick) oder über `https://` geöffnet ist. Sonst wird als Download gespeichert.

**Das ▾ neben „Öffnen“ zeigt keine Dateien.**
Die Liste beginnt leer und füllt sich beim Öffnen und Speichern. In Firefox und über `http://` gibt es sie nicht.

**Beim Einfügen fehlen Verbindungen.**
Verbindungen zu Geräten außerhalb der Kopie brauchen in der Ziel-Anlage ein Gerät mit genau demselben Namen. Fehlt es, entfällt die Verbindung; die Meldung nennt die Anzahl.

**Eingefügte Geräte haben keine IP-Adresse.**
Die Adresse war in der Anlage schon vergeben und wurde deshalb leer gelassen, damit keine doppelten Adressen entstehen. Dasselbe gilt für Hostnamen.

**Ein Export lässt sich nicht schreiben.**
Meist ist die Datei noch in Excel geöffnet. Excel schließen und erneut exportieren.

**Die Bibliothek ist auf einem anderen Rechner leer.**
Die Bibliothek liegt im jeweiligen Browser. Auf dem alten Rechner „Bibliothek speichern …“, auf dem neuen „Bibliothek hinzuladen …“.

**Welche Version habe ich?**
Oben rechts in der Kopfzeile; mit der Maus darüber erscheinen auch Commit und Datum.
