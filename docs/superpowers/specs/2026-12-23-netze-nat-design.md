# Netze verwalten, lokale Maschinennetze und 1:1-NAT (Schritt 1, v0.15.0)

> Überholt seit 0.16.0: NAT, lokale Netze, „Hinter“ und die Überschneidungsprüfung sind auf Wunsch wieder entfernt.

Stand: freigegeben am 23.12.2026.

**Vorgaben vom 23.12.2026:**
- NAT wird nur für die Fernwartung verwendet, also nur eingehend. Der Produktionsverkehr läuft
  über die eigene IP des Geräts im Produktionsnetz, nicht über NAT.
- Die äußeren IPs liegen im Produktionsnetz. Die Firewall sieht den Zugriff auf die äußere IP, sie
  gehört also in die Freigabeliste.

## Wozu

Eine Anlage besteht aus mehreren Netzen (Server, Produktion, je Maschine ein lokales Netz, z. B.
Profinet). NetPort Doku kennt bisher nur Adressen: Maske, Gateway und Zone stehen an jedem
Anschluss einzeln, die Zone ist freier Text ohne Bezug zur IP.

Mehrere Maschinen nutzen intern dieselben IPs und sind über **1:1-NAT** erreichbar. Daraus folgt:

- Die Freigabeliste nennt für ein Ziel hinter NAT die interne IP. Die Firewall braucht die äußere.
- Gleiche interne IPs gelten als Fehler, solange die Zonen nicht verschieden sind, und zwei
  Maschinennetze mit gleichem Bereich gelten als dasselbe Netz.
- Beim Duplizieren einer Maschine werden alle vergebenen IPs geleert, auch die internen.

## Ziele

1. Netze einmal je Anlage pflegen und am Anschluss auswählen.
2. Lokale Netze mit gleichem Adressbereich sauber trennen.
3. Freigabeliste mit der Adresse, die für die Regel gilt.
4. Maschine samt lokalem Netz duplizieren.
5. NAT-Liste „außen → innen“ je Maschine ausgeben.

## Nicht-Ziele

- Portweiterleitung (eine äußere IP, Unterscheidung über den Port).
- NAT hinter NAT: Ein lokales Netz hängt immer an einem normalen Netz.
- Switch-Ports, Routing-Tabellen, vollständige IP-Verwaltung, zyklischer Profinet-Verkehr.
- Schritt 2 (eigener Entwurf): Farben und Gruppen nach Netz, Filter in der Tabelle, nächste freie
  IP, gedruckte Netzübersicht.

Netze bleiben freiwillig. Eine Anlage ohne Netze sieht aus und verhält sich wie bisher.

## Daten

Neu in der Anlage (Zusatzfeld, gleiche `formatVersion`):

```
netze: [{ id, name, adresse, praefix, gateway, vlan, zone, lokal, hinter }]
```

- `name`: Pflicht, eindeutig ohne Beachtung der Groß-/Kleinschreibung.
- `adresse`/`praefix`: Netzadresse; eine Eingabe wie `10.10.20.5/24` wird zu `10.10.20.0/24`.
- `gateway`, `vlan` (1–4094) und `zone`: freiwillig. Das Gateway muss im Bereich liegen.
- `lokal: true`: Maschinennetz. `hinter`: ID des normalen Netzes, in dem die äußeren IPs liegen,
  oder leer (kein Zugang von außen).

Neu am Anschluss: `netz` (ID oder leer) und `ipAussen` (IPv4, nur bei lokalem Netz mit `hinter`).

**Das Netz ist führend.** `maske` und `zone` des Anschlusses bleiben als Kopie stehen, wie heute die
Gerätefelder als Spiegel des ersten Anschlusses. So laufen bestehende Stellen weiter.
- Maske: kommt immer aus dem Netz.
- Zone: kommt aus dem Netz. Hat das Netz keine, bleibt sie am Anschluss frei.
- Gateway: wird beim Zuordnen vorbelegt, darf aber abweichen oder leer sein. Ändert sich das
  Gateway des Netzes, ändern sich nur Anschlüsse, die noch den alten Wert haben.

