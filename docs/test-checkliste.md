# Test-Checkliste (manuell, im Browser)

Die automatischen Tests (`npm test`) prüfen die Abläufe in jsdom. Was jsdom nicht kann –
echte Darstellung, Maus, Datei-Dialoge, Drucken – wird hier von Hand in **Chrome und Edge**
geprüft, jeweils mit `dist/netport-doku.html` direkt per Doppelklick geöffnet (`file://`).

## Tabelle

1. Pool-Leiste „+ Typ“: Typ „Testpanel“ mit Port 5900 (Bezeichnung leer lassen) und 102 anlegen → erscheint im Pool, 5900 heißt automatisch „VNC“.
2. „Testpanel“ über ✎ wieder öffnen, Port 443 ergänzen, OK → Tooltip am Typ zeigt 5900, 102, 443.
3. Typ mit Port 0 speichern wollen → Dialog bleibt offen, rote Meldung „Ungültiger Port“.
4. Klick auf „Server“ → Gerät „Server“ in der Geräteliste mit 3389/TCP; zweiter Klick → „Server 2“.
5. Gerät über ✎ öffnen, „+ Port“, 8080 eintragen, OK → Port steht unter dem Gerät.
6. Klick auf „SPS“, in der Tabelle unten Quelle „Server“, Ziel „SPS“ wählen → Port-Feld schlägt 102 vor.
7. Port 2001, Verwendung „Produktion“, „Hinzufügen“ → Zeile erscheint, Dienst leer.
8. Dieselbe Verbindung noch einmal → rote Meldung „gibt es schon“, keine zweite Zeile.
9. Port 70000 → Meldung „Ungültiger Port“.
10. Port in einer bestehenden Zeile auf „abc“ ändern → Meldung, alter Wert kommt zurück.
11. In einer Zeile mit Tab durch Port → Verwendung → Bemerkung springen und dabei ändern → Fokus bleibt erhalten.
12. Klick auf Spaltenkopf „Port“ → aufsteigend (▲), nochmal → absteigend (▼).
13. Strg+Z macht die letzte Änderung rückgängig, Strg+Y stellt sie wieder her; Knöpfe ↶/↷ ausgegraut, wenn nichts da ist.
14. Gerät in der Liste anklicken, Entf → Gerät und seine Verbindungen sind weg. Entf in einem Eingabefeld löscht nur Text.
15. Kopfleiste: Anlage/Kunde/Bearbeiter/Datum ändern → Strg+Z nimmt es zurück.
16. Nach „Port“ sortieren, in der obersten Zeile den Port auf 9000 ändern und mit Tab weiter zu Verwendung → Zeile bleibt oben, Cursor steht in „Verwendung“; Klick aufs Blatt → Zeile rutscht ans Ende.

## Blatt

1. Typ „SPS“ aus dem Pool aufs Blatt ziehen → Gerät erscheint an der Abwurfstelle (Raster 10 px).
2. Gerät mit der Maus verschieben, Pfeile wandern mit → Strg+Z setzt den ganzen Zug in einem Schritt zurück.
3. Vom Kreis rechts an „Server“ auf „SPS“ ziehen → gestrichelte Vorschaulinie, dann Dialog „Server → SPS“; 102 ankreuzen, weiteren Port 2001 eintragen, OK → zwei Tabellenzeilen, ein Pfeil mit „102, 2001/TCP“.
4. Dasselbe noch einmal mit 102 + 443 → Meldung „102/TCP: … gibt es schon“, 443 wird trotzdem angelegt.
5. Gegenrichtung SPS → Server anlegen → zweiter Pfeil liegt parallel daneben, nicht darüber.
6. Klick auf einen Pfeil → Pfeil und Tabellenzeile blau; Klick in eine Tabellenzeile → passender Pfeil blau. Klick auf ein Gerät → Kasten und Eintrag in der Geräteliste blau.
7. Doppelklick auf Gerät → Gerätedialog; Doppelklick auf Pfeil → Verbindungsdialog.
7a. Pfeil mit „102, 2001/TCP“: Klick auf „2001“ → diese Zahl fett/blau, Tabellenzeile 2001 blau; Klick auf „102“ → wechselt; Doppelklick auf „2001“ → Dialog mit Port 2001; Klick auf die Linie lässt die Auswahl stehen.
8. Gerät mit Verbindungen auswählen, Entf → Kasten, Pfeile und Zeilen weg; Strg+Z holt alles zurück.
9. Mausrad zoomt um den Mauszeiger, Ziehen auf leerer Fläche verschiebt das Blatt; Klick auf leere Fläche hebt die Auswahl auf.

## Touch (Tablet/Touch-Laptop, Chrome oder Edge)

1. Gerät mit dem Finger verschieben → folgt dem Finger, Seite scrollt dabei nicht mit.
2. Vom Kreis rechts am Gerät mit dem Finger auf ein anderes Gerät ziehen → Vorschaulinie, dann Verbindungsdialog.
3. Mit einem Finger auf leerer Fläche ziehen → Blatt verschiebt sich.
4. Zwei Finger auseinander/zusammen → Blatt zoomt um die Fingermitte; setzt der zweite Finger während eines Gerätezugs auf, bleibt das Gerät an seinem Platz.
5. Doppeltipp auf Gerät → Gerätedialog (genau einer); Doppeltipp auf eine Portnummer am Pfeil → Verbindungsdialog dieser Verbindung.
6. Tipp auf Pool-Typ → Gerät wird angelegt (Ziehen aus dem Pool geht mit dem Finger nicht – dafür der Tipp).

## Dateien/Export

