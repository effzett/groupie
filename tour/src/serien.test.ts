import { describe, expect, it } from 'vitest';
import { ergebnisAusPng, ergebnisDaten, pngMitText, PNG_SCHLUESSEL, qrKurzform } from '../../src/ergebnisformat';
import { auffaellig, filtern, haeufigsteEntfernung, mittlereLage, visierNotiz, kurzAusIso, schluessel, serieAusPng, serieAusQr, zeitAusKurz, type Filter } from './serien';

const daten = (zusatz: object = {}) => ergebnisDaten({
  app: 'test', zeit: '2026-12-21T17:12:00+01:00',
  scheibe: { id: 'bds-9', name: 'BDS Nr. 9', ringRadienMm: [25, 50] }, kaliberMm: 9,
  treffer: [{ x: 10, y: -5 }, { x: -12.3, y: 20.1 }, { x: 3, y: 3 }, { x: 30.4, y: -8 }],
  auswertung: { anzahl: 4, fleckMm: null, ringe: null, mittelpunktMm: null }, ...zusatz,
});
// kleinstes „PNG“: Signatur + IEND – reicht für den Textblock
const LEER_PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]);

describe('GroupieTour: Serien', () => {
  it('Zeit aus QR-Kurzform und ISO', () => {
    expect(kurzAusIso('2026-12-21T17:12:00+01:00')).toBe('2612211712');
    const d = zeitAusKurz('2612211712');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2026, 11, 21, 17, 12]);
  });

  it('liest GR1 (Groupie V1) ohne Entfernung', () => {
    const s = serieAusQr(qrKurzform(daten())!, 'a.jpg')!;
    expect(s.quelle).toBe('qr');
    expect(s.entfernungM).toBeUndefined();
    expect(s.anzahl).toBe(4);
    expect(s.fleck).toBeGreaterThan(0);
  });

  it('liest GR2 mit Entfernung und Angaben', () => {
    const s = serieAusQr(qrKurzform(daten({ entfernungM: 25, angaben: { waffe: 'Glock 17', anschlag: 'beidhaendig' } }))!, 'b.jpg')!;
    expect(s.entfernungM).toBe(25);
    expect(s.angaben?.anschlag).toBe('beidhaendig');
  });

  it('PNG-Daten und QR-Code derselben Serie ergeben denselben Schlüssel (doppelt)', () => {
    const d = daten({ entfernungM: 25 });
    const png = pngMitText(LEER_PNG, PNG_SCHLUESSEL, JSON.stringify(d));
    const ausPng = serieAusPng(ergebnisAusPng(png)!, 'x.png');
    const ausQr = serieAusQr(qrKurzform(d)!, 'x.jpg')!;
    expect(schluessel(ausPng)).toBe(schluessel(ausQr));
    expect(ausPng.fleck).toBeCloseTo(ausQr.fleck!, 6);
  });

  it('fremde QR-Codes werden ignoriert', () => {
    expect(serieAusQr('https://vfs93.de', 'c.jpg')).toBeNull();
  });

  it('Filter: Entfernung, ohne Entfernung (V1), Zeitraum, Mindesttreffer', () => {
    const v1 = serieAusQr(qrKurzform(daten())!, 'v1')!;
    const v2 = serieAusQr(qrKurzform(daten({ entfernungM: 25, zeit: '2026-12-01T10:00:00+01:00' }))!, 'v2')!;
    const v3 = serieAusQr(qrKurzform(daten({ entfernungM: 10 }))!, 'v3')!;
    const f: Filter = { entfernung: 25, ohneEntfernungMit: true, scheibe: 'alle', minTreffer: 2 };
    expect(filtern([v1, v2, v3], f).map((s) => s.datei)).toEqual(['v1', 'v2']);
    expect(filtern([v1, v2, v3], { ...f, ohneEntfernungMit: false }).map((s) => s.datei)).toEqual(['v2']);
    expect(filtern([v1, v2, v3], { ...f, entfernung: 'alle', von: new Date(2026, 11, 10) }).map((s) => s.datei)).toEqual(['v1', 'v3']);
    expect(filtern([v1, v2, v3], { ...f, entfernung: 'alle', bis: new Date(2026, 11, 1) }).map((s) => s.datei)).toEqual(['v2']);
    expect(filtern([v1, v2, v3], { ...f, entfernung: 'alle', minTreffer: 5 })).toEqual([]);
    expect(haeufigsteEntfernung([v1, v2, v3])).toBe(25);
    expect(filtern([v1, v2, v3], { ...f, entfernung: 'alle', abZeit: v2.zeit }).map((s) => s.datei)).toEqual(['v1', 'v2', 'v3']);
    expect(filtern([v1, v2, v3], { ...f, entfernung: 'alle', abZeit: v1.zeit }).map((s) => s.datei)).toEqual(['v1', 'v3']);
  });

  it('mittlere Lage und Auffälligkeit', () => {
    const v = (dx: number, z: string) => serieAusQr(qrKurzform(daten({ zeit: z, treffer: [{ x: dx - 5, y: 1 }, { x: dx + 5, y: -1 }, { x: dx, y: 6 }, { x: dx, y: -6 }] }))!, z)!;
    const s = [v(10, '2026-12-01T10:00:00+01:00'), v(12, '2026-12-02T10:00:00+01:00'), v(8, '2026-12-03T10:00:00+01:00'), v(10, '2026-12-04T10:00:00+01:00')];
    const l = mittlereLage(s)!;
    expect(l.seite.m).toBeCloseTo(10, 6);
    expect(l.hoehe.m).toBeCloseTo(0, 6);
    expect(l.seite.se).toBeGreaterThan(0);
    expect(auffaellig(l.seite, 40)).toBe(true);   // 10 mm, sicher und relevant
    expect(auffaellig(l.hoehe, 40)).toBe(false);
    expect(auffaellig({ m: 3, se: 0.5 }, 40)).toBe(false); // sicher, aber unter 5 mm
    expect(auffaellig({ m: 12, se: 8 }, 40)).toBe(false);  // relevant, aber nicht sicher
  });

  it('Visier-Notiz wird erkannt (auch in QR-Großschreibung)', () => {
    const s = serieAusQr(qrKurzform(daten({ angaben: { notiz: 'Visier 2 rechts' } }))!, 'n')!;
    expect(s.angaben?.notiz).toBe('VISIER 2 RECHTS');
    expect(visierNotiz(s)).toBe(true);
  });
});
