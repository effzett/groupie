/**
 * GroupieTour: aus gelesenen Groupie-Daten (PNG-Textblock oder QR-Code) einheitliche Serien machen.
 * Reine Funktionen ohne Browser – testbar mit Vitest.
 */
import { qrLesen, type ErgebnisV1 } from '../../src/ergebnisformat';
import { cep, fleckUnsicherheit, mittelpunkt, sigma } from '../../src/stats';
import type { Angaben } from '../../src/angaben';

export type Quelle = 'png' | 'qr' | 'beispiel';

export interface Serie {
  /** Zeitpunkt der Serie (Ortszeit des Erzeugers, minutengenau). */
  zeit: Date;
  /** JJMMTTHHMM wie im QR-Code – Teil des Schlüssels gegen Doppelte. */
  zeitKurz: string;
  scheibe: string; // z. B. bds-9
  kaliberMm: number;
  entfernungM?: number;
  angaben?: Angaben;
  treffer: [number, number][];
  datei: string;
  quelle: Quelle;
  /** Laufende Nummer in der geladenen Liste (zum Anklicken). */
  nr?: number;
  /** Die Bilddatei selbst (nur im Speicher, solange die Seite offen ist). */
  bild?: Blob;
  // abgeleitet
  anzahl: number;
  fleck: number | null; // 2·CEP50 in mm
  streuung: number | null; // σ (Rayleigh, erwartungstreu) in mm – je Richtung
  unsicher: number | null; // relative Unsicherheit des Flecks
  lage: [number, number] | null;
}

/** „2612211712“ → Date (Ortszeit). */
export function zeitAusKurz(z: string): Date {
  const n = (a: number, b: number) => Number(z.slice(a, b));
  return new Date(2000 + n(0, 2), n(2, 4) - 1, n(4, 6), n(6, 8), n(8, 10));
}

/** ISO-Zeit „2026-12-21T17:12:00+01:00“ → „2612211712“ (Ortszeit des Erzeugers, wie im QR-Code). */
export function kurzAusIso(iso: string): string {
  return iso.slice(2, 4) + iso.slice(5, 7) + iso.slice(8, 10) + iso.slice(11, 13) + iso.slice(14, 16);
}

export function ableiten(s: Omit<Serie, 'anzahl' | 'fleck' | 'streuung' | 'unsicher' | 'lage'>): Serie {
  const punkte = s.treffer.map(([x, y]) => ({ x, y }));
  const n = punkte.length;
  const m = n ? mittelpunkt(punkte) : null;
  return {
    ...s,
    anzahl: n,
    fleck: n >= 2 ? 2 * cep(sigma(punkte)) : null,
    streuung: n >= 2 ? sigma(punkte) : null,
    unsicher: fleckUnsicherheit(n),
    lage: m ? [m.x, m.y] : null,
  };
}

/** Serie aus dem Text eines QR-Codes (GR1/GR2) – oder null, wenn es kein Groupie-Code ist. */
export function serieAusQr(text: string, datei: string): Serie | null {
  const d = qrLesen(text.trim());
  if (!d || !/^\d{10}$/.test(d.zeit)) return null;
  return ableiten({
    zeit: zeitAusKurz(d.zeit), zeitKurz: d.zeit, scheibe: d.scheibe, kaliberMm: d.kaliberMm,
    entfernungM: d.entfernungM, angaben: d.angaben, treffer: d.treffer, datei, quelle: 'qr',
  });
}

/** Serie aus den Daten im PNG-Textblock. */
export function serieAusPng(d: ErgebnisV1, datei: string): Serie {
  const kurz = kurzAusIso(d.zeit);
  return ableiten({
    zeit: zeitAusKurz(kurz), zeitKurz: kurz, scheibe: d.scheibe.id.toLowerCase(), kaliberMm: d.kaliberMm,
    entfernungM: d.entfernungM, angaben: d.angaben, treffer: d.treffer, datei, quelle: 'png',
  });
}

/** Gleiche Serie = gleiche Minute, gleiche Scheibe, gleiche Treffer (egal ob per PNG oder QR gelesen). */
export function schluessel(s: Serie): string {
  return [s.zeitKurz, s.scheibe, s.treffer.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(';')].join('/');
}

