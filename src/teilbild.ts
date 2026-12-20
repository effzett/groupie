import qrcode from 'qrcode-generator';
import { PNG_SCHLUESSEL, pngMitText } from './ergebnisformat';
/** Erzeugt ein teilbares Ergebnisbild (PNG, 1080 × 1350) und teilt bzw. lädt es herunter. */
export interface Teildaten {
  bild: HTMLCanvasElement;
  /** Zeichnet Ringe, Treffer und Fleck in Bildkoordinaten auf ctx (Transform ist gesetzt, s = Bildschirm-px je Bildpixel). */
  overlay: (ctx: CanvasRenderingContext2D, s: number) => void;
  mitte: { x: number; y: number }; // Bildpunkt Scheibenmitte
  winkel: number; // Drehung, damit 12 Uhr oben ist
  radiusPx: number; // Bildpixel für den sichtbaren Ausschnitt (Radius)
  zeilen: { etikett: string; wert: string }[];
  fleck: string;
  titel: string;
  /** Maschinenlesbare Daten (JSON), werden unsichtbar ins PNG eingebettet. */
  daten?: string;
  /** Kurzform für den QR-Code (QR-Alphanumerik) oder null. */
  qr?: string | null;
}

const B = 1080, H = 1350, KOPF = 110, BILD = 900;

function ladeBild(src: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
}

export async function teilbildErzeugen(d: Teildaten): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = B; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#F4EFE6'; g.fillRect(0, 0, B, H);

  // Kopf mit Wortmarke
  const wm = await ladeBild('./wortmarke.svg');
  if (wm) { const h = 62, w = (wm.width / wm.height) * h || 300; g.drawImage(wm, 40, 26, w, h); }
  g.fillStyle = '#5F594F'; g.font = '26px -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; g.textAlign = 'right';
  g.fillText('Hauptsache, die Gruppe stimmt.', B - 40, 70);

  // Scheibe, aufrecht und eingepasst
  g.save();
  g.beginPath(); g.rect(0, KOPF, B, BILD); g.clip();
  g.fillStyle = '#2A2C33'; g.fillRect(0, KOPF, B, BILD);
  const s = (BILD / 2) / d.radiusPx;
  const cs = Math.cos(d.winkel) * s, sn = Math.sin(d.winkel) * s;
  const mx = d.mitte.x * cs - d.mitte.y * sn, my = d.mitte.x * sn + d.mitte.y * cs;
  g.setTransform(cs, sn, -sn, cs, B / 2 - mx, KOPF + BILD / 2 - my);
  g.drawImage(d.bild, 0, 0);
  d.overlay(g, s);
  g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0);

  // Werte
  const y0 = KOPF + BILD;
  g.fillStyle = '#FFFFFF'; g.fillRect(0, y0, B, H - y0);
  g.textAlign = 'left';
  g.fillStyle = '#5F594F'; g.font = '600 24px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  g.fillText('DEIN FLECK', 40, y0 + 52);
  g.fillStyle = '#D8432B'; g.font = '800 84px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  g.fillText(d.fleck, 40, y0 + 140);
  g.fillStyle = '#5F594F'; g.font = '22px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  g.fillText('Durchmesser des Kreises, in dem die', 40, y0 + 180);
  g.fillText('Hälfte der Schüsse liegt', 40, y0 + 208);
  g.fillStyle = '#F4EFE6'; g.fillRect(0, H - 64, B, 64);
  g.fillStyle = '#5F594F'; g.font = '24px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  g.fillText(d.titel, 40, H - 24);
  let y = y0 + 52;
  for (const z of d.zeilen) {
    g.fillStyle = '#5F594F'; g.font = '600 22px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    g.fillText(z.etikett.toUpperCase(), 450, y);
    g.fillStyle = '#17181C';
    // Wert notfalls verkleinern, damit er nicht in den QR-Code läuft
    const platz = (d.qr ? B - 40 - 260 - 16 : B - 40) - 450;
    let gr = 28;
    do { g.font = `700 ${gr}px -apple-system, "Segoe UI", Roboto, Arial, sans-serif`; } while (g.measureText(z.wert).width > platz && --gr > 16);
    g.fillText(z.wert, 450, y + 38);
    y += 86;
  }
  // QR-Code unten rechts (260 × 260 inkl. Ruhezone, Fehlerkorrektur Q)
  if (d.qr) {
    const q = qrcode(0, 'Q');
    q.addData(d.qr, 'Alphanumeric');
    q.make();
    const n = q.getModuleCount();
    const feld = 260, modul = Math.floor(feld / (n + 8));
    if (modul >= 4) {
      const x0 = B - 24 - feld, yq = y0 + 8;
      g.fillStyle = '#FFFFFF'; g.fillRect(x0, yq, feld, feld);
      const rand = Math.round((feld - n * modul) / 2);
      g.fillStyle = '#000000';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(x0 + rand + c * modul, yq + rand + r * modul, modul, modul);
    }
  }
  const blob = await new Promise<Blob>((ok, fehler) => c.toBlob((b) => (b ? ok(b) : fehler(new Error('Bild konnte nicht erzeugt werden'))), 'image/png'));
  if (!d.daten) return blob;
  const png = new Uint8Array(await blob.arrayBuffer());
  return new Blob([pngMitText(png, PNG_SCHLUESSEL, d.daten) as BlobPart], { type: 'image/png' });
}

/** Teilt über das Teilen-Menü des Geräts; sonst Download. Gibt zurück, was passiert ist. */
export async function teilen(blob: Blob, dateiname: string): Promise<'geteilt' | 'heruntergeladen' | 'abgebrochen'> {
  const datei = new File([blob], dateiname, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [datei] })) {
    try { await nav.share({ files: [datei], title: 'Groupie-Auswertung' }); return 'geteilt'; }
    catch (e) { if ((e as DOMException).name === 'AbortError') return 'abgebrochen'; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = dateiname; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'heruntergeladen';
}
