// Stand der Datei (Version, Commit, Datum) – beim Build eingesetzt (build.mjs, define).
// Ohne Build (Tests direkt aus src) steht „dev“ da.
/* global __NETZPLAN_STAND__ */
export const STAND = typeof __NETZPLAN_STAND__ !== 'undefined' ? __NETZPLAN_STAND__ : { version: 'dev', commit: '', datum: '' };
// Anzeige kurz: „v0.5“ (Patch-Stelle nur, wenn sie nicht 0 ist); Commit und Datum stehen im Tooltip.
export const standKurz = `v${String(STAND.version).replace(/^(\d+\.\d+)\.0$/, '$1')}`;
