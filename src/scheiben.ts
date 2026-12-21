import { gleichmaessigeRinge } from './stats';

/** Beschreibung einer Zielscheibe. Maße in mm. */
export interface Scheibe {
  id: string;
  name: string;
  /** Außenradien der Wertungszonen von innen nach außen; leer = keine Ringwertung („freie Scheibe“). */
  ringRadien: number[];
  /** Wert der Zonen in derselben Reihenfolge; fehlt er, gilt 10, 9, 8, … */
  ringWerte?: number[];
  /** Ring, dessen Außenrand standardmäßig zum Kalibrieren dient (Wert). */
  kalibrierRing: number;
  /** Anzeige für Treffer außerhalb aller Zonen (Standard „0“). */
  aussen?: string;
}

/** Werte der Zonen einer Scheibe (innen → außen). */
export const zonenWerte = (s: Scheibe): number[] => s.ringRadien.map((_, i) => s.ringWerte?.[i] ?? 10 - i);

/** BDS-Kurzwaffenscheibe Nr. 9: Zehn Ø 50 mm, Ringe je 25 mm, äußerster Ring = 1 (Ø 500 mm). */
export const BDS_9: Scheibe = {
  id: 'bds-9',
  name: 'BDS Nr. 9',
  ringRadien: gleichmaessigeRinge(25),
  kalibrierRing: 5,
};

/** BDS Speed-Scheibe Nr. 10: innerer Kreis Ø 100 mm = 10, schwarzer Ring 50 mm breit (Ø 200 mm) = 7, außerhalb X. */
export const BDS_10: Scheibe = {
  id: 'bds-10',
  name: 'BDS Nr. 10 (Speed)',
  ringRadien: [50, 100],
  ringWerte: [10, 7],
  kalibrierRing: 7,
  aussen: 'X',
};

/** Eigene Scheibe ohne bekannte Maße: Kalibrierung per Strecke, keine Ringwertung. */
export const FREIE_SCHEIBE: Scheibe = {
  id: 'frei',
  name: 'Andere Scheibe',
  ringRadien: [],
  kalibrierRing: 0,
};

export const SCHEIBEN: readonly Scheibe[] = [BDS_9, BDS_10, FREIE_SCHEIBE];