Vorher DevTools (F12) → Netzwerk öffnen: während aller Punkte darf **keine** Anfrage erscheinen.

1. Speichern → `<Anlage>.netport.json` im Download-Ordner; Neu → leer; Öffnen derselben Datei → gleicher Stand (Geräte, Positionen, Verbindungen, Kopfdaten).
2. Änderung machen, Neu bzw. Öffnen → Rückfrage „ungespeicherte Änderungen“; Abbrechen lässt alles stehen.
3. PortCheck-`AutoRules.json` über „Öffnen“ wählen → Meldung, dass es ein Gerätepool ist; Stand unverändert.
4. Pool → „Pool laden“ mit derselben AutoRules-Datei → deren Typen erscheinen; „Pool speichern“ → Datei; „Standard-Pool wiederherstellen“ → 14 Typen.
5. Export → CSV, in Excel öffnen: Umlaute korrekt, ein Gerät mit „;“ im Namen steht in einer Zelle.
6. Export → PNG: alle Geräte und Pfeile sichtbar, keine blaue Auswahl, weißer Hintergrund, scharf.
7. Export → je Druckansicht (Übersicht, Freigabeliste, Dokumentation) „Als PDF speichern“: Kopfzeile mit Anlage/Kunde/Bearbeiter/Datum, „Erstellt mit NetPort Doku“, Querformat, Tabellenkopf wiederholt sich auf Folgeseiten.
8. Nach dem Drucken ist die normale Ansicht wieder da.
9. Mit ungespeicherter Änderung den Tab schließen → Browser warnt.
10. Ohne zu speichern schließen, Datei neu öffnen → Frage „Letzten Stand wiederherstellen?“; Ja → Stand da; Nein → leer, beim nächsten Start keine Frage mehr.
11. Gespeichert schließen und neu öffnen → keine Frage.
12. Datei über „Öffnen“ laden, nichts ändern, Tab schließen, netport-doku.html neu öffnen → keine Frage.
13. Änderung machen, mit Strg+Z bis zum geöffneten Stand zurück, schließen und neu öffnen → keine Frage.

## Hell/Dunkel, Verwendungen, Farben

1. Knopf ◐ oben rechts → „Dunkel“: Kopf, Pool, Blatt (Punkte), Geräte, Tabelle, Dialoge, Menüs und Meldungen dunkel und gut lesbar; Eingabefelder und Auswahllisten ebenfalls dunkel.
2. Neu laden → Thema bleibt; „Wie das System“ → folgt der Windows-Einstellung (Einstellungen → Personalisierung → Farben), Umschalten im System wirkt ohne Neuladen.
3. Im Dunkelmodus Export → PNG und Druckansicht: trotzdem hell (weißer Hintergrund, dunkle Schrift).
4. Zwei Verbindungen mit Verwendung „Fernwartung“ und „Backup“ anlegen; bei einer dritten im Feld „Verwendung“ (Tabelle, Verbindungsdialog, Dialog nach dem Ziehen) → beide Verwendungen werden zur Auswahl angeboten, freier Text geht weiterhin.
5. Pfeile sind je Verwendung verschieden gefärbt, Pfeilspitze in derselben Farbe; Legende „Verwendungen“ unten links auf dem Blatt.
6. Farbfeld in der Legende anklicken, andere Farbe wählen → Pfeile ändern sich; Strg+Z nimmt es zurück; Speichern/Öffnen → Farbe bleibt.
7. Zwei Ports mit verschiedener Verwendung am selben Pfeil → Linie grau, Portnummern in ihrer jeweiligen Farbe.
8. Ausgewählter Pfeil ist trotz Farbe deutlich als ausgewählt erkennbar (blau, dicker).
9. PNG und Druckansicht zeigen die Farben und unter dem Bild eine Legende der Verwendungen.

## Geräteliste, Gerätetabelle, Symbole

1. Pool-Typen und Geräte zeigen ein Symbol; auf dem Blatt steht es links oben im Kasten, der Text rückt ein und bleibt im Kasten.
2. Liste links: ⧉ legt „SPS 2“ versetzt daneben an (ohne IP, ohne Verbindungen); × löscht sofort, Strg+Z holt das Gerät samt Verbindungen zurück.
3. Doppelklick auf den Gerätenamen links → Eingabefeld; Enter übernimmt, Esc bricht ab, Klick daneben übernimmt. Doppelklick neben den Namen → Gerätedialog.
4. Pool: ⧉ an einem Typ legt „<Typ> (Kopie)“ direkt darunter an.
5. Reiter „Geräte“ unter dem Blatt: Name/Typ/IP/Zone/Bemerkung direkt ändern, mit Tab durch die Felder ohne Fokusverlust; Spaltenkopf sortiert; leerer Name wird abgelehnt; „Gerät hinzufügen“ mit gewähltem Typ; ⧉/×/✎ je Zeile.
6. Gerätedialog: Symbol anklicken (blauer Rahmen) → OK → Blatt, Liste und Tabelle zeigen das neue Symbol.
7. „Eigenes Bild …“: ein großes Foto (JPG, mehrere MB) → wird klein übernommen; ein SVG-Logo → scharf; eine Textdatei → Fehlermeldung im Dialog.
8. „Als Gerätetyp speichern“ mit neuem Namen im Feld „Typ“ → Typ erscheint im Pool; mit vorhandenem Namen → Rückfrage vor dem Überschreiben.
9. Speichern/Öffnen und Pool speichern/laden → Symbole (auch eigene Bilder) bleiben; PNG und Druck zeigen die Symbole.
10. Im Dunkelmodus: Symbole hell auf dunklem Kasten, Symbolauswahl und Reiter gut erkennbar.

