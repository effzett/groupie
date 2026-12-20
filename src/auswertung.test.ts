import { describe, expect, it } from 'vitest';
import { auswerten, lageText, maszstabAusRing, maszstabAusStrecke, zuMm, zuPixel } from './auswertung';
import { BDS_9, FREIE_SCHEIBE } from './scheiben';

describe('Kalibrierung', () => {
  const k = { mitte: { x: 500, y: 400 }, mmProPixel: 0.5 };
  it('rechnet Pixel ↔ mm hin und zurück (y nach oben)', () => {
    expect(zuMm({ x: 520, y: 380 }, k)).toEqual({ x: 10, y: 10 });
    expect(zuPixel({ x: 10, y: 10 }, k)).toEqual({ x: 520, y: 380 });
  });
  it('berücksichtigt ein gedrehtes Foto (12 Uhr zeigt im Bild nach rechts)', () => {
    const g = { mitte: { x: 500, y: 400 }, mmProPixel: 0.5, oben: { x: 1, y: 0 } };
    // Bildpunkt rechts der Mitte = auf der Scheibe oben
    const a = zuMm({ x: 520, y: 400 }, g);
    expect(a.x).toBeCloseTo(0, 12);
    expect(a.y).toBeCloseTo(10, 12);
    // Bildpunkt unterhalb der Mitte = auf der Scheibe rechts
    const b = zuMm({ x: 500, y: 420 }, g);
    expect(b.x).toBeCloseTo(10, 12);
    expect(b.y).toBeCloseTo(0, 12);
    const c = zuPixel({ x: 7, y: -3 }, g);
    const d = zuMm(c, g);
    expect(d.x).toBeCloseTo(7, 12);
    expect(d.y).toBeCloseTo(-3, 12);
  });
  it('Maßstab aus Ringrand und aus Strecke', () => {
    expect(maszstabAusRing({ x: 0, y: 0 }, { x: 300, y: 400 }, 250)).toBe(0.5);
    expect(maszstabAusStrecke({ x: 0, y: 0 }, { x: 0, y: 200 }, 100)).toBe(0.5);
  });
});

describe('Auswertung', () => {
  it('Fleck, Ringe und Lage', () => {
    const e = auswerten([{ x: 10, y: 0 }, { x: -10, y: 0 }, { x: 0, y: 10 }, { x: 0, y: -10 }], BDS_9, 9);
    expect(e.anzahl).toBe(4);
    expect(e.ringSumme).toBe(40);
    expect(e.fleckDurchmesser).toBeGreaterThan(0);
    expect(e.mittelpunkt).toEqual({ x: 0, y: 0 });
  });
  it('freie Scheibe ohne Ringe, ein Treffer ohne Fleck', () => {
    const e = auswerten([{ x: 3, y: 4 }], FREIE_SCHEIBE, 9);
    expect(e.ringe).toBeNull();
    expect(e.fleckDurchmesser).toBeNull();
  });
  it('Lage in Worten', () => {
    expect(lageText({ x: 12.3, y: -5 })).toBe('12 mm rechts, 5 mm tief');
    expect(lageText({ x: 0.2, y: 0.1 })).toBe('mittig');
  });
});
