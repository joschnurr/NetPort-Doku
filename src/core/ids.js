// Eigener ID-Generator: crypto.randomUUID ist unter file:// nicht verlässlich verfügbar.
let zaehler = 0;

export function newId(prefix) {
  zaehler += 1;
  const zufall = Math.floor(Math.random() * 36 ** 4).toString(36);
  return `${prefix}-${zaehler.toString(36)}${zufall}`;
}
