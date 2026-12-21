import { describe, expect, it } from 'vitest';
import { angabenText, ausQrZusatz, bereinigen, qrText, qrZusatz } from './angaben';
import { ergebnisDaten, qrKurzform, qrLesen } from './ergebnisformat';

describe('Angaben zur Serie', () => {
  it('QR-Text: Großbuchstaben, Umlaute, verbotene Zeichen', () => {
    expect(qrText('Glock 17')).toBe('GLOCK 17');
    expect(qrText('Wiederladung Müller/Ölzeug+', 40)).toBe('WIEDERLADUNG MUELLEROELZEUG');
    expect(qrText('Wiederladung Müller/Ölzeug')).toBe('WIEDERLADUNG MUELLEROELZE'); // max. 25 Zeichen
    expect(qrText('Geco 124 gr. – „FMJ“')).toBe('GECO 124 GR. FMJ');
    expect(qrText('x'.repeat(50)).length).toBe(25);
  });
  it('Zusatz hin und zurück', () => {
    const a = { waffe: 'Glock 17', munition: 'Geco 124 gr', anschlag: 'beidhaendig' as const, tagesform: 'gut' as const, notiz: '3 Kaffee' };
    const z = qrZusatz(a);
    expect(z).toEqual(['WGLOCK 17', 'MGECO 124 GR', 'A2', 'T1', 'N3 KAFFEE']);
    expect(ausQrZusatz(z)).toEqual({ waffe: 'GLOCK 17', munition: 'GECO 124 GR', anschlag: 'beidhaendig', tagesform: 'gut', notiz: '3 KAFFEE' });
    expect(angabenText(a)).toBe('Glock 17 · Geco 124 gr · beidhändig · Tagesform gut · „3 Kaffee“');
  });
  it('leere Angaben fallen weg', () => {
    expect(bereinigen({ waffe: '  ', notiz: '' })).toEqual({});
    expect(qrZusatz({})).toEqual([]);
  });
  it('vollständiger QR-Code mit Entfernung und Angaben', () => {
    const d = ergebnisDaten({
      app: '0.14.0', zeit: '2026-12-21T17:30:00+01:00',
      scheibe: { id: 'bds-9', name: 'BDS Nr. 9', ringRadienMm: [25] }, kaliberMm: 9, entfernungM: 25,
      angaben: { waffe: 'Glock 17', anschlag: 'aufgelegt', tagesform: 'schlecht' },
      treffer: [{ x: 1.2, y: -3.4 }], auswertung: { anzahl: 1, fleckMm: null, ringe: null, mittelpunktMm: null },
    });
    const k = qrKurzform(d)!;
    expect(k).toMatch(/^[0-9A-Z $%*+\-./:]+$/);
    expect(k.startsWith('GR2/BDS-9/90/2612211730/E25+WGLOCK 17+A1+T3/')).toBe(true);
    const z = qrLesen(k)!;
    expect(z.entfernungM).toBe(25);
    expect(z.angaben).toEqual({ waffe: 'GLOCK 17', anschlag: 'aufgelegt', tagesform: 'schlecht' });
    expect(z.treffer).toEqual([[1.2, -3.4]]);
  });
});
