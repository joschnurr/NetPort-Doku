// „Prüfen“: sucht in der Anlage nach Fehlern, die sonst still in der Freigabeliste landen – vor
// allem doppelte und ungültige Adressen. Rein und ohne DOM.
//
// Ergebnis: Liste { stufe, art, text, geraet?, verbindung?, netz? }, schwerste zuerst.
//   fehler   falsch, so nicht umsetzbar (doppelte IP, Gateway außerhalb des Netzes …)
//   warnung  für die Freigabe fehlt etwas (keine IP, keine Verwendung …)
//   hinweis  auffällig, aber oft gewollt
import { anschluesseVon, hatMehrere, sicht } from './anschluesse.js';
import { ipZahl, netzInfo, normalisiereHostname, IP_MAX } from './netz.js';
import { netzeVon, netzVon, bereichText, imBereich, ueberschneiden, regelIp, erreichbarIn } from './netze.js';
import { tr } from './sprache.js';

export const STUFEN_PRUEFUNG = ['fehler', 'warnung', 'hinweis'];

const sauber = (s) => String(s ?? '').trim();
const ohnePraefix = (ip) => sauber(ip).replace(/\s*\/.*$/, '');
const siehtAusWieIp = (ip) => /^\d+(\.\d+)+$/.test(ip);

// Werte, die mehrfach vorkommen: Schlüssel → Einträge.
function mehrfach(eintraege, schluessel) {
  const m = new Map();
  for (const e of eintraege) {
    const k = schluessel(e);
    if (k) m.set(k, [...(m.get(k) ?? []), e]);
  }
  return [...m].filter(([, liste]) => liste.length > 1);
}