## Ausgangsports, Anordnen

1. Gerätedialog: zweite Liste „Ausgangsports (ausgehend)“; 443 eintragen → Kasten zeigt „↗ 443“, Liste links „↗ 443/TCP“, Gerätetabelle Spalte „Ausgang“.
2. Von diesem Gerät auf „Extern/Internet“ ziehen → 443 wird angeboten mit „(Ausgang der Quelle)“; ankreuzen → Verbindung, Dienst in Tabelle und Freigabeliste „HTTPS“ bzw. die eigene Bezeichnung.
3. In der Tabelle Quelle = dieses Gerät, Ziel = Internet → Port-Feld schlägt 443 vor.
4. Pool-Typ mit Ausgangsport anlegen → neues Gerät dieses Typs hat ihn; Pool speichern/laden behält ihn.
5. Anlage mit ca. 10 Geräten: Anordnen → jede der fünf Arten; Kästen überlappen nicht, Beschriftungen der Pfeile haben Platz, die Ansicht zeigt danach alle Geräte. Strg+Z stellt die vorige Anordnung wieder her.
6. „Datenfluss links → rechts“: Internet/Router links, Server in der Mitte, SPSen rechts.
7. „Spalten je Gruppe“ ohne Gruppen: eine Spalte je Zone (Zone im Gerätedialog oder in der Gerätetabelle setzen), Geräte ohne Zone ganz rechts.
8. „Ansicht einpassen“ nach starkem Zoomen/Verschieben → alle Geräte wieder sichtbar.

## Zonen-Vorschläge, Gruppen beim Anordnen

1. Zone „Produktion“ an einem Gerät setzen → im Gerätedialog eines anderen Geräts und in der Gerätetabelle wird „Produktion“ im Zonenfeld vorgeschlagen; beim Tippen in der Tabelle bleibt der Fokus im Feld.
2. Anordnen → „Gruppen nach Verwendung“ (Häkchen): mit „Datenfluss links → rechts“ stehen Geräte mit Verwendung „Production“ in einem Band, „Support“ in einem eigenen Band darunter; Pfeilrichtung bleibt links → rechts. Geräte ohne Verwendung zuletzt.
3. „Reihenfolge der Gruppen …“ → Liste der Verwendungen (mit Farbpunkt), ↑/↓ verschieben, OK → sofort neu angeordnet; Strg+Z stellt die vorige Lage wieder her.
4. „Gruppen nach Zone“ mit „Datenfluss oben → unten“: je Zone ein Band nebeneinander; mit „Spalten je Gruppe“ eine Spalte je Zone in der gewählten Reihenfolge; Raster: jede Zone beginnt eine neue Zeile; Kreis: jede Zone ein zusammenhängender Bogen.
5. Speichern und neu öffnen → Gruppierung und Reihenfolge sind noch eingestellt (Häkchen im Menü, Reihenfolge im Dialog).
6. „Reihenfolge der Gruppen …“ bei „Ohne Gruppen“ → Hinweis, erst Gruppen zu wählen.
7. Gruppen einstellen … → „Rahmen um Gruppen anzeigen“: gestrichelter Rahmen mit Namen um jede Zone bzw. jede Verwendung (bei Verwendung in deren Farbe), Geräte ohne Zone/Verwendung ohne Rahmen; Gerät ziehen → Rahmen wächst mit; hell und dunkel lesbar.
8. Rahmen in PNG und Druckansicht Übersicht sichtbar und nicht abgeschnitten; „Ansicht einpassen“ zeigt die Rahmen ganz.
9. Ausschalten → Rahmen weg, Geräte bleiben stehen; Strg+Z schaltet wieder ein. Speichern/Öffnen behält die Einstellung.
10. „Gruppen einstellen …“: „Abstand zwischen Gruppen“ auf 200 → Gruppen rücken weiter auseinander; „Abstand Gerät – Rahmen“ auf 40 → Rahmen weiter um die Geräte; 5 oder 999 eingeben → Fehlermeldung im Dialog. Speichern/Öffnen behält die Werte.
11. Pool → „Standardpool“: 9 allgemeine Typen (Server, SPS, SPS mit Webserver, Router, Bedienpanel, Webcam, Datenbank, PC / Bediener, Extern/Internet); Server mit 3389, 445.

## Rechtwinklige Linien

1. Anordnen → Verbindungslinien … → Linienart „Rechtwinklig“: Pfeile laufen nur waagerecht/senkrecht mit möglichst wenigen Ecken; ohne Hindernis auf gleicher Höhe bleibt die Linie gerade.
2. A→B und B→A: beide Linien laufen getrennt nebeneinander, auch durch die Ecken.
3. Pfeilspitze zeigt ins Ziel, Beschriftung sitzt auf dem längsten Stück; Klick auf Linie/Port wählt wie gewohnt.
4. Gerät ziehen → seine Pfeile laufen währenddessen einfach rechtwinklig; nach dem Loslassen werden alle Pfeile neu geführt und weichen dem Gerät aus.
5. PNG und Druckansicht zeigen die eckigen Linien; Ausschalten → wieder gerade; Speichern/Öffnen behält die Einstellung.
6. Ausweichen: drei Geräte in einer Reihe, Pfeil vom linken zum rechten → die Linie läuft mit etwas Abstand um das mittlere Gerät herum, nie hindurch; eine Wand aus Geräten wird außen umgangen.
7. Größere Anlage (ca. 30 Geräte) mit eckigen Linien: Loslassen nach dem Ziehen reagiert ohne spürbare Verzögerung.
8. „Pfeile im selben Gang auffächern“ (im Dialog Verbindungslinien; nur bei rechtwinklig/abgerundet wählbar): mehrere Pfeile von links in dasselbe Ziel → die gemeinsamen Stücke liegen nebeneinander statt übereinander, jeweils wenige Pixel Abstand, kein Pfeil rutscht in ein Gerät; Ausschalten → wieder übereinander.

