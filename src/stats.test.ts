import { describe, expect, it } from 'vitest';
import {
  abstand, ausdehnung, cep, extremeSpread, gleichmaessigeRinge, lageBewertung, lnGamma,
  mittelpunkt, mittlererRadius, moa, ringe, sigma, standardabweichung, type Punkt,
} from './stats';

// Reproduzierbarer Zufall (mulberry32) und Normalverteilung (Box-Muller)
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function normal(r: () => number) {
  return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
}
function gruppe(r: () => number, n: number, s: number, mx = 0, my = 0): Punkt[] {
  return Array.from({ length: n }, () => ({ x: mx + s * normal(r), y: my + s * normal(r) }));
}

const quadrat: Punkt[] = [
  { x: 1, y: 1 }, { x: -1, y: 1 }, { x: -1, y: -1 }, { x: 1, y: -1 },
];

describe('Grundgrößen', () => {
  it('Mittelpunkt', () => {
    expect(mittelpunkt(quadrat)).toEqual({ x: 0, y: 0 });
    expect(mittelpunkt([{ x: 10, y: 4 }, { x: 12, y: 8 }])).toEqual({ x: 11, y: 6 });
    expect(mittelpunkt([])).toEqual({ x: 0, y: 0 });
  });
  it('mittlerer Radius', () => {
    expect(mittlererRadius(quadrat)).toBeCloseTo(Math.SQRT2, 12);
    expect(mittlererRadius([{ x: 3, y: 4 }], { x: 0, y: 0 })).toBe(5);
  });
  it('Extreme Spread', () => {
    const es = extremeSpread([{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 1, y: 1 }]);
    expect(es.laenge).toBe(5);
    expect(es.a).toEqual({ x: 0, y: 0 });
    expect(es.b).toEqual({ x: 3, y: 4 });
    expect(extremeSpread([{ x: 1, y: 1 }]).laenge).toBe(0);
  });
  it('Breite, Höhe, Figure of Merit', () => {
    expect(ausdehnung([{ x: 0, y: 0 }, { x: 4, y: 2 }, { x: 1, y: -2 }])).toEqual({ breite: 4, hoehe: 4, fom: 4 });
  });
  it('Standardabweichung je Achse (n−1)', () => {
    const s = standardabweichung(quadrat);
    expect(s.x).toBeCloseTo(Math.sqrt(4 / 3), 12);
    expect(s.y).toBeCloseTo(Math.sqrt(4 / 3), 12);
  });
  it('MOA: 1 Winkelminute auf 100 m ≈ 29,09 mm', () => {
    expect(moa(29.0888, 100_000)).toBeCloseTo(1, 3);
  });
});

describe('lnGamma', () => {
  it('stimmt mit bekannten Werten überein', () => {
    expect(lnGamma(1)).toBeCloseTo(0, 12);
    expect(lnGamma(5)).toBeCloseTo(Math.log(24), 12);
    expect(lnGamma(0.5)).toBeCloseTo(0.5 * Math.log(Math.PI), 12);
    expect(lnGamma(171.5)).toBeGreaterThan(700); // kein Überlauf wie bei tgamma
  });
});

describe('Sigma und CEP', () => {
  it('entspricht der Shooty-Formel sqrt(Σr²/2)·Γ(n−1)/Γ(n−½)', () => {
    // Quadrat: Σr² = 8, n = 4 → sqrt(4)·Γ(3)/Γ(3,5) = 2·2/3,32335097 = 1,203604
    expect(sigma(quadrat)).toBeCloseTo(4 / 3.3233509704478426, 10);
  });
  it('braucht mindestens 2 Treffer', () => {
    expect(sigma([])).toBe(0);
    expect(sigma([{ x: 5, y: 5 }])).toBe(0);
  });
  it('ist erwartungstreu (Monte-Carlo, n = 5)', () => {
    const r = rng(42);
    let summe = 0;
    const laeufe = 20000;
    for (let i = 0; i < laeufe; i++) summe += sigma(gruppe(r, 5, 10));
    expect(summe / laeufe).toBeGreaterThan(9.85);
    expect(summe / laeufe).toBeLessThan(10.15);
  });
  it('CEP-Faktoren 50/90/95 % wie in Shooty', () => {
    expect(cep(1, 0.5)).toBeCloseTo(1.1774, 4);
    expect(cep(1, 0.9)).toBeCloseTo(2.1460, 4);
    expect(cep(1, 0.95)).toBeCloseTo(2.4477, 4);
  });
  it('CEP50 umschließt bei vielen Schüssen etwa die Hälfte', () => {
    const r = rng(7);
    const g = gruppe(r, 20000, 8);
    const radius = cep(sigma(g), 0.5);
    const m = mittelpunkt(g);
    const anteil = g.filter((p) => abstand(p, m) <= radius).length / g.length;
    expect(anteil).toBeGreaterThan(0.49);
    expect(anteil).toBeLessThan(0.51);
  });
});

describe('Lagebewertung', () => {
  it('meldet bei korrekter Visierung nur selten (≈5 %) einen belastbaren Versatz', () => {
    const r = rng(1);
    let fehlalarm = 0;
    const laeufe = 5000;
    for (let i = 0; i < laeufe; i++) if (lageBewertung(gruppe(r, 10, 10)).belastbar) fehlalarm++;
    expect(fehlalarm / laeufe).toBeGreaterThan(0.035);
    expect(fehlalarm / laeufe).toBeLessThan(0.065);
  });
  it('erkennt einen deutlichen Versatz', () => {
    const r = rng(2);
    const b = lageBewertung(gruppe(r, 10, 10, 30, 0));
    expect(b.belastbar).toBe(true);
    expect(b.versatz.x).toBeGreaterThan(20);
  });
  it('urteilt bei zu wenigen Treffern nicht', () => {
    const b = lageBewertung([{ x: 50, y: 50 }, { x: 51, y: 50 }, { x: 50, y: 51 }]);
    expect(b.genugTreffer).toBe(false);
    expect(b.belastbar).toBe(false);
  });
});

describe('Ringwertung', () => {
  const radien = gleichmaessigeRinge(25); // Zehner r = 25 mm, Neun r = 50 mm, …
  it('zählt den Ring, den der Lochrand berührt', () => {
    // Kaliber 9 mm → halber Durchmesser 4,5 mm
    expect(ringe([{ x: 0, y: 0 }], radien, 9)).toEqual([10]);
    expect(ringe([{ x: 29.5, y: 0 }], radien, 9)).toEqual([10]); // Rand genau auf der Linie
    expect(ringe([{ x: 29.6, y: 0 }], radien, 9)).toEqual([9]);
    expect(ringe([{ x: 300, y: 0 }], radien, 9)).toEqual([0]);
  });
});
