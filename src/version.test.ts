import { describe, expect, it } from 'vitest';
import { APP_VERSION } from './version';

describe('Grundgerüst', () => {
  it('hat eine Versionsnummer', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
