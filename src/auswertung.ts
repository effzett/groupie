import { cep, lageBewertung, mittelpunkt, ringe, sigma, type Punkt } from './stats';
import type { Scheibe } from './scheiben';

/**
 * Kalibrierung: Bildpunkt der Scheibenmitte, Maßstab (mm je Bildpixel) und
 * Richtung „oben“ (12 Uhr) als Einheitsvektor in Bildkoordinaten (y nach unten).
 * Ohne `oben` gilt der obere Bildrand als oben.
 */
export interface Kalibrierung {
  mitte: Punkt;
  mmProPixel: number;
  oben?: Punkt;
}

const OBEN_STANDARD: Punkt = { x: 0, y: -1 };

/** Bildpixel → mm relativ zur Mitte; x nach rechts, y nach oben (bezogen auf 12 Uhr). */
export function zuMm(p: Punkt, k: Kalibrierung): Punkt {
  const u = k.oben ?? OBEN_STANDARD;
  const r = { x: -u.y, y: u.x }; // „rechts“ = oben um 90° im Uhrzeigersinn
  const dx = p.x - k.mitte.x;
  const dy = p.y - k.mitte.y;
  return { x: (dx * r.x + dy * r.y) * k.mmProPixel, y: (dx * u.x + dy * u.y) * k.mmProPixel };
}

export function zuPixel(p: Punkt, k: Kalibrierung): Punkt {
  const u = k.oben ?? OBEN_STANDARD;
  const r = { x: -u.y, y: u.x };
  return {
    x: k.mitte.x + (p.x * r.x + p.y * u.x) / k.mmProPixel,
    y: k.mitte.y + (p.x * r.y + p.y * u.y) / k.mmProPixel,
  };
}

/** Einheitsvektor von a nach b. */
export function richtung(a: Punkt, b: Punkt): Punkt {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
}

/** Maßstab aus Mitte und einem Punkt auf dem Rand eines Rings mit bekanntem Radius. */
export function maszstabAusRing(mitte: Punkt, randPunkt: Punkt, ringRadiusMm: number): number {
  return ringRadiusMm / Math.hypot(randPunkt.x - mitte.x, randPunkt.y - mitte.y);
}

/** Maßstab aus zwei Bildpunkten mit bekanntem Abstand in mm. */
export function maszstabAusStrecke(a: Punkt, b: Punkt, mm: number): number {
  return mm / Math.hypot(b.x - a.x, b.y - a.y);
}

export interface Ergebnis {
  anzahl: number;
  fleckDurchmesser: number | null; // 2·CEP50 in mm, ab 2 Treffern
  ringe: number[] | null;
  ringSumme: number | null;
  lage: ReturnType<typeof lageBewertung> | null;
  mittelpunkt: Punkt | null;
  cep50: number | null;
}

export function auswerten(trefferMm: Punkt[], scheibe: Scheibe, kaliberMm: number): Ergebnis {
  const n = trefferMm.length;
  const r = scheibe.ringRadien.length ? ringe(trefferMm, scheibe.ringRadien, kaliberMm) : null;
  const s = n >= 2 ? sigma(trefferMm) : null;
  return {
    anzahl: n,
    cep50: s !== null ? cep(s, 0.5) : null,
    fleckDurchmesser: s !== null ? 2 * cep(s, 0.5) : null,
    ringe: r,
    ringSumme: r ? r.reduce((a, b) => a + b, 0) : null,
    lage: n >= 2 ? lageBewertung(trefferMm) : null,
    mittelpunkt: n ? mittelpunkt(trefferMm) : null,
  };
}

/** Lage in Worten, z. B. „12 mm rechts, 5 mm tief“. */
export function lageText(p: Punkt): string {
  const teil = (v: number, plus: string, minus: string) =>
    Math.abs(v) < 0.5 ? null : `${Math.round(Math.abs(v))} mm ${v > 0 ? plus : minus}`;
  const t = [teil(p.x, 'rechts', 'links'), teil(p.y, 'hoch', 'tief')].filter(Boolean);
  return t.length ? t.join(', ') : 'mittig';
}
