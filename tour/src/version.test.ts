import { describe, expect, it } from 'vitest';
import { TOUR_VERSION } from './version';

describe('GroupieTour', () => {
  it('hat eine Versionsnummer', () => expect(TOUR_VERSION).toMatch(/^\d+\.\d+\.\d+$/));
});
