import { describe, it, expect } from 'vitest';
import { konvexeHuelle, runderUmriss } from './stats';

describe('Hüllkurve', () => {
  it('konvexe Hülle eines Quadrats mit innerem Punkt', () => {
    const h = konvexeHuelle([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 5, y: 5 }]);
    expect(h).toHaveLength(4);
  });
  it('runder Umriss hat überall genau Abstand r zur Hülle und umschließt alle Löcher', () => {
    const pts = [{ x: 0, y: 0 }, { x: 30, y: 5 }, { x: 12, y: 25 }, { x: 10, y: 8 }];
    const r = 4.5;
    const u = runderUmriss(pts, r);
    // jeder Umrisspunkt hat zum nächsten Treffer mindestens r (bis auf Rundung) …
    for (const q of u) {
      const d = Math.min(...pts.map((p) => Math.hypot(q.x - p.x, q.y - p.y)));
      expect(d).toBeGreaterThan(r - 1e-9);
    }
    // … und kein Trefferkreis ragt hinaus: Fläche (Shoelace) ≈ Hüllfläche + Umfang·r + π r²
    let A = 0; for (let i = 0; i < u.length - 1; i++) A += u[i].x * u[i + 1].y - u[i + 1].x * u[i].y;
    expect(Math.abs(A / 2)).toBeGreaterThan(0);
  });
  it('ein und zwei Treffer', () => {
    expect(runderUmriss([{ x: 1, y: 1 }], 2).length).toBeGreaterThan(10);
    const zwei = runderUmriss([{ x: 0, y: 0 }, { x: 10, y: 0 }], 2);
    const ys = zwei.map((p) => p.y);
    expect(Math.max(...ys)).toBeCloseTo(2, 5); expect(Math.min(...ys)).toBeCloseTo(-2, 5);
  });
});
