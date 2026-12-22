/** Erfundene Beispieldaten (fest erzeugt, jeder sieht dasselbe) – nur zum Ausprobieren. */
import type { Anschlag, Tagesform } from '../../src/angaben';
import { ableiten, type Serie } from './serien';

export function beispielSerien(): Serie[] {
  let saat = 93;
  const zufall = () => { saat = (saat * 1103515245 + 12345) % 2147483648; return saat / 2147483648; };
  const normal = () => Math.sqrt(-2 * Math.log(zufall() || 1e-9)) * Math.cos(2 * Math.PI * zufall());
  const wahl = <T,>(liste: T[], g: number[]): T => {
    let r = zufall() * g.reduce((a, b) => a + b, 0);
    for (let i = 0; i < liste.length; i++) { r -= g[i]; if (r <= 0) return liste[i]; }
    return liste[liste.length - 1];
  };
  const MUNITION: Record<string, [number, number]> = { 'Geco 124 gr': [0, -6], 'S&B 115 gr': [8, 10], 'Magtech 124 gr': [-5, 2] };
  const serien: Serie[] = [];
  const start = new Date(2026, 6, 4, 15, 0);
  for (let i = 0; i < 20; i++) {
    const zeit = new Date(start); zeit.setDate(start.getDate() + i * 7 + (i % 3 === 0 ? 1 : 0));
    const munition = wahl(Object.keys(MUNITION), [5, 3, 2]);
    const waffe = wahl(['Glock 17', 'SIG P226'], [7, 3]);
    const anschlag = wahl<Anschlag>(['beidhaendig', 'aufgelegt', 'einhaendig'], [7, 2, 1]);
    const tagesform = wahl<Tagesform>(['gut', 'mittel', 'schlecht'], [4, 4, 2]);
    const n = wahl([5, 10], [1, 2]);
    let s = 44 - i * 0.6;
    if (anschlag === 'aufgelegt') s *= 0.75;
    if (anschlag === 'einhaendig') s *= 1.3;
    if (tagesform === 'schlecht') s *= 1.12;
    s *= 1 + 0.12 * normal();
    const [lx, ly] = MUNITION[munition];
    const treffer: [number, number][] = [];
    for (let k = 0; k < n; k++) treffer.push([Math.round((lx + 4 * normal() + s * normal()) * 10) / 10, Math.round((ly + 4 * normal() + s * normal()) * 10) / 10]);
    const p = (v: number) => String(v).padStart(2, '0');
    serien.push(ableiten({
      zeit, zeitKurz: p(zeit.getFullYear() % 100) + p(zeit.getMonth() + 1) + p(zeit.getDate()) + p(zeit.getHours()) + p(zeit.getMinutes()),
      scheibe: 'bds-9', kaliberMm: 9, entfernungM: 25, angaben: { waffe, munition, anschlag, tagesform }, treffer,
      datei: `beispiel-${i + 1}`, quelle: 'beispiel',
    }));
  }
  return serien;
}
