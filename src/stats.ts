/**
 * Statistik für Schussgruppen.
 *
 * Koordinaten in mm relativ zum Haltepunkt (Ursprung), x nach rechts, y nach oben.
 * Alle Funktionen sind rein (keine Seiteneffekte) und unabhängig von der Oberfläche.
 */

export interface Punkt {
  x: number;
  y: number;
}

/** Mindestanzahl Treffer, ab der Streuungs- und Lageaussagen sinnvoll sind. */
export const MIN_TREFFER_STREUUNG = 2;
export const MIN_TREFFER_LAGE = 5;

export function abstand(a: Punkt, b: Punkt = { x: 0, y: 0 }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Gruppenmittelpunkt (mittlerer Treffpunkt). */
export function mittelpunkt(punkte: readonly Punkt[]): Punkt {
  if (punkte.length === 0) return { x: 0, y: 0 };
  let sx = 0;
  let sy = 0;
  for (const p of punkte) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / punkte.length, y: sy / punkte.length };
}

/** Mittlerer Abstand der Treffer von einem Bezugspunkt (Standard: Gruppenmittelpunkt). */
export function mittlererRadius(punkte: readonly Punkt[], bezug: Punkt = mittelpunkt(punkte)): number {
  if (punkte.length === 0) return 0;
  return punkte.reduce((s, p) => s + abstand(p, bezug), 0) / punkte.length;
}

/** Größter Abstand zweier Treffer (Extreme Spread, Mitte-Mitte). */
export function extremeSpread(punkte: readonly Punkt[]): { laenge: number; a: Punkt | null; b: Punkt | null } {
  let laenge = 0;
  let a: Punkt | null = null;
  let b: Punkt | null = null;
  for (let i = 0; i < punkte.length; i++) {
    for (let j = i + 1; j < punkte.length; j++) {
      const d = abstand(punkte[i], punkte[j]);
      if (d > laenge) {
        laenge = d;
        a = punkte[i];
        b = punkte[j];
      }
    }
  }
  return { laenge, a, b };
}

/** Umschließendes Rechteck: Breite, Höhe und Figure of Merit ((B+H)/2). */
export function ausdehnung(punkte: readonly Punkt[]): { breite: number; hoehe: number; fom: number } {
  if (punkte.length === 0) return { breite: 0, hoehe: 0, fom: 0 };
  const xs = punkte.map((p) => p.x);
  const ys = punkte.map((p) => p.y);
  const breite = Math.max(...xs) - Math.min(...xs);
  const hoehe = Math.max(...ys) - Math.min(...ys);
  return { breite, hoehe, fom: (breite + hoehe) / 2 };
}

/** Empirische Standardabweichung je Achse um den Gruppenmittelpunkt (Nenner n−1). */
export function standardabweichung(punkte: readonly Punkt[]): { x: number; y: number } {
  const n = punkte.length;
  if (n < 2) return { x: 0, y: 0 };
  const m = mittelpunkt(punkte);
  let qx = 0;
  let qy = 0;
  for (const p of punkte) {
    qx += (p.x - m.x) ** 2;
    qy += (p.y - m.y) ** 2;
  }
  return { x: Math.sqrt(qx / (n - 1)), y: Math.sqrt(qy / (n - 1)) };
}

/** Logarithmus der Gammafunktion (Lanczos, g=7), genau auf ~15 Stellen. */
export function lnGamma(z: number): number {
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * z))) - lnGamma(1 - z);
  z -= 1;
  let x = c[0];
  for (let i = 1; i < 9; i++) x += c[i] / (z + i);
  const t = z + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

/**
 * Rayleigh-Sigma: Streuungsparameter einer kreisförmigen Normalverteilung,
 * geschätzt um den Gruppenmittelpunkt und erwartungstreu korrigiert
 * („Closed Form Precision“, wie in Shooty):
 *   σ̂ = sqrt(Σr²/2) · Γ(n−1) / Γ(n−½)
 * Benötigt mindestens 2 Treffer.
 */
export function sigma(punkte: readonly Punkt[]): number {
  const n = punkte.length;
  if (n < MIN_TREFFER_STREUUNG) return 0;
  const m = mittelpunkt(punkte);
  const summe = punkte.reduce((s, p) => s + (p.x - m.x) ** 2 + (p.y - m.y) ** 2, 0);
  return Math.sqrt(summe / 2) * Math.exp(lnGamma(n - 1) - lnGamma(n - 0.5));
}

/**
 * Radius des Kreises (um den Gruppenmittelpunkt), in dem der Anteil `p` aller Schüsse liegt
 * (Circular Error Probable): CEP(p) = σ · sqrt(−2·ln(1−p)).
 * CEP(0,5) ist „dein Fleck“: die Hälfte aller Schüsse landet darin.
 */
export function cep(sigmaWert: number, p = 0.5): number {
  return sigmaWert * Math.sqrt(-2 * Math.log(1 - p));
}

/** Winkelminuten (MOA) für eine Strecke `mm` auf Entfernung `entfernungMm`. */
/**
 * Relative Unsicherheit (1 σ) der Streuungsschätzung bei n Treffern.
 * s² folgt σ²·χ²(2(n−1))/(2(n−1)) → rel. Fehler von s ≈ 1/(2·√(n−1)).
 */
export function fleckUnsicherheit(n: number): number | null {
  return n >= 2 ? 1 / (2 * Math.sqrt(n - 1)) : null;
}

export function moa(mm: number, entfernungMm: number): number {
  return ((Math.atan(mm / entfernungMm) * 180) / Math.PI) * 60;
}

