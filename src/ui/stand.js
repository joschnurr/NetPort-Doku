// Stand der Datei (Version, Commit, Datum) – beim Build eingesetzt (build.mjs, define).
// Ohne Build (Tests direkt aus src) steht „dev“ da.
/* global __NETZPLAN_STAND__ */
export const STAND = typeof __NETZPLAN_STAND__ !== 'undefined' ? __NETZPLAN_STAND__ : { version: 'dev', commit: '', datum: '' };
export const standKurz = `v${STAND.version}${STAND.commit ? ` · ${STAND.commit}` : ''}`;
