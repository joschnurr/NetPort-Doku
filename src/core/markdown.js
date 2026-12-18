// Kleiner Markdown-Umsetzer für das eingebaute Handbuch (docs/handbuch.md). Er kennt nur, was das
// Handbuch braucht: Überschriften #–###, Absätze, Listen (- und 1.), Tabellen, Hinweise (>),
// **fett** und `Code`. Alles wird zuerst maskiert – HTML aus der Datei erscheint als Text.
const esc = (s) => s.replace(/[&<>"']/g, (z) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[z]));

export function inline(text) {
  // Code zuerst herauslösen, damit ** darin nicht als fett gilt.
  const teile = text.split(/(`[^`]+`)/);
  return teile.map((t) => (t.startsWith('`') && t.endsWith('`') && t.length > 1
    ? `<code>${esc(t.slice(1, -1))}</code>`
    : esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'))).join('');
}

// Anker aus einer Überschrift: „Speichern und Öffnen“ → „speichern-und-oeffnen“.
export function anker(titel) {
  return titel.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const zellen = (zeile) => zeile.trim().replace(/^\||\|$/g, '').split('|').map((z) => z.trim());

// Ergebnis: html und das Inhaltsverzeichnis der ##-Überschriften [{ id, titel }].
export function markdownZuHtml(text) {
  const zeilen = text.replace(/\r\n?/g, '\n').split('\n');
  const html = [];
  const inhalt = [];
  const vergeben = new Set();
  let i = 0;
  const eindeutig = (id) => { let x = id || 'abschnitt'; let n = 2; while (vergeben.has(x)) x = `${id}-${n++}`; vergeben.add(x); return x; };

  while (i < zeilen.length) {
    const z = zeilen[i];
    if (!z.trim()) { i += 1; continue; }
    const h = /^(#{1,3})\s+(.*)$/.exec(z);
    if (h) {
      const ebene = h[1].length;
      const titel = h[2].trim();
      const id = eindeutig(anker(titel));
      if (ebene === 2) inhalt.push({ id, titel });
      html.push(`<h${ebene} id="${id}">${inline(titel)}</h${ebene}>`);
      i += 1;
      continue;
    }
    if (z.startsWith('|')) {
      const block = [];
      while (i < zeilen.length && zeilen[i].startsWith('|')) block.push(zeilen[i++]);
      const kopf = zellen(block[0]);
      const rumpf = block.slice(/^\|?[\s:|-]+\|?$/.test(block[1] ?? '') ? 2 : 1).map(zellen);
      html.push(`<table><thead><tr>${kopf.map((k) => `<th>${inline(k)}</th>`).join('')}</tr></thead><tbody>${rumpf
        .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      continue;
    }
    if (z.startsWith('>')) {
      const block = [];
      while (i < zeilen.length && zeilen[i].startsWith('>')) block.push(zeilen[i++].replace(/^>\s?/, ''));
      html.push(`<aside class="hinweis">${inline(block.join(' '))}</aside>`);
      continue;
    }
    const liste = /^(-|\d+\.)\s+/.exec(z);
    if (liste) {
      const geordnet = liste[1] !== '-';
      const muster = geordnet ? /^\d+\.\s+/ : /^-\s+/;
      const punkte = [];
      while (i < zeilen.length && zeilen[i].trim()) {
        if (muster.test(zeilen[i])) punkte.push(zeilen[i].replace(muster, ''));
        else if (/^\s+\S/.test(zeilen[i]) && punkte.length) punkte[punkte.length - 1] += ` ${zeilen[i].trim()}`;
        else break;
        i += 1;
      }
      const tag = geordnet ? 'ol' : 'ul';
      html.push(`<${tag}>${punkte.map((p) => `<li>${inline(p)}</li>`).join('')}</${tag}>`);
      continue;
    }
    // Absatz: bis zur Leerzeile oder bis ein anderer Block beginnt. Zeilen werden mit
    // Zeilenumbruch verbunden, damit „**Frage**“ und Antwort untereinander stehen.
    const absatz = [];
    while (i < zeilen.length && zeilen[i].trim() && !/^(#{1,3}\s|\||>|-\s|\d+\.\s)/.test(zeilen[i])) absatz.push(zeilen[i++]);
    html.push(`<p>${absatz.map(inline).join('<br>')}</p>`);
  }
  return { html: html.join('\n'), inhalt };
}