/**
 * Bewertung der Lage: Ist der Versatz des Gruppenmittelpunkts vom Haltepunkt
 * größer, als es der Zufall bei dieser Streuung und Trefferzahl erwarten lässt?
 *
 * Exakter Test für eine kreisförmige Normalverteilung mit unbekanntem σ:
 *   s² = Σ(Abweichungen²) / (2(n−1))   (Varianz je Achse)
 *   F  = n·|Mittelpunkt|² / (2·s²)     ~ F(2, 2(n−1)) unter „Visierung stimmt“
 *   p  = (1 + 2F/d₂)^(−d₂/2)  mit d₂ = 2(n−1)
 * `belastbar` heißt: p < alpha und genügend Treffer.
 */
export function lageBewertung(
  punkte: readonly Punkt[],
  alpha = 0.05,
): { versatz: Punkt; abstand: number; standardfehler: number; p: number; belastbar: boolean; genugTreffer: boolean } {
  const n = punkte.length;
  const versatz = mittelpunkt(punkte);
  const d = abstand(versatz);
  const genugTreffer = n >= MIN_TREFFER_LAGE;
  if (n < 2) return { versatz, abstand: d, standardfehler: 0, p: 1, belastbar: false, genugTreffer };
  const quadratsumme = punkte.reduce((q, p) => q + (p.x - versatz.x) ** 2 + (p.y - versatz.y) ** 2, 0);
  const s2 = quadratsumme / (2 * (n - 1));
  const standardfehler = Math.sqrt(s2 / n);
  if (s2 === 0) return { versatz, abstand: d, standardfehler, p: d > 0 ? 0 : 1, belastbar: false, genugTreffer };
  const d2 = 2 * (n - 1);
  const f = (n * d * d) / (2 * s2);
  const p = Math.pow(1 + (2 * f) / d2, -d2 / 2);
  return { versatz, abstand: d, standardfehler, p, belastbar: genugTreffer && p < alpha, genugTreffer };
}

/**
 * Ringwertung. `ringRadien[i]` ist der Außenradius des Rings mit Wert (10 − i),
 * also [r10, r9, …, r1]. Ein Treffer zählt den höchsten Ring, den der Lochrand berührt
 * (Abstand − Kaliber/2 ≤ Ringradius).
 */
export function ringe(punkte: readonly Punkt[], ringRadien: readonly number[], kaliberMm: number, ringWerte?: readonly number[]): number[] {
  const halb = kaliberMm / 2;
  return punkte.map((p) => {
    const innen = abstand(p) - halb;
    const i = ringRadien.findIndex((r) => innen <= r);
    return i === -1 ? 0 : ringWerte?.[i] ?? 10 - i;
  });
}

/** Ringradien bei gleichmäßigem Ringabstand (Zehner-Radius = Ringabstand), wie in Shooty. */
export function gleichmaessigeRinge(ringabstand: number): number[] {
  return Array.from({ length: 10 }, (_, i) => (i + 1) * ringabstand);
}

/** Konvexe Hülle (Andrew's Monotone Chain), gegen den Uhrzeigersinn im mathematischen Sinn, ohne Doppelpunkte. */
export function konvexeHuelle(punkte: Punkt[]): Punkt[] {
  const p = [...punkte].sort((a, b) => a.x - b.x || a.y - b.y)
    .filter((q, i, arr) => i === 0 || q.x !== arr[i - 1].x || q.y !== arr[i - 1].y);
  if (p.length < 3) return p;
  const kreuz = (o: Punkt, a: Punkt, b: Punkt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const unten: Punkt[] = [], oben: Punkt[] = [];
  for (const q of p) { while (unten.length >= 2 && kreuz(unten[unten.length - 2], unten[unten.length - 1], q) <= 0) unten.pop(); unten.push(q); }
  for (const q of [...p].reverse()) { while (oben.length >= 2 && kreuz(oben[oben.length - 2], oben[oben.length - 1], q) <= 0) oben.pop(); oben.push(q); }
  return unten.slice(0, -1).concat(oben.slice(0, -1));
}

/**
 * Abgerundete Hülle: konvexe Hülle um r aufgeweitet (alle Löcher vollständig umschlossen).
 * Liefert eine geschlossene Punktfolge als Umriss.
 */
export function runderUmriss(punkte: Punkt[], r: number, schritteProKreis = 72): Punkt[] {
  const h = konvexeHuelle(punkte);
  if (!h.length) return [];
  const bogen = (m: Punkt, a0: number, a1: number, aus: Punkt[]) => {
    const n = Math.max(1, Math.ceil(((a1 - a0) / (2 * Math.PI)) * schritteProKreis));
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; aus.push({ x: m.x + r * Math.cos(a), y: m.y + r * Math.sin(a) }); }
  };
  const aus: Punkt[] = [];
  if (h.length === 1) { bogen(h[0], 0, 2 * Math.PI, aus); return aus; }
  const k = h.length;
  for (let i = 0; i < k; i++) {
    const vor = h[(i - 1 + k) % k], m = h[i], nach = h[(i + 1) % k];
    // Außennormale der Kanten (Hülle gegen Uhrzeigersinn → Normale nach rechts der Laufrichtung)
    const nIn = Math.atan2(m.y - vor.y, m.x - vor.x) - Math.PI / 2;
    let nAus = Math.atan2(nach.y - m.y, nach.x - m.x) - Math.PI / 2;
    while (nAus < nIn) nAus += 2 * Math.PI;
    bogen(m, nIn, nAus, aus);
  }
  aus.push(aus[0]);
  return aus;
}
