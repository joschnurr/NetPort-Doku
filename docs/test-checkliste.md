# Test-Checkliste (manuell, im Browser)

Die automatischen Tests (`npm test`) prüfen die Abläufe in jsdom. Was jsdom nicht kann –
echte Darstellung, Maus, Datei-Dialoge, Drucken – wird hier von Hand in **Chrome und Edge**
geprüft, jeweils mit `dist/netzplan.html` direkt per Doppelklick geöffnet (`file://`).

## Tabelle

1. Pool-Leiste „+ Typ“: Typ „ProControl“ mit Port 5900 (Bezeichnung leer lassen) und 102 anlegen → erscheint im Pool, 5900 heißt automatisch „VNC“.
2. „ProControl“ über ✎ wieder öffnen, Port 443 ergänzen, OK → Tooltip am Typ zeigt 5900, 102, 443.
3. Typ mit Port 0 speichern wollen → Dialog bleibt offen, rote Meldung „Ungültiger Port“.
4. Klick auf „Server“ → Gerät „Server“ in der Geräteliste mit 3389/TCP; zweiter Klick → „Server 2“.
5. Gerät über ✎ öffnen, „+ Port“, 8080 eintragen, OK → Port steht unter dem Gerät.
6. Klick auf „SPS“, in der Tabelle unten Quelle „Server“, Ziel „SPS“ wählen → Port-Feld schlägt 102 vor.
7. Port 2001, Zweck „Produktion“, „Hinzufügen“ → Zeile erscheint, Dienst leer.
8. Dieselbe Verbindung noch einmal → rote Meldung „gibt es schon“, keine zweite Zeile.
9. Port 70000 → Meldung „Ungültiger Port“.
10. Port in einer bestehenden Zeile auf „abc“ ändern → Meldung, alter Wert kommt zurück.
11. In einer Zeile mit Tab durch Port → Zweck → Bemerkung springen und dabei ändern → Fokus bleibt erhalten.
12. Klick auf Spaltenkopf „Port“ → aufsteigend (▲), nochmal → absteigend (▼).
13. Strg+Z macht die letzte Änderung rückgängig, Strg+Y stellt sie wieder her; Knöpfe ↶/↷ ausgegraut, wenn nichts da ist.
14. Gerät in der Liste anklicken, Entf → Gerät und seine Verbindungen sind weg. Entf in einem Eingabefeld löscht nur Text.
15. Kopfleiste: Anlage/Kunde/Bearbeiter/Datum ändern → Strg+Z nimmt es zurück.
