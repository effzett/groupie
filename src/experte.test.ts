import { describe, expect, it } from 'vitest';
import { fleckUnsicherheit } from './stats';
import { expertenwerte } from './auswertung';

describe('Expertenwerte', () => {
  it('Unsicherheit des Flecks', () => {
    expect(fleckUnsicherheit(1)).toBeNull();
    expect(fleckUnsicherheit(5)).toBeCloseTo(0.25, 6);
    expect(fleckUnsicherheit(13)).toBeCloseTo(0.1443, 3);
    expect(fleckUnsicherheit(72)).toBeCloseTo(0.0593, 3);
  });
  it('Kennzahlen einer Vierergruppe (Quadrat 10 mm)', () => {
    const w = expertenwerte([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }])!;
    expect(w.mittlererRadius).toBeCloseTo(Math.hypot(5, 5), 6);
    expect(w.ausdehnung).toBeCloseTo(Math.hypot(10, 10), 6);
    expect(w.breite).toBe(10);
    expect(w.hoehe).toBe(10);
    expect(w.sigma).toBeGreaterThan(0);
  });
  it('unter 2 Treffern keine Werte', () => {
    expect(expertenwerte([{ x: 1, y: 1 }])).toBeNull();
  });
});
