import { gleichmaessigeRinge } from './stats';

/** Beschreibung einer Zielscheibe. Maße in mm. */
export interface Scheibe {
  id: string;
  name: string;
  /** Außenradien der Ringe [10, 9, …, 1]; leer = keine Ringwertung („freie Scheibe“). */
  ringRadien: number[];
}

/** BDS-Kurzwaffenscheibe Nr. 9: Zehn Ø 50 mm, Ringe je 25 mm, äußerster Ring = 1 (Ø 500 mm). */
export const BDS_9: Scheibe = {
  id: 'bds-9',
  name: 'BDS Nr. 9',
  ringRadien: gleichmaessigeRinge(25),
};

/** Eigene Scheibe ohne bekannte Maße: Kalibrierung per Strecke, keine Ringwertung. */
export const FREIE_SCHEIBE: Scheibe = {
  id: 'frei',
  name: 'Andere Scheibe',
  ringRadien: [],
};

export const SCHEIBEN: readonly Scheibe[] = [BDS_9, FREIE_SCHEIBE];
