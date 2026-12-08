// Firewall-Freigabeliste: eine Zeile je Verbindung, so wie die Kunden-IT sie braucht.
import { PORT_NAMEN } from './pool.js';

export const SPALTEN = ['Nr.', 'Quelle', 'Quell-IP', 'Quell-Zone', 'Ziel', 'Ziel-IP', 'Ziel-Zone', 'Port', 'Protokoll', 'Dienst', 'Zweck', 'Bemerkung'];

const vergleich = (a, b) => a.localeCompare(b, 'de', { sensitivity: 'base', numeric: true });

export function freigabeZeilen(project) {
  const geraete = new Map(project.devices.map((d) => [d.id, d]));
  const dienst = (ziel, c) => ziel.ports.find((p) => p.port === c.port && p.protokoll === c.protokoll)?.bezeichnung
    || PORT_NAMEN[c.port] || '';
  return project.connections
    .map((c) => ({ c, von: geraete.get(c.von), nach: geraete.get(c.nach) }))
    .filter((z) => z.von && z.nach)
    .sort((x, y) => vergleich(x.von.name, y.von.name) || vergleich(x.nach.name, y.nach.name)
      || x.c.port - y.c.port || vergleich(x.c.protokoll, y.c.protokoll))
    .map(({ c, von, nach }, i) => [
      String(i + 1), von.name, von.ip, von.zone, nach.name, nach.ip, nach.zone,
      String(c.port), c.protokoll, dienst(nach, c), c.zweck, c.bemerkung,
    ]);
}

const feld = (wert) => {
  const s = String(wert ?? '');
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(kopf, zeilen) {
  return '﻿' + [kopf, ...zeilen].map((z) => z.map(feld).join(';') + '\r\n').join('');
}