## Lange Texte in Geräte-Boxen

1. Gerät „Lagerrechner Stationen“ mit Ausgangsports 445, 1433, 5432, 8080, 1521 → Box wird breiter, alle Texte stehen innerhalb, Anschlusskreis rechts frei.
2. Sehr langer Name oder sehr viele Ports → Box höchstens 260 px breit, Rest umgebrochen (Ports nach dem Komma, Namen am Leerzeichen), Box entsprechend höher.
3. Danach Anordnen (Raster, Spalten, Kreis, Datenfluss) → keine Überlappung; Pfeile und Rahmen passen sich der größeren Box an; PNG/Druck ebenso.
4. Bestehende Anlagen: Boxen wachsen nach rechts und können Nachbarn berühren – einmal Anordnen oder von Hand schieben.

## Beschriftungen der Pfeile

1. Mehrere Pfeile, die sich kreuzen oder nah beieinander laufen (gerade und rechtwinklige Linien) → keine zwei Beschriftungen überdecken sich; jede sitzt auf ihrem eigenen Pfeil (nur wenn dort kein Platz ist, knapp daneben).
2. Hin- und Rückrichtung zwischen zwei Geräten → beide Beschriftungen lesbar nebeneinander bzw. versetzt.
3. Beschriftungen verdecken keine Geräte-Boxen.
6. Beschriftungen liegen nicht auf fremden Pfeillinien: an Kreuzungen rutscht das Schild auf seinem Pfeil weg von der fremden Linie (höchstens ca. 300 px von der Mitte); nur wenn nirgends Platz ist, bleibt die Stelle mit der geringsten Überdeckung.
4. Gerät ziehen → Beschriftungen stehen während des Ziehens an der einfachen Stelle, nach dem Loslassen werden sie neu verteilt; Ziehen bleibt flüssig.
5. PNG und Druck zeigen dieselbe Verteilung.

## Speichern unter, PDF-Pfeile, Bezeichnungen

1. Chrome/Edge: „Speichern unter …“ → Dateidialog des Systems mit Vorschlag `<Anlage>.netport.json`; Ort und Namen wählen → Hinweis „Gespeichert in …“. Danach etwas ändern, „Speichern“ (oder Strg+S) → kein neuer Download, die gewählte Datei ist aktualisiert (im Explorer prüfen).
2. Chrome/Edge: „Öffnen“ → Dateidialog; nach einer Änderung „Speichern“ → Browser fragt einmal nach Schreibrecht, danach steht der neue Stand in derselben Datei. „Neu“ → „Speichern“ ist wieder ein Download.
3. Firefox: „Speichern unter …“ fragt nach dem Dateinamen; Abbrechen speichert nichts; Name ohne Endung bekommt `.netport.json`. (Wohin, entscheidet die Firefox-Einstellung „Jedes Mal nachfragen, wo gespeichert werden soll“.)
4. Strg+S in einem gerade bearbeiteten Feld → die eben getippte Eingabe ist mit gespeichert.
5. Export → Drucken/PDF Übersicht und Dokumentation, „Als PDF speichern“ → Pfeile samt Pfeilspitzen sichtbar (auch farbige Verwendungen und rechtwinklige Linien).
6. Überschrift der Tabelle im Druck „REGEL-FREIGABEN“; Menü „Regel-Freigabeliste als CSV“, Datei `<Anlage>-Regel-Freigaben.csv`.

## Speicherort, Dateiname, Ausdruck, Version

1. Über http (Homer) in Chrome: „Speichern unter …“ → Namensabfrage mit Hinweis, warum kein Ordner-Dialog kommt; mit Browser-Einstellung „Vor dem Herunterladen nach dem Speicherort fragen“ erscheint der Speichern-Dialog des Systems.
2. Lokal per Doppelklick in Chrome/Edge: „Speichern unter …“ zeigt den Ordner-Dialog des Systems.
3. Nach „Speichern unter …“ mit neuem Namen: oben rechts steht der Dateiname; „Speichern“ verwendet ihn (Download bzw. dieselbe Datei). Nach „Öffnen“ steht dort der Name der geöffneten Datei. „Neu“ → „noch nicht gespeichert“.
4. Drucken/PDF: keine Kopf-/Fußzeile des Browsers (kein Seitentitel, keine Adresse gbox.home…, kein Datum); oben der eigene Druckkopf mit Anlagenname. Mehrseitige Regel-Freigabeliste: auf jeder Seite Rand oben/unten, Tabellenkopf wiederholt. „Als PDF speichern“ schlägt den Anlagennamen als Dateinamen vor.
5. Oben rechts klein die Version (z. B. „v0.5“), Tooltip mit Commit und Datum; im Druckkopf „Erstellt mit NetPort Doku v…“.

## Subnetzmaske, Gateway, Tooltip am Port