// ---------- Filter ----------
export interface Filter {
  von?: Date; // einschließlich
  bis?: Date; // einschließlich (ganzer Tag)
  /** ab genau diesem Zeitpunkt (z. B. ab der Serie mit Visierverstellung) */
  abZeit?: Date;
  /** 'alle' oder Entfernung in m */
  entfernung: 'alle' | number;
  /** Serien ohne Entfernung (z. B. aus Groupie V1) bei gewählter Entfernung mitnehmen */
  ohneEntfernungMit: boolean;
  scheibe: 'alle' | string;
  minTreffer: number;
}

export function filtern(serien: readonly Serie[], f: Filter): Serie[] {
  return serien.filter((s) => {
    if (f.von && s.zeit < f.von) return false;
    if (f.abZeit && s.zeit < f.abZeit) return false;
    if (f.bis && s.zeit >= new Date(f.bis.getFullYear(), f.bis.getMonth(), f.bis.getDate() + 1)) return false;
    if (f.entfernung !== 'alle') {
      if (s.entfernungM === undefined) { if (!f.ohneEntfernungMit) return false; }
      else if (s.entfernungM !== f.entfernung) return false;
    }
    if (f.scheibe !== 'alle' && s.scheibe !== f.scheibe) return false;
    return s.anzahl >= f.minTreffer;
  });
}

/** Häufigste angegebene Entfernung (oder null, wenn keine Serie eine hat). */
export function haeufigsteEntfernung(serien: readonly Serie[]): number | null {
  const z = new Map<number, number>();
  for (const s of serien) if (s.entfernungM !== undefined) z.set(s.entfernungM, (z.get(s.entfernungM) ?? 0) + 1);
  let best: number | null = null;
  for (const [e, n] of z) if (best === null || n > z.get(best)!) best = e;
  return best;
}

export const median = (a: readonly number[]): number => {
  const b = [...a].sort((x, y) => x - y), m = b.length >> 1;
  return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
};

/** Gemeinsame Auswertung aller Treffer (für das Gesamtbild). */
export function gesamt(serien: readonly Serie[]) {
  const alle = serien.flatMap((s) => s.treffer);
  const punkte = alle.map(([x, y]) => ({ x, y }));
  const m = punkte.length ? mittelpunkt(punkte) : null;
  return {
    treffer: alle,
    fleck: punkte.length >= 2 ? 2 * cep(sigma(punkte)) : null,
    lage: m ? ([m.x, m.y] as [number, number]) : null,
  };
}

// ---------- Lage über viele Serien (für das Visier) ----------
export interface Mittelwert { m: number; se: number }
export interface LageMittel { seite: Mittelwert; hoehe: Mittelwert; serien: number; treffer: number }

/**
 * Mittlere Lage aller Serien, nach Trefferzahl gewichtet. Die Unsicherheit kommt aus der Streuung der
 * Serien-Mittelpunkte untereinander (enthält also auch die Schwankung von Tag zu Tag); bei weniger als
 * 3 Serien aus der Streuung innerhalb der Serien (σ/√N).
 */
export function mittlereLage(serien: readonly Serie[]): LageMittel | null {
  const d = serien.filter((s) => s.lage && s.streuung !== null);
  if (!d.length) return null;
  const W = d.reduce((a, s) => a + s.anzahl, 0);
  const achse = (i: 0 | 1): Mittelwert => {
    const m = d.reduce((a, s) => a + s.anzahl * s.lage![i], 0) / W;
    let se: number;
    if (d.length >= 3) {
      const v = d.reduce((a, s) => a + (s.anzahl / W) ** 2 * (s.lage![i] - m) ** 2, 0);
      se = Math.sqrt(v * d.length / (d.length - 1));
    } else {
      const sig2 = d.reduce((a, s) => a + s.anzahl * s.streuung! ** 2, 0) / W;
      se = Math.sqrt(sig2 / W);
    }
    return { m, se };
  };
  return { seite: achse(0), hoehe: achse(1), serien: d.length, treffer: W };
}

/** Lage-Abweichung auffällig: statistisch sicher (≥ 2 Unsicherheiten) UND praktisch relevant (≥ 5 mm und ≥ 10 % des Flecks). */
export function auffaellig(w: Mittelwert, fleck: number | null): boolean {
  const schwelle = Math.max(5, 0.1 * (fleck ?? 0));
  return Math.abs(w.m) >= 2 * w.se && Math.abs(w.m) >= schwelle;
}

/** Notiz enthält einen Hinweis auf eine Visierverstellung. */
export const visierNotiz = (s: Serie) => /visier/i.test(s.angaben?.notiz ?? '');
