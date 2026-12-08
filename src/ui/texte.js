// Alle sichtbaren Texte an einer Stelle – falls die Oberfläche später mehrsprachig wird
// (wie bei PortCheck), muss nur diese Tabelle wachsen.
export const T = {
  anlage: 'Anlage', kunde: 'Kunde', bearbeiter: 'Bearbeiter', datum: 'Datum',
  neu: 'Neu', oeffnen: 'Öffnen', speichern: 'Speichern', pool: 'Pool', ausgabe: 'Ausgabe',
  rueckgaengig: 'Rückgängig (Strg+Z)', wiederholen: 'Wiederholen (Strg+Y)',
  geraetepool: 'Gerätepool', typHinzufuegen: '+ Typ', geraete: 'Geräte', keineGeraete: 'Noch keine Geräte – Typ oben anklicken.',
  bearbeiten: 'Bearbeiten', loeschen: 'Löschen', blattPlatzhalter: 'Grafik folgt',
  verbindungen: 'Verbindungen', quelle: 'Quelle', ziel: 'Ziel', port: 'Port', protokoll: 'Protokoll',
  dienst: 'Dienst', zweck: 'Zweck', bemerkung: 'Bemerkung', hinzufuegen: 'Hinzufügen', bitteWaehlen: '– wählen –',
  name: 'Name', typ: 'Typ', ip: 'IP / Netz', zone: 'Zone', eingangsports: 'Eingangsports', bezeichnung: 'Bezeichnung',
  portPlus: '+ Port', ok: 'OK', abbrechen: 'Abbrechen',
  dlgGeraet: 'Gerät bearbeiten', dlgVerbindung: 'Verbindung bearbeiten', dlgTypNeu: 'Gerätetyp anlegen', dlgTyp: 'Gerätetyp bearbeiten',
  typLoeschenFrage: (n) => `Gerätetyp „${n}“ aus dem Pool löschen? Vorhandene Geräte behalten ihre Ports.`,
};

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (z) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[z]));
