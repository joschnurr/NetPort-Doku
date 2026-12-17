# Bemerkung in der Gerätebox, Dateidialoge im Projektordner

Stand 2026-12-17, vom Nutzer freigegeben.

## Bemerkung
- Dialog „Darstellung“: Häkchen „Bemerkung der Geräte anzeigen“, aus als Vorgabe, gilt je Anlage (`darstellung.bemerkung`, Zusatzfeld ohne neue formatVersion).
- Zeile unter dem Typ, kursiv, höchstens 3 Zeilen, Rest „…“ mit Tooltip; auch in PNG und Druck. Anordnen rechnet mit der größeren Box, vorhandene Positionen bleiben.
- Verworfen: Häkchen je Gerät – müsste überall einzeln gepflegt werden.

## Projektordner
- Ist die Projektdatei über den Dateidialog bekannt, öffnen Export, Vorlagen, Import, Bibliothek, „Öffnen“ und „Speichern unter …“ den Dialog in ihrem Ordner (`startIn: dateiHandle`).
- Sonst (noch nicht gespeichert, Firefox, http): Export als Download, Import über die normale Dateiauswahl.
- Verworfen: Ordner einmalig freigeben und ohne Dialog schreiben – braucht Schreibrecht auf den ganzen Ordner und überschreibt still.
- PDF: Ort bestimmt der Druckdialog des Browsers.
