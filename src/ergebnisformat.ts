import { ausQrZusatz, qrZusatz, type Angaben } from './angaben';
/**
 * Maschinenlesbares Ergebnisformat „groupie-ergebnis“.
 * Spezifikation: docs/ergebnisformat.md – bei Änderungen dort UND hier `FORMAT_VERSION` erhöhen.
 */
export const FORMAT_NAME = 'groupie-ergebnis';
export const FORMAT_VERSION = 1;
export const PNG_SCHLUESSEL = 'groupie'; // Schlüsselwort des iTXt-Blocks

export interface ErgebnisV1 {
  format: typeof FORMAT_NAME;
  version: 1;
  app: string; // App-Version, die das Bild erzeugt hat
  zeit: string; // ISO 8601 mit Zeitzone
  scheibe: { id: string; name: string; ringRadienMm: number[]; ringWerte?: number[] };
  kaliberMm: number;
  /** Schussentfernung in m – nur gesetzt, wenn sie in der Expertenansicht angegeben wurde. */
  entfernungM?: number;
  /** Angaben zur Serie (Waffe, Munition, Anschlag, Tagesform, Notiz) – nur wenn in der Expertenansicht eingetragen. */
  angaben?: Angaben;
  /** Treffer in mm relativ zur Scheibenmitte; x nach rechts, y nach oben (12 Uhr). 0,1 mm gerundet. */
  treffer: [number, number][];
  /** Abgeleitete Werte zur Information; maßgeblich sind die Treffer. */
  auswertung: { anzahl: number; fleckMm: number | null; ringe: number | null; mittelpunktMm: [number, number] | null };
}

const r1 = (v: number) => Math.round(v * 10) / 10;
export function ergebnisDaten(d: Omit<ErgebnisV1, 'format' | 'version' | 'treffer'> & { treffer: { x: number; y: number }[] }): ErgebnisV1 {
  return { format: FORMAT_NAME, version: FORMAT_VERSION, ...d, treffer: d.treffer.map((p) => [r1(p.x), r1(p.y)]) };
}

// ---------- PNG: iTXt-Block einfügen und auslesen ----------
const CRC_TABELLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(daten: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of daten) c = CRC_TABELLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Fügt vor dem IEND-Block einen iTXt-Block (unkomprimiert, UTF-8) ein. */
export function pngMitText(png: Uint8Array, schluessel: string, text: string): Uint8Array {
  const enc = new TextEncoder();
  const inhalt = new Uint8Array([...enc.encode(schluessel), 0, 0, 0, 0, 0, ...enc.encode(text)]);
  const typ = enc.encode('iTXt');
  const block = new Uint8Array(12 + inhalt.length);
  const dv = new DataView(block.buffer);
  dv.setUint32(0, inhalt.length);
  block.set(typ, 4);
  block.set(inhalt, 8);
  dv.setUint32(8 + inhalt.length, crc32(new Uint8Array([...typ, ...inhalt])));
  const iend = png.length - 12; // IEND ist immer der letzte, 12 Byte lange Block
  const aus = new Uint8Array(png.length + block.length);
  aus.set(png.subarray(0, iend), 0);
  aus.set(block, iend);
  aus.set(png.subarray(iend), iend + block.length);
  return aus;
}

/** Liest den Text eines iTXt-Blocks mit dem Schlüssel (oder null). */
export function pngText(png: Uint8Array, schluessel: string): string | null {
  const dv = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const dec = new TextDecoder();
  let i = 8;
  while (i + 12 <= png.length) {
    const len = dv.getUint32(i);
    const typ = dec.decode(png.subarray(i + 4, i + 8));
    if (typ === 'iTXt') {
      const d = png.subarray(i + 8, i + 8 + len);
      const ende = d.indexOf(0);
      if (dec.decode(d.subarray(0, ende)) === schluessel) {
        let p = ende + 3; // Null, Kompressions-Flag, -Methode
        p = d.indexOf(0, p) + 1; // Sprachkennung
        p = d.indexOf(0, p) + 1; // übersetztes Schlüsselwort
        return dec.decode(d.subarray(p));
      }
    }
    if (typ === 'IEND') break;
    i += 12 + len;
  }
  return null;
}

/** Liest Ergebnisdaten aus einem PNG; prüft Format und Version. */
export function ergebnisAusPng(png: Uint8Array): ErgebnisV1 | null {
  const t = pngText(png, PNG_SCHLUESSEL);
  if (!t) return null;
  const d = JSON.parse(t);
  if (d?.format !== FORMAT_NAME) return null;
  if (d.version !== 1) throw new Error(`Unbekannte Formatversion ${d.version}`);
  return d as ErgebnisV1;
}

