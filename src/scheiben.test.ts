import { describe, expect, it } from 'vitest';
import { BDS_9 } from './scheiben';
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
