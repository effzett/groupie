import './style.css';
import { APP_VERSION } from './version';
import { SCHEIBEN, type Scheibe } from './scheiben';
import { auswerten, lageText, maszstabAusRing, maszstabAusStrecke, richtung, zuMm, zuPixel, type Kalibrierung } from './auswertung';
import { MIN_TREFFER_LAGE, type Punkt } from './stats';

// ---------- Daten ----------
const KALIBER: { name: string; mm: number }[] = [
  { name: '9 mm Luger', mm: 9.0 },
  { name: '.38 Special', mm: 9.1 },
  { name: '.357 Magnum', mm: 9.1 },
  { name: '.44 Magnum', mm: 10.9 },
  { name: '.45 ACP', mm: 11.5 },
  { name: '.45 Colt', mm: 11.5 },
  { name: '.22 lfB', mm: 5.6 },
];

type Schritt = 'foto' | 'mitte' | 'ring' | 'streckeA' | 'streckeB' | 'treffer';

const z = {
  bild: null as HTMLCanvasElement | null,
  scheibe: SCHEIBEN[0] as Scheibe,
  kaliberMm: KALIBER[0].mm,
  schritt: 'foto' as Schritt,
  ringNr: 5,
  streckeMm: 100,
  mitte: null as Punkt | null,
  streckeA: null as Punkt | null,
  kal: null as Kalibrierung | null,
  treffer: [] as Punkt[], // Bildpixel
  ansicht: { s: 1, ox: 0, oy: 0, w: 0 }, // w = Drehwinkel der Anzeige (rad)
};

// ---------- Elemente ----------
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('bild');
const ctx = canvas.getContext('2d')!;
const selScheibe = $<HTMLSelectElement>('scheibe');
const selKaliber = $<HTMLSelectElement>('kaliber');
const anleitung = $('anleitung');
$('version').textContent = `Version ${APP_VERSION}`;

SCHEIBEN.forEach((s, i) => selScheibe.add(new Option(s.name, String(i))));
KALIBER.forEach((k, i) => selKaliber.add(new Option(k.name, String(i))));

selScheibe.onchange = () => {
  z.scheibe = SCHEIBEN[Number(selScheibe.value)];
  neuKalibrieren();
};
selKaliber.onchange = () => {
  z.kaliberMm = KALIBER[Number(selKaliber.value)].mm;
  aktualisieren();
};

$<HTMLInputElement>('foto').onchange = (e) => {
  const datei = (e.target as HTMLInputElement).files?.[0];
  if (!datei) return;
  const img = new Image();
  img.onerror = () => meldung('Das Foto konnte nicht geöffnet werden. Bitte ein JPEG- oder PNG-Foto wählen.');
  img.onload = () => {
    z.bild = verkleinert(img);
    URL.revokeObjectURL(img.src);
    z.treffer = [];
    $('leer').hidden = true;
    einpassen();
    neuKalibrieren();
  };
  img.src = URL.createObjectURL(datei);
};

$('rueckgaengig').onclick = () => { z.treffer.pop(); aktualisieren(); };
$('alleweg').onclick = () => { if (z.treffer.length && confirm('Alle Treffer löschen?')) { z.treffer = []; aktualisieren(); } };
$('neukal').onclick = () => neuKalibrieren();

function neuKalibrieren() {
  z.mitte = null; z.streckeA = null; z.kal = null;
  if (z.ansicht.w !== 0) { z.ansicht.w = 0; einpassen(); }
  z.schritt = !z.bild ? 'foto' : z.scheibe.ringRadien.length ? 'mitte' : 'streckeA';
  aktualisieren();
}

