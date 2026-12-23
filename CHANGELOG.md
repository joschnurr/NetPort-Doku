# Änderungen

Jede Version gibt es als Release mit der fertigen Datei `netport-doku.html`:
https://github.com/joschnurr/NetPort-Doku/releases

## 0.17.0 – 23.12.2026
- **Geschwungene Verbindungslinien sind jetzt Standard.** Das gilt für neue Anlagen und für Dateien ohne gespeicherte Linienart. Eine gespeicherte Linienart bleibt; ändern unter „Anordnen → Verbindungslinien …“.
- Geschwungene Linien biegen früher ab und laufen das letzte Stück gerade ins Gerät. Die Pfeilspitze sitzt dadurch immer auf der Linie.
- Liegt das Ziel links von der Quelle, führt die Kurve im Bogen um beide Geräte statt quer hindurch.
- Mehrere Pfeile am selben Anschluss haben mehr Abstand, die Spitzen überdecken sich kaum noch (alle Linienarten).
- Behoben: Bei geschwungenen und abgerundeten Linien ließ sich die Pfeilspitze nicht auf ein anderes Gerät ziehen.

## 0.16.0 – 23.12.2026
- **NAT entfernt:** Es gibt keine lokalen Netze, kein „Hinter“, keine „IP außen“, keine „Ziel-IP für Regel“ und keine NAT-Liste mehr. Die Netze selbst bleiben (Bereich, Gateway, VLAN, Zone).
- „Prüfen“ meldet sich überschneidende Netze nicht mehr. Mehrere Netze dürfen denselben Bereich haben; dieselbe IP ist nur im selben Netz ein Fehler.
- Duplizieren legt kein eigenes Netz mehr an: Die Kopie bleibt im Netz, vergebene IPs sind leer.
- Achtung: Beim Öffnen einer Datei aus 0.15 fallen eingetragene IPs außen weg. Das Programm weist darauf hin; endgültig ist es erst mit dem Speichern.

## 0.15.0 – 23.12.2026
- **Netze:** neuer Reiter „Netze“ mit Bereich, Gateway, VLAN und Zone. Am Anschluss wird das Netz ausgewählt, Maske und Zone kommen von dort. Auf Wunsch schlägt das Programm Netze aus den vorhandenen Adressen vor. Netze sind freiwillig.
- **Lokale Maschinennetze:** Mehrere Maschinen dürfen intern dieselben IPs haben, ohne dass „Prüfen“ das bemängelt.
- **1:1-NAT:** „IP außen“ je Anschluss. Die Regel-Freigabeliste nennt sie als „Ziel-IP für Regel“, dazu den Netzübergang. Neu ist auch eine NAT-Liste (CSV und Excel).
- **Maschine duplizieren:** Die Kopie einer ganzen Maschine bekommt ein eigenes lokales Netz und behält ihre internen IPs.
- „Prüfen“ meldet IPs außerhalb ihres Netzes, doppelte und fehlende IPs außen sowie sich überschneidende Netze.
- Excel: neue Blätter „Netze“ und „NAT-Liste“, neue Spalten „Netz“ und „IP außen“ (nur in Anlagen mit Netzen).
- Achtung: Ältere Versionen verlieren Netze und IPs außen, wenn sie eine solche Datei speichern.

## 0.14.3 – 22.12.2026
- Behoben: Auf dem iPad und anderen Tablets lag die Auswahlliste hinter der Bildschirmtastatur oder schloss sich beim Aufklappen der Tastatur. Sie bleibt jetzt im sichtbaren Bereich, bei Platzmangel über dem Feld, und hat größere Zeilen zum Antippen.

## 0.14.2 – 22.12.2026
- Neu eingetippte Werte stehen sofort in den anderen Feldern zur Auswahl: Verwendungen aus der Zeile für neue Verbindungen schon vor „Hinzufügen“, Zonen im Gerätedialog auch bei den übrigen Anschlüssen.
- Behoben: Beim Eintippen eines ganz neuen Werts blieb die Auswahlliste offen und verdeckte die Felder darunter; ein Klick dorthin ersetzte die Eingabe durch einen alten Wert.

## 0.14.1 – 22.12.2026
- Auswahlfelder (Typ, Zone, Port, Verwendung) zeigen beim Anklicken immer alle vorhandenen Werte, auch wenn schon etwas im Feld steht. Beim Tippen rücken passende Werte nach oben, die übrigen bleiben sichtbar.
- „Typ“ bietet auch eingetragene Typen an, die nicht in der Bibliothek stehen.

## 0.14.0 – 22.12.2026
- **Anlage prüfen:** Der Knopf „Prüfen“ findet doppelte und ungültige IP-Adressen, Gateways außerhalb des Netzes, doppelte Namen und fehlende Angaben. Ein Klick springt zur Stelle.
- **Englisch:** Oberfläche, Excel, CSV, Druck und Handbuch auf Deutsch oder Englisch (Knopf DE/EN). Der Import versteht Spaltennamen beider Sprachen.
- **Zuletzt geöffnet:** ▾ neben „Öffnen“ zeigt die letzten fünf Dateien (Chrome und Edge).
- **Hostname** je Gerät, auf dem Blatt, in den Tabellen, Exporten und im Druck.
- **DHCP** je Anschluss ankreuzbar, auf Wunsch mit reservierter Adresse.
- Excel und CSV haben dafür neue Spalten „Hostname“ und „DHCP“. Ältere Dateien und Listen lassen sich weiter öffnen und einlesen.
- Behoben: Doppelklick auf ein Gerät im Blatt öffnet wieder den Gerätedialog.
- Eine Version 0.13 gibt es nicht.

