import { describe, expect, it } from 'vitest';
import { BDS_9, BDS_10, zonenWerte } from './scheiben';
import { ringe } from './stats';

describe('BDS Nr. 9', () => {
  it('Zehn Ø 50 mm, Ringbreite 25 mm, Einser außen Ø 500 mm', () => {
    expect(BDS_9.ringRadien).toHaveLength(10);
    expect(BDS_9.ringRadien[0] * 2).toBe(50);
    expect(BDS_9.ringRadien[1] - BDS_9.ringRadien[0]).toBe(25);
    expect(BDS_9.ringRadien[9] * 2).toBe(500);
  });
  it('wertet mit 9-mm-Kaliber korrekt', () => {
    expect(ringe([{ x: 0, y: 20 }, { x: 60, y: 0 }, { x: 0, y: -254 }, { x: 260, y: 0 }], BDS_9.ringRadien, 9))
      .toEqual([10, 8, 1, 0]);
  });
});

describe('BDS Nr. 10 (Speed)', () => {
  it('Zehn Ø 100 mm, schwarzer Ring bis Ø 200 mm = 7', () => {
    expect(BDS_10.ringRadien).toEqual([50, 100]);
    expect(zonenWerte(BDS_10)).toEqual([10, 7]);
  });
  it('wertet 10 / 7 / außerhalb, Berührung zählt', () => {
    // 54 mm Abstand − 4,5 mm Kaliberradius = 49,5 → noch 10; 104 → 99,5 → noch 7; 110 → außerhalb
    expect(ringe([{ x: 0, y: 54 }, { x: 104, y: 0 }, { x: 0, y: -110 }], BDS_10.ringRadien, 9, BDS_10.ringWerte))
      .toEqual([10, 7, 0]);
  });
});
