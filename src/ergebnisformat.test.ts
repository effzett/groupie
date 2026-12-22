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
  it('bis 120 Treffer QR-Code, darüber keiner', () => {
    const n = (k: number) => ({ ...d, treffer: Array.from({ length: k }, (_, i) => [i / 10, -i] as [number, number]) });
    const k120 = qrKurzform(n(120))!;
    expect(qrLesen(k120)!.treffer).toHaveLength(120);
    expect(qrLesen(k120)!.treffer[119]).toEqual([11.9, -119]);
    expect(qrKurzform(n(121))).toBeNull();
  });
  it('GR2 mit Entfernung, GR1 ohne', () => {
    const mit = { ...d, entfernungM: 25 };
    const k = qrKurzform(mit)!;
    expect(k.startsWith('GR2/BDS-9/90/2612202330/E25/')).toBe(true);
    expect(k).toMatch(/^[0-9A-Z $%*+\-./:]+$/);
    const z = qrLesen(k)!;
    expect(z.entfernungM).toBe(25);
    expect(z.treffer).toEqual(qrLesen(qrKurzform(d)!)!.treffer);
    expect(qrKurzform(d)!.startsWith('GR1/')).toBe(true);
    expect(qrLesen(qrKurzform(d)!)!.entfernungM).toBeUndefined();
  });
  it('unbekannte Zusatzangaben werden ignoriert', () => {
    const z = qrLesen('GR2/BDS-9/90/2612202330/E50+X7/2BX2DR')!;
    expect(z.entfernungM).toBe(50);
    expect(z.treffer).toHaveLength(1);
  });
});
