// Alle sichtbaren Texte an einer Stelle – falls die Oberfläche später mehrsprachig wird
// (wie bei PortCheck), muss nur diese Tabelle wachsen.
export const T = {
  anlage: 'Anlage', kunde: 'Kunde', bearbeiter: 'Bearbeiter', datum: 'Datum',
  neu: 'Neu', oeffnen: 'Öffnen', speichern: 'Speichern', pool: 'Pool', ausgabe: 'Ausgabe',
  rueckgaengig: 'Rückgängig (Strg+Z)', wiederholen: 'Wiederholen (Strg+Y)',
  thema: 'Hell/Dunkel', themaSystem: 'Wie das System', themaHell: 'Hell', themaDunkel: 'Dunkel',
  legende: 'Zwecke', farbeAendern: (z) => `Farbe für „${z}“ ändern`,
  geraetepool: 'Gerätepool', typHinzufuegen: '+ Typ', geraete: 'Geräte', keineGeraete: 'Noch keine Geräte – Typ oben anklicken.',
  bearbeiten: 'Bearbeiten', loeschen: 'Löschen',
  verbindungen: 'Verbindungen', quelle: 'Quelle', ziel: 'Ziel', port: 'Port', protokoll: 'Protokoll',
  dienst: 'Dienst', zweck: 'Zweck', bemerkung: 'Bemerkung', hinzufuegen: 'Hinzufügen', bitteWaehlen: '– wählen –',
  name: 'Name', typ: 'Typ', ip: 'IP / Netz', zone: 'Zone', eingangsports: 'Eingangsports', bezeichnung: 'Bezeichnung',
  portPlus: '+ Port', ok: 'OK', abbrechen: 'Abbrechen',
  dlgGeraet: 'Gerät bearbeiten', dlgVerbindung: 'Verbindung bearbeiten', dlgTypNeu: 'Gerätetyp anlegen', dlgTyp: 'Gerätetyp bearbeiten',
  portsDesZiels: 'Eingangsports des Ziels', zielOhnePorts: 'Das Ziel hat keine Eingangsports – Port unten eintragen.', weitererPort: 'Weiterer Port',
  keinPortGewaehlt: 'Bitte mindestens einen Port ankreuzen oder eintragen.',
  poolLaden: 'Pool laden (Netzplan-Pool oder PortCheck-AutoRules) …', poolSpeichern: 'Pool speichern', poolStandard: 'Standard-Pool wiederherstellen',
  csv: 'Freigabeliste als CSV (Excel)', png: 'Grafik als PNG', druckUebersicht: 'Drucken/PDF: Übersicht', druckFreigabe: 'Drucken/PDF: Freigabeliste', druckDoku: 'Drucken/PDF: Dokumentation (beides)',
  verwerfenFrage: 'Es gibt ungespeicherte Änderungen. Trotzdem verwerfen?',
  poolStandardFrage: 'Eigenen Pool durch den Standard-Pool ersetzen? Vorhandene Geräte behalten ihre Ports.',
  wiederherstellenFrage: (n) => `Letzten Stand${n ? ` („${n}“)` : ''} aus dem Browser wiederherstellen? Er wurde nicht als Datei gespeichert.`,
  dateiNichtLesbar: 'Die Datei konnte nicht gelesen werden.', pngFehler: 'Das PNG konnte nicht erzeugt werden.',
  ohneName: 'Anlage ohne Namen', erstelltMit: 'Erstellt mit Netzplan', freigaben: 'Firewall-Freigaben',
  pdfHinweis: 'Für ein PDF im Druckdialog „Als PDF speichern“ bzw. „Microsoft Print to PDF“ wählen.',
  typLoeschenFrage: (n) => `Gerätetyp „${n}“ aus dem Pool löschen? Vorhandene Geräte behalten ihre Ports.`,
};

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (z) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[z]));
