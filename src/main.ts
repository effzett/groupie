import './style.css';
import { APP_VERSION } from './version';
import { lesen as speicherLesen, schreiben as speicherSchreiben } from './speicher';
import { SCHEIBEN, type Scheibe, zonenWerte } from './scheiben';
import {
  auswerten, kalibrierungAusRing, kalibrierungEinfach, lageText, maszstabAusStrecke, mitteUndOben, pixelProMm,
  zuMm, zuPixel, type Kalibrierung, expertenwerte,
} from './auswertung';
import { angabenLaden, angabenMerken, angabenText, bereinigen, leer, vorschlaege, vorschlagMerken, type Angaben } from './angaben';
import { MIN_TREFFER_LAGE, type Punkt, runderUmriss, moa } from './stats';
import { teilbildErzeugen, teilen } from './teilbild';
import { ergebnisDaten, qrKurzform } from './ergebnisformat';

// ---------- Daten ----------
const KALIBER: { name: string; mm: number }[] = [
  { name: '9 mm Luger', mm: 9.0 },
  { name: '.38 Special', mm: 9.1 },
  { name: '.357 Magnum', mm: 9.1 },
  { name: '.44 Magnum', mm: 10.9 },
  { name: '.45 ACP', mm: 11.5 },
  { name: '.45 Colt', mm: 11.5 },
  { name: '.22 lfB', mm: 5.6 },
  { name: '5,56 × 45 NATO / .223', mm: 5.7 },
  { name: '7,62 × 51 NATO / .308', mm: 7.8 },
  { name: '7,62 × 39', mm: 7.9 },
  { name: '.30-06', mm: 7.8 },
  { name: '.338 Lapua Mag.', mm: 8.6 },
  { name: '12/76 Flintenlaufgeschoss', mm: 18.5 },
];

// Kalibrierung bekannte Scheibe: Ring bei 12, 3, 6, 9 Uhr. Freie Scheibe: Strecke, dann Haltepunkt.
type Schritt = 'foto' | 'ring' | 'streckeA' | 'streckeB' | 'haltepunkt' | 'treffer';
const UHR = ['12 Uhr (oben)', '3 Uhr (rechts)', '6 Uhr (unten)', '9 Uhr (links)'];

const z = {
  bild: null as HTMLCanvasElement | null,
  scheibe: SCHEIBEN[0] as Scheibe,
  kaliberMm: KALIBER[0].mm,
  schritt: 'foto' as Schritt,
  ringNr: 5,
  ringPunkte: [] as Punkt[],
  streckeMm: 100,
  streckeA: null as Punkt | null,
  streckeB: null as Punkt | null, // Ende der Strecke (bleibt, damit die Länge nachträglich geändert werden kann)
  haltepunkt: null as Punkt | null,
  mmProPixel: 0,
  kal: null as Kalibrierung | null,
  treffer: [] as Punkt[], // Bildpixel
  ansicht: { s: 1, ox: 0, oy: 0, w: 0 }, // w = Drehwinkel der Anzeige (rad)
};

/** Mausposition über dem Bild (für das eigene Fadenkreuz); früh angelegt, weil zeichnen() schon beim Start läuft. */
let maus: Punkt | null = null;
/** Treffer, zu dem gerade die Blase „Löschen / + Treffer hier“ offen ist (−1: keine). */
let blaseIndex = -1;
let blaseZiel: Punkt | null = null;

// ---------- Elemente ----------
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('bild');
const ctx = canvas.getContext('2d')!;
const selScheibe = $<HTMLSelectElement>('scheibe');
const selKaliber = $<HTMLSelectElement>('kaliber');
const anleitung = $('anleitung');
// Am Computer wird das Ergebnisbild gespeichert statt geteilt – Knöpfe entsprechend beschriften
if (!matchMedia('(pointer: coarse)').matches) for (const id of ['teilen', 'teilen2']) { const k = document.getElementById(id); if (k) k.textContent = 'Ergebnis speichern'; }
// Testordner zeigen oben, welche Stufe sie sind (wie GroupieTour); die Produktion zeigt nichts
if (import.meta.env.MODE !== 'production') {
  $('stufe').textContent = `${import.meta.env.MODE === 'test2' ? 'Entwicklerversion' : 'Testversion'} ${APP_VERSION}`;
  $('stufe').hidden = false;
}
$('version').textContent = `${import.meta.env.MODE === 'production' ? 'Version' : import.meta.env.MODE === 'test2' ? 'Entwicklerversion' : 'Testversion'} ${APP_VERSION}`;
$<HTMLAnchorElement>('zuTour').href = import.meta.env.VITE_TOUR_URL || '../tour/';

SCHEIBEN.forEach((s, i) => selScheibe.add(new Option(s.name, String(i))));
KALIBER.forEach((k, i) => selKaliber.add(new Option(k.name, String(i))));

selScheibe.onchange = () => { z.scheibe = SCHEIBEN[Number(selScheibe.value)]; z.ringNr = z.scheibe.kalibrierRing; neuKalibrieren(); };
// Bekannte Strecke (nur „Andere Scheibe“): darf jederzeit geändert werden, die Auswertung rechnet dann neu
const streckeEingabe = $<HTMLInputElement>('streckeMm');
streckeEingabe.oninput = () => {
  const v = Number(streckeEingabe.value.replace(',', '.'));
  if (!(v > 0)) return;
  z.streckeMm = v;
  if (z.streckeA && z.streckeB) z.mmProPixel = maszstabAusStrecke(z.streckeA, z.streckeB, z.streckeMm);
  if (z.haltepunkt && z.mmProPixel) z.kal = kalibrierungEinfach(z.haltepunkt, z.mmProPixel);
  aktualisieren();
};
selKaliber.onchange = () => { z.kaliberMm = KALIBER[Number(selKaliber.value)].mm; aktualisieren(); };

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
    z.ansicht.w = 0;
    einpassen();
    neuKalibrieren();
  };
  img.src = URL.createObjectURL(datei);
};