1. Gerätedialog: Subnetzmaske „/24“ → darunter „= 255.255.255.0 /24 · Netz 192.168.1.0/24“ (bei IP 192.168.1.10); „255.255.0.0“ → „/16“; „255.0.255.0“ → Fehlermeldung, OK bleibt im Dialog.
2. Gateway außerhalb des Netzes → orange Hinweis (speichern geht trotzdem); ungültiges Gateway (z. B. 192.168.1) → Fehler.
3. Box auf dem Blatt: „192.168.1.10/24“ und Zeile „GW 192.168.1.1“; Liste links zeigt die IP mit /24.
4. Reiter „Geräte“: Spalten Subnetzmaske und Gateway; „16“ eintippen → Feld zeigt „255.255.0.0 /16“; Ungültiges → Meldung, Feld springt zurück.
5. Speichern/Öffnen behält Maske und Gateway; Duplizieren übernimmt beide (IP bleibt leer).
6. Maus über einer Portnummer am Pfeil → Tooltip mit „102/TCP · S7“, „Server → SPS“, Verwendung und Bemerkung (ohne Bemerkung: „(keine Bemerkung)“); verschwindet beim Wegfahren, Klick oder Zoomen; in hell und dunkel lesbar.

## CSV-Export und -Import

1. Export → Regel-Freigabeliste als CSV, in Excel öffnen: Spalten Quell-/Ziel-Typ, -IP, -Subnetzmaske (255.255.255.0), -Gateway, -Zone; Umlaute korrekt.
2. Export → Geräteliste als CSV: alle Geräte, auch ohne Verbindung; Ports als „102 S7, 443 HTTPS“.
3. Import → Vorlage Regel-Freigabeliste: in Excel ausfüllen (Quelle, Ziel, Port reichen), „Speichern unter → CSV (Trennzeichen-getrennt)“, dann Import → Bericht „x neue Geräte, y neue Verbindungen“; Geräte stehen unter den vorhandenen, „Anordnen“ ordnet.
4. Dieselbe Datei nochmals importieren → „… gab es schon – übersprungen“, keine doppelten Geräte.
5. Zeile mit Port „abc“ → im Bericht „Zeile n: Ungültiger Port“, übrige Zeilen übernommen.
6. Export → Neu → Import derselben CSV → gleiche Verbindungen, Masken, Gateways, Zonen (Positionen neu).
7. Geräteliste in bestehende Anlage importieren mit geänderter IP → Gerät gleichen Namens bekommt die neue IP, leere Zellen ändern nichts.
8. Strg+Z nach dem Import → Stand vor dem Import.

## Bibliothek (0.7)

1. Menü „Bibliothek“: Speichern, Hinzuladen, Ersetzen, Bilder aus dieser Anlage übernehmen, Bilder verwalten, Standard-Gerätetypen wiederherstellen.
2. Im Gerätedialog unter „Symbol“ ein eigenes Bild laden, OK → beim nächsten Gerät steht das Bild in der Symbolauswahl (Tooltip = Dateiname).
3. Bibliothek speichern → `Bibliothek.netport-bibliothek.json`. Auf einem zweiten Rechner/Browser „Bibliothek hinzuladen“ → Meldung „Hinzugeladen: x Gerätetypen, y Bilder“; eigene Typen dort sind noch da; dieselbe Datei nochmal → „0 Gerätetypen, 0 Bilder, … schon vorhanden“.
4. Typ mit gleichem Namen, aber anderen Ports in der Kollegen-Datei → erscheint als „Name (2)“.
5. Bilder verwalten: umbenennen → Name in der Symbolauswahl geändert; löschen → Geräte mit diesem Bild zeigen es weiter.
6. Alte `Geraetepool.netport-pool.json` und PortCheck-`AutoRules.json` über „Bibliothek ersetzen“ → lädt (Rückfrage vorher).
7. Standard-Gerätetypen wiederherstellen → 18 Standardtypen, eigene Bilder weiterhin in der Symbolauswahl.

## Darstellung (0.7)

1. Anordnen → „Darstellung …“: Geräterahmen dünn/normal/kräftig; Linienstärke unter „Verbindungslinien …“ → Blatt ändert sich sofort; Strg+Z nimmt es zurück.
2. „Kräftig“ für Linien: Pfeilspitzen größer, aber nicht klobig; ausgewählter Pfeil/Gerät bleibt sichtbar kräftiger.
3. Export → PNG und Druckansichten zeigen dieselben Stärken wie das Blatt.
4. Anlage speichern, neu öffnen → Strichstärken sind wieder da; alte Anlage ohne Einstellung → normal.

## Symbole (0.7)

1. Symbolauswahl zeigt die acht neuen Symbole (Industrieroboter, NAS, Backup, USV, Drucker, WLAN-AP, Barcode-/RFID-Leser, Antrieb) in Hell und Dunkel gut erkennbar, auch im PNG.
2. AutoRules mit Namen wie „Synology NAS“, „KUKA Roboter“, „Backup-Server“ laden → passende Symbole werden vorgeschlagen.

## Anschlüsse (0.8)

