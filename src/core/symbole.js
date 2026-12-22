// Gerätesymbole: ein eingebauter Satz schlichter Strichsymbole (24×24, nur Linien – Farbe
// kommt vom Thema) und eigene Bilder als data:-URL. Ein Symbol ist ein String: Schlüssel
// eines eingebauten Symbols, eine data:image-URL oder '' (keins). Rein und ohne DOM.
import { tr } from './sprache.js';

export const SYMBOLE = {
  server: { name: 'Server', svg: '<rect x="4" y="3" width="16" height="7" rx="1"/><rect x="4" y="14" width="16" height="7" rx="1"/><path d="M8 6.5h.01M8 17.5h.01M12 6.5h4M12 17.5h4"/>' },
  sps: { name: tr('SPS / Steuerung', 'PLC / controller'), svg: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M7 5v14M11 9h6M11 12h6M11 15h6"/>' },
  panel: { name: tr('Bedienpanel', 'Operator panel'), svg: '<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="6" y="6" width="12" height="8"/><path d="M7 17.5h2M11 17.5h2M15 17.5h2"/>' },
  maschine: { name: tr('Maschine', 'Machine'), svg: '<rect x="2" y="10" width="20" height="10" rx="1"/><circle cx="8" cy="15" r="2.5"/><path d="M14 13.5h5M14 16.5h5M5 10V6h8v4M13 7h4l2 3"/>' },
  datenbank: { name: tr('Datenbank', 'Database'), svg: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>' },
  pc: { name: tr('PC / Arbeitsplatz', 'PC / workstation'), svg: '<rect x="2" y="3" width="20" height="13" rx="1"/><path d="M8 21h8M12 16v5"/>' },
  router: { name: 'Router', svg: '<rect x="2" y="13" width="20" height="7" rx="1"/><path d="M6 16.5h.01M10 16.5h.01M7 13 5 6M17 13l2-7"/>' },
  switch: { name: 'Switch', svg: '<rect x="2" y="8" width="20" height="8" rx="1"/><path d="M5 12h1M8 12h1M11 12h1M14 12h1M17 12h2"/>' },
  firewall: { name: 'Firewall', svg: '<rect x="3" y="4" width="18" height="16"/><path d="M3 9.3h18M3 14.6h18M9 4v5.3M15 9.3v5.3M9 14.6V20"/>' },
  fernwartung: { name: tr('Fernwartung / VPN', 'Remote access / VPN'), svg: '<rect x="5" y="11" width="14" height="10" rx="1"/><path d="M8 11V7a4 4 0 0 1 8 0v4M12 15v2"/>' },
  kamera: { name: tr('Kamera', 'Camera'), svg: '<rect x="2" y="7" width="14" height="10" rx="1"/><path d="m16 10 6-3v10l-6-3"/>' },
  sensor: { name: tr('Sensor / E/A', 'Sensor / I/O'), svg: '<circle cx="12" cy="12" r="3"/><path d="M6.3 6.3a8 8 0 0 0 0 11.4M17.7 6.3a8 8 0 0 1 0 11.4"/>' },
  cloud: { name: tr('Internet / extern', 'Internet / external'), svg: '<path d="M7 19h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 9.6 4.7 4.7 0 0 0 7 19z"/>' },
  roboter: { name: tr('Industrieroboter', 'Industrial robot'), svg: '<path d="M4 21h8M6 21v-3h4v3M8 18v-5l5-4M13 9l4 3M17 12l2-2M17 12l1 3"/><circle cx="8" cy="13" r="1.5"/><circle cx="13" cy="9" r="1.5"/>' },
  nas: { name: tr('NAS / Speicher', 'NAS / storage'), svg: '<rect x="5" y="2" width="14" height="20" rx="1.5"/><path d="M8 6h8M8 10h8M8 14h8"/><path d="M9 18.5h.01M15 18.5h.01"/>' },
  backup: { name: 'Backup', svg: '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v4h-4"/><path d="M12 8v4l3 2"/>' },
  usv: { name: tr('USV', 'UPS'), svg: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="m13 6-3 6h4l-3 6"/>' },
  drucker: { name: tr('Drucker', 'Printer'), svg: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="1"/><path d="M7 14h10v7H7z"/>' },
  wlan: { name: tr('WLAN-Access-Point', 'Wi-Fi access point'), svg: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0"/><path d="M12 19.5h.01"/>' },
  leser: { name: tr('Barcode-/RFID-Leser', 'Barcode/RFID reader'), svg: '<path d="M3 7V4h3M18 4h3v3M21 17v3h-3M6 20H3v-3"/><path d="M7 8v8M10 8v8M12.5 8v8M15 8v8M17 8v8"/>' },
  antrieb: { name: tr('Antrieb / Umrichter', 'Drive / inverter'), svg: '<circle cx="12" cy="12" r="8"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3"/><path d="m9 15 3-6 3 6"/>' },
  sonstiges: { name: tr('Sonstiges', 'Other'), svg: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9.5 9.5a2.5 2.5 0 1 1 2.5 2.5v1.5M12 17h.01"/>' },
};

export const BILD_MAX = 150_000; // Zeichen der data:-URL – hält Pool- und Projektdateien klein
const BILD = /^data:image\/(png|jpeg|gif|webp|svg\+xml);base64,[A-Za-z0-9+/]+=*$/;

export const istBild = (s) => typeof s === 'string' && s.length <= BILD_MAX && BILD.test(s);
export const istSymbol = (s) => s === '' || Object.hasOwn(SYMBOLE, s) || istBild(s);
export const normalisiereSymbol = (s) => (istSymbol(s) ? s : '');

// Für Typen ohne Symbol (AutoRules, alte Pools): anhand des Namens raten.
// Reihenfolge zählt: die genaueren Begriffe zuerst („NAS Backup-Ziel“ ist ein NAS,
// „Backup-Server“ ein Backup), die allgemeinen (Server, Maschine) danach.
const RATEN = [
  [/\bnas\b|synology|qnap/i, 'nas'],
  [/backup|sicherung/i, 'backup'],
  [/roboter|robot|kuka|fanuc|\babb\b/i, 'roboter'],
  [/\busv\b|\bups\b/i, 'usv'],
  [/drucker|printer/i, 'drucker'],
  [/wlan|wi-?fi|access ?point|\bap\b/i, 'wlan'],
  [/barcode|rfid|scanner|leser|reader/i, 'leser'],
  [/umrichter|\bfu\b|antrieb|\bdrive\b|servo/i, 'antrieb'],
  [/internet|extern|cloud|\bwan\b/i, 'cloud'],
  [/firewall|fw\b/i, 'firewall'],
  [/router|gateway/i, 'router'],
  [/switch/i, 'switch'],
  [/vpn|fernwart|remote|ewon|tosibox/i, 'fernwartung'],
  [/cam|kamera/i, 'kamera'],
  [/datenbank|database|\bsql|\bdb\b|historian/i, 'datenbank'],
  [/server/i, 'server'],
  [/maschine|machine|säge|saege|presse|cnc|fräse|fraese|anlage/i, 'maschine'],
  [/terminal|panel|hmi|wall|touch|bedien/i, 'panel'],
  [/\b(i?pc|client|laptop|arbeitsplatz)\b/i, 'pc'],
  [/sensor|i\/o|e\/a|io-?link/i, 'sensor'],
  [/sps|plc|control|steuer|s7|tia/i, 'sps'],
];
export function rateSymbol(name) {
  return RATEN.find(([muster]) => muster.test(String(name ?? '')))?.[1] ?? 'sonstiges';
}

// SVG-Markup eines Symbols an Position (x, y) mit Kantenlänge g – für Blatt, Liste und Bild.
// Eigene Bilder als <image>: im Bild-Kontext führen Browser kein Skript aus SVG-Dateien aus.
export function symbolSvg(symbol, x, y, g) {
  if (Object.hasOwn(SYMBOLE, symbol)) {
    return `<svg class="symbol" x="${x}" y="${y}" width="${g}" height="${g}" viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${SYMBOLE[symbol].svg}</svg>`;
  }
  if (istBild(symbol)) return `<image class="symbol-bild" x="${x}" y="${y}" width="${g}" height="${g}" preserveAspectRatio="xMidYMid meet" href="${symbol}"/>`;
  return '';
}

// Kleines eigenständiges Symbol für HTML (Liste, Tabelle, Auswahl).
export const symbolIcon = (symbol, g = 18) => (symbol ? `<svg class="icon" width="${g}" height="${g}" viewBox="0 0 ${g} ${g}" aria-hidden="true">${symbolSvg(symbol, 0, 0, g)}</svg>` : '');