// ---------- Kurzform für den QR-Code (QR-Alphanumerik: 0-9 A-Z $%*+-./: und Leerzeichen) ----------
/**
 * Aufbau: GR1/<SCHEIBE>/<KALIBER>/<JJMMTTHHMM>/<TREFFER>
 *  - SCHEIBE: Scheiben-ID in Großbuchstaben, z. B. BDS-9, FREI
 *  - KALIBER: Geschossdurchmesser in 0,1 mm, z. B. 90 = 9,0 mm
 *  - Zeit: lokale Zeit des Erzeugers, 10 Ziffern
 *  - TREFFER: je Treffer 6 Zeichen Basis 36: x und y in 0,1 mm, jeweils + 3000 (Bereich ±300 mm)
 */
export const QR_PRAEFIX = 'GR1';
/** Bis hierhin passt der QR-Code klein ins Ergebnisfeld, darüber kommt er groß in einen eigenen Abschnitt. */
export const QR_KLEIN_MAX_TREFFER = 30;
/** Obergrenze für den QR-Code überhaupt (großer Abschnitt, ≥ 4 px je Modul). */
export const QR_MAX_TREFFER = 120;
const B36 = 36 ** 3;

function zahl36(v: number): string {
  const n = Math.min(B36 - 1, Math.max(0, Math.round(v * 10) + 3000));
  return n.toString(36).toUpperCase().padStart(3, '0');
}

export const QR_PRAEFIX_2 = 'GR2';

/**
 * Kurzform für den QR-Code. Ohne Zusatzangaben GR1 (wie bisher), mit Zusatzangaben GR2:
 * GR2/<SCHEIBE>/<KALIBER>/<JJMMTTHHMM>/<ZUSATZ>/<TREFFER>, ZUSATZ = Einträge „<Buchstabe><Wert>“, mit „+“ verbunden,
 * z. B. „E25“ (Entfernung 25 m). Leser ignorieren unbekannte Buchstaben.
 */
export function qrKurzform(d: ErgebnisV1): string | null {
  if (d.treffer.length > QR_MAX_TREFFER) return null;
  const zusatz: string[] = [];
  if (d.entfernungM && d.entfernungM > 0) zusatz.push('E' + Math.round(d.entfernungM));
  if (d.angaben) zusatz.push(...qrZusatz(d.angaben));
  const z = d.zeit; // 2026-12-20T23:30:00+01:00
  const zeit = z.slice(2, 4) + z.slice(5, 7) + z.slice(8, 10) + z.slice(11, 13) + z.slice(14, 16);
  const scheibe = d.scheibe.id.toUpperCase().replace(/[^0-9A-Z-]/g, '');
  const treffer = d.treffer.map(([x, y]) => zahl36(x) + zahl36(y)).join('');
  const kopf = `${scheibe}/${Math.round(d.kaliberMm * 10)}/${zeit}`;
  return zusatz.length ? `${QR_PRAEFIX_2}/${kopf}/${zusatz.join('+')}/${treffer}` : `${QR_PRAEFIX}/${kopf}/${treffer}`;
}

/** Liest die Kurzform zurück (für spätere Programme und Tests). */
export function qrLesen(text: string): { scheibe: string; kaliberMm: number; zeit: string; treffer: [number, number][]; entfernungM?: number; angaben?: Angaben } | null {
  const teile = text.split('/');
  let zusatz = '';
  if (teile[0] === QR_PRAEFIX && teile.length === 5) { /* GR1 */ }
  else if (teile[0] === QR_PRAEFIX_2 && teile.length === 6) zusatz = teile.splice(4, 1)[0];
  else return null;
  const [, scheibe, kal, zeit, t] = teile;
  const treffer: [number, number][] = [];
  for (let i = 0; i + 6 <= t.length; i += 6) {
    const w = (s: string) => (parseInt(s, 36) - 3000) / 10;
    treffer.push([w(t.slice(i, i + 3)), w(t.slice(i + 3, i + 6))]);
  }
  const erg: { scheibe: string; kaliberMm: number; zeit: string; treffer: [number, number][]; entfernungM?: number; angaben?: Angaben } =
    { scheibe: scheibe.toLowerCase(), kaliberMm: Number(kal) / 10, zeit, treffer };
  const eintraege = zusatz.split('+').filter(Boolean);
  for (const z of eintraege) {
    if (z[0] === 'E' && Number(z.slice(1)) > 0) erg.entfernungM = Number(z.slice(1));
  }
  const angaben = ausQrZusatz(eintraege);
  if (Object.keys(angaben).length) erg.angaben = angaben;
  return erg;
}