## 0.12.2 – 22.12.2026
- Behoben: Speichern in einem zweiten Tab löschte die Notfallkopie des ersten. Jeder Tab hat jetzt seine eigene Kopie.
- Neu: Hinweis, wenn der Browserspeicher voll oder gesperrt ist und es deshalb keine Notfallkopie gibt.

## 0.12.1 – 19.12.2026
- Eigenes Icon (drei verbundene Gerätekästen) im Browser-Tab und auf dem Homebildschirm von iPhone/iPad; steckt in der Datei und erscheint auch offline.

## 0.12.0 – 19.12.2026
- Excel: Gerätedaten stehen nur einmal in der Geräteliste. Die Vorlage beginnt mit der Geräteliste; in den Regel-Freigaben werden Quelle und Ziel aus einer Aufklappliste gewählt.
- Excel-Export: Typ, IP, Maske, Gateway und Zone in den Regel-Freigaben kommen per Formel aus der Geräteliste (passend zum Anschluss).
- Import: Enthält eine Mappe eine Geräteliste, ist sie führend; eine veraltete IP in den Regel-Freigaben überschreibt nichts mehr.
- Protokoll als Auswahl TCP/UDP.

## 0.11.0 – 18.12.2026
- Handbuch (`docs/handbuch.md`), zugleich in die App eingebaut: Knopf **?** oder **F1**, mit Inhaltsverzeichnis, offline.

## 0.10.1 – 18.12.2026
- Neutraler Standard-Pool mit allgemeinen Gerätetypen; eigene Typen kommen über die Bibliothek.

## 0.10.0 – 18.12.2026
- Verbindungslinien: einstellbarer Knickabstand, rechtwinklig mit abgerundeten Ecken, geschwungen.
- Menü „Anordnen“ aufgeräumt: Dialoge „Verbindungslinien“ und „Gruppen einstellen“ mit sofortiger Vorschau.

## 0.9.0 – 18.12.2026
- Mehrfachauswahl; Kopieren, Einfügen und Duplizieren von Geräten samt Verbindungen, über die Zwischenablage auch zwischen Anlagen und Browsern.

## 0.8.6 – 17.12.2026
- Bemerkungen in der Gerätebox; Dateidialoge öffnen im Ordner der Anlage.

## 0.8.5 – 15.12.2026
- Excel-Import, -Export und -Vorlage (.xlsx); Exporte mit gekürzten IPs und Trennlinien wie auf dem Blatt.

## 0.8.4 – 15.12.2026
- Zoomleiste auf dem Blatt; Tabellen brechen Ports und Dienste um und haben Mindestbreiten.

## 0.8.3 – 14.12.2026
- Überlange Texte in der Gerätebox werden gekürzt (mit Tooltip); IP-Feld auf 45 Zeichen begrenzt.

## 0.8.2 – 14.12.2026
- „Links ein, rechts aus“ auch bei Geräten mit einem Anschluss; linke Leiste anpinnen oder ausblenden.

## 0.8.1 – 14.12.2026
- Identische Pfeile teilen sich den Andockplatz am Anschluss.

## 0.8.0 – 14.12.2026
- Mehrere Anschlüsse je Gerät (eigene IP, Maske, Gateway, Zone und Ports); Pfeile setzen am Anschluss an.
- Pfeil-Ziel per Griff an der Spitze auf ein anderes Gerät umhängen.

## 0.7.0 – 13.12.2026
- Bibliothek: Gerätetypen und eigene Bilder speichern, hinzuladen, ersetzen.
- Darstellung: Strichstärken für Rahmen und Linien.
- Menü „Export“; neue Symbole (Industrieroboter, NAS, Backup, USV, Drucker, WLAN-AP, Leser, Antrieb).

## 0.6.0 – 11.12.2026
- Neuer Name „NetPort Doku“; „Zweck“ heißt jetzt „Verwendung“.

## 0.5.0 – 11.12.2026
- Subnetzmaske und Gateway je Gerät; Tooltip mit Bemerkung am Port.
- CSV-Export mit Maske, Gateway und Typ, Geräteliste; Import aus CSV/Excel.

## 0.4.0 – 10.12.2026
- Dateiname wird gemerkt, Hinweis zum Speicherort, Ausdruck ohne Browser-Kopfzeile, Versionsanzeige.

## 0.3.0 – 10.12.2026
- „Speichern unter“, Pfeile im PDF, Bezeichnung „Regel-Freigaben“.

## 0.2.0 – 09.12.2026
- Automatisch anordnen (Datenfluss, Zonen, Raster, Kreis), Gruppen nach Zone oder Verwendung mit Rahmen.
- Rechtwinklige Linien, die anderen Geräten ausweichen; Pfeile auffächern; Beschriftungen ohne Überlappung.
- Ausgangsports je Gerät und Typ; Geräteliste bearbeiten; Gerätesymbole.