$('rueckgaengig').onclick = () => { z.treffer.pop(); aktualisieren(); };
$('alleweg').onclick = () => { if (z.treffer.length && confirm('Alle Treffer löschen?')) { z.treffer = []; aktualisieren(); } };
$('neukal').onclick = () => neuKalibrieren();
// Expertenansicht: zusätzliche Kennzahlen und Erklärungen, Einstellung wird im Browser gemerkt
const eaBox = $<HTMLInputElement>('ea');
// Entfernung (nur Expertenansicht). Wird nicht gemerkt: Bei jedem Start steht 25 m da und muss bewusst bestätigt werden.
const selEntf = $<HTMLSelectElement>('entfernung'), entfFrei = $<HTMLInputElement>('entfernungFrei');
function entfernungM(): number | null {
  if (selEntf.value !== 'andere') return Number(selEntf.value);
  const v = Number(entfFrei.value.replace(',', '.'));
  return v > 0 ? v : null;
}
selEntf.onchange = () => {
  const frei = selEntf.value === 'andere';
  entfFrei.hidden = !frei; $('entfernungEinheit').hidden = !frei;
  if (frei) entfFrei.focus();
  ergebnisZeigen();
};
entfFrei.oninput = () => ergebnisZeigen();
// Angaben zur Serie (nur Expertenansicht): vorbelegt nur innerhalb einer Trainingseinheit
let angaben: Angaben = angabenLaden();
const dlg = $<HTMLDialogElement>('angabenDialog');
function angabenAnzeigen() { $('angabenText').textContent = leer(angaben) ? 'Keine – antippen zum Eintragen' : angabenText(angaben); }
function radioSetzen(name: string, wert?: string) {
  document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`).forEach((r) => (r.checked = r.value === (wert ?? '')));
}
const radioWert = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)?.value || undefined;
$('angabenBox').onclick = () => {
  angaben = angabenLaden(); // nach mehr als 6 Stunden wieder leer, auch wenn die App so lange offen war
  const v = vorschlaege();
  $('listeWaffe').innerHTML = v.waffe.map((x) => `<option value="${x.replace(/"/g, '&quot;')}">`).join('');
  $('listeMuni').innerHTML = v.munition.map((x) => `<option value="${x.replace(/"/g, '&quot;')}">`).join('');
  $<HTMLInputElement>('agWaffe').value = angaben.waffe ?? '';
  $<HTMLInputElement>('agMuni').value = angaben.munition ?? '';
  $<HTMLInputElement>('agNotiz').value = angaben.notiz ?? '';
  radioSetzen('agAnschlag', angaben.anschlag); radioSetzen('agForm', angaben.tagesform);
  dlg.showModal();
};
$('agLeeren').onclick = () => {
  ['agWaffe', 'agMuni', 'agNotiz'].forEach((id) => ($<HTMLInputElement>(id).value = ''));
  radioSetzen('agAnschlag'); radioSetzen('agForm');
};
dlg.addEventListener('close', () => {
  if (dlg.returnValue !== 'ok') return;
  angaben = bereinigen({
    waffe: $<HTMLInputElement>('agWaffe').value, munition: $<HTMLInputElement>('agMuni').value, notiz: $<HTMLInputElement>('agNotiz').value,
    anschlag: radioWert('agAnschlag') as Angaben['anschlag'], tagesform: radioWert('agForm') as Angaben['tagesform'],
  });
  angabenMerken(angaben); vorschlagMerken(angaben); angabenAnzeigen();
});
angabenAnzeigen();
eaBox.checked = speicherLesen('groupie.experte') === '1';
document.body.classList.toggle('ea', eaBox.checked);
eaBox.onchange = () => {
  document.body.classList.toggle('ea', eaBox.checked);
  speicherSchreiben('groupie.experte', eaBox.checked ? '1' : '0');
  ergebnisZeigen();
};
// Hinweis nur für iPhone/iPad im normalen Safari (nicht als Home-Bildschirm-App): dort löscht Safari Offline-Daten nach ca. 7 Nutzungstagen
{
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const alsApp = (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches;
  $('ioshinweis').hidden = !(ios && !alsApp);
}
// Hüllkurve: rein optisch, Einstellung wird gemerkt
const huelleBox = $<HTMLInputElement>('huelle');
huelleBox.checked = speicherLesen('groupie.huelle') === '1';
huelleBox.onchange = () => { speicherSchreiben('groupie.huelle', huelleBox.checked ? '1' : '0'); zeichnen(); };
/** Letzten Kalibrierpunkt zurücknehmen (nur während des Kalibrierens sichtbar). */
$('kalZurueck').onclick = () => {
  if (z.schritt === 'ring') z.ringPunkte.pop();
  else if (z.schritt === 'streckeB') { z.streckeA = null; z.schritt = 'streckeA'; }
  else if (z.schritt === 'haltepunkt') { z.streckeB = null; z.schritt = 'streckeB'; }
  aktualisieren();
};

// Modus: Bewegen (nur verschieben/zoomen) oder Setzen
let modus: 'setzen' | 'bewegen' = 'setzen';
function setzSchrittAktiv() { return z.schritt === 'ring' || z.schritt === 'streckeA' || z.schritt === 'streckeB' || z.schritt === 'haltepunkt' || z.schritt === 'treffer'; }
function modusSetzen(m: 'setzen' | 'bewegen') {
  modus = m;
  $('modusSetzen').setAttribute('aria-pressed', String(m === 'setzen'));
  $('modusBewegen').setAttribute('aria-pressed', String(m === 'bewegen'));
  anleitungZeigen();
  zeigerForm(); zeichnen();
}
$('modusSetzen').onclick = () => modusSetzen('setzen');
$('modusBewegen').onclick = () => modusSetzen('bewegen');

// Fertig: Auswertung sperren – nur noch verschieben und zoomen
let gesperrt = false;
function sperren(an: boolean) {
  gesperrt = an;
  loeschenAbbrechen();
  $('meldung').hidden = true;
  if (an) modus = 'bewegen'; else modusSetzen('setzen');
  $('modus').classList.toggle('gesperrt', an);
  $('modusFertig').setAttribute('aria-pressed', String(an));
  $('fertigtext').textContent = an ? 'Fertig · Bearbeiten' : 'Fertig';
  zeigerForm();
  aktualisieren();
}
$('modusFertig').onclick = () => sperren(!gesperrt);

// Rückmeldung nach jedem gesetzten Treffer, mit „Rückgängig“
let meldungTimer = 0;
function trefferHinzufuegen(p: Punkt) {
  z.treffer.push(p);
  puls = { p, t0: performance.now() };
  pulsAnimieren();
  $('meldungtext').textContent = `Treffer ${z.treffer.length} gesetzt`;
  $('meldung').hidden = false;
  clearTimeout(meldungTimer);
  meldungTimer = window.setTimeout(() => ($('meldung').hidden = true), 3500);
  aktualisieren();
}
$('meldungzurueck').onclick = () => { z.treffer.pop(); $('meldung').hidden = true; aktualisieren(); };
let puls: { p: Punkt; t0: number } | null = null;
const wenigBewegung = window.matchMedia('(prefers-reduced-motion: reduce)');
function pulsAnimieren() {
  if (wenigBewegung.matches) { puls = null; return; }
  requestAnimationFrame(() => { zeichnen(); if (puls && performance.now() - puls.t0 < 500) pulsAnimieren(); else { puls = null; zeichnen(); } });
}

// Treffer antippen (in jedem Modus) → Blase daneben: „Löschen“, im Modus Setzen zusätzlich „+ Treffer hier“
// (für dicht benachbarte Löcher und Doppeltreffer); gesperrt nur der Hinweis auf „Bearbeiten“.
const blase = $<HTMLDivElement>('trefferblase');
const FINGER_PX = 20, MAUS_PX = 8;
/** Nächster Treffer zu einem Bildschirmpunkt: innerhalb des Lochs, mindestens aber `tolPx` Bildschirmpixel. */
function trefferNahe(schirm: Punkt, tolPx: number): number {
  let best = -1, bestD = Infinity;
  z.treffer.forEach((t, i) => {
    const q = zuSchirmLokal(t);
    const d = Math.hypot(q.x - schirm.x, q.y - schirm.y);
    if (d < Math.max(lochRadiusBild(t) * z.ansicht.s, tolPx) && d < bestD) { bestD = d; best = i; }
  });
  return best;
}
function blaseZeigen(i: number, ziel: Punkt | null) {
  blaseIndex = i; blaseZiel = ziel;
  $('blaseLoeschen').hidden = gesperrt;
  $('blaseNeu').hidden = gesperrt || modus !== 'setzen' || !ziel;
  $('blaseBearbeiten').hidden = !gesperrt;
  blase.hidden = false;
  zeichnen();
}
function blasePositionieren() {
  if (blaseIndex < 0 || blase.hidden) return;
  const t = z.treffer[blaseIndex];
  if (!t) { loeschenAbbrechen(); return; }
  const q = zuSchirmLokal(t);
  const r = Math.max(lochRadiusBild(t) * z.ansicht.s, 6) + 10;
  const w = blase.offsetWidth, h = blase.offsetHeight, cw = canvas.clientWidth;
  const x = Math.min(Math.max(q.x - w / 2, 4), Math.max(4, cw - w - 4));
  blase.style.left = `${x}px`;
  blase.style.top = `${q.y - r - h >= 4 ? q.y - r - h : q.y + r}px`;
}
function loeschenAbbrechen() {
  if (blaseIndex < 0 && blase.hidden) return;
  blaseIndex = -1; blaseZiel = null; blase.hidden = true;
  zeichnen();
}
$('blaseLoeschen').onclick = () => { if (blaseIndex >= 0) z.treffer.splice(blaseIndex, 1); loeschenAbbrechen(); aktualisieren(); };
$('blaseNeu').onclick = () => { const p = blaseZiel; loeschenAbbrechen(); if (p) trefferHinzufuegen(p); };
$('blaseBearbeiten').onclick = () => { const i = blaseIndex; sperren(false); if (i >= 0) blaseZeigen(i, null); };

function neuKalibrieren() {
  if (gesperrt) sperren(false);
  z.ringPunkte = []; z.streckeA = null; z.streckeB = null; z.haltepunkt = null; z.kal = null;
  if (z.ansicht.w !== 0) { z.ansicht.w = 0; einpassen(); }
  z.schritt = !z.bild ? 'foto' : z.scheibe.ringRadien.length ? 'ring' : 'streckeA';
  aktualisieren();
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
function meldung(text: string) { anleitung.innerHTML = `<b>Hinweis:</b> ${text}`; }
window.addEventListener('error', () => meldung('Es ist ein Fehler aufgetreten. Bitte die Seite neu laden.'));

// ---------- Anleitung ----------
function anleitungZeigen() {
  const ringAuswahl = () =>
    `<select id="ringnr">${zonenWerte(z.scheibe).map((n) => `<option ${n === z.ringNr ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  const n = z.ringPunkte.length;
  const t: Record<Schritt, string> = {
    foto: 'Wähle oben die Scheibe und lade ein Foto. Fotografiere möglichst gerade von vorn.',
    ring: n === 0
      ? `<b>Kalibrieren (1 von 4):</b> Tippe auf den <b>äußeren Rand von Ring</b> ${ringAuswahl()} bei <b>12 Uhr</b> – also an der Stelle, die beim Schießen oben war. Danach folgen 3, 6 und 9 Uhr. Zwischendurch kannst du jederzeit auf <b>Bewegen</b> schalten.`
      : `<b>Kalibrieren (${n + 1} von 4):</b> Jetzt derselbe Ring bei <b>${UHR[n]}</b>.`,
    streckeA: '<b>Schritt 1 von 3:</b> Trage oben bei <b>Bekannte Strecke</b> eine Länge ein, die du auf der Scheibe kennst – z. B. den Durchmesser eines Rings – und tippe auf ihren <b>Anfang</b>.',
    streckeB: `<b>Schritt 2 von 3:</b> Tippe auf das <b>Ende</b> der Strecke (${z.streckeMm} mm). Die Länge kannst du oben jederzeit ändern.`,
    haltepunkt: '<b>Schritt 3 von 3:</b> Tippe auf deinen <b>Haltepunkt</b> (die Mitte, auf die du gezielt hast).',
    treffer: beruehrung
      ? 'Tippe auf jeden <b>Treffer</b> einer Serie. Für genaues Setzen Finger liegen lassen und in der Lupe nachschieben. Gesetzten Treffer antippen zum Löschen. Zum Verschieben oben links auf <b>Bewegen</b> schalten.'
      : 'Klicke auf jeden <b>Treffer</b> einer Serie. Gesetzte Treffer lassen sich ziehen; Klick auf einen Treffer bietet „Löschen“ an.',
  };
  anleitung.innerHTML = gesperrt
    ? '<b>Fertig:</b> Die Auswertung ist gesperrt – nichts kann versehentlich verändert werden. Verschieben und Zoomen geht weiter. Zum Ändern auf <b>Bearbeiten</b> tippen.'
    : modus === 'bewegen' && z.schritt !== 'foto'
    ? '<b>Bewegen:</b> Bild mit dem Finger verschieben, mit zwei Fingern zoomen. Es werden keine Punkte gesetzt; einen Treffer antippen bietet „Löschen“ an. Zum Weitermachen oben links auf <b>Setzen</b> tippen.'
    : t[z.schritt];
  const r = document.getElementById('ringnr') as HTMLSelectElement | null;
  if (r) r.onchange = () => (z.ringNr = Number(r.value));
}

// ---------- Ansicht ----------
function groesseAnpassen() {
  const dpr = window.devicePixelRatio || 1;
  const r = canvas.getBoundingClientRect();
  canvas.width = Math.round(r.width * dpr);
  canvas.height = Math.round(r.height * dpr);
  zeichnen();
}
const dreh = (p: Punkt, w: number): Punkt => ({ x: p.x * Math.cos(w) - p.y * Math.sin(w), y: p.x * Math.sin(w) + p.y * Math.cos(w) });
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
function einpassen() {
  if (!z.bild) return;
  const r = canvas.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return;
  const w = Number.isFinite(z.ansicht.w) ? z.ansicht.w : 0;
  const c = Math.abs(Math.cos(w)), sn = Math.abs(Math.sin(w));
  const bw = z.bild.width * c + z.bild.height * sn;
  const bh = z.bild.width * sn + z.bild.height * c;
  z.ansicht = { s: Math.min(r.width / bw, r.height / bh), ox: 0, oy: 0, w };
  verankern({ x: z.bild.width / 2, y: z.bild.height / 2 }, { x: r.width / 2, y: r.height / 2 });
}
/** Ansicht auf die Scheibe (äußerster Ring) einpassen. */
function aufScheibe() {
  if (!z.kal || !z.scheibe.ringRadien.length) return einpassen();
  const r = canvas.getBoundingClientRect();
  const { mitte } = mitteUndOben(z.kal);
  // ganze Scheibe zeigen; bei kleinen Wertungszonen (Speed-Scheibe) etwas Rand für Treffer außerhalb
  const R = Math.max(z.scheibe.ringRadien[z.scheibe.ringRadien.length - 1] * 1.08, 150) * pixelProMm(z.kal);
  z.ansicht.s = Math.min(r.width, r.height) / (2 * R);
  verankern(mitte, { x: r.width / 2, y: r.height / 2 });
}
/** Hält die Ansicht in vernünftigen Grenzen: nicht kleiner als halbe Einpassgröße, Bild bleibt sichtbar. */
function begrenzen() {
  if (!z.bild) return;
  const r = canvas.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return;
  const a = z.ansicht;
  const c = Math.abs(Math.cos(a.w)), sn = Math.abs(Math.sin(a.w));
  const bw = z.bild.width * c + z.bild.height * sn, bh = z.bild.width * sn + z.bild.height * c;
  const minS = 0.5 * Math.min(r.width / bw, r.height / bh);
  if (a.s < minS) {
    const mitte = zuBild(r.width / 2, r.height / 2);
    a.s = minS;
    verankern(mitte, { x: r.width / 2, y: r.height / 2 });
  }
  // Bildecken auf dem Schirm
  const ecken = [[0, 0], [z.bild.width, 0], [0, z.bild.height], [z.bild.width, z.bild.height]].map(([x, y]) => {
    const d = dreh({ x, y }, a.w); return { x: a.ox + d.x * a.s, y: a.oy + d.y * a.s };
  });
  const minX = Math.min(...ecken.map((e) => e.x)), maxX = Math.max(...ecken.map((e) => e.x));
  const minY = Math.min(...ecken.map((e) => e.y)), maxY = Math.max(...ecken.map((e) => e.y));
  const rand = Math.min(120, r.width / 3, r.height / 3); // so viel Bild bleibt mindestens sichtbar
  if (maxX < rand) a.ox += rand - maxX;
  if (minX > r.width - rand) a.ox -= minX - (r.width - rand);
  if (maxY < rand) a.oy += rand - maxY;
  if (minY > r.height - rand) a.oy -= minY - (r.height - rand);
}
function ansichtGueltig(): boolean {
  const a = z.ansicht;
  return Number.isFinite(a.s) && a.s > 0 && Number.isFinite(a.ox) && Number.isFinite(a.oy) && Number.isFinite(a.w);
}
function zoomen(faktor: number, um: Punkt) {
  if (!Number.isFinite(faktor) || faktor <= 0) return;
  loeschenAbbrechen();
  const bild = zuBild(um.x, um.y);
  z.ansicht.s = Math.min(40, Math.max(0.02, z.ansicht.s * faktor));
  verankern(bild, um);
  begrenzen();
  zeichnen();
}
/** Anzeige so drehen, dass 12 Uhr oben ist. */
function aufrecht() {
  if (!z.kal) return;
  const { oben } = mitteUndOben(z.kal);
  z.ansicht.w = -Math.PI / 2 - Math.atan2(oben.y, oben.x);
}

// ---------- Zeichnen ----------
function kreisMm(mitteMm: Punkt, radiusMm: number) {
  const k = z.kal!;
  ctx.beginPath();
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    const p = zuPixel({ x: mitteMm.x + radiusMm * Math.cos(a), y: mitteMm.y + radiusMm * Math.sin(a) }, k);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
}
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

  const kreuz = (p: Punkt, farbe: string) => {
    const g = 10 / s;
    ctx.strokeStyle = farbe; ctx.lineWidth = 2 / s;
    ctx.beginPath(); ctx.moveTo(p.x - g, p.y); ctx.lineTo(p.x + g, p.y); ctx.moveTo(p.x, p.y - g); ctx.lineTo(p.x, p.y + g); ctx.stroke();
  };
  const marke = (p: Punkt) => {
    ctx.beginPath(); ctx.arc(p.x, p.y, 7 / s, 0, Math.PI * 2);
    ctx.fillStyle = '#D8432B'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 / s; ctx.stroke();
  };
  z.ringPunkte.forEach(marke);
  if (z.streckeA && !z.kal) marke(z.streckeA);
  if (z.streckeA && z.streckeB && !z.kal) {
    ctx.beginPath(); ctx.moveTo(z.streckeA.x, z.streckeA.y); ctx.lineTo(z.streckeB.x, z.streckeB.y);
    ctx.strokeStyle = '#D8432B'; ctx.lineWidth = 3 / s; ctx.stroke(); marke(z.streckeB);
  }

  if (z.kal) {
    if (z.scheibe.ringRadien.length) {
      ctx.strokeStyle = 'rgba(216,67,43,0.8)';
      ctx.lineWidth = 1.5 / s;
      for (const r of z.scheibe.ringRadien) { kreisMm({ x: 0, y: 0 }, r); ctx.stroke(); }
    }
    kreuz(mitteUndOben(z.kal).mitte, '#D8432B');
  }

  huelleZeichnen(ctx, s);
  // Treffer (Lochgröße = Kaliber)
  for (const p of z.treffer) {
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(lochRadiusBild(p), 4 / s), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(216,67,43,0.45)'; ctx.fill();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2 / s; ctx.stroke();
  }
  const gewaehlt = blaseIndex >= 0 ? z.treffer[blaseIndex] : null;
  if (gewaehlt) {
    ctx.beginPath(); ctx.arc(gewaehlt.x, gewaehlt.y, Math.max(lochRadiusBild(gewaehlt), 4 / s) + 5 / s, 0, Math.PI * 2);
    ctx.strokeStyle = '#D8432B'; ctx.lineWidth = 3 / s; ctx.stroke();
  }

  // Fleck (CEP50) um den Gruppenmittelpunkt
  if (z.kal && z.treffer.length >= 2) {
    const e = auswerten(z.treffer.map((p) => zuMm(p, z.kal!)), z.scheibe, z.kaliberMm);
    if (e.cep50 && e.mittelpunkt) {
      kreisMm(e.mittelpunkt, e.cep50);
      ctx.fillStyle = 'rgba(23,24,28,0.22)'; ctx.fill();
      ctx.setLineDash([8 / s, 6 / s]);
      ctx.strokeStyle = '#D8432B'; ctx.lineWidth = 3 / s;
      ctx.stroke();
      ctx.setLineDash([]);
      kreuz(zuPixel(e.mittelpunkt, z.kal), '#FFFFFF');
    }
  }
  if (puls) {
    const f = Math.min(1, (performance.now() - puls.t0) / 500);
    ctx.beginPath(); ctx.arc(puls.p.x, puls.p.y, (8 + 30 * f) / s, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(216,67,43,${1 - f})`; ctx.lineWidth = 4 / s; ctx.stroke();
  }
  if (lupe) lupeZeichnen(dpr);
  if (mausKreuzAktiv()) mausKreuz(dpr);
  else if (mausBewegenAktiv()) mausBewegen(dpr);
  blasePositionieren();
}

/**
 * Maus: eigenes Fadenkreuz statt des System-Mauszeigers. Der Fadenkreuz-Zeiger von macOS ist schwarz (im
 * schwarzen Spiegel unsichtbar) und verschwindet in Safari nach Klicks manchmal. Hier: helle Kontur mit dunklem
 * Kern und Lücke in der Mitte, damit das Loch sichtbar bleibt.
 */
function mausKreuzAktiv(): boolean {
  return !!maus && !beruehrung && !lupe && modus === 'setzen' && !gesperrt && !!z.bild && setzSchrittAktiv();
}
/** Maus im Modus Bewegen (oder nach „Fertig“): selbst gezeichnetes Verschiebe-Symbol – Safari springt beim System-Zeiger „Hand“ immer wieder auf den Pfeil zurück. */
function mausBewegenAktiv(): boolean {
  return !!maus && !beruehrung && !!z.bild && !mausKreuzAktiv();
}
function mausBewegen(dpr: number) {
  const { x, y } = maus!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const L = 12, S = 4;
  const form = () => {
    ctx.beginPath();
    ctx.moveTo(x - L, y); ctx.lineTo(x + L, y); ctx.moveTo(x, y - L); ctx.lineTo(x, y + L);
    // Pfeilspitzen
    ctx.moveTo(x - L + S, y - S); ctx.lineTo(x - L, y); ctx.lineTo(x - L + S, y + S);
    ctx.moveTo(x + L - S, y - S); ctx.lineTo(x + L, y); ctx.lineTo(x + L - S, y + S);
    ctx.moveTo(x - S, y - L + S); ctx.lineTo(x, y - L); ctx.lineTo(x + S, y - L + S);
    ctx.moveTo(x - S, y + L - S); ctx.lineTo(x, y + L); ctx.lineTo(x + S, y + L - S);
  };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  form(); ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 4.5; ctx.stroke();
  form(); ctx.strokeStyle = '#17181C'; ctx.lineWidth = 2; ctx.stroke();
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
}
function mausKreuz(dpr: number) {
  const { x, y } = maus!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const L = 13, G = 4;
  const linien = () => {
    ctx.beginPath();
    ctx.moveTo(x - L, y); ctx.lineTo(x - G, y); ctx.moveTo(x + G, y); ctx.lineTo(x + L, y);
    ctx.moveTo(x, y - L); ctx.lineTo(x, y - G); ctx.moveTo(x, y + G); ctx.lineTo(x, y + L);
  };
  ctx.lineCap = 'round';
  linien(); ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 4; ctx.stroke();
  linien(); ctx.strokeStyle = '#17181C'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.lineCap = 'butt';
}
/**
 * Zeigerform über CSS-Klassen (nicht per style.cursor): Safari übernimmt eine per Skript gesetzte Zeigerform
 * oft erst nach weiterer Mausbewegung; Klassen mit festen Regeln im Stylesheet greifen zuverlässiger.
 */
function zeigerForm() {
  const setzen = modus === 'setzen' && !gesperrt && setzSchrittAktiv();
  canvas.classList.toggle('z-setzen', setzen);
  canvas.classList.toggle('z-bewegen', !setzen && !!z.bild);
}
let neuZeichnenGeplant = false;
function baldZeichnen() {
  if (neuZeichnenGeplant) return;
  neuZeichnenGeplant = true;
  requestAnimationFrame(() => { neuZeichnenGeplant = false; zeichnen(); });
}

/** Lupe: vergrößerter Ausschnitt um das Fadenkreuz, oben links bzw. rechts im Bild. */
function lupeZeichnen(dpr: number) {
  if (!lupe || !z.bild) return;
  const R = 70, V = 3; // Radius (CSS-px), Vergrößerung gegenüber der Ansicht
  const rect = canvas.getBoundingClientRect();
  // Sichtbarer Teil des Canvas (Seite kann gescrollt sein)
  const vh = window.visualViewport?.height ?? window.innerHeight;
  const oben = Math.max(0, -rect.top), unten = Math.min(rect.height, vh - rect.top);
  const abstand = R + 50; // Lupe neben/über dem Finger, nicht darunter
  const mx = Math.min(rect.width - R - 8, Math.max(R + 8, lupe.ziel.x));
  let my = lupe.ziel.y - abstand;
  if (my - R < oben + 8) my = lupe.ziel.y + abstand; // kein Platz darüber → darunter
  my = Math.min(unten - R - 8, Math.max(oben + R + 8, my));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.save();
  ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI * 2); ctx.closePath();
  ctx.fillStyle = '#2A2C33'; ctx.fill();
  ctx.clip();
  const a = z.ansicht, s = a.s * V;
  const bild = zuBild(lupe.ziel.x, lupe.ziel.y);
  const d = dreh(bild, a.w);
  const cs = Math.cos(a.w) * s * dpr, sn = Math.sin(a.w) * s * dpr;
  ctx.setTransform(cs, sn, -sn, cs, dpr * (mx - d.x * s), dpr * (my - d.y * s));
  ctx.drawImage(z.bild, 0, 0);
  for (const p of z.treffer) {
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(lochRadiusBild(p), 3 / s), 0, Math.PI * 2);
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2 / s; ctx.stroke();
  }
  ctx.restore();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.strokeStyle = '#D8432B'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(mx - 16, my); ctx.lineTo(mx - 4, my); ctx.moveTo(mx + 4, my); ctx.lineTo(mx + 16, my);
  ctx.moveTo(mx, my - 16); ctx.lineTo(mx, my - 4); ctx.moveTo(mx, my + 4); ctx.lineTo(mx, my + 16); ctx.stroke();
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI * 2); ctx.stroke();
  // Fadenkreuz auch an der Zielstelle im Bild
  ctx.strokeStyle = '#D8432B'; ctx.lineWidth = 1.5;
  const t = lupe.ziel;
  ctx.beginPath(); ctx.moveTo(t.x - 12, t.y); ctx.lineTo(t.x + 12, t.y); ctx.moveTo(t.x, t.y - 12); ctx.lineTo(t.x, t.y + 12); ctx.stroke();
}

function lochRadiusBild(p: Punkt): number {
  return z.kal ? (z.kaliberMm / 2) * pixelProMm(z.kal, zuMm(p, z.kal)) : 7 / z.ansicht.s;
}
function kurzZeigen() {
  const el = $('kurz');
  if (!z.kal || z.schritt !== 'treffer') { el.hidden = true; return; }
  const e = auswerten(z.treffer.map((p) => zuMm(p, z.kal!)), z.scheibe, z.kaliberMm);
  el.hidden = false;
  el.innerHTML = `${e.anzahl} Treffer · Fleck <b>${e.fleckDurchmesser !== null ? Math.round(e.fleckDurchmesser) + ' mm' : '–'}</b>${e.ringSumme !== null ? ` · ${e.ringSumme} Ringe` : ''}`;
}

// ---------- Teilen ----------
function isoMitZone(d: Date): string {
  const o = -d.getTimezoneOffset(), v = o >= 0 ? '+' : '-', a = Math.abs(o);
  const zwei = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}T${zwei(d.getHours())}:${zwei(d.getMinutes())}:${zwei(d.getSeconds())}${v}${zwei(Math.floor(a / 60))}:${zwei(a % 60)}`;
}
async function ergebnisTeilen() {
  if (!z.kal || !z.bild || !z.treffer.length) return;
  const kal = z.kal;
  const e = auswerten(z.treffer.map((p) => zuMm(p, kal)), z.scheibe, z.kaliberMm);
  const { mitte, oben } = mitteUndOben(kal);
  const ppm = pixelProMm(kal);
  // Ausschnitt: ganze Scheibe, aber mindestens so groß, dass alle Treffer drauf sind
  const weitester = Math.max(0, ...z.treffer.map((p) => { const q = zuMm(p, kal); return Math.hypot(q.x, q.y); }));
  const sichtMm = z.scheibe.ringRadien.length
    ? Math.max(z.scheibe.ringRadien[z.scheibe.ringRadien.length - 1] * 1.06, weitester + z.kaliberMm * 1.5)
    : Math.max(80, weitester * 1.3);
  const datum = new Date().toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
  const kaliberName = KALIBER.find((k) => k.mm === z.kaliberMm)?.name ?? '';
  // Expertenansicht: Entfernung, Kennzahlen und Unsicherheit kommen mit ins Bild und in die Daten
  const ea = eaBox.checked;
  const entf = ea ? entfernungM() : null;
  const w = ea ? expertenwerte(z.treffer.map((p) => zuMm(p, kal))) : null;
  const de = (x: number, k = 0) => x.toFixed(k).replace('.', ',');
  const mitAngaben = ea && !leer(angaben);
  if (mitAngaben) angabenMerken(angaben); // Trainingseinheit läuft noch
  const experte = ea && w ? {
    angaben: mitAngaben ? angabenText(angaben) : undefined,
    unsicher: `± ${Math.round(w.unsicherheit * 100)} %  (bei ${e.anzahl} Treffern)`,
    felder: [
      ...(entf ? [{ etikett: 'Entfernung', wert: `${de(entf, entf % 1 ? 1 : 0)} m` }] : []),
      ...(entf && e.fleckDurchmesser !== null ? [{ etikett: 'Fleck als Winkel', wert: `${de(e.fleckDurchmesser / entf, 1)} mrad · ${de(moa(e.fleckDurchmesser, entf * 1000), 1)} MOA` }] : []),
      { etikett: 'Streuung σ', wert: `${de(w.sigma, w.sigma < 10 ? 1 : 0)} mm` },
      { etikett: 'Mittl. Radius', wert: `${de(w.mittlererRadius, w.mittlererRadius < 10 ? 1 : 0)} mm` },
      { etikett: 'Ausdehnung', wert: `${Math.round(w.ausdehnung)} mm` },
      { etikett: 'Breite × Höhe', wert: `${Math.round(w.breite)} × ${Math.round(w.hoehe)} mm` },
      ...(e.lage && e.anzahl >= MIN_TREFFER_LAGE ? [{ etikett: 'Lage zufällig?', wert: e.lage.p < 0.01 ? 'p < 0,01' : `p = ${de(e.lage.p, 2)}` }] : []),
    ],
  } : null;
  const zeilen = [
    { etikett: 'Treffer', wert: String(e.anzahl) },
    ...(e.ringSumme !== null ? [{ etikett: 'Ringe', wert: String(e.ringSumme) }] : []),
    { etikett: 'Lage der Gruppe', wert: e.mittelpunkt ? lageText(e.mittelpunkt) : '–' },
  ];
  try {
    const blob = await teilbildErzeugen({
      bild: z.bild, mitte, winkel: -Math.PI / 2 - Math.atan2(oben.y, oben.x), radiusPx: sichtMm * ppm,
      overlay: (g, s) => overlayZeichnen(g, s),
      zeilen, fleck: e.fleckDurchmesser !== null ? `${Math.round(e.fleckDurchmesser)} mm` : '–',
      titel: `${datum} · ${z.scheibe.name} · ${kaliberName}${entf ? ` · ${de(entf, entf % 1 ? 1 : 0)} m` : ''}`,
      anzahl: e.anzahl, qrInfo: `${datum} · ${z.scheibe.name} · ${kaliberName}`, experte,
      ...((): { daten: string; qr: string | null } => { const dat = ergebnisDaten({
        app: APP_VERSION, zeit: isoMitZone(new Date()),
        scheibe: { id: z.scheibe.id, name: z.scheibe.name, ringRadienMm: z.scheibe.ringRadien, ...(z.scheibe.ringWerte ? { ringWerte: z.scheibe.ringWerte } : {}) },
        kaliberMm: z.kaliberMm,
        ...(entf ? { entfernungM: entf } : {}),
        ...(mitAngaben ? { angaben: bereinigen(angaben) } : {}),
        treffer: z.treffer.map((p) => zuMm(p, kal)),
        auswertung: {
          anzahl: e.anzahl,
          fleckMm: e.fleckDurchmesser !== null ? Math.round(e.fleckDurchmesser * 10) / 10 : null,
          ringe: e.ringSumme,
          mittelpunktMm: e.mittelpunkt ? [Math.round(e.mittelpunkt.x * 10) / 10, Math.round(e.mittelpunkt.y * 10) / 10] : null,
        },
      }); return { daten: JSON.stringify(dat), qr: qrKurzform(dat) }; })(),
    });
    const name = `groupie-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.png`;
    const ergebnis = await teilen(blob, name);
    if (ergebnis === 'heruntergeladen') meldung('Ergebnisbild gespeichert (Ordner „Downloads“). Von dort z. B. in Fotos ziehen oder per Mail verschicken.');
  } catch {
    meldung('Das Ergebnisbild konnte nicht erzeugt werden.');
  }
}
$('teilen').onclick = ergebnisTeilen;
$('teilen2').onclick = ergebnisTeilen;

/** Ringe, Treffer und Fleck auf einen beliebigen Kontext (Bildkoordinaten) zeichnen. */
/** Abgerundete Hüllkurve um alle Treffer (nur optisch, abschaltbar). */
function huelleZeichnen(g: CanvasRenderingContext2D, s: number) {
  const kal = z.kal;
  if (!kal || !huelleBox.checked || !z.treffer.length) return;
  const umriss = runderUmriss(z.treffer.map((p) => zuMm(p, kal)), z.kaliberMm / 2 + 1.5).map((p) => zuPixel(p, kal));
  g.beginPath(); umriss.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath();
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(23,24,28,0.85)'; g.lineWidth = 5 / s; g.stroke();
  g.strokeStyle = '#FFFFFF'; g.lineWidth = 2.5 / s; g.stroke();
}
function overlayZeichnen(g: CanvasRenderingContext2D, s: number) {
  const kal = z.kal;
  if (!kal) return;
  const kreis = (m: Punkt, r: number) => {
    g.beginPath();
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      const p = zuPixel({ x: m.x + r * Math.cos(a), y: m.y + r * Math.sin(a) }, kal);
      if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
    }
  };
  if (z.scheibe.ringRadien.length) {
    g.strokeStyle = 'rgba(216,67,43,0.8)'; g.lineWidth = 1.5 / s;
    for (const r of z.scheibe.ringRadien) { kreis({ x: 0, y: 0 }, r); g.stroke(); }
  }
  huelleZeichnen(g, s);
  for (const p of z.treffer) {
    g.beginPath(); g.arc(p.x, p.y, Math.max(lochRadiusBild(p), 4 / s), 0, Math.PI * 2);
    g.fillStyle = 'rgba(216,67,43,0.45)'; g.fill(); g.strokeStyle = '#FFFFFF'; g.lineWidth = 2 / s; g.stroke();
  }
  const e = auswerten(z.treffer.map((p) => zuMm(p, kal)), z.scheibe, z.kaliberMm);
  if (e.cep50 && e.mittelpunkt) {
    kreis(e.mittelpunkt, e.cep50);
    g.fillStyle = 'rgba(23,24,28,0.22)'; g.fill();
    g.setLineDash([8 / s, 6 / s]); g.strokeStyle = '#D8432B'; g.lineWidth = 3 / s; g.stroke(); g.setLineDash([]);
  }
}

// ---------- Ergebnis ----------
function ergebnisZeigen() {
  const box = $('ergebnis');
  if (!z.kal || z.schritt !== 'treffer') { box.hidden = true; return; }
  box.hidden = false;
  const e = auswerten(z.treffer.map((p) => zuMm(p, z.kal!)), z.scheibe, z.kaliberMm);
  $('anzahl').textContent = String(e.anzahl);
  $('fleck').textContent = e.fleckDurchmesser !== null ? `${Math.round(e.fleckDurchmesser)} mm` : 'ab 2 Treffern';
  $('ringbox').hidden = e.ringSumme === null;
  $('ringe').textContent = e.ringSumme !== null ? `${e.ringSumme} (${e.ringe!.map((w) => (w === 0 && z.scheibe.aussen) || w).join(' · ')})` : '–';
  $('lage').textContent = e.mittelpunkt ? lageText(e.mittelpunkt) : '–';
  let hinweis = '';
  if (e.anzahl < MIN_TREFFER_LAGE) hinweis = `Für eine Aussage zur Lage braucht es mindestens ${MIN_TREFFER_LAGE} Treffer.`;
  else if (e.lage && !e.lage.belastbar) hinweis = 'Die Abweichung der Lage kann bei dieser Streuung noch Zufall sein.';
  else if (e.lage) hinweis = `Die Gruppe liegt deutlich neben der Mitte (${lageText(e.lage.versatz)}). Das ist mehr, als der Zufall erklärt.`;
  // Expertenansicht: p-Wert hinter dem Hinweis, Unsicherheit, weitere Kennzahlen
  const de = (x: number, k = 0) => x.toFixed(k).replace('.', ',');
  const ea = eaBox.checked;
  if (ea && hinweis && e.lage && e.anzahl >= MIN_TREFFER_LAGE) {
    const pText = e.lage.p < 0.01 ? 'p < 0,01' : `p = ${de(e.lage.p, 2)}`;
    hinweis = hinweis.replace(/\.$/, '') + ` (${pText}).`;
  }
  $('lagehinweis').textContent = hinweis;
  const w = expertenwerte(z.treffer.map((p) => zuMm(p, z.kal!)));
  $('unsicher').textContent = w ? `± ${Math.round(w.unsicherheit * 100)} % (bei ${e.anzahl} Treffern)` : '';
  const entf = entfernungM();
  $('eaEntf').textContent = entf ? `${de(entf, entf % 1 ? 1 : 0)} m` : '–';
  $('eaWinkel').textContent = e.fleckDurchmesser !== null && entf
    ? `${de(e.fleckDurchmesser / entf, 1)} mrad · ${de(moa(e.fleckDurchmesser, entf * 1000), 1)} MOA` : '–';
  $('eaSigma').textContent = w ? `${de(w.sigma, w.sigma < 10 ? 1 : 0)} mm` : '–';
  $('eaMr').textContent = w ? `${de(w.mittlererRadius, w.mittlererRadius < 10 ? 1 : 0)} mm` : '–';
  $('eaEs').textContent = w ? `${Math.round(w.ausdehnung)} mm` : '–';
  $('eaBh').textContent = w ? `${Math.round(w.breite)} × ${Math.round(w.hoehe)} mm` : '–';
}

function aktualisieren() {
  zeigerForm();
  anleitungZeigen();
  ($('rueckgaengig') as HTMLButtonElement).disabled = gesperrt || !z.treffer.length;
  ($('alleweg') as HTMLButtonElement).disabled = gesperrt || !z.treffer.length;
  ($('neukal') as HTMLButtonElement).disabled = gesperrt || !z.bild;
  selScheibe.disabled = gesperrt; selKaliber.disabled = gesperrt;
  const teilbar = !!z.kal && z.treffer.length > 0 && z.schritt === 'treffer';
  ($('teilen') as HTMLButtonElement).hidden = !teilbar;
  ($('teilen2') as HTMLButtonElement).disabled = !teilbar;
  $<HTMLInputElement>('foto').disabled = gesperrt;
  $('modusFertig').hidden = z.schritt !== 'treffer';
  $('streckeBox').hidden = !!z.scheibe.ringRadien.length;
  streckeEingabe.disabled = gesperrt;
  $('kalZurueck').hidden = !((z.schritt === 'ring' && z.ringPunkte.length > 0) || z.schritt === 'streckeB' || z.schritt === 'haltepunkt');
  ergebnisZeigen();
  kurzZeigen();
  $('modus').hidden = !z.bild || z.schritt === 'foto';
  zeichnen();
}

// ---------- Eingabe ----------
function antippen(p: Punkt) {
  switch (z.schritt) {
    case 'ring': {
      z.ringPunkte.push(p);
      if (z.ringPunkte.length === 4) {
        try {
          z.kal = kalibrierungAusRing(z.ringPunkte, z.scheibe.ringRadien[Math.max(0, zonenWerte(z.scheibe).indexOf(z.ringNr))]);
          z.ringPunkte = [];
          z.schritt = 'treffer';
          aufrecht();
          aufScheibe();
        } catch {
          z.ringPunkte = [];
          aktualisieren();
          meldung('Die vier Punkte passen nicht zusammen. Bitte noch einmal bei 12 Uhr beginnen und im Uhrzeigersinn weiter.');
          return;
        }
      }
      break;
    }
    case 'streckeA':
      z.streckeA = p; z.schritt = 'streckeB'; break;
    case 'streckeB':
      z.streckeB = p;
      z.mmProPixel = maszstabAusStrecke(z.streckeA!, p, z.streckeMm);
      z.schritt = 'haltepunkt'; break;
    case 'haltepunkt':
      z.haltepunkt = p;
      z.kal = kalibrierungEinfach(p, z.mmProPixel); z.schritt = 'treffer'; break;
    case 'treffer': {
      const i = trefferNahe(zuSchirmLokal(p), beruehrung ? FINGER_PX : MAUS_PX);
      if (i >= 0) { blaseZeigen(i, p); return; }
      trefferHinzufuegen(p);
      return;
    }
  }
  aktualisieren();
}

/** Treffer, in dessen Loch der Punkt liegt (Toleranz: Lochrand, mindestens 3 Bildschirmpixel). */
function trefferBei(p: Punkt, faktor = 0.9): number {
  let best = -1, bestD = Infinity;
  z.treffer.forEach((t, i) => {
    const d = Math.hypot(t.x - p.x, t.y - p.y);
    const grenze = Math.max(lochRadiusBild(t) * faktor, 3 / z.ansicht.s);
    if (d < grenze && d < bestD) { bestD = d; best = i; }
  });
  return best;
}

const zeiger = new Map<number, Punkt>();
let start: { x: number; y: number; ox: number; oy: number } | null = null;
let bewegt = false;
let ziehTreffer = -1;
let blaseWarOffen = false; // Tippen, das nur eine offene Blase schließt, setzt nichts
let pinch: { d: number; s: number; bild: Punkt } | null = null;
let beruehrung = false; // zuletzt mit dem Finger bedient
const LUPE_ABSTAND = 0; // Fadenkreuz direkt unter dem Finger; die Lupe zeigt, was der Finger verdeckt
let lupe: { ziel: Punkt; finger: Punkt; startZiel: Punkt } | null = null;
const lokal = (e: PointerEvent): Punkt => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
const setzSchritt = () => setzSchrittAktiv();
function zuSchirmLokal(p: Punkt): Punkt {
  const a = z.ansicht; const d = dreh(p, a.w);
  return { x: a.ox + d.x * a.s, y: a.oy + d.y * a.s };
}

canvas.addEventListener('pointerdown', (e) => {
  if (!z.bild) return;
  // Erster Finger einer neuen Berührung: eventuell hängengebliebene Zeiger verwerfen
  if (e.isPrimary || zeiger.size >= 2) { zeiger.clear(); pinch = null; lupe = null; start = null; }
  if (zeiger.size === 0) blaseWarOffen = !blase.hidden;
  loeschenAbbrechen();
  const war = beruehrung;
  beruehrung = e.pointerType === 'touch';
  if (war !== beruehrung) anleitungZeigen();
  try { canvas.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ }
  zeiger.set(e.pointerId, lokal(e));
  if (zeiger.size === 1) {
    const p = lokal(e);
    start = { x: p.x, y: p.y, ox: z.ansicht.ox, oy: z.ansicht.oy };
    bewegt = false;
    if (beruehrung && setzSchritt() && modus === 'setzen') {
      // Finger: Lupe mit Fadenkreuz unter dem Finger (Treffer verschieben gibt es am Finger nicht, nur mit der Maus)
      const ziel = { x: p.x, y: p.y - LUPE_ABSTAND };
      lupe = { ziel, finger: p, startZiel: ziel };
      zeichnen();
    } else {
      ziehTreffer = z.schritt === 'treffer' && modus === 'setzen' && !beruehrung ? trefferBei(zuBild(p.x, p.y)) : -1;
    }
  } else if (zeiger.size === 2) {
    lupe = null;
    const [a, b] = [...zeiger.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: z.ansicht.s, bild: zuBild((a.x + b.x) / 2, (a.y + b.y) / 2) };
    bewegt = true; ziehTreffer = -1;
    zeichnen();
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { maus = lokal(e); baldZeichnen(); }
  if (!zeiger.has(e.pointerId)) return;
  zeiger.set(e.pointerId, lokal(e));
  if (zeiger.size === 2 && pinch) {
    const [a, b] = [...zeiger.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch.d < 10 || d < 10) return;
    z.ansicht.s = Math.min(40, Math.max(0.02, pinch.s * (d / pinch.d)));
    verankern(pinch.bild, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    begrenzen();
    zeichnen();
  } else if (zeiger.size === 1 && lupe) {
    const p = lokal(e);
    lupe.ziel = { x: lupe.startZiel.x + p.x - lupe.finger.x, y: lupe.startZiel.y + p.y - lupe.finger.y };
    if (Math.hypot(p.x - lupe.finger.x, p.y - lupe.finger.y) > 4) bewegt = true;
    zeichnen();
  } else if (zeiger.size === 1 && start) {
    const p = lokal(e);
    if (!bewegt && Math.hypot(p.x - start.x, p.y - start.y) > 6) bewegt = true;
    if (!bewegt) return;
    if (ziehTreffer >= 0) { z.treffer[ziehTreffer] = zuBild(p.x, p.y); aktualisieren(); }
    else { z.ansicht.ox = start.ox + p.x - start.x; z.ansicht.oy = start.oy + p.y - start.y; begrenzen(); zeichnen(); }
  }
});
canvas.addEventListener('pointerup', (e) => {
  if (!zeiger.has(e.pointerId)) return;
  const p = lokal(e);
  zeiger.delete(e.pointerId);
  if (zeiger.size < 2) pinch = null;
  if (zeiger.size === 1) nachZweiFingern();
  if (zeiger.size === 0) {
    if (lupe) {
      const l = lupe; lupe = null;
      // Kurzes Antippen nahe einem gesetzten Treffer öffnet die Blase (Löschen / + Treffer hier),
      // sonst wird gesetzt. Wer mit der Lupe deutlich nachschiebt, setzt bewusst.
      const ziel = zuBild(l.ziel.x, l.ziel.y);
      const kurz = Math.hypot(p.x - l.finger.x, p.y - l.finger.y) < 12;
      if (z.schritt === 'treffer') {
        if (blaseWarOffen && kurz) zeichnen();
        else {
          const i = kurz ? trefferNahe(l.finger, FINGER_PX) : -1;
          if (i >= 0) blaseZeigen(i, ziel); else trefferHinzufuegen(ziel);
        }
      } else antippen(ziel);
    } else if (!bewegt && start && !blaseWarOffen) {
      if (modus === 'setzen' && !gesperrt) antippen(zuBild(p.x, p.y));
      else if (z.schritt === 'treffer') {
        const i = trefferNahe(p, beruehrung ? FINGER_PX : MAUS_PX);
        if (i >= 0) blaseZeigen(i, null);
      }
    }
    start = null; ziehTreffer = -1;
  }
});
canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { maus = null; baldZeichnen(); } });
canvas.addEventListener('pointercancel', () => { zeiger.clear(); pinch = null; start = null; ziehTreffer = -1; lupe = null; zeichnen(); });
canvas.addEventListener('lostpointercapture', (e) => {
  if (!zeiger.delete(e.pointerId)) return;
  if (zeiger.size < 2) pinch = null;
  if (zeiger.size === 1) nachZweiFingern();
});
/** Ein Finger einer Zwei-Finger-Geste ist weg: ab hier vom aktuellen Stand aus weiter verschieben. */
function nachZweiFingern() {
  const [rest] = [...zeiger.values()];
  start = { x: rest.x, y: rest.y, ox: z.ansicht.ox, oy: z.ansicht.oy };
  bewegt = true; ziehTreffer = -1; lupe = null;
}
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const r = canvas.getBoundingClientRect();
  zoomen(Math.exp(-e.deltaY * 0.0015), { x: e.clientX - r.left, y: e.clientY - r.top });
}, { passive: false });
$('einpassen').onclick = () => { if (z.kal) aufScheibe(); else einpassen(); zeichnen(); };

new ResizeObserver(groesseAnpassen).observe(canvas);
// iOS: Kontextmenü und Bild-Ziehen beim langen Drücken unterbinden
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
// Sicherheitsnetz: Meldet das Gerät „kein Finger mehr auf dem Bild“, Zeigerzustand aufräumen,
// falls ein pointerup verloren ging (sonst würde der nächste Finger als zweiter gezählt).
const fingerWeg = (e: TouchEvent) => {
  if (e.touches.length > 0) return;
  setTimeout(() => {
    if (zeiger.size || pinch || lupe) { zeiger.clear(); pinch = null; lupe = null; start = null; ziehTreffer = -1; zeichnen(); }
  }, 0);
};
canvas.addEventListener('touchend', fingerWeg);
canvas.addEventListener('touchcancel', fingerWeg);
canvas.addEventListener('dragstart', (e) => e.preventDefault());
aktualisieren();

// ---------- Offline ----------
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// ---------- Testhilfe (nur mit #test in der Adresse) ----------
if (location.hash === '#test') {
  (window as unknown as Record<string, unknown>).__groupie = {
    teilen: ergebnisTeilen,
    zuSchirm: (p: Punkt) => {
      const a = z.ansicht;
      const d = dreh(p, a.w);
      const r = canvas.getBoundingClientRect();
      return { x: r.left + a.ox + d.x * a.s, y: r.top + a.oy + d.y * a.s };
    },
  };
}
