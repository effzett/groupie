import { afterEach, describe, expect, it, vi } from 'vitest';
import { lesen, ordner, schreiben } from './speicher';

function speicher() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}

describe('Speicher je Ordner', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('trennt die Ordner und übernimmt alte Einträge einmalig', () => {
    const ls = speicher();
    ls.setItem('groupie.huelle', '1'); // alter Eintrag ohne Präfix
    vi.stubGlobal('localStorage', ls);
    vi.stubGlobal('location', { href: 'https://vfs93.de/groupie/test2/index.html' });
    expect(ordner()).toBe('/groupie/test2/');
    expect(lesen('groupie.huelle')).toBe('1');
    schreiben('groupie.huelle', '0');
    expect(ls.m.get('/groupie/test2/groupie.huelle')).toBe('0');
    vi.stubGlobal('location', { href: 'https://vfs93.de/groupie/groupie/' });
    expect(lesen('groupie.huelle')).toBe('1'); // andere App: eigener Wert (aus dem alten übernommen)
    schreiben('groupie.experte', '1');
    vi.stubGlobal('location', { href: 'https://vfs93.de/groupie/test2/' });
    expect(lesen('groupie.experte')).toBeNull();
  });
});
