/** Angaben zur Serie (nur Expertenansicht): Waffe, Munition, Anschlag, Tagesform, Notiz. */
export type Anschlag = 'aufgelegt' | 'beidhaendig' | 'einhaendig';
export type Tagesform = 'gut' | 'mittel' | 'schlecht';
export interface Angaben {
  waffe?: string;
  munition?: string;
  anschlag?: Anschlag;
  tagesform?: Tagesform;
  notiz?: string;
}

export const ANSCHLAEGE: { wert: Anschlag; text: string }[] = [
  { wert: 'aufgelegt', text: 'aufgelegt' }, { wert: 'beidhaendig', text: 'beidhändig' }, { wert: 'einhaendig', text: 'einhändig' },
];
export const TAGESFORMEN: { wert: Tagesform; text: string }[] = [
  { wert: 'gut', text: 'gut' }, { wert: 'mittel', text: 'mittel' }, { wert: 'schlecht', text: 'schlecht' },
];

/** Leere Felder entfernen, Texte kürzen. */
export function bereinigen(a: Angaben): Angaben {
  const t = (s?: string, n = 40) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, n) || undefined;
  const r: Angaben = {};
  const waffe = t(a.waffe), munition = t(a.munition), notiz = t(a.notiz, 60);
  if (waffe) r.waffe = waffe;
  if (munition) r.munition = munition;
  if (a.anschlag && ANSCHLAEGE.some((x) => x.wert === a.anschlag)) r.anschlag = a.anschlag;
  if (a.tagesform && TAGESFORMEN.some((x) => x.wert === a.tagesform)) r.tagesform = a.tagesform;
  if (notiz) r.notiz = notiz;
  return r;
}
export const leer = (a: Angaben) => Object.keys(bereinigen(a)).length === 0;

/** Kurze Zeile für Anzeige und Teilen-Bild. */
export function angabenText(a: Angaben): string {
  const b = bereinigen(a);
  return [
    b.waffe, b.munition,
    b.anschlag && ANSCHLAEGE.find((x) => x.wert === b.anschlag)!.text,
    b.tagesform && `Tagesform ${b.tagesform}`,
    b.notiz && `„${b.notiz}“`,
  ].filter(Boolean).join(' · ');
}

/** Text in QR-Alphanumerik umsetzen: Großbuchstaben, Umlaute ausgeschrieben, nur erlaubte Zeichen (ohne / und +). */
export function qrText(s: string, max = 25): string {
  return s.toUpperCase()
    .replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/ẞ|ß/g, 'SS')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^0-9A-Z $%*\-.:]/g, '')
    .replace(/ +/g, ' ').trim().slice(0, max).trim();
}

/** Zusatzeinträge für den QR-Code (GR2). */
export function qrZusatz(a: Angaben): string[] {
  const b = bereinigen(a);
  const z: string[] = [];
  const w = b.waffe && qrText(b.waffe); if (w) z.push('W' + w);
  const m = b.munition && qrText(b.munition); if (m) z.push('M' + m);
  if (b.anschlag) z.push('A' + (ANSCHLAEGE.findIndex((x) => x.wert === b.anschlag) + 1));
  if (b.tagesform) z.push('T' + (TAGESFORMEN.findIndex((x) => x.wert === b.tagesform) + 1));
  const n = b.notiz && qrText(b.notiz, 40); if (n) z.push('N' + n);
  return z;
}

/** Zusatzeinträge aus dem QR-Code zurücklesen (Texte in Großbuchstaben). */
export function ausQrZusatz(eintraege: string[]): Angaben {
  const a: Angaben = {};
  for (const e of eintraege) {
    const k = e[0], v = e.slice(1);
    if (k === 'W' && v) a.waffe = v;
    else if (k === 'M' && v) a.munition = v;
    else if (k === 'A' && ANSCHLAEGE[Number(v) - 1]) a.anschlag = ANSCHLAEGE[Number(v) - 1].wert;
    else if (k === 'T' && TAGESFORMEN[Number(v) - 1]) a.tagesform = TAGESFORMEN[Number(v) - 1].wert;
    else if (k === 'N' && v) a.notiz = v;
  }
  return a;
}

// ---------- Merken im Browser ----------
const SCHLUESSEL = 'groupie.angaben', VORSCHLAG = 'groupie.vorschlaege';
export const HALTEZEIT_MS = 6 * 60 * 60 * 1000; // vorbelegt nur innerhalb einer Trainingseinheit

/** Angaben der laufenden Trainingseinheit laden (älter als 6 h → leer). */
export function angabenLaden(jetzt = Date.now()): Angaben {
  try {
    const d = JSON.parse(localStorage.getItem(SCHLUESSEL) || 'null');
    if (d && typeof d.zeit === 'number' && jetzt - d.zeit < HALTEZEIT_MS) return bereinigen(d.angaben || {});
  } catch { /* nichts */ }
  return {};
}
export function angabenMerken(a: Angaben, jetzt = Date.now()) {
  try { localStorage.setItem(SCHLUESSEL, JSON.stringify({ zeit: jetzt, angaben: bereinigen(a) })); } catch { /* egal */ }
}
/** Vorschlagslisten für Waffe und Munition (dauerhaft, je höchstens 20 Einträge). */
export function vorschlaege(): { waffe: string[]; munition: string[] } {
  try {
    const v = JSON.parse(localStorage.getItem(VORSCHLAG) || 'null');
    if (v && Array.isArray(v.waffe) && Array.isArray(v.munition)) return v;
  } catch { /* nichts */ }
  return { waffe: [], munition: [] };
}
export function vorschlagMerken(a: Angaben) {
  const v = vorschlaege();
  const dazu = (liste: string[], s?: string) => (s ? [s, ...liste.filter((x) => x.toLowerCase() !== s.toLowerCase())].slice(0, 20) : liste);
  const b = bereinigen(a);
  try { localStorage.setItem(VORSCHLAG, JSON.stringify({ waffe: dazu(v.waffe, b.waffe), munition: dazu(v.munition, b.munition) })); } catch { /* egal */ }
}