1. Gerät öffnen (✎): ein Block „Anschluss X1“ mit IP, Maske, Gateway, Zone, Ports – sieht aus wie bisher; Kasten ohne „X1“.
2. „+ Anschluss“ → X2; IP 192.168.125.2, Maske 24, Port 502 → Netzinfo im X2-Block zeigt 192.168.125.0/24; OK → Kasten zeigt „X1 …“ und „X2 192.168.125.2/24 ⇢ 502“.
3. Zwei Anschlüsse mit gleicher Bezeichnung oder ungültiger Maske → Meldung mit dem Anschlussnamen, Dialog bleibt offen.
4. Vom Kreis eines anderen Geräts auf die X2-Zeile ziehen → Dialog mit „Anschluss Ziel: X2“, Haken zeigen die Ports von X2; auf X1 umstellen → Haken wechseln.
5. Pfeil setzt an der Zeile von X2 an – auch mit „Rechtwinklige Linien“; zwei Verbindungen zu X1 und X2 = zwei Pfeile.
6. Tabelle unten: Spalten „Quell-Anschl./Ziel-Anschl.“ nur, solange ein Gerät mehrere Anschlüsse hat; Anschluss dort ändern → Pfeil wandert.
7. Anschluss mit Verbindungen entfernen (×) → Hinweis, nach OK hängen die Verbindungen am verbleibenden Anschluss.
8. Gerätetabelle: bei mehreren Anschlüssen IP/Maske/Gateway/Zone gesperrt (Tooltip), Ports je Anschluss in eigener Zeile („X1: …“, „X2: …“).
9. Export → Regel-Freigabeliste CSV: Spalten Quell-/Ziel-Anschluss, IP/Maske vom Anschluss; Druckansicht: „X2 192.168.125.2/24“ in der IP-Spalte.
10. Export → Geräteliste CSV: eine Zeile je Anschluss; Import derselben Datei in eine leere Anlage → gleiche Anschlüsse.
11. Typ „+ Typ“ mit zwei Anschlüssen und Ports anlegen (keine IP-Felder) → Gerät aus diesem Typ hat X1/X2 mit den Ports; Bibliothek speichern/hinzuladen behält die Anschlüsse.
12. Anlage aus 0.7 öffnen → alle Geräte haben X1 mit ihren bisherigen Werten; speichern und in 0.7 öffnen → X1-Werte sind da.

## Andocken je Anschluss, Trennlinien, Port-Farben (0.8)

1. Gerät mit X1/X2/X3: zwischen Kopf und jedem Anschlussblock Abstand mit gestrichelter Trennlinie; Gerät mit einem Anschluss unverändert.
2. Rechts am Kasten je Anschluss ein Kreis auf Höhe seines Blocks; vom X2-Kreis auf ein Gerät ziehen → Dialog mit „Anschluss Quelle: X2“ vorgewählt.
3. Eingehende Pfeile kommen links am Block ihres Anschlusses an, ausgehende gehen rechts davon ab – gerade und rechtwinklig.
4. Mehrere Pfeile am selben Anschluss liegen nebeneinander innerhalb des Blocks (nicht übereinander).
4a. Identische Verbindungen (gleiche Ports und Verwendung, z. B. zwei Server mit 3389 „Fernwartung“) auf denselben Anschluss teilen sich einen Andockplatz; rechtwinklig mit Auffächern laufen sie als ein Strang hinein.
5. Gerade Linien: Ziel links von einem rechts abgehenden Pfeil → Linie läuft unter/über dem Kasten herum, nicht hindurch.
6. Ports im Kasten (⇢ Eingang, ↗ Ausgang) mit Verbindung erscheinen fett in der Farbe ihrer Verwendung, wie am Pfeil; Farbe in der Legende ändern → Port im Kasten ändert mit. Ports ohne Verbindung bleiben grau.
7. Druck/PNG: Trennlinien und farbige Ports sind mit drauf.

## Links ein, rechts aus für alle Geräte; Leiste ausblenden (0.8.2)

1. Gerät mit einem Anschluss: eingehende Pfeile kommen links an, ausgehende gehen rechts ab (gerade und rechtwinklig); Ziel links vom Quellgerät → Linie läuft außen herum.
2. Anordnen → Verbindungslinien … → „Pfeile links ein, rechts aus (alle Geräte)“ ausschalten → Geräte mit einem Anschluss nehmen wieder die günstigste Seite; Geräte mit mehreren Anschlüssen docken weiter am Anschluss an. Einstellung wird mit der Anlage gespeichert, Strg+Z nimmt sie zurück.
3. Leiste: Knopf ⇤ oben rechts im Gerätepool → Leiste verschwindet, links bleibt ein schmaler Streifen „Gerätepool“, das Blatt wird breiter.
4. Maus auf den Streifen (oder antippen) → Leiste klappt über dem Blatt auf; Typ anklicken oder aufs Blatt ziehen funktioniert; Maus weg bzw. aufs Blatt tippen → klappt wieder zu.
5. In der aufgeklappten Leiste 📌 → wieder angepinnt. Nach Neuladen bleibt die Wahl erhalten.

## Pfeil-Ziel ziehen (0.8)

1. Pfeil anklicken → an der Spitze ein runder Griff; ohne Auswahl kein Griff; nicht in PNG/Druck.
2. Griff auf ein anderes Gerät ziehen (gestrichelte Vorschau) → alle Ports des Pfeils hängen dort; Strg+Z → zurück.
3. Griff auf die X2-Zeile eines Geräts mit mehreren Anschlüssen → Ziel-Anschluss X2.
4. Griff auf die Quelle → Meldung, nichts ändert sich; Ziel hat den Port schon → Meldung, diese Verbindung bleibt.
5. Mit dem Finger (Tablet) dasselbe.

## Überlange Texte in der Box; IP-Feld begrenzt

1. Anlage mit einem Gerät öffnen, dessen IP sehr lang ist (z. B. versehentlich eingefügter Seitentext) → Box bleibt kompakt, die IP-Zeile endet nach drei Zeilen mit „…“.
2. Mit der Maus auf die gekürzte Zeile zeigen → Tooltip mit dem vollen Text.
3. Gerätedialog und Gerätetabelle: in das IP-Feld einen langen Text einfügen → es werden höchstens 45 Zeichen übernommen.
4. Lange Portlisten werden weiterhin vollständig umgebrochen, nicht gekürzt.

