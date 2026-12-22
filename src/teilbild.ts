import qrcode from 'qrcode-generator';
import { PNG_SCHLUESSEL, pngMitText } from './ergebnisformat';
/** Erzeugt ein teilbares Ergebnisbild (PNG, 1080 × 1350, mit großem QR-Abschnitt 1080 × 1920) und teilt bzw. lädt es herunter. */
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
  /** Anzahl der Treffer (entscheidet über kleinen oder großen QR-Code). */
  anzahl?: number;
  /** Untertitel für den QR-Abschnitt, z. B. „BDS Nr. 9 · 9 mm Luger“. */
  qrInfo?: string;
  /** Nur Expertenansicht: zusätzliche Kennzahlen und Unsicherheit des Flecks. */
  experte?: { felder: { etikett: string; wert: string }[]; unsicher?: string; angaben?: string } | null;
}

const B = 1080, H0 = 1350, KOPF = 110, BILD = 900, ABSCHNITT = 570, EA_ABSCHNITT = 350;
const SCHRIFT = '-apple-system, "Segoe UI", Roboto, Arial, sans-serif';

/** QR-Code als Matrix; null wenn er im Feld unter 4 px je Modul hätte. */
function qrMatrix(text: string, feld: number) {
  const q = qrcode(0, 'Q');
  q.addData(text, 'Alphanumeric');
  q.make();
  const n = q.getModuleCount();
  const modul = Math.floor(feld / (n + 8));
  return modul >= 4 ? { q, n, modul } : null;
}
function qrZeichnen(g: CanvasRenderingContext2D, m: NonNullable<ReturnType<typeof qrMatrix>>, x0: number, y0: number, feld: number) {
  g.fillStyle = '#FFFFFF'; g.fillRect(x0, y0, feld, feld);
  const rand = Math.round((feld - m.n * m.modul) / 2);
  g.fillStyle = '#000000';
  for (let r = 0; r < m.n; r++) for (let c = 0; c < m.n; c++) if (m.q.isDark(r, c)) g.fillRect(x0 + rand + c * m.modul, y0 + rand + r * m.modul, m.modul, m.modul);
}

function ladeBild(src: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
}