// ---------- Anleitung ----------
function anleitungZeigen() {
  const ringAuswahl = () =>
    `<select id="ringnr">${z.scheibe.ringRadien.map((_, i) => 10 - i).map((n) => `<option ${n === z.ringNr ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  const t: Record<Schritt, string> = {
    foto: 'Wähle oben die Scheibe und lade ein Foto. Fotografiere möglichst gerade von vorn.',
    mitte: '<b>Schritt 1:</b> Tippe genau auf die <b>Mitte</b> der Scheibe. Mit zwei Fingern oder dem Mausrad kannst du zoomen.',
    ring: `<b>Schritt 2:</b> Tippe auf den <b>äußeren Rand von Ring</b> ${ringAuswahl()} – und zwar an der Stelle, die beim Schießen <b>oben</b> war (12 Uhr). Groupie dreht das Foto danach richtig herum.`,
    streckeA: '<b>Schritt 1:</b> Tippe auf den <b>Anfang</b> einer Strecke, deren Länge du kennst (z. B. ein Ringdurchmesser).',
    streckeB: `<b>Schritt 2:</b> Tippe auf das <b>Ende</b> der Strecke. Länge: <input id="strecke" type="number" min="1" step="1" value="${z.streckeMm}"> mm`,
    treffer: 'Tippe auf jeden <b>Treffer</b>. Gesetzte Treffer kannst du mit dem Finger verschieben.',
  };
  anleitung.innerHTML = z.schritt === 'treffer' && entfernenModus
    ? '<b>Entfernen:</b> Tippe auf einen gesetzten Treffer, um ihn zu löschen. Danach „Entfernen: an“ wieder ausschalten.'
    : t[z.schritt];
  const r = document.getElementById('ringnr') as HTMLSelectElement | null;
  if (r) r.onchange = () => (z.ringNr = Number(r.value));
  const s = document.getElementById('strecke') as HTMLInputElement | null;
  if (s) s.onchange = () => (z.streckeMm = Number(s.value) || 100);
}

// ---------- Hilfen ----------
const MAX_KANTE = 3000; // größere Fotos werden verkleinert (reicht für ~0,2 mm je Pixel)
function verkleinert(img: HTMLImageElement): HTMLCanvasElement {
  const f = Math.min(1, MAX_KANTE / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * f);
  c.height = Math.round(img.naturalHeight * f);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}
function meldung(text: string) {
  anleitung.innerHTML = `<b>Hinweis:</b> ${text}`;
}
window.addEventListener('error', () => meldung('Es ist ein Fehler aufgetreten. Bitte die Seite neu laden.'));

// ---------- Ansicht ----------
function groesseAnpassen() {
  const dpr = window.devicePixelRatio || 1;
  const r = canvas.getBoundingClientRect();
  canvas.width = Math.round(r.width * dpr);
  canvas.height = Math.round(r.height * dpr);
  zeichnen();
}
function einpassen() {
  if (!z.bild) return;
  const r = canvas.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return;
  const w = Number.isFinite(z.ansicht.w) ? z.ansicht.w : 0;
  const c = Math.abs(Math.cos(w)), sn = Math.abs(Math.sin(w));
  const bw = z.bild.width * c + z.bild.height * sn;
  const bh = z.bild.width * sn + z.bild.height * c;
  const s = Math.min(r.width / bw, r.height / bh);
  z.ansicht = { s, ox: 0, oy: 0, w };
  verankern({ x: z.bild.width / 2, y: z.bild.height / 2 }, { x: r.width / 2, y: r.height / 2 });
}
/** Ansicht auf die Scheibe (äußerster Ring) einpassen, Mitte in die Mitte. */
function aufScheibe() {
  if (!z.kal || !z.scheibe.ringRadien.length) return einpassen();
  const r = canvas.getBoundingClientRect();
  const radiusPx = z.scheibe.ringRadien[z.scheibe.ringRadien.length - 1] / z.kal.mmProPixel;
  z.ansicht.s = Math.min(r.width, r.height) / (2 * radiusPx * 1.06);
  verankern(z.kal.mitte, { x: r.width / 2, y: r.height / 2 });
}
const dreh = (p: Punkt, w: number): Punkt => ({ x: p.x * Math.cos(w) - p.y * Math.sin(w), y: p.x * Math.sin(w) + p.y * Math.cos(w) });
/** Bildschirm (CSS-Pixel im Canvas) → Bildpixel */
const zuBild = (bx: number, by: number): Punkt => {
  const a = z.ansicht;
  return dreh({ x: (bx - a.ox) / a.s, y: (by - a.oy) / a.s }, -a.w);
};
/** Verschiebt die Ansicht so, dass der Bildpunkt `bild` am Bildschirmpunkt `schirm` liegt. */
function verankern(bild: Punkt, schirm: Punkt) {
  const a = z.ansicht;
  const d = dreh(bild, a.w);
  a.ox = schirm.x - d.x * a.s;
  a.oy = schirm.y - d.y * a.s;
}

function ansichtGueltig(): boolean {
  const a = z.ansicht;
  return Number.isFinite(a.s) && a.s > 0 && Number.isFinite(a.ox) && Number.isFinite(a.oy) && Number.isFinite(a.w);
}
function zoomen(faktor: number, um: Punkt) {
  if (!Number.isFinite(faktor) || faktor <= 0) return;
  const a = z.ansicht;
  const bild = zuBild(um.x, um.y);
  a.s = Math.min(40, Math.max(0.02, a.s * faktor));
  verankern(bild, um);
  zeichnen();
}

// ---------- Zeichnen ----------
function zeichnen() {
  const dpr = window.devicePixelRatio || 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!z.bild) return;
  if (!ansichtGueltig()) einpassen();
  const { s, ox, oy, w } = z.ansicht;
  const cs = Math.cos(w) * s * dpr, sn = Math.sin(w) * s * dpr;
  ctx.setTransform(cs, sn, -sn, cs, dpr * ox, dpr * oy);
  ctx.drawImage(z.bild, 0, 0);
  const lw = 1.5 / s; // Linienstärke ~1,5 Bildschirmpixel

  if (z.kal && z.scheibe.ringRadien.length) {
    ctx.strokeStyle = 'rgba(216,67,43,0.75)';
    ctx.lineWidth = lw;
    for (const r of z.scheibe.ringRadien) {
      ctx.beginPath();
      ctx.arc(z.kal.mitte.x, z.kal.mitte.y, r / z.kal.mmProPixel, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const kreuz = (p: Punkt, farbe: string) => {
    const g = 10 / s;
    ctx.strokeStyle = farbe; ctx.lineWidth = 2 / s;
    ctx.beginPath(); ctx.moveTo(p.x - g, p.y); ctx.lineTo(p.x + g, p.y); ctx.moveTo(p.x, p.y - g); ctx.lineTo(p.x, p.y + g); ctx.stroke();
  };
  if (z.mitte) kreuz(z.mitte, '#D8432B');
  if (z.streckeA) kreuz(z.streckeA, '#D8432B');

  // Treffer
  const rTreffer = z.kal ? z.kaliberMm / 2 / z.kal.mmProPixel : 7 / s;
  for (const p of z.treffer) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(rTreffer, 4 / s), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(216,67,43,0.45)'; ctx.fill();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2 / s; ctx.stroke();
  }

  // Fleck (CEP50) um den Gruppenmittelpunkt
  if (z.kal && z.treffer.length >= 2) {
    const e = auswerten(z.treffer.map((p) => zuMm(p, z.kal!)), z.scheibe, z.kaliberMm);
    if (e.cep50 && e.mittelpunkt) {
      const m = zuPixel(e.mittelpunkt, z.kal);
      ctx.setLineDash([8 / s, 6 / s]);
      ctx.strokeStyle = '#D8432B'; ctx.lineWidth = 3 / s;
      ctx.beginPath(); ctx.arc(m.x, m.y, e.cep50 / z.kal.mmProPixel, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      kreuz(m, '#FFFFFF');
    }
  }
}

// ---------- Ergebnis ----------
function ergebnisZeigen() {
  const box = $('ergebnis');
  if (!z.kal) { box.hidden = true; return; }
  box.hidden = false;
  const e = auswerten(z.treffer.map((p) => zuMm(p, z.kal!)), z.scheibe, z.kaliberMm);
  $('anzahl').textContent = String(e.anzahl);
  $('fleck').textContent = e.fleckDurchmesser !== null ? `${Math.round(e.fleckDurchmesser)} mm` : 'ab 2 Treffern';
  $('ringbox').hidden = e.ringSumme === null;
  $('ringe').textContent = e.ringSumme !== null ? `${e.ringSumme} (${e.ringe!.join(' · ')})` : '–';
  $('lage').textContent = e.mittelpunkt ? lageText(e.mittelpunkt) : '–';
  let hinweis = '';
  if (e.anzahl < MIN_TREFFER_LAGE) hinweis = `Für eine Aussage zur Lage braucht es mindestens ${MIN_TREFFER_LAGE} Treffer.`;
  else if (e.lage && !e.lage.belastbar) hinweis = 'Die Abweichung der Lage kann bei dieser Streuung noch Zufall sein.';
  else if (e.lage) hinweis = `Die Gruppe liegt deutlich neben der Mitte (${lageText(e.lage.versatz)}). Das ist mehr, als der Zufall erklärt.`;
  $('lagehinweis').textContent = hinweis;
}

function aktualisieren() {
  anleitungZeigen();
  ($('rueckgaengig') as HTMLButtonElement).disabled = !z.treffer.length;
  ($('alleweg') as HTMLButtonElement).disabled = !z.treffer.length;
  ($('neukal') as HTMLButtonElement).disabled = !z.bild;
  knopfEntfernen.disabled = !z.treffer.length && !entfernenModus;
  ergebnisZeigen();
  zeichnen();
}

// ---------- Eingabe ----------
function antippen(p: Punkt) {
  switch (z.schritt) {
    case 'mitte':
      z.mitte = p; z.schritt = 'ring'; break;
    case 'ring': {
      const r = z.scheibe.ringRadien[10 - z.ringNr];
      const oben = richtung(z.mitte!, p);
      z.kal = { mitte: z.mitte!, mmProPixel: maszstabAusRing(z.mitte!, p, r), oben };
      // Anzeige so drehen, dass 12 Uhr oben ist
      z.ansicht.w = -Math.PI / 2 - Math.atan2(oben.y, oben.x);
      aufScheibe();
      z.schritt = 'treffer'; break;
    }
    case 'streckeA':
      z.streckeA = p; z.schritt = 'streckeB'; break;
    case 'streckeB':
      z.kal = { mitte: z.streckeA!, mmProPixel: maszstabAusStrecke(z.streckeA!, p, z.streckeMm) };
      z.schritt = 'treffer';
      // freie Scheibe: Bezugspunkt = Haltepunkt, als nächstes antippen
      haltepunktFrei = true;
      anleitung.innerHTML = '<b>Schritt 3:</b> Tippe auf deinen <b>Haltepunkt</b> (die Mitte, auf die du gezielt hast).';
      zeichnen();
      return;
    case 'treffer': {
      if (haltepunktFrei && z.kal) { z.kal = { ...z.kal, mitte: p }; z.mitte = p; haltepunktFrei = false; break; }
      if (entfernenModus) {
        const i = trefferBei(p);
        if (i >= 0) z.treffer.splice(i, 1);
      } else z.treffer.push(p);
      break;
    }
  }
  aktualisieren();
}
let haltepunktFrei = false;
let entfernenModus = false;
const knopfEntfernen = $<HTMLButtonElement>('entfernen');
knopfEntfernen.onclick = () => {
  entfernenModus = !entfernenModus;
  knopfEntfernen.classList.toggle('aktiv', entfernenModus);
  knopfEntfernen.textContent = entfernenModus ? 'Entfernen: an' : 'Treffer entfernen';
  aktualisieren();
};

function trefferBei(p: Punkt): number {
  const grenze = 16 / z.ansicht.s;
  let best = -1, bestD = grenze;
  z.treffer.forEach((t, i) => { const d = Math.hypot(t.x - p.x, t.y - p.y); if (d < bestD) { bestD = d; best = i; } });
  return best;
}

const zeiger = new Map<number, Punkt>();
let start: { x: number; y: number; ox: number; oy: number } | null = null;
let bewegt = false;
let ziehTreffer = -1;
let pinch: { d: number; s: number; bild: Punkt } | null = null;

const lokal = (e: PointerEvent): Punkt => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

canvas.addEventListener('pointerdown', (e) => {
  if (!z.bild) return;
  canvas.setPointerCapture(e.pointerId);
  zeiger.set(e.pointerId, lokal(e));
  if (zeiger.size === 1) {
    const p = lokal(e);
    start = { x: p.x, y: p.y, ox: z.ansicht.ox, oy: z.ansicht.oy };
    bewegt = false;
    ziehTreffer = z.schritt === 'treffer' && !haltepunktFrei ? trefferBei(zuBild(p.x, p.y)) : -1;
  } else if (zeiger.size === 2) {
    const [a, b] = [...zeiger.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: z.ansicht.s, bild: zuBild((a.x + b.x) / 2, (a.y + b.y) / 2) };
    bewegt = true; ziehTreffer = -1;
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (!zeiger.has(e.pointerId)) return;
  zeiger.set(e.pointerId, lokal(e));
  if (zeiger.size === 2 && pinch) {
    const [a, b] = [...zeiger.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch.d < 10 || d < 10) return;
    z.ansicht.s = Math.min(40, Math.max(0.02, pinch.s * (d / pinch.d)));
    verankern(pinch.bild, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    zeichnen();
  } else if (zeiger.size === 1 && start) {
    const p = lokal(e);
    if (!bewegt && Math.hypot(p.x - start.x, p.y - start.y) > 6) bewegt = true;
    if (!bewegt) return;
    if (ziehTreffer >= 0) { z.treffer[ziehTreffer] = zuBild(p.x, p.y); aktualisieren(); }
    else { z.ansicht.ox = start.ox + p.x - start.x; z.ansicht.oy = start.oy + p.y - start.y; zeichnen(); }
  }
});
const ende = (e: PointerEvent) => {
  if (!zeiger.has(e.pointerId)) return;
  const p = lokal(e);
  zeiger.delete(e.pointerId);
  if (zeiger.size < 2) pinch = null;
  if (zeiger.size === 0) {
    if (!bewegt && start) antippen(zuBild(p.x, p.y));
    start = null; ziehTreffer = -1;
  }
};
canvas.addEventListener('pointerup', ende);
canvas.addEventListener('pointercancel', () => { zeiger.clear(); pinch = null; start = null; ziehTreffer = -1; });
canvas.addEventListener('lostpointercapture', (e) => { zeiger.delete(e.pointerId); if (zeiger.size < 2) pinch = null; });
$('einpassen').onclick = () => { if (z.kal) aufScheibe(); else einpassen(); zeichnen(); };
canvas.addEventListener('wheel', (e) => { e.preventDefault(); const r = canvas.getBoundingClientRect(); zoomen(Math.exp(-e.deltaY * 0.0015), { x: e.clientX - r.left, y: e.clientY - r.top }); }, { passive: false });

new ResizeObserver(groesseAnpassen).observe(canvas);
aktualisieren();

// ---------- Offline ----------
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
