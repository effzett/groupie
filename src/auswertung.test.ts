import { describe, expect, it } from 'vitest';
import {
  auswerten, kalibrierungAusRing, kalibrierungEinfach, lageText, maszstabAusRing, maszstabAusStrecke,
  mitteUndOben, pixelProMm, zuMm, zuPixel,
} from './auswertung';
import { abbilden, homographie, invertieren } from './geometrie';
import { BDS_9, FREIE_SCHEIBE } from './scheiben';

const nahe = (a: { x: number; y: number }, b: { x: number; y: number }, stellen = 6) => {
  expect(a.x).toBeCloseTo(b.x, stellen);
  expect(a.y).toBeCloseTo(b.y, stellen);
};

describe('Homographie', () => {
  it('bildet vier Punkte exakt ab und lässt sich umkehren', () => {
    const von = [{ x: 10, y: 20 }, { x: 300, y: 40 }, { x: 280, y: 330 }, { x: 5, y: 300 }];
    const nach = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
    const H = homographie(von, nach);
    von.forEach((p, i) => nahe(abbilden(H, p), nach[i]));
    const Hi = invertieren(H);
    nach.forEach((p, i) => nahe(abbilden(Hi, p), von[i], 5));
  });
});

describe('Kalibrierung', () => {
  it('einfach: Pixel ↔ mm (y nach oben)', () => {
    const k = kalibrierungEinfach({ x: 500, y: 400 }, 0.5);
    nahe(zuMm({ x: 520, y: 380 }, k), { x: 10, y: 10 });
    nahe(zuPixel({ x: 10, y: 10 }, k), { x: 520, y: 380 });
  });
  it('einfach: gedrehtes Foto (12 Uhr zeigt im Bild nach rechts)', () => {
    const k = kalibrierungEinfach({ x: 500, y: 400 }, 0.5, { x: 1, y: 0 });
    nahe(zuMm({ x: 520, y: 400 }, k), { x: 0, y: 10 });
    nahe(zuMm({ x: 500, y: 420 }, k), { x: 10, y: 0 });
  });
  it('vier Ringpunkte gleichen eine schräge Aufnahme aus', () => {
    // Simulierte Perspektive: echte Scheibe (mm) → Bild über eine bekannte Homographie
    const echt = homographie(
      [{ x: -250, y: 250 }, { x: 250, y: 250 }, { x: 250, y: -250 }, { x: -250, y: -250 }],
      [{ x: 120, y: 80 }, { x: 880, y: 100 }, { x: 960, y: 1000 }, { x: 40, y: 980 }],
    );
    const bild = (p: { x: number; y: number }) => abbilden(echt, p);
    const R = 150;
    const k = kalibrierungAusRing([bild({ x: 0, y: R }), bild({ x: R, y: 0 }), bild({ x: 0, y: -R }), bild({ x: -R, y: 0 })], R);
    // Beliebige Punkte der Scheibe werden korrekt zurückgerechnet
    for (const p of [{ x: 0, y: 0 }, { x: 37, y: -12 }, { x: -200, y: 180 }, { x: 240, y: -240 }]) nahe(zuMm(bild(p), k), p, 4);
    const { mitte } = mitteUndOben(k);
    nahe(mitte, bild({ x: 0, y: 0 }), 4);
    expect(pixelProMm(k)).toBeGreaterThan(0);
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
    expect(lageText({ x: -0.48, y: -77.4 })).toBe('77 mm tief, seitlich mittig');
    expect(lageText({ x: 14, y: 0.3 })).toBe('14 mm rechts, Höhe mittig');
  });
});
