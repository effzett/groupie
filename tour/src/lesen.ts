/**
 * Bilddateien einlesen: zuerst der Datenblock im PNG (verlustfrei, falls noch vorhanden),
 * sonst den QR-Code im Bild suchen (übersteht WhatsApp, Mail, Screenshots).
 * QR-Erkennung: zxing-wasm (ZXing-C++), WebAssembly-Datei liegt bei der App – kein Nachladen aus dem Netz.
 */
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';
import { ergebnisAusPng } from '../../src/ergebnisformat';
import { serieAusPng, serieAusQr, type Serie } from './serien';

prepareZXingModule({
  overrides: { locateFile: (pfad: string, prefix: string) => (pfad.endsWith('.wasm') ? wasmUrl : prefix + pfad) },
});

export type Status = 'png' | 'qr' | 'doppelt' | 'keine' | 'fehler';
export interface Befund { datei: string; status: Status; text: string; serie?: Serie }

const BILD = /\.(png|jpe?g|webp|gif|bmp|heic|heif|avif)$/i;
export const istBild = (f: File) => f.type.startsWith('image/') || BILD.test(f.name);

/** Pfad im Ordner (bei Ordnerauswahl) oder Dateiname. */
export const dateiname = (f: File) => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;

const MAX_SEITE = 3000; // größere Fotos werden verkleinert – reicht für die QR-Codes von Groupie

async function bildDaten(f: File): Promise<ImageData> {
  const bmp = await createImageBitmap(f);
  const k = Math.min(1, MAX_SEITE / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = c.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return ctx.getImageData(0, 0, w, h);
}

/** Höchstens so lange je Bild warten – danach als Fehler melden statt hängen zu bleiben. */
const ZEITLIMIT_MS = 20000;
export function dateiLesen(f: File): Promise<Befund> {
  return Promise.race([
    lesen(f),
    new Promise<Befund>((ok) => setTimeout(() => ok({ datei: dateiname(f), status: 'fehler', text: `keine Antwort nach ${ZEITLIMIT_MS / 1000} s (QR-Leser nicht geladen?)` }), ZEITLIMIT_MS)),
  ]);
}

async function lesen(f: File): Promise<Befund> {
  const datei = dateiname(f);
  try {
    const kopf = new Uint8Array(await f.slice(0, 8).arrayBuffer());
    const istPng = kopf[0] === 0x89 && kopf[1] === 0x50 && kopf[2] === 0x4e && kopf[3] === 0x47;
    if (istPng) {
      try {
        const d = ergebnisAusPng(new Uint8Array(await f.arrayBuffer()));
        if (d) return { datei, status: 'png', text: 'Daten aus dem PNG', serie: { ...serieAusPng(d, datei), bild: f } };
      } catch (e) {
        // unbekannte Version o. Ä. – dann noch den QR-Code versuchen
      }
    }
    let daten: ImageData;
    try { daten = await bildDaten(f); }
    catch { return { datei, status: 'fehler', text: 'Bildformat kann dieser Browser nicht öffnen (z. B. HEIC)' }; }
    const funde = await readBarcodes(daten, { formats: ['QRCode'], tryHarder: true, tryRotate: true, tryInvert: false, maxNumberOfSymbols: 3 });
    for (const r of funde) {
      const s = serieAusQr(r.text, datei);
      if (s) return { datei, status: 'qr', text: 'aus dem QR-Code', serie: { ...s, bild: f } };
    }
    return { datei, status: 'keine', text: funde.length ? 'QR-Code gefunden, aber kein Groupie-Ergebnis' : 'kein Groupie-QR-Code gefunden' };
  } catch (e) {
    return { datei, status: 'fehler', text: 'Fehler beim Lesen: ' + (e instanceof Error ? e.message : String(e)) };
  }
}