**Ältere Programmversionen** öffnen die Datei und zeigen Maske, Gateway und Zone. Speichern sie die
Datei, gehen Netze und äußere IPs verloren.

## Regel-Adresse

NAT gilt nur eingehend, übersetzt wird also nur das Ziel einer Verbindung:

| Lage | Adresse für die Regel |
|---|---|
| Anschluss in einem normalen Netz oder ohne Netz | eigene IP |
| lokal, Gegenstelle im selben lokalen Netz | eigene IP (intern) |
| Ziel lokal, Quelle außerhalb | äußere IP |
| Ziel lokal, Quelle außerhalb, äußere IP fehlt | „NAT-IP fehlt“ statt der internen IP |
| Quelle lokal, Ziel außerhalb | eigene IP, dazu eine Warnung in „Prüfen“ |

„NAT-IP fehlt“, weil eine sichtbare Lücke besser ist als eine falsche Freigabe. Die Warnung bei
lokaler Quelle: Ein Gerät, das nur im lokalen Netz hängt, hat keinen Weg nach außen. Meist ist
der falsche Anschluss gewählt (X2 lokal statt X1 im Produktionsnetz).

**Netzübergang:** „Server → Maschine 1“, bei gleichem Netz „intern“, leer, wenn eine Seite kein
Netz hat. „Intern“ heißt: läuft normalerweise nicht über die Firewall.

## Oberfläche

**Dritter Reiter „Netze“** neben Verbindungen und Geräte, bedient wie die Geräteliste:

```
Name        Bereich          Gateway      VLAN  Zone        Lokal  Hinter  Geräte
Server      10.10.10.0/24    10.10.10.1   10    Server      –      –       4
Prod        10.10.20.0/24    10.10.20.1   20    Produktion  –      –       7
Maschine 1  192.168.0.0/24                      Maschine 1  ✓      Prod    5
[ + Netz ]  [ Aus vorhandenen Adressen vorschlagen … ]
```

- **Löschen** fragt nach, wenn Anschlüsse zugeordnet sind. Maske, Gateway und Zone bleiben dort
  stehen, nur Zuordnung und äußere IP entfallen. Ein Rückgängig-Schritt.
- **Vorschlagen** fasst Anschlüsse ohne Netz nach Bereich und Zone zusammen und zeigt eine Liste
  zum Ankreuzen, Benennen und Markieren als lokal. Kommt derselbe Bereich in mehreren Zonen vor,
  ist „lokal“ vorbelegt. Anschlüsse ohne gültige IP und Maske bleiben außen vor.

**Gerätedialog, je Anschluss:** Auswahl „Netz“ über der IP. Mit Netz sind Maske und, falls vom Netz
vorgegeben, Zone nur Anzeige. Bei lokalem Netz mit `hinter` erscheint „IP außen (NAT, Prod)“.

**Geräteliste:** Spalte „Netz“, sobald es Netze gibt.

**NAT-Adressen:** Unter der Netzliste steht je Anschluss in einem lokalen Netz mit `hinter` eine Zeile
mit Gerät, Anschluss, IP innen und eingebbarer „IP außen“. So lassen sich nach dem Duplizieren alle
äußeren IPs untereinander eintragen. (Nicht in der Geräteliste: Dort sind Geräte mit mehreren
Anschlüssen gesperrt, und eine SPS mit X1 im Produktionsnetz und X2 lokal ist der Normalfall.)

**Blatt:** Unter der IP steht bei gesetzter äußerer IP eine Zeile „außen 10.10.20.51“.

## Prüfen

- Gleiche IP im selben Netz: Fehler. In verschiedenen Netzen: keine Meldung bei lokalen Netzen,
  sonst Fehler. Ist eine Seite ohne Netz, gilt die bisherige Regel mit den Zonen.
- Neu als Fehler: IP liegt nicht im gewählten Netz. Äußere IP liegt nicht im Netz „hinter“. Äußere
  IP ist doppelt oder dort schon an ein Gerät vergeben. Zwei normale Netze überschneiden sich.
- Neu als Warnung: Verbindung von außen, aber die äußere IP fehlt. Lokales Netz ohne `hinter` wird
  von außen angesprochen. Ein lokaler Anschluss baut eine Verbindung nach außen auf.
