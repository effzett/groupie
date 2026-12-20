import { describe, expect, it } from 'vitest';
import { ergebnisAusPng, ergebnisDaten, pngMitText, pngText } from './ergebnisformat';

// Kleinstes gültiges PNG (1×1 Pixel)
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));

describe('Ergebnisformat im PNG', () => {
  it('Text hinein und wieder heraus (mit Umlauten)', () => {
    const mit = pngMitText(PNG, 'groupie', '{"a":"Größe ✓"}');
    expect(pngText(mit, 'groupie')).toBe('{"a":"Größe ✓"}');
    expect(pngText(mit, 'anders')).toBeNull();
    expect(mit.subarray(mit.length - 12, mit.length - 8)).toEqual(PNG.subarray(PNG.length - 12, PNG.length - 8)); // IEND bleibt am Ende
  });
  it('Ergebnisdaten Version 1 rund und lesbar', () => {
    const d = ergebnisDaten({
      app: '0.8.0', zeit: '2026-12-20T23:30:00+01:00',
      scheibe: { id: 'bds-9', name: 'BDS Nr. 9', ringRadienMm: [25, 50] }, kaliberMm: 9,
      treffer: [{ x: 12.345, y: -4.06 }],
      auswertung: { anzahl: 1, fleckMm: null, ringe: 10, mittelpunktMm: [12.3, -4.1] },
    });
    const zurueck = ergebnisAusPng(pngMitText(PNG, 'groupie', JSON.stringify(d)));
    expect(zurueck?.version).toBe(1);
    expect(zurueck?.treffer).toEqual([[12.3, -4.1]]);
  });
  it('PNG ohne Groupie-Daten ergibt null', () => {
    expect(ergebnisAusPng(PNG)).toBeNull();
  });
});

import { qrKurzform, qrLesen } from './ergebnisformat';
describe('QR-Kurzform', () => {
  const d = ergebnisDaten({
    app: '0.9.1', zeit: '2026-12-20T23:30:00+01:00',
    scheibe: { id: 'bds-9', name: 'BDS Nr. 9', ringRadienMm: [] }, kaliberMm: 9,
    treffer: [{ x: 12.34, y: -4.06 }, { x: -299.9, y: 250 }, { x: 0, y: 0 }],
    auswertung: { anzahl: 3, fleckMm: null, ringe: null, mittelpunktMm: null },
  });
  it('nur QR-Alphanumerik-Zeichen und rund zurück', () => {
    const k = qrKurzform(d)!;
    expect(k).toMatch(/^[0-9A-Z $%*+\-./:]+$/);
    expect(k.startsWith('GR1/BDS-9/90/2612202330/')).toBe(true);
    const z = qrLesen(k)!;
    expect(z.kaliberMm).toBe(9);
    expect(z.treffer).toEqual([[12.3, -4.1], [-299.9, 250], [0, 0]]);
  });
  it('mehr als 30 Treffer: kein QR-Code', () => {
    const viele = { ...d, treffer: Array.from({ length: 31 }, () => [1, 1] as [number, number]) };
    expect(qrKurzform(viele)).toBeNull();
  });
});
