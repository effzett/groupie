import { ausdehnung, cep, extremeSpread, fleckUnsicherheit, lageBewertung, mittelpunkt, mittlererRadius, ringe, sigma, type Punkt } from './stats';
import type { Scheibe } from './scheiben';
import { abbilden, homographie, invertieren, type Matrix3 } from './geometrie';

/**
 * Kalibrierung als projektive Abbildung Bildpixel → mm (und zurück).
 * mm: x nach rechts, y nach oben (12 Uhr), Ursprung = Scheibenmitte.
 * Gleicht Drehung, Maßstab und Schräglage (Perspektive) aus.
 */
export interface Kalibrierung {
  H: Matrix3; // Bild → mm
  Hinv: Matrix3; // mm → Bild
}

export function zuMm(p: Punkt, k: Kalibrierung): Punkt {
  return abbilden(k.H, p);
}

export function zuPixel(p: Punkt, k: Kalibrierung): Punkt {
  return abbilden(k.Hinv, p);
}

/** Einheitsvektor von a nach b. */
export function richtung(a: Punkt, b: Punkt): Punkt {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
}

/**
 * Kalibrierung aus vier Punkten auf einem Ring mit Radius `radiusMm`,
 * angetippt bei 12, 3, 6 und 9 Uhr (in dieser Reihenfolge).
 */
export function kalibrierungAusRing(bild: Punkt[], radiusMm: number): Kalibrierung {
  const r = radiusMm;
  const H = homographie(bild, [{ x: 0, y: r }, { x: r, y: 0 }, { x: 0, y: -r }, { x: -r, y: 0 }]);
  return { H, Hinv: invertieren(H) };
}

/** Kalibrierung ohne Perspektive: Mitte, Maßstab und Richtung „oben“ im Bild. */
export function kalibrierungEinfach(mitte: Punkt, mmProPixel: number, oben: Punkt = { x: 0, y: -1 }): Kalibrierung {
  const rechts = { x: -oben.y, y: oben.x };
  const L = 100; // Hilfspunkte im Abstand 100 px
  const bild = [
    { x: mitte.x + oben.x * L, y: mitte.y + oben.y * L },
    { x: mitte.x + rechts.x * L, y: mitte.y + rechts.y * L },
    { x: mitte.x - oben.x * L, y: mitte.y - oben.y * L },
    { x: mitte.x - rechts.x * L, y: mitte.y - rechts.y * L },
  ];
  return kalibrierungAusRing(bild, L * mmProPixel);
}

/** Bildpunkt der Scheibenmitte und Richtung von 12 Uhr im Bild (für die Anzeige). */
export function mitteUndOben(k: Kalibrierung, r = 100): { mitte: Punkt; oben: Punkt } {
  const mitte = zuPixel({ x: 0, y: 0 }, k);
  return { mitte, oben: richtung(mitte, zuPixel({ x: 0, y: r }, k)) };
}

/** Bildpixel je mm an einer Stelle (für Lochgrößen usw.). */
export function pixelProMm(k: Kalibrierung, beiMm: Punkt = { x: 0, y: 0 }): number {
  const a = zuPixel(beiMm, k);
  const b = zuPixel({ x: beiMm.x + 1, y: beiMm.y }, k);
  const c = zuPixel({ x: beiMm.x, y: beiMm.y + 1 }, k);
  return (Math.hypot(b.x - a.x, b.y - a.y) + Math.hypot(c.x - a.x, c.y - a.y)) / 2;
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
  const r = scheibe.ringRadien.length ? ringe(trefferMm, scheibe.ringRadien, kaliberMm, scheibe.ringWerte) : null;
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

/** Lage in Worten, z. B. „12 mm rechts, 5 mm tief“; fehlt eine Richtung (< 0,5 mm): „77 mm tief, seitlich mittig“. */
export function lageText(p: Punkt): string {
  const teil = (v: number, plus: string, minus: string) =>
    Math.abs(v) < 0.5 ? null : `${Math.round(Math.abs(v))} mm ${v > 0 ? plus : minus}`;
  const seite = teil(p.x, 'rechts', 'links'), hoehe = teil(p.y, 'hoch', 'tief');
  if (seite && hoehe) return `${seite}, ${hoehe}`;
  if (seite) return `${seite}, Höhe mittig`;
  if (hoehe) return `${hoehe}, seitlich mittig`;
  return 'mittig';
}

/** Zusätzliche Kennzahlen für die Expertenansicht (alles aus den Treffern berechnet), ab 2 Treffern. */
export interface Expertenwerte {
  sigma: number;
  unsicherheit: number;
  mittlererRadius: number;
  ausdehnung: number; // größter Abstand zweier Treffer (Mitte zu Mitte)
  breite: number;
  hoehe: number;
}
export function expertenwerte(trefferMm: Punkt[]): Expertenwerte | null {
  if (trefferMm.length < 2) return null;
  const a = ausdehnung(trefferMm);
  return {
    sigma: sigma(trefferMm),
    unsicherheit: fleckUnsicherheit(trefferMm.length)!,
    mittlererRadius: mittlererRadius(trefferMm),
    ausdehnung: extremeSpread(trefferMm).laenge,
    breite: a.breite,
    hoehe: a.hoehe,
  };
}