- „Selbes Netz“ (Gateway-Prüfung, Vorschlag des Anschlusses beim Verbinden) richtet sich nach der
  Zuordnung, wenn beide Seiten ein Netz haben, sonst wie bisher nach IP und Maske.
- DHCP-Anschlüsse ohne feste IP sind von den Bereichsprüfungen ausgenommen.

## Kopieren, Einfügen, Duplizieren

Belegt ist eine IP nur noch innerhalb ihres Netzes. Äußere IPs zählen im Netz „hinter“ mit.

- **Alle Anschlüsse eines lokalen Netzes sind ausgewählt** (ganze Maschine samt NAT-Router): Die
  Kopie bekommt ein neues lokales Netz („Maschine 2“), interne IPs bleiben, vergebene äußere IPs
  werden geleert. Trägt das Netz eine Zone mit seinem eigenen Namen, wird auch sie umbenannt.
- **Nur ein Teil ist ausgewählt** (z. B. eine zweite SPS für dieselbe Maschine): Die Kopie bleibt im
  Netz, vergebene IPs werden geleert wie bisher.
- **Andere Anlage:** Normale Netze werden über Name und Bereich wiedererkannt, sonst mitgebracht.
  Lokale Netze kommen immer als eigenes Netz dazu.
- Die Meldung nach dem Einfügen nennt neue Netze und die Zahl der geleerten IPs.

## Excel, CSV, Druck

**Regel-Freigabeliste:** neue Spalten „Netzübergang“ und „Ziel-IP für Regel“ direkt nach „Nr.“. Für
die Quelle gilt immer die vorhandene Spalte „Quell-IP“. Die vorhandenen IP-Spalten behalten ihre Bedeutung (IP am Gerät). Beim Import
werden die neuen Spalten ignoriert. Stünde die äußere IP in der alten Spalte, würde ein
Rückimport die interne IP am Gerät überschreiben. In Excel rechnet eine Formel die Regel-IP aus.

**Geräteliste:** neue Spalten „Netz“ und „IP außen“, die auch eingelesen werden.

**Excel-Mappe:** neue Blätter „Netze“ (wird eingelesen, ist führend) und „NAT-Liste“ (nur Ausgabe).
Ein unbekannter Netzname ohne Blatt „Netze“ wird im Importbericht gemeldet, das Gerät kommt ohne
Netz herein.

**NAT-Liste**, auch als CSV: Lokales Netz, Gerät, Anschluss, IP außen, IP innen, Netz außen, VLAN.

**Druck der Freigabeliste:** Beim Ziel steht die Regel-IP, bei NAT dahinter „(innen 192.168.0.1)“.

Neue Spalten und Blätter erscheinen nur, wenn die Anlage Netze bzw. lokale Netze hat.

## Verworfene Ansätze

- **NAT-Tabelle am Router pflegen:** näher an der Router-Einstellung, aber die Adressen einer SPS
  stünden an zwei Stellen. Die Tabelle entsteht stattdessen aus den Geräten.
- **Nur die Zone um einen Bereich erweitern:** weniger neu, aber Zone ist auch ein Begriff der
  Firewall, und eine Zone kann mehrere Netze enthalten.

## Umsetzung

- `src/core/netze.js` (neu, rein): Netze lesen und prüfen, zuordnen, Kopien nachführen, Regel-
  Adresse, Netzübergang, Vorschläge, NAT-Liste.
- `src/ui/netze-tabelle.js` (neu): Reiter und Vorschlagsdialog.
- Angepasst: `anschluesse.js`, `io.js`, `pruefung.js`, `zwischenablage.js`, `exports.js`,
  `csvimport.js`, `geometry.js`, Gerätedialog, Geräteliste, Druck, Texte DE/EN, Handbuch DE/EN,
  Test-Checkliste.
- Reihenfolge: Daten und Regel-Adresse, Reiter und Dialog, Prüfen, Duplizieren, Exporte und Import,
  Handbuch.
- Tests zuerst, mit zwei Maschinen gleicher interner IPs als durchgehendem Beispiel. Dazu: Anlage
  ohne Netze bleibt in Datei, Blatt und Exporten unverändert, Export und Rückimport ändern keine IP.
