// IPv4-Netzangaben der Geräte: Subnetzmaske und Gateway. Die Maske wird als Präfixlänge
// (0–32) gespeichert und in beiden Schreibweisen angezeigt: „255.255.255.0 /24“. Eingaben
// dürfen „/24“, „24“, „255.255.255.0“ oder beides zusammen sein. Rein und ohne DOM.
import { tr } from './sprache.js';

export const FEHLER_NETZ = {
  MASKE: tr('Ungültige Subnetzmaske – erlaubt sind /0 bis /32 (z. B. /24) oder eine Maske wie 255.255.255.0.', 'Invalid subnet mask – use /0 to /32 (e.g. /24) or a mask like 255.255.255.0.'),
  MASKE_LUECKE: tr('Ungültige Subnetzmaske – die Einsen müssen zusammenhängen (z. B. 255.255.255.0, nicht 255.0.255.0).', 'Invalid subnet mask – the ones must be contiguous (e.g. 255.255.255.0, not 255.0.255.0).'),
  MASKE_WIDERSPRUCH: tr('Maske und Präfix passen nicht zusammen (z. B. 255.255.255.0 gehört zu /24).', 'Mask and prefix do not match (e.g. 255.255.255.0 is /24).'),
  GATEWAY: tr('Ungültiges Gateway – bitte eine IPv4-Adresse wie 192.168.1.1 eingeben.', 'Invalid gateway – please enter an IPv4 address like 192.168.1.1.'),
  HOSTNAME: tr('Ungültiger Hostname – erlaubt sind Buchstaben, Ziffern, - und _ sowie Punkte dazwischen (z. B. srv01.firma.local).', 'Invalid host name – use letters, digits, - and _ with dots in between (e.g. srv01.company.local).'),
};

// Hostname oder vollständiger DNS-Name; leer ist erlaubt → { hostname } oder { error }.
export const HOSTNAME_MAX = 253;
export function normalisiereHostname(eingabe) {
  const hostname = String(eingabe ?? '').trim();
  if (!hostname) return { hostname: '' };
  const ok = hostname.length <= HOSTNAME_MAX && hostname.split('.').every((t) => /^[A-Za-z0-9_]([A-Za-z0-9_-]{0,61}[A-Za-z0-9_])?$/.test(t));
  return ok ? { hostname } : { error: FEHLER_NETZ.HOSTNAME };
}

const OKTETTE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

// IPv4-Adresse als 32-Bit-Zahl, sonst null.
export function ipZahl(text) {
  const m = OKTETTE.exec(String(text ?? '').trim());
  if (!m) return null;
  const teile = m.slice(1).map(Number);
  if (teile.some((t) => t > 255)) return null;
  return ((teile[0] << 24) | (teile[1] << 16) | (teile[2] << 8) | teile[3]) >>> 0;
}

export const zahlAlsIp = (z) => [24, 16, 8, 0].map((s) => (z >>> s) & 255).join('.');
const maskeZahl = (praefix) => (praefix === 0 ? 0 : (0xffffffff << (32 - praefix)) >>> 0);

export const maskeAusPraefix = (praefix) => zahlAlsIp(maskeZahl(praefix));

// Anzeige: „255.255.255.0 /24“, leer ohne Maske.
export const maskeText = (praefix) => (Number.isInteger(praefix) ? `${maskeAusPraefix(praefix)} /${praefix}` : '');

function praefixAusMaske(text) {
  const z = ipZahl(text);
  if (z === null) return { error: FEHLER_NETZ.MASKE };
  const rest = (~z) >>> 0;
  if ((rest & (rest + 1)) !== 0) return { error: FEHLER_NETZ.MASKE_LUECKE };
  let praefix = 0;
  for (let b = z; b; b = (b << 1) >>> 0) praefix += 1;
  return { praefix };
}

// Eingabe → { praefix: 0–32 | null } oder { error }.
export function praefixAusEingabe(eingabe) {
  const text = String(eingabe ?? '').trim();
  if (!text) return { praefix: null };
  const nurPraefix = /^\/?\s*(\d{1,2})$/.exec(text);
  if (nurPraefix) {
    const praefix = Number(nurPraefix[1]);
    return praefix <= 32 ? { praefix } : { error: FEHLER_NETZ.MASKE };
  }
  const beides = /^([\d.]+)\s*(?:\/\s*(\d{1,2}))?$/.exec(text);
  if (!beides) return { error: FEHLER_NETZ.MASKE };
  const r = praefixAusMaske(beides[1]);
  if (r.error) return r;
  if (beides[2] !== undefined && Number(beides[2]) !== r.praefix) return { error: FEHLER_NETZ.MASKE_WIDERSPRUCH };
  return r;
}

// Gateway: leer oder IPv4-Adresse → { gateway } oder { error }.
export function normalisiereGateway(eingabe) {
  const text = String(eingabe ?? '').trim();
  if (!text) return { gateway: '' };
  const z = ipZahl(text);
  return z === null ? { error: FEHLER_NETZ.GATEWAY } : { gateway: zahlAlsIp(z) };
}

// Höchstlänge des IP-Felds: reicht für IPv6 mit Präfix und Freitext wie „dhcp ?“ oder
// „VPN Kunde“, verhindert aber, dass versehentlich eingefügter Seitentext den Plan sprengt.
export const IP_MAX = 45;
// Für Ausgaben (CSV, Druck): überlange IP aus älteren Dateien mit „…“ auf IP_MAX kürzen.
export const ipKurz = (ip) => { const z = [...(ip ?? '')]; return z.length > IP_MAX ? `${z.slice(0, IP_MAX - 1).join('')}…` : z.join(''); };

// IP mit Präfix zum Anzeigen („192.168.1.10/24“), sofern die IP nicht schon eins trägt; bei DHCP
// „DHCP“ bzw. „192.168.1.10/24 (DHCP)“, wenn eine reservierte Adresse eingetragen ist.
export const ipMitPraefix = (d) => {
  const ip = d.ip && Number.isInteger(d.maske) && !d.ip.includes('/') ? `${d.ip}/${d.maske}` : (d.ip ?? '');
  if (!d.dhcp) return ip;
  return ip && !/^dhcp\b/i.test(ip) ? `${ip} (DHCP)` : 'DHCP';
};

// Präfix aus der IP-Angabe selbst („192.168.1.10/24“), sonst null.
const praefixInIp = (ip) => {
  const m = /\/\s*(\d{1,2})\s*$/.exec(String(ip ?? ''));
  return m && Number(m[1]) <= 32 ? Number(m[1]) : null;
};
const nurIp = (ip) => String(ip ?? '').replace(/\/.*$/, '').trim();

// Netzangaben eines Geräts zum Anzeigen: Netzadresse und ob das Gateway darin liegt.
// Ergebnis { netz: '192.168.1.0/24' | '', gatewayImNetz: true | false | null }.
export function netzInfo({ ip, maske, gateway }) {
  const praefix = Number.isInteger(maske) ? maske : praefixInIp(ip);
  const adresse = ipZahl(nurIp(ip));
  if (praefix === null || adresse === null) return { netz: '', gatewayImNetz: null };
  const m = maskeZahl(praefix);
  const netz = `${zahlAlsIp((adresse & m) >>> 0)}/${praefix}`;
  const gw = ipZahl(gateway);
  return { netz, gatewayImNetz: gw === null ? null : ((gw & m) >>> 0) === ((adresse & m) >>> 0) };
}
