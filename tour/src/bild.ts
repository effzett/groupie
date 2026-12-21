/**
 * „Als Bild“: die gerade gezeigte Ansicht als PNG – Kopf mit Wortmarke, Titel und Filterangaben,
 * das Diagramm, darunter die Kennzahlen. Auf Handys über das Teilen-Menü, sonst als Download.
 */
const ROT = '#D8432B', AN = '#17181C', CR = '#F4EFE6', GR = '#5F594F';
const SCHRIFT = "-apple-system, 'Segoe UI', Roboto, Arial, sans-serif";

export interface BildInhalt {
  titel: string;
  zeilen: string[]; // Filter, Zeitraum …
  svg: SVGSVGElement | null;
  kacheln: { etikett: string; wert: string; zusatz?: string; rot?: boolean }[];
  fuss: string;
  dateiname: string;
}

function ladeBild(url: string): Promise<HTMLImageElement> {
  return new Promise((ok, fehler) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fehler; i.src = url; });
}

/** SVG des Diagramms in ein Bild der Breite `breite` umwandeln (scharf, nicht hochskaliert). */
async function svgBild(svg: SVGSVGElement, breite: number): Promise<HTMLImageElement> {
  const kopie = svg.cloneNode(true) as SVGSVGElement;
  const vb = svg.viewBox.baseVal;
  kopie.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  kopie.setAttribute('width', String(breite));
  kopie.setAttribute('height', String(Math.round((breite * vb.height) / vb.width)));
  kopie.setAttribute('font-family', SCHRIFT);
  kopie.querySelectorAll('title').forEach((t) => t.remove());
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(kopie)], { type: 'image/svg+xml' }));
  try { return await ladeBild(url); } finally { URL.revokeObjectURL(url); }
}

/** Text auf mehrere Zeilen umbrechen. */
function umbrechen(ctx: CanvasRenderingContext2D, text: string, breite: number): string[] {
  const woerter = text.split(' '), aus: string[] = [];
  let z = '';
  for (const w of woerter) {
    const t = z ? z + ' ' + w : w;
    if (ctx.measureText(t).width > breite && z) { aus.push(z); z = w; } else z = t;
  }
  if (z) aus.push(z);
  return aus;
}

export async function bildErzeugen(inhalt: BildInhalt): Promise<Blob> {
  const W = 1600, P = 64, innen = W - 2 * P;
  const diagramm = inhalt.svg ? await svgBild(inhalt.svg, innen) : null;
  const wortmarke = await ladeBild('./wortmarke.svg').catch(() => null);

  // Höhe vorab bestimmen
  const mess = document.createElement('canvas').getContext('2d')!;
  mess.font = `400 26px ${SCHRIFT}`;
  const textZeilen = inhalt.zeilen.flatMap((z) => umbrechen(mess, z, innen));
  const spalten = Math.min(4, Math.max(1, inhalt.kacheln.length));
  const kachelH = 150, kachelReihen = Math.ceil(inhalt.kacheln.length / spalten);
  let H = P + 70 + 30 + 60 + textZeilen.length * 38 + 30;
  if (diagramm) H += diagramm.height + 30;
  if (inhalt.kacheln.length) H += kachelReihen * (kachelH + 20) + 10;
  H += 60 + P / 2;

  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = CR; g.fillRect(0, 0, W, H);
  let y = P;
  if (wortmarke) { const h = 70; g.drawImage(wortmarke, P, y, (wortmarke.width / wortmarke.height) * h, h); }
  y += 70 + 30;
  g.fillStyle = AN; g.font = `700 44px ${SCHRIFT}`; g.textBaseline = 'top';
  g.fillText(inhalt.titel, P, y); y += 60;
  g.fillStyle = GR; g.font = `400 26px ${SCHRIFT}`;
  for (const z of textZeilen) { g.fillText(z, P, y); y += 38; }
  y += 30;
  if (diagramm) {
    g.fillStyle = '#FFFFFF';
    g.beginPath(); g.roundRect(P - 20, y - 20, innen + 40, diagramm.height + 40, 22); g.fill();
    g.drawImage(diagramm, P, y); y += diagramm.height + 30 + 20;
  }
  if (inhalt.kacheln.length) {
    const kw = (innen - (spalten - 1) * 20) / spalten;
    inhalt.kacheln.forEach((k, i) => {
      const x = P + (i % spalten) * (kw + 20), ky = y + Math.floor(i / spalten) * (kachelH + 20);
      g.fillStyle = '#FFFFFF'; g.beginPath(); g.roundRect(x, ky, kw, kachelH, 18); g.fill();
      g.fillStyle = GR; g.font = `600 22px ${SCHRIFT}`; g.fillText(k.etikett.toUpperCase(), x + 24, ky + 22);
      g.fillStyle = k.rot ? ROT : AN; g.font = `700 44px ${SCHRIFT}`; g.fillText(k.wert, x + 24, ky + 56, kw - 48);
      if (k.zusatz) { g.fillStyle = GR; g.font = `400 22px ${SCHRIFT}`; g.fillText(k.zusatz, x + 24, ky + 112, kw - 48); }
    });
    y += kachelReihen * (kachelH + 20) + 10;
  }
  g.fillStyle = GR; g.font = `400 22px ${SCHRIFT}`;
  g.fillText(inhalt.fuss, P, H - P / 2 - 30);
  return new Promise((ok, fehler) => c.toBlob((b) => (b ? ok(b) : fehler(new Error('Bild konnte nicht erzeugt werden'))), 'image/png'));
}

/** Auf Geräten mit Teilen-Menü (Handy) teilen, sonst herunterladen. */
export async function bildAusgeben(blob: Blob, dateiname: string): Promise<'geteilt' | 'gespeichert' | 'abgebrochen'> {
  const datei = new File([blob], dateiname, { type: 'image/png' });
  const handy = matchMedia('(pointer: coarse)').matches;
  if (handy && navigator.canShare?.({ files: [datei] })) {
    try { await navigator.share({ files: [datei], title: 'GroupieTour' }); return 'geteilt'; }
    catch (e) { if ((e as Error).name === 'AbortError') return 'abgebrochen'; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = dateiname; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'gespeichert';
}

/** Kacheln (.kennzahlen > div) in Daten umsetzen: Etikett, Hauptwert, Zusatz, rot? */
export function kachelnLesen(el: HTMLElement | null): BildInhalt['kacheln'] {
  if (!el) return [];
  return [...el.children].map((div) => {
    const etikett = div.querySelector('.etikett')?.textContent ?? '';
    const teile = [...div.childNodes].filter((n) => !(n instanceof HTMLElement && n.classList.contains('etikett')));
    const wertEl = teile.find((n) => n instanceof HTMLElement && !n.classList.contains('klein')) as HTMLElement | undefined;
    const wert = (wertEl?.textContent ?? teile.filter((n) => !(n instanceof HTMLElement && n.classList.contains('klein'))).map((n) => n.textContent).join('')).trim();
    const zusatz = div.querySelector('.klein')?.textContent?.trim();
    return { etikett, wert, zusatz, rot: !!div.querySelector('.rot') };
  }).filter((k) => k.etikett || k.wert);
}