## Zoomleiste; Tabellen mit vielen Einträgen

1. Unten rechts auf dem Blatt: − / + zoomen um die Blattmitte, die Prozentzahl läuft mit (auch beim Mausrad und mit zwei Fingern), Klick darauf → 100 %, Rahmen-Symbol → alle Geräte sichtbar. Leiste erscheint nicht in PNG/Druck.
2. Gerät mit vielen Ports bzw. mehreren Anschlüssen: Reiter „Geräte“ bricht die Ports um (je Anschluss eine Zeile), Name, IP usw. bleiben lesbar.
3. Fenster schmal ziehen → Tabelle scrollt waagerecht statt Spalten zusammenzuschieben; die Reiter bleiben stehen.

## Exporte wie auf dem Blatt

1. Gerät mit mehreren Anschlüssen: PNG und Druckansicht zeigen die Trennlinien zwischen den Anschlüssen und die farbigen, fetten Ports wie das Blatt.
2. Gerät mit überlanger IP (ältere Datei): CSV-Exporte und gedruckte Freigabeliste kürzen sie auf 45 Zeichen mit „…“; eine Meldung nennt Gerät und Anschluss.

## Excel-Import und -Export (.xlsx)

1. Export → Excel-Mappe: öffnet in Excel ohne Reparaturmeldung; Blätter „Regel-Freigaben“ und „Geräteliste“, Kopfzeile fett und fixiert, Filter aktiv; Ports sind Zahlen.
2. Mappe in Excel ändern, speichern, importieren → Bericht nennt beide Listen; Strg+Z nimmt alles zurück.
3. Import → Vorlage Excel-Mappe ausfüllen und importieren.
4. Datei im alten .xls-Format oder mit Kennwort → verständliche Meldung, nichts geändert.
5. Zeile mit überlanger IP oder „…“ am Ende → nicht übernommen, Bericht nennt Blatt und Zeile.

## Bemerkung in der Gerätebox

1. Anordnen → Darstellung → „Bemerkung der Geräte anzeigen“ → Bemerkung steht kursiv unter dem Typ; Strg+Z nimmt sie wieder weg. PNG und Druck zeigen sie ebenso.
2. Lange Bemerkung → nach drei Zeilen „…“, Tooltip mit vollem Text; das Gerät lässt sich auch an dieser Zeile ziehen.
3. Speichern und wieder öffnen → Wahl bleibt.

## Dateidialoge im Projektordner (Chrome/Edge, lokal oder https)

1. Anlage über „Öffnen“ laden → Export (Excel, CSV, PNG), Vorlage, Bibliothek: Speichern-Dialog startet im Ordner der Anlage; Import ebenso.
2. Dialog abbrechen → nichts geschrieben, keine Meldung. Zieldatei in Excel geöffnet → verständliche Meldung.
3. Nach „Neu“ oder in Firefox → Export landet im Download-Ordner.

## Mehrfachauswahl, Kopieren, Einfügen, Duplizieren

1. Strg+Klick auf zwei Geräte (Blatt und Liste links) → beide markiert; Umschalt+Ziehen auf leerer Fläche zieht einen Rahmen; Strg+A wählt alle.
2. Gewählte Geräte gemeinsam ziehen → alle wandern, ein Strg+Z; Entf löscht alle.
3. Roboter wählen, Strg+D → „Roboter 2“ mit denselben Verbindungen, IPs leer.
4. Zelle wählen, Strg+C, zweites Fenster (auch anderer Browser) mit anderer Anlage, Strg+V → Geräte mit IPs und Verbindungen; Verbindung zu einem Gerät, das dort nicht existiert → Hinweis „weggelassen“.
5. Strg+C/Strg+V in Eingabefeldern kopiert weiter Text; Kopie in Excel eingefügt → Tabelle.

## Verbindungslinien (0.10)

1. Menü Anordnen: Anordnungen, Gruppen (Häkchen), „Gruppen einstellen …“, „Verbindungslinien …“, „Darstellung …“, „Ansicht einpassen“ – sonst nichts.
2. Verbindungslinien …: Linienart wechseln → Blatt zeigt sie sofort; Abbrechen oder Esc → wie vorher, kein Strg+Z-Schritt; OK → ein Strg+Z-Schritt.
3. Knickabstand 12 → 60: Pfeile laufen weiter gerade aus dem Gerät, bevor sie abbiegen (ankommend und abgehend); zwei nah gegenüberstehende Geräte → Knick in der Mitte der Lücke, kein Haken; Gerät direkt daneben → Linie knickt früher und wird trotzdem gefunden.
4. „Abgerundet“: Ecken als Bögen; Eckenradius 2 → 40 sichtbar; Auffächern wirkt weiter.
5. „Geschwungen“: weiche Kurven, Pfeilspitze zeigt ins Ziel; Beschriftung auf der Kurve; Gerät ziehen → Kurven folgen.
6. PNG und Druck zeigen dieselbe Linienart; Speichern und wieder öffnen → Wahl bleibt.
7. Gruppen einstellen … ohne Gruppen: Hinweis statt Reihenfolge, Abstände und Rahmen trotzdem einstellbar.

## Handbuch (0.11)

1. Knopf **?** oben rechts → großes Fenster: links Inhaltsverzeichnis, rechts der Text; beide scrollen getrennt, Tabellen und Hinweiskästen gut lesbar.
2. Eintrag im Inhaltsverzeichnis anklicken → Text springt zum Abschnitt, die Adresse in der Adresszeile ändert sich nicht.
3. Esc, × oder Klick neben das Fenster → schließt. **F1** öffnet es wieder (nicht die Browser-Hilfe).
4. Dunkelmodus → Handbuch dunkel und gut lesbar (Code, Tabellenköpfe, Hinweise).
5. Schmales Fenster (unter 700 px) → nur der Text, ohne Inhaltsverzeichnis.