export async function teilbildErzeugen(d: Teildaten): Promise<Blob> {
  // Kleiner QR-Code im Ergebnisfeld, oder großer im eigenen Abschnitt darunter
  const klein = d.qr && (d.anzahl ?? 0) <= 30 ? qrMatrix(d.qr, 260) : null;
  const gross = d.qr && !klein ? qrMatrix(d.qr, 500) : null;
  const ea = d.experte && d.experte.felder.length ? d.experte : null;
  // Zeilenumbruch für die Angaben zur Serie (höchstens zwei Zeilen)
  const mess = document.createElement('canvas').getContext('2d')!;
  const umbrechen = (text: string, breite: number, font: string): string[] => {
    mess.font = font;
    const zeilen: string[] = [];
    let zeile = '';
    for (const wort of text.split(' ')) {
      const probe = zeile ? zeile + ' ' + wort : wort;
      if (mess.measureText(probe).width > breite && zeile) { zeilen.push(zeile); zeile = wort; } else zeile = probe;
    }
    if (zeile) zeilen.push(zeile);
    if (zeilen.length > 2) { zeilen.length = 2; zeilen[1] = zeilen[1].replace(/\s*\S*$/, '') + ' …'; }
    return zeilen;
  };
  const AFONT = `24px ${SCHRIFT}`;
  const angabenZeilen = ea?.angaben ? umbrechen(ea.angaben, gross ? 470 : 1000, AFONT) : [];
  const eaReihen = ea ? Math.ceil(ea.felder.length / 3) : 0;
  const eaHoehe = 70 + 56 + (eaReihen - 1) * 84 + 32 + 34 + (angabenZeilen.length ? 70 + angabenZeilen.length * 32 : 0);
  const H = gross ? H0 + ABSCHNITT : ea ? H0 + Math.max(EA_ABSCHNITT, eaHoehe) : H0;
  const c = document.createElement('canvas');
  c.width = B; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#F4EFE6'; g.fillRect(0, 0, B, H);

  // Kopf mit Wortmarke
  const wm = await ladeBild('./wortmarke.svg');
  // Seitenverhältnis fest aus der viewBox – manche Android-Browser melden für SVG falsche Bildmaße
  if (wm) { const h = 62, w = h * (4318 / 1010); g.drawImage(wm, 40, 26, w, h); }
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
  g.fillStyle = '#FFFFFF'; g.fillRect(0, y0, B, H0 - y0);
  g.textAlign = 'left';
  g.fillStyle = '#5F594F'; g.font = '600 24px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  g.fillText('DEIN FLECK', 40, y0 + 52);
  g.fillStyle = '#D8432B'; g.font = '800 84px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  g.fillText(d.fleck, 40, y0 + 140);
  let ye = y0 + 180;
  if (ea?.unsicher) { g.fillStyle = '#5F594F'; g.font = `700 22px ${SCHRIFT}`; g.fillText(ea.unsicher, 40, ye); ye += 32; }
  g.fillStyle = '#5F594F'; g.font = '22px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  g.fillText('Durchmesser des Kreises, in dem die', 40, ye);
  g.fillText('Hälfte der Schüsse liegt', 40, ye + 28);
  g.fillStyle = '#F4EFE6'; g.fillRect(0, H0 - 64, B, 64);
  g.fillStyle = '#5F594F'; g.font = '24px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  g.fillText(d.titel, 40, H0 - 24);
  let y = y0 + 52;
  for (const z of d.zeilen) {
    g.fillStyle = '#5F594F'; g.font = '600 22px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    g.fillText(z.etikett.toUpperCase(), 450, y);
    g.fillStyle = '#17181C';
    // Wert notfalls verkleinern, damit er nicht in den QR-Code läuft
    const platz = (klein ? B - 40 - 260 - 16 : B - 40) - 450;
    let gr = 28;
    do { g.font = `700 ${gr}px -apple-system, "Segoe UI", Roboto, Arial, sans-serif`; } while (g.measureText(z.wert).width > platz && --gr > 16);
    g.fillText(z.wert, 450, y + 38);
    y += 86;
  }
  // QR-Code unten rechts (260 × 260 inkl. Ruhezone, Fehlerkorrektur Q)
  if (klein) qrZeichnen(g, klein, B - 24 - 260, y0 + 8, 260);
  // Abschnitt unter einer Abrisslinie (wie bei einer Eintrittskarte)
  const abriss = (ya: number, hoehe: number, farbe: string) => {
    g.fillStyle = farbe; g.fillRect(0, ya, B, hoehe);
    g.strokeStyle = '#B9B2A6'; g.lineWidth = 3; g.setLineDash([16, 12]);
    g.beginPath(); g.moveTo(0, ya + 1.5); g.lineTo(B, ya + 1.5); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#F4EFE6';
    g.beginPath(); g.arc(0, ya, 22, -Math.PI / 2, Math.PI / 2); g.fill();
    g.beginPath(); g.arc(B, ya, 22, Math.PI / 2, Math.PI * 1.5); g.fill();
  };
  // Kennzahlenraster „Für Experten“: spalten × beliebig viele Zeilen ab (x, y), Spaltenbreite sb
  const expertenRaster = (x: number, y: number, spalten: number, sb: number, zh: number) => {
    g.textAlign = 'left';
    g.fillStyle = '#D8432B'; g.fillRect(x, y - 24, 6, 28);
    g.fillStyle = '#17181C'; g.font = `700 24px ${SCHRIFT}`; g.fillText('FÜR EXPERTEN', x + 18, y);
    ea!.felder.forEach((f, i) => {
      const fx = x + (i % spalten) * sb, fy = y + 56 + Math.floor(i / spalten) * zh;
      g.fillStyle = '#5F594F'; g.font = `700 18px ${SCHRIFT}`; g.fillText(f.etikett.toUpperCase().replace('Σ', 'σ'), fx, fy);
      g.fillStyle = '#17181C';
      let gr = 26;
      do { g.font = `700 ${gr}px ${SCHRIFT}`; } while (g.measureText(f.wert).width > sb - 20 && --gr > 15);
      g.fillText(f.wert, fx, fy + 32);
    });
  };
  const angabenZeichnen = (x: number, y: number, linie: number) => {
    if (!angabenZeilen.length) return;
    g.strokeStyle = '#D9D3C7'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 34); g.lineTo(x + linie, y - 34); g.stroke();
    g.fillStyle = '#5F594F'; g.font = `700 18px ${SCHRIFT}`; g.fillText('ANGABEN ZUR SERIE', x, y);
    g.fillStyle = '#17181C'; g.font = AFONT;
    angabenZeilen.forEach((z, i) => g.fillText(z, x, y + 34 + i * 32));
  };
  if (ea && !gross) {
    abriss(H0, H - H0, '#FAF7F1');
    expertenRaster(40, H0 + 70, 3, 340, 84);
    angabenZeichnen(40, H0 + 70 + 56 + (eaReihen - 1) * 84 + 32 + 70, 1000);
  }
  // Großer QR-Code in eigenem Abschnitt
  if (gross) {
    const ya = H0, feld = 500;
    abriss(ya, ABSCHNITT, ea ? '#FAF7F1' : '#FFFFFF');
    qrZeichnen(g, gross, B - 35 - feld, ya + 35, feld);
    g.textAlign = 'left';
    if (ea) {
      expertenRaster(40, ya + 73, 2, 250, 80);
      if (angabenZeilen.length) angabenZeichnen(40, ya + 450, 470);
      else { g.fillStyle = '#5F594F'; g.font = `22px ${SCHRIFT}`; g.fillText(`Der QR-Code enthält alle ${d.anzahl} Treffer.`, 40, ya + 470); }
      if (!angabenZeilen.length) {
        g.fillStyle = '#D8432B'; g.beginPath(); g.arc(52, ya + 520, 12, 0, Math.PI * 2); g.lineWidth = 7; g.strokeStyle = '#D8432B'; g.stroke();
        g.fillStyle = '#5F594F'; g.font = `600 22px ${SCHRIFT}`; g.fillText('Groupie', 76, ya + 528);
      }
    } else {
    g.fillStyle = '#5F594F'; g.font = `600 24px ${SCHRIFT}`;
    g.fillText('DATEN FÜR DIE AUSWERTUNG', 40, ya + 90);
    g.fillStyle = '#17181C'; g.font = `800 64px ${SCHRIFT}`;
    g.fillText(`${d.anzahl} Treffer`, 40, ya + 170);
    g.fillStyle = '#5F594F'; g.font = `24px ${SCHRIFT}`;
    if (d.qrInfo) g.fillText(d.qrInfo, 40, ya + 215);
    g.font = `22px ${SCHRIFT}`;
    ['Der Code enthält die Lage', 'aller Treffer. Spätere', 'Auswerteprogramme können', 'ihn wieder einlesen.']
      .forEach((t, i) => g.fillText(t, 40, ya + 300 + i * 32));
    g.fillStyle = '#D8432B'; g.beginPath(); g.arc(52, ya + 500, 12, 0, Math.PI * 2); g.lineWidth = 7; g.strokeStyle = '#D8432B'; g.stroke();
    g.fillStyle = '#5F594F'; g.font = `600 22px ${SCHRIFT}`; g.fillText('Groupie', 76, ya + 508);
    }
  }
  const blob = await new Promise<Blob>((ok, fehler) => c.toBlob((b) => (b ? ok(b) : fehler(new Error('Bild konnte nicht erzeugt werden'))), 'image/png'));
  if (!d.daten) return blob;
  const png = new Uint8Array(await blob.arrayBuffer());
  return new Blob([pngMitText(png, PNG_SCHLUESSEL, d.daten) as BlobPart], { type: 'image/png' });
}

/**
 * Auf Handy/Tablet über das Teilen-Menü (WhatsApp, Mail, Fotos …); am Computer direkt als Datei speichern –
 * Safari am Mac bietet beim Teilen aus einer Webseite weder „Fotos“ noch „Bild sichern“ an, und die Datei
 * bleibt so unverändert (inkl. Datenblock). Gibt zurück, was passiert ist.
 */
export async function teilen(blob: Blob, dateiname: string): Promise<'geteilt' | 'heruntergeladen' | 'abgebrochen'> {
  const datei = new File([blob], dateiname, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  const handy = matchMedia('(pointer: coarse)').matches;
  if (handy && nav.share && nav.canShare?.({ files: [datei] })) {
    try { await nav.share({ files: [datei], title: 'Groupie-Auswertung' }); return 'geteilt'; }
    catch (e) { if ((e as DOMException).name === 'AbortError') return 'abgebrochen'; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = dateiname; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'heruntergeladen';
}