export function pruefeAnlage(project) {
  const befunde = [];
  const melde = (stufe, art, text, ziel = {}) => befunde.push({ stufe, art, text, ...ziel });
  const { devices, connections } = project;
  const alle = devices.flatMap((d) => anschluesseVon(d).map((a) => ({ d, a, ip: ohnePraefix(a.ip), wo: hatMehrere(d) ? `${d.name} ${a.name}` : d.name })));

  // Gleiche IP: Haben beide Anschlüsse ein Netz, ist sie im selben Netz ein Fehler, ebenso in zwei
  // normalen Netzen; ein lokales Maschinennetz darf dieselben Adressen haben wie ein anderes. Ohne
  // Netzangabe zählt die Zone: gleich oder leer → Fehler, verschieden → nur ein Hinweis.
  const zone = (x) => sauber(x.a.zone).toLowerCase();
  const paar = (x, y) => {
    const nx = netzVon(project, x.a.netz); const ny = netzVon(project, y.a.netz);
    if (nx && ny) return nx.id !== ny.id && (nx.lokal || ny.lokal) ? null : 'fehler';
    return zone(x) && zone(y) && zone(x) !== zone(y) ? 'hinweis' : 'fehler';
  };
  for (const [ip, alleMitIp] of mehrfach(alle.filter((x) => ipZahl(x.ip) !== null), (x) => x.ip)) {
    const urteile = alleMitIp.map((x) => alleMitIp.filter((y) => y !== x).map((y) => paar(x, y)));
    const liste = alleMitIp.filter((_, i) => urteile[i].some(Boolean));
    if (!liste.length) continue;
    const namen = liste.map((x) => x.wo).join(', ');
    if (urteile.flat().includes('fehler')) melde('fehler', 'ip-doppelt', tr(`IP ${ip} ist mehrfach vergeben: ${namen}`, `IP ${ip} is assigned more than once: ${namen}`), { geraet: liste[1].d.id });
    else melde('hinweis', 'ip-zonen', tr(`IP ${ip} kommt in mehreren Zonen vor: ${namen}`, `IP ${ip} is used in several zones: ${namen}`), { geraet: liste[1].d.id });
  }
  // Äußere IPs (1:1-NAT): doppelt untereinander oder mit der IP eines Anschlusses in einem normalen Netz.
  const aussen = alle.filter((x) => x.a.ipAussen).map((x) => ({ ...x, adresse: x.a.ipAussen }));
  const adressen = [...aussen, ...alle.filter((x) => !netzVon(project, x.a.netz)?.lokal).map((x) => ({ ...x, adresse: x.ip }))];
  for (const [ip, liste] of mehrfach(adressen, (x) => x.adresse)) {
    if (!aussen.some((x) => x.adresse === ip)) continue;
    const namen = liste.map((x) => x.wo).join(', ');
    melde('fehler', 'aussen-doppelt', tr(`IP außen ${ip} ist schon vergeben: ${namen}`, `External IP ${ip} is already in use: ${namen}`), { geraet: liste[0].d.id });
  }
  const normale = netzeVon(project).filter((n) => !n.lokal);
  normale.forEach((x, i) => normale.slice(i + 1).filter((y) => ueberschneiden(x, y)).forEach((y) => melde('fehler', 'netz-ueberschneidung',
    tr(`Netze „${x.name}“ (${bereichText(x)}) und „${y.name}“ (${bereichText(y)}) überschneiden sich`, `Networks “${x.name}” (${bereichText(x)}) and “${y.name}” (${bereichText(y)}) overlap`), { netz: y.id })));
  for (const [, liste] of mehrfach(devices, (d) => sauber(d.name).toLowerCase())) {
    melde('fehler', 'name-doppelt', tr(`Gerätename „${liste[0].name}“ gibt es ${liste.length}-mal – der Import ordnet Geräte über den Namen zu`, `Device name “${liste[0].name}” exists ${liste.length} times – the import matches devices by name`), { geraet: liste[1].id });
  }
  for (const [, liste] of mehrfach(devices, (d) => sauber(d.hostname).toLowerCase())) {
    melde('fehler', 'hostname-doppelt', tr(`Hostname „${liste[0].hostname}“ ist mehrfach vergeben: ${liste.map((d) => d.name).join(', ')}`, `Host name “${liste[0].hostname}” is assigned more than once: ${liste.map((d) => d.name).join(', ')}`), { geraet: liste[1].id });
  }

  const verbunden = new Set(connections.flatMap((c) => [`${c.von}|${sichtId(devices, c.von, c.vonAnschluss)}`, `${c.nach}|${sichtId(devices, c.nach, c.nachAnschluss)}`]));
  for (const d of devices) {
    if (normalisiereHostname(d.hostname).error) melde('fehler', 'hostname', tr(`${d.name}: Hostname „${d.hostname}“ ist ungültig`, `${d.name}: host name “${d.hostname}” is invalid`), { geraet: d.id });
    if (!connections.some((c) => c.von === d.id || c.nach === d.id)) melde('hinweis', 'ohne-verbindung', tr(`${d.name} hat keine Verbindung`, `${d.name} has no connection`), { geraet: d.id });
  }
  for (const { d, a, ip, wo } of alle) {
    const ziel = { geraet: d.id };
    const zahl = ipZahl(ip);
    if ([...sauber(a.ip)].length > IP_MAX || (siehtAusWieIp(ip) && zahl === null)) melde('fehler', 'ip-ungueltig', tr(`${wo}: IP „${[...sauber(a.ip)].slice(0, IP_MAX).join('')}“ ist ungültig`, `${wo}: IP “${[...sauber(a.ip)].slice(0, IP_MAX).join('')}” is invalid`), ziel);
    if (/^dhcp\b/i.test(ip) && !a.dhcp) melde('hinweis', 'dhcp-text', tr(`${wo}: „DHCP“ steht im IP-Feld – besser den Haken „IP per DHCP“ setzen`, `${wo}: “DHCP” is written in the IP field – better tick “IP via DHCP”`), ziel);
    if (!ip && !a.dhcp && verbunden.has(`${d.id}|${a.id}`)) melde('warnung', 'ohne-ip', tr(`${wo} hat Verbindungen, aber keine IP-Adresse`, `${wo} has connections but no IP address`), ziel);
    if (a.dhcp && !ip && !sauber(d.hostname) && verbunden.has(`${d.id}|${a.id}`)) melde('warnung', 'dhcp-ohne-hostname', tr(`${wo} bezieht die IP per DHCP und hat keinen Hostnamen – für die Firewall fehlt eine feste Angabe`, `${wo} gets its IP via DHCP and has no host name – the firewall rule has no fixed target`), ziel);
    const gewaehlt = netzVon(project, a.netz);
    const fremd = Boolean(gewaehlt) && zahl !== null && !imBereich(gewaehlt, ip);
    if (fremd) melde('fehler', 'ip-netz', tr(`${wo}: IP ${ip} liegt nicht im Netz „${gewaehlt.name}“ (${bereichText(gewaehlt)})`, `${wo}: IP ${ip} is not in network “${gewaehlt.name}” (${bereichText(gewaehlt)})`), ziel);
    const hinter = netzVon(project, gewaehlt?.hinter);
    if (hinter && a.ipAussen && !imBereich(hinter, a.ipAussen)) melde('fehler', 'aussen-netz', tr(`${wo}: IP außen ${a.ipAussen} liegt nicht im Netz „${hinter.name}“ (${bereichText(hinter)})`, `${wo}: external IP ${a.ipAussen} is not in network “${hinter.name}” (${bereichText(hinter)})`), ziel);
    const netz = netzInfo({ ip: a.ip, maske: a.maske, gateway: a.gateway });
    if (!fremd && netz.gatewayImNetz === false) melde('fehler', 'gateway', tr(`${wo}: Gateway ${a.gateway} liegt nicht im Netz ${netz.netz}`, `${wo}: gateway ${a.gateway} is not in network ${netz.netz}`), ziel);
    if (zahl !== null && ip === sauber(a.gateway)) melde('hinweis', 'gateway-selbst', tr(`${wo}: IP und Gateway sind gleich (${ip})`, `${wo}: IP and gateway are the same (${ip})`), ziel);
    if (zahl !== null && netz.netz) {
      const [basis, p] = netz.netz.split('/'); const praefix = Number(p);
      const letzte = praefix === 0 ? 0xffffffff : (ipZahl(basis) | (0xffffffff >>> praefix)) >>> 0;
      if (praefix <= 30 && zahl === ipZahl(basis)) melde('fehler', 'netzadresse', tr(`${wo}: ${ip} ist die Netzadresse von ${netz.netz}`, `${wo}: ${ip} is the network address of ${netz.netz}`), ziel);
      else if (praefix <= 30 && zahl === letzte) melde('fehler', 'broadcast', tr(`${wo}: ${ip} ist die Broadcast-Adresse von ${netz.netz}`, `${wo}: ${ip} is the broadcast address of ${netz.netz}`), ziel);
    } else if (zahl !== null) melde('hinweis', 'ohne-maske', tr(`${wo}: Subnetzmaske fehlt`, `${wo}: subnet mask is missing`), ziel);
  }

  const geraet = new Map(devices.map((d) => [d.id, d]));
  for (const c of connections) {
    const von = sicht(geraet.get(c.von), c.vonAnschluss); const nach = sicht(geraet.get(c.nach), c.nachAnschluss);
    const wo = `${von.name} → ${nach.name} ${c.port}/${c.protokoll}`; const ziel = { verbindung: c.id };
    if (!sauber(c.zweck)) melde('warnung', 'ohne-verwendung', tr(`${wo}: Verwendung fehlt`, `${wo}: purpose is missing`), ziel);
    // Lokale Maschinennetze: von außen nur über die äußere IP erreichbar, nach außen gar nicht.
    const vonNetz = netzVon(project, von.netz); const nachNetz = netzVon(project, nach.netz);
    if (regelIp(project, von, nach).fehlt) {
      melde('warnung', 'nat-fehlt', nachNetz.hinter ? tr(`${wo}: Ziel liegt im lokalen Netz „${nachNetz.name}“, die IP außen fehlt`, `${wo}: the destination is in local network “${nachNetz.name}”, its external IP is missing`)
        : tr(`${wo}: Ziel liegt im lokalen Netz „${nachNetz.name}“, das keinen Zugang von außen hat`, `${wo}: the destination is in local network “${nachNetz.name}”, which has no access from outside`), ziel);
    }
    const lokalNachAussen = vonNetz?.lokal && nachNetz && nachNetz.id !== vonNetz.id;
    if (lokalNachAussen) melde('warnung', 'lokal-nach-aussen', tr(`${wo}: Quelle hängt am lokalen Netz „${vonNetz.name}“ und hat dort keinen Weg nach außen – anderer Anschluss?`, `${wo}: the source is on local network “${vonNetz.name}” and has no way out from there – different interface?`), ziel);
    const zielNetz = erreichbarIn(project, von, nach);
    const [a, b] = vonNetz && zielNetz ? [vonNetz.id, zielNetz.id] : [netzInfo(von).netz, netzInfo(nach).netz];
    if (!lokalNachAussen && a && b && a !== b && !sauber(von.gateway)) melde('warnung', 'ohne-gateway', tr(`${wo}: Ziel liegt in einem anderen Netz, ${von.name} hat aber kein Gateway`, `${wo}: the destination is in another network, but ${von.name} has no gateway`), ziel);
  }
  return befunde.map((b, i) => [b, i]).sort(([a, i], [b, j]) => STUFEN_PRUEFUNG.indexOf(a.stufe) - STUFEN_PRUEFUNG.indexOf(b.stufe) || i - j).map(([b]) => b);
}

function sichtId(devices, id, anschluss) {
  const d = devices.find((x) => x.id === id);
  return d ? sicht(d, anschluss).anschlussId : '';
}