## Excel: Gerätedaten nur einmal (0.12)

1. Import → „Vorlage: Excel-Mappe mit beiden Listen“ in Excel öffnen → erstes Blatt „Geräteliste“, zweites „Regel-Freigaben“ mit nur Quelle, Quell-Anschluss, Ziel, Ziel-Anschluss, Port, Protokoll, Dienst, Verwendung, Bemerkung.
2. In der Geräteliste zwei Geräte eintragen (eins mit zwei Zeilen X1/X2) → in „Regel-Freigaben“ zeigt die Zelle unter „Quelle“ ein Aufklappfeld mit den Namen und einen Hinweis; Protokoll bietet nur TCP/UDP.
3. Unbekannten Namen eintippen → Excel warnt, lässt ihn aber zu.
4. Ausgefüllte Vorlage importieren → Geräte mit IP/Zone aus der Geräteliste, Verbindungen am richtigen Anschluss.
5. Export → Excel-Mappe: In „Regel-Freigaben“ sind Quell-/Ziel-IP, -Maske, -Gateway, -Zone und -Typ Formeln. IP in der Geräteliste ändern → Regel-Freigaben zeigen sofort die neue IP. Speichern, wieder importieren → neue IP übernommen.
6. Dieselbe Mappe in LibreOffice öffnen → Werte und Aufklapplisten ebenso.

## Notfallkopie je Tab (0.12.2)

1. Zwei Tabs öffnen, in beiden ein Gerät anlegen, in Tab B speichern, Tab A schließen (Warnung bestätigen) → beim nächsten Öffnen wird der Stand von Tab A angeboten.
2. Nach „OK“ und Speichern erscheint beim nächsten Öffnen keine Frage mehr.

## Prüfen, Englisch, zuletzt geöffnet, Hostname, DHCP (0.14)

1. Zwei Geräte mit gleicher IP anlegen → „Prüfen“ meldet einen Fehler; Klick darauf → Gerät ist ausgewählt und in der Blattmitte.
2. Datei öffnen, eine zweite öffnen → ▾ zeigt beide, neueste oben. Browser neu starten, Eintrag wählen → Browser fragt um Erlaubnis, danach schreibt Strg+S in dieselbe Datei.
3. Datei im Explorer umbenennen → Eintrag wählen → Meldung, Eintrag ist weg.
4. Knopf DE → English, mit ungespeicherter Änderung → keine Rückfrage, Stand und Dateiname bleiben, Oberfläche und Handbuch englisch. Strg+S schreibt weiter in die Datei.
5. Auf Englisch exportierte Excel-Mappe auf Deutsch importieren und umgekehrt → gleiche Anlage.
6. DHCP ankreuzen → Blatt zeigt „DHCP“; mit IP „… (DHCP)“. Druck der Freigabeliste: Hostname neben der IP, nichts läuft aus der Spalte.

## Auswahlfelder (0.14.1)

1. Gerätetabelle: ausgefülltes Zonenfeld anklicken → alle Zonen stehen zur Auswahl, die eigene mit ✓. Eine andere wählen → übernommen, ein Strg+Z nimmt es zurück.
2. Im Feld tippen → passende Werte oben, die übrigen darunter.
3. Dasselbe im Gerätedialog mit ↓ und Enter → Wert übernommen, Dialog bleibt offen. Esc schließt erst die Liste, dann den Dialog.
4. Neue Verwendung in der Zeile für neue Verbindungen eintippen, dann das Verwendungsfeld einer vorhandenen Zeile anklicken → der neue Wert steht zur Auswahl (0.14.2).
5. Neue Zone eintippen und gleich das Zonenfeld darunter anklicken → die Eingabe bleibt stehen und steht dort zur Auswahl.
6. iPad: Zonenfeld einer unteren Zeile antippen → Tastatur klappt auf, Liste steht vollständig darüber; Wert antippen → übernommen (0.14.3).

## Netze (0.16, ohne NAT)

1. Bestehende Anlage öffnen → Reiter „Netze“ → „Aus vorhandenen Adressen vorschlagen …“ → Netze stimmen; ein Strg+Z nimmt alles zurück.
2. Gerätedialog einer SPS mit zwei Anschlüssen: Netz an X1 und X2 wählen → Maske und Zone gesperrt, Gateway vorbelegt.
3. Zwei Netze mit demselben Bereich anlegen, je ein Gerät mit derselben IP → „Prüfen“ meldet weder Netze noch IP; beide im selben Netz → „mehrfach vergeben“.
4. Datei aus 0.15 mit IPs außen öffnen → Hinweis, dass sie weggelassen wurden; übrige Daten unverändert.
5. Excel-Mappe in **Excel** öffnen: „Netzübergang“ stimmt; Netz in der Geräteliste ändern → der Übergang zieht mit.

## Geschwungene Linien (0.17)

1. Neue Anlage, zwei Geräte verbinden → Linie ist geschwungen; Datei mit gespeicherter Linienart „Gerade“ öffnen → bleibt gerade.
2. Mehrere Quellen weit über und unter dem Ziel → alle Pfeile laufen waagerecht ein, die Spitzen sind einzeln zu erkennen.
3. Ziel links von der Quelle → Bogen um beide Geräte.
4. Pfeil wählen, Spitze auf ein anderes Gerät ziehen → Verbindung hängt um.
