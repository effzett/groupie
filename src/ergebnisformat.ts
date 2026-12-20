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
  scheibe: { id: string; name: string; ringRadienMm: number[] };
  kaliberMm: number;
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
