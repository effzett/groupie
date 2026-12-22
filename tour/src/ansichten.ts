/** Darstellung: Verlauf, Vergleich, Gesamtbild, Tabelle – als SVG/HTML-Text. */
import { ANSCHLAEGE, qrText } from '../../src/angaben';
import { lageText } from '../../src/auswertung';
import { SCHEIBEN } from '../../src/scheiben';
import { auffaellig, gesamt, median, mittlereLage, visierNotiz, type Mittelwert, type Serie } from './serien';

const mm = (v: number) => String(Math.round(v));
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const datum = (d: Date) => d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
const datumKurz = (d: Date) => d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
const uhr = (d: Date) => d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const lage = (l: [number, number] | null) => (l ? lageText({ x: l[0], y: l[1] }) : '–');
const scheibenName = (id: string) => SCHEIBEN.find((s) => s.id === id)?.name ?? id.toUpperCase();
const anschlagText = (a?: string) => ANSCHLAEGE.find((x) => x.wert === a)?.text;

/** Nur Serien mit Fleck (ab 2 Treffern), zeitlich sortiert. */
const mitFleck = (serien: readonly Serie[]) => serien.filter((s) => s.fleck !== null).sort((a, b) => +a.zeit - +b.zeit);

const leerHinweis = (text: string) => `<p class="leerhinweis">${text}</p>`;

// ---------- Verlauf ----------
export function verlauf(el: HTMLElement, serien: readonly Serie[], gleichmaessig = false) {
  const d = mitFleck(serien);
  if (!d.length) { el.innerHTML = leerHinweis('Keine Serien für diese Filter (Zeitraum, Entfernung, Mindesttreffer).'); return; }
  const W = Math.max(300, el.clientWidth || 760), H = W < 560 ? 280 : 340, L = 44, R = 12, O = 16, U = 40;
  const t0 = +d[0].zeit, t1 = +d[d.length - 1].zeit;
  // Position auf der x-Achse: nach Datum oder gleichmäßig (Serie für Serie)
  const pos = (s: Serie) => (gleichmaessig ? d.indexOf(s) : +s.zeit);
  const p0 = gleichmaessig ? 0 : t0, p1 = gleichmaessig ? d.length - 1 : t1;
  const ymax = Math.max(25, Math.ceil(Math.max(...d.map((s) => s.fleck! * (1 + (s.unsicher ?? 0)))) / 25) * 25);
  const X = (t: number) => L + (W - L - R) * (p1 === p0 ? 0.5 : (t - p0) / (p1 - p0));
  const Y = (v: number) => O + (H - O - U) * (1 - v / ymax);
  const schritt = ymax > 300 ? 100 : ymax > 150 ? 50 : 25;
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Fleck über die Zeit">`;
  for (let v = 0; v <= ymax; v += schritt) {
    svg += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#ECE7DD"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="#5F594F">${v}</text>`;
  }
  svg += `<text x="12" y="${O + 4}" font-size="12" fill="#5F594F" transform="rotate(-90 12 ${O + 4})" text-anchor="end">Fleck in mm</text>`;
  // Datumsbeschriftung: höchstens 4 (Handy) bzw. 8 Marken, gleiche Tage nur einmal
  const marken = W < 560 ? 4 : 8;
  let letzteX = -1e9;
  d.forEach((s) => {
    const x = X(pos(s));
    if (x - letzteX >= (W - L - R) / marken) { svg += `<text x="${Math.min(Math.max(x, L + 16), W - R - 18)}" y="${H - 14}" text-anchor="middle" font-size="12" fill="#5F594F">${datumKurz(s.zeit)}</text>`; letzteX = x; }
  });
  svg += visierMarken(d, (s) => X(pos(s)), O, H - U);
  if (d.length >= 3) {
    const trend = d.map((s, i) => [X(pos(s)), Y(median(d.slice(Math.max(0, i - 2), i + 3).map((z) => z.fleck!)))]);
    svg += `<polyline points="${trend.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#D8432B" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
  }
  d.forEach((s) => {
    const x = X(pos(s)), u = s.unsicher ?? 0;
    svg += `<line x1="${x}" x2="${x}" y1="${Y(s.fleck! * (1 + u))}" y2="${Y(s.fleck! * (1 - u))}" stroke="#B9B2A6" stroke-width="2"/>`;
    svg += `<g class="klickbar" data-nr="${s.nr}"><circle cx="${x}" cy="${Y(s.fleck!)}" r="13" fill="transparent"/><circle cx="${x}" cy="${Y(s.fleck!)}" r="5.5" fill="#17181C"/><title>${esc(`${datum(s.zeit)} ${uhr(s.zeit)}: Fleck ${mm(s.fleck!)} mm, ${s.anzahl} Treffer – ${s.datei}`)}</title></g>`;
  });
  el.innerHTML = svg + '</svg>';
}

export function kennzahlen(el: HTMLElement, serien: readonly Serie[]) {
  const d = mitFleck(serien);
  const k = Math.min(5, Math.floor(d.length / 2));
  const treffer = serien.reduce((a, s) => a + s.anzahl, 0);
  el.innerHTML =
    `<div><span class="etikett">Serien</span>${serien.length}</div>
     <div><span class="etikett">Treffer</span>${treffer}</div>` +
    (k >= 1
      ? `<div><span class="etikett">Fleck anfangs</span>${mm(median(d.slice(0, k).map((s) => s.fleck!)))} mm</div>
         <div><span class="etikett">Fleck zuletzt</span><span class="rot">${mm(median(d.slice(-k).map((s) => s.fleck!)))} mm</span></div>`
      : '');
}

/** Gestrichelte Linie bei Serien, deren Notiz „Visier“ enthält (Visier verstellt). */
function visierMarken(d: readonly Serie[], x: (s: Serie) => number, oben: number, unten: number): string {
  const rechtsRand = Math.max(...d.map(x));
  return d.filter(visierNotiz).map((s) => {
    const px = x(s), links = rechtsRand - px < 140;
    const ty = px < 110 ? oben + 27 : oben + 11; // ganz links nicht über die Beschriftung „rechts“/„hoch“
    return `<g class="klickbar visiermarke" data-visier="${s.nr}"><title>Antippen: nur Serien ab dieser Visierverstellung zeigen</title>` +
      `<rect x="${px - 8}" y="${oben}" width="16" height="${unten - oben}" fill="transparent"/>` +
      `<rect x="${links ? px - 150 : px}" y="${ty - 13}" width="150" height="18" fill="transparent"/>` +
      `<line x1="${px}" x2="${px}" y1="${oben}" y2="${unten}" stroke="#8A6D1F" stroke-width="1.5" stroke-dasharray="5 4"/>` +
      `<text x="${links ? px - 4 : px + 4}" y="${ty}" text-anchor="${links ? 'end' : 'start'}" font-size="11" font-weight="600" fill="#8A6D1F" text-decoration="underline">${esc(s.angaben!.notiz!.slice(0, 24))}</text></g>`;
  }).join('');
}

// ---------- Lage über die Zeit (Visier) ----------
/** Zwei übereinanderliegende Diagramme: Seite (− links / + rechts) und Höhe (− tief / + hoch), je Serie mit ±σ/√n. */
export function lageVerlauf(el: HTMLElement, serien: readonly Serie[], gleichmaessig = false) {
  const d = mitFleck(serien);
  if (!d.length) { el.innerHTML = leerHinweis('Keine Serien für diese Filter (Zeitraum, Entfernung, Mindesttreffer).'); return; }
  const W = Math.max(300, el.clientWidth || 760), L = 44, R = 12, feld = W < 560 ? 130 : 150, luecke = 34, O = 22, U = 40;
  const H = O + feld + luecke + feld + U;
  const t0 = +d[0].zeit, t1 = +d[d.length - 1].zeit;
  const pos = (s: Serie) => (gleichmaessig ? d.indexOf(s) : +s.zeit);
  const p0 = gleichmaessig ? 0 : t0, p1 = gleichmaessig ? d.length - 1 : t1;
  const X = (t: number) => L + (W - L - R) * (p1 === p0 ? 0.5 : (t - p0) / (p1 - p0));
  const fehler = (s: Serie) => s.streuung! / Math.sqrt(s.anzahl);
  const amax = Math.max(10, ...d.flatMap((s) => [Math.abs(s.lage![0]) + fehler(s), Math.abs(s.lage![1]) + fehler(s)]));
  const ymax = Math.ceil(amax / 10) * 10;
  const schritt = ymax > 60 ? 25 : ymax > 30 ? 10 : 5;
  const ges = mittlereLage(d), fleckMed = median(d.map((s) => s.fleck!));
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Lage über die Zeit">`;
  const panel = (i: 0 | 1, top: number, titel: string, plus: string, minus: string, mw: Mittelwert | undefined) => {
    const Y = (v: number) => top + feld / 2 - (v / ymax) * (feld / 2);
    let t = `<text x="${L}" y="${top - 7}" font-size="13" font-weight="700" fill="#17181C">${titel}</text>`;
    const stufen: number[] = [0];
    for (let v = schritt; v <= ymax; v += schritt) stufen.push(v, -v);
    for (const v of stufen) {
      t += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v === 0 ? '#9C968C' : '#ECE7DD'}" stroke-width="${v === 0 ? 1.5 : 1}"/>`;
      t += `<text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#5F594F">${v > 0 ? '+' : ''}${v}</text>`;
    }
    t += `<text x="${L + 4}" y="${top + 12}" font-size="11" fill="#5F594F">${plus}</text>`;
    t += `<text x="${L + 4}" y="${top + feld - 4}" font-size="11" fill="#5F594F">${minus}</text>`;
    if (mw) { // Mittelwert als Band ± Unsicherheit
      const farbe = auffaellig(mw, fleckMed) ? '#D8432B' : '#5F594F';
      t += `<rect x="${L}" y="${Y(mw.m + mw.se)}" width="${W - L - R}" height="${Math.max(1, Y(mw.m - mw.se) - Y(mw.m + mw.se))}" fill="${farbe}" fill-opacity=".12"/>`;
      t += `<line x1="${L}" x2="${W - R}" y1="${Y(mw.m)}" y2="${Y(mw.m)}" stroke="${farbe}" stroke-width="2.5"/>`;
    }
    t += visierMarken(d, (s) => X(pos(s)), top, top + feld);
    d.forEach((s) => {
      const x = X(pos(s)), v = s.lage![i], f = fehler(s);
      t += `<line x1="${x}" x2="${x}" y1="${Y(v + f)}" y2="${Y(v - f)}" stroke="#B9B2A6" stroke-width="2"/>`;
      t += `<g class="klickbar" data-nr="${s.nr}"><circle cx="${x}" cy="${Y(v)}" r="12" fill="transparent"/><circle cx="${x}" cy="${Y(v)}" r="4.5" fill="#17181C"/><title>${esc(`${datum(s.zeit)} ${uhr(s.zeit)}: ${Math.abs(v).toFixed(1)} mm ${v >= 0 ? plus : minus} (± ${f.toFixed(1)}) – ${s.datei}`)}</title></g>`;
    });
    return t;
  };
  svg += panel(0, O, 'Seite', 'rechts', 'links', ges?.seite);
  svg += panel(1, O + feld + luecke, 'Höhe', 'hoch', 'tief', ges?.hoehe);
  svg += `<text x="12" y="${O + 4}" font-size="12" fill="#5F594F" transform="rotate(-90 12 ${O + 4})" text-anchor="end">mm</text>`;
  const marken = W < 560 ? 4 : 8;
  let letzteX = -1e9;
  d.forEach((s) => {
    const x = X(pos(s));
    if (x - letzteX >= (W - L - R) / marken) { svg += `<text x="${Math.min(Math.max(x, L + 16), W - R - 18)}" y="${H - 14}" text-anchor="middle" font-size="12" fill="#5F594F">${datumKurz(s.zeit)}</text>`; letzteX = x; }
  });
  el.innerHTML = svg + '</svg>';
}

export function lageKennzahlen(el: HTMLElement, serien: readonly Serie[]) {
  const d = mitFleck(serien), g = mittlereLage(d);
  if (!g) { el.innerHTML = ''; return; }
  const fleckMed = median(d.map((s) => s.fleck!));
  const zahl = (w: Mittelwert, plus: string, minus: string) => {
    const a = auffaellig(w, fleckMed);
    const richtung = Math.abs(w.m) < 0.5 ? '' : ' ' + (w.m > 0 ? plus : minus);
    return `<span class="${a ? 'rot' : 'ruhig'}">${Math.abs(w.m).toFixed(0)} mm${richtung}</span><span class="klein">± ${w.se.toFixed(0)} mm · ${a ? 'auffällig' : 'im Rahmen'}</span>`;
  };
  el.innerHTML =
    `<div><span class="etikett">Seite im Mittel</span>${zahl(g.seite, 'rechts', 'links')}</div>
     <div><span class="etikett">Höhe im Mittel</span>${zahl(g.hoehe, 'hoch', 'tief')}</div>
     <div><span class="etikett">Grundlage</span>${g.serien} Serien<span class="klein">${g.treffer} Treffer</span></div>`;
}

// ---------- Vergleich ----------
export type Merkmal = 'munition' | 'waffe' | 'anschlag' | 'tagesform' | 'entfernung' | 'scheibe';
const OHNE = 'ohne Angabe';
function merkmalWert(s: Serie, m: Merkmal): string {
  switch (m) {
    case 'munition': return s.angaben?.munition ?? OHNE;
    case 'waffe': return s.angaben?.waffe ?? OHNE;
    case 'anschlag': return anschlagText(s.angaben?.anschlag) ?? OHNE;
    case 'tagesform': return s.angaben?.tagesform ?? OHNE;
    case 'entfernung': return s.entfernungM !== undefined ? `${s.entfernungM} m` : OHNE;
    case 'scheibe': return scheibenName(s.scheibe);
  }
}

export function vergleich(el: HTMLElement, serien: readonly Serie[], merkmal: Merkmal) {
  const d = mitFleck(serien);
  if (!d.length) { el.innerHTML = leerHinweis('Keine Serien für diese Filter (Zeitraum, Entfernung, Mindesttreffer).'); return; }
  // Gleiche Angabe zusammenfassen, auch wenn sie einmal aus dem QR-Code (GROSS, ohne Sonderzeichen)
  // und einmal aus dem PNG kommt: Schlüssel = QR-Schreibweise, angezeigt wird die schönste Schreibweise.
  const gruppen = new Map<string, number[]>(), anzeige = new Map<string, string>(), nummern = new Map<string, (number | undefined)[]>();
  d.forEach((s) => {
    const w = merkmalWert(s, merkmal), k = w === OHNE ? OHNE : qrText(w, 40) || w;
    gruppen.set(k, [...(gruppen.get(k) ?? []), s.fleck!]);
    nummern.set(k, [...(nummern.get(k) ?? []), s.nr]);
    const bisher = anzeige.get(k);
    if (!bisher || (bisher === bisher.toUpperCase() && w !== w.toUpperCase())) anzeige.set(k, w);
  });
  const namen = [...gruppen.keys()].sort((a, b) => (a === OHNE ? 1 : b === OHNE ? -1 : gruppen.get(b)!.length - gruppen.get(a)!.length));
  const W = Math.max(300, el.clientWidth || 760), schmal = W < 560, zeile = schmal ? 78 : 56, L = schmal ? 8 : 170, R = 44;
  const H = namen.length * zeile + 36;
  const xmax = Math.max(25, Math.ceil(Math.max(...d.map((s) => s.fleck!)) / 25) * 25);
  const schritt = xmax > 300 ? 100 : xmax > 150 ? 50 : 25;
  const X = (v: number) => L + (W - L - R) * v / xmax;
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Fleck nach ${merkmal}">`;
  for (let v = 0; v <= xmax; v += schritt) svg += `<line x1="${X(v)}" x2="${X(v)}" y1="6" y2="${H - 28}" stroke="#ECE7DD"/><text x="${X(v)}" y="${H - 10}" text-anchor="middle" font-size="12" fill="#5F594F">${v}</text>`;
  svg += `<text x="${W - 4}" y="${H - 10}" text-anchor="end" font-size="12" fill="#5F594F">mm</text>`;
  namen.forEach((schl, i) => {
    const name = anzeige.get(schl) ?? schl;
    const werte = gruppen.get(schl)!, wenig = werte.length < 5, farbe = wenig ? '#B3402A' : '#5F594F';
    const mitte = 10 + i * zeile + zeile / 2, y = schmal ? mitte + 6 : mitte;
    const anzahl = `${werte.length} Serie${werte.length === 1 ? '' : 'n'}${wenig ? (schmal ? ' – zu wenig' : ' – zu wenig Daten') : ''}`;
    if (schmal) svg += `<text x="0" y="${mitte - 20}" font-size="15" font-weight="600" fill="#17181C">${esc(name)}<tspan font-size="12" font-weight="400" fill="${farbe}"> · ${anzahl}</tspan></text>`;
    else svg += `<text x="0" y="${y - 3}" font-size="15" font-weight="600" fill="#17181C">${esc(name.length > 20 ? name.slice(0, 19) + '…' : name)}</text><text x="0" y="${y + 15}" font-size="12" fill="${farbe}">${anzahl}</text>`;
    werte.forEach((v, j) => (svg += `<g class="klickbar" data-nr="${nummern.get(schl)![j]}"><circle cx="${X(v)}" cy="${y + ((j % 3) - 1) * 7}" r="10" fill="transparent"/><circle cx="${X(v)}" cy="${y + ((j % 3) - 1) * 7}" r="5" fill="#17181C" fill-opacity="${wenig ? 0.35 : 0.7}"/></g>`));
    const m = median(werte);
    svg += `<line x1="${X(m)}" x2="${X(m)}" y1="${y - 17}" y2="${y + 17}" stroke="#D8432B" stroke-width="4" stroke-linecap="round"/>`;
    svg += `<text x="${W - R + 8}" y="${y + 5}" font-size="14" font-weight="700" fill="#D8432B">${mm(m)}</text>`;
  });
  el.innerHTML = svg + '</svg>';
}

/** Serien nach Merkmal gruppieren (QR- und PNG-Schreibweise zusammengefasst), größte Gruppe zuerst, „ohne Angabe“ zuletzt. */
function gruppieren(d: readonly Serie[], merkmal: Merkmal): { name: string; serien: Serie[] }[] {
  const g = new Map<string, Serie[]>(), anzeige = new Map<string, string>();
  d.forEach((s) => {
    const w = merkmalWert(s, merkmal), k = w === OHNE ? OHNE : qrText(w, 40) || w;
    g.set(k, [...(g.get(k) ?? []), s]);
    const bisher = anzeige.get(k);
    if (!bisher || (bisher === bisher.toUpperCase() && w !== w.toUpperCase())) anzeige.set(k, w);
  });
  return [...g.keys()]
    .sort((a, b) => (a === OHNE ? 1 : b === OHNE ? -1 : g.get(b)!.length - g.get(a)!.length))
    .map((k) => ({ name: anzeige.get(k) ?? k, serien: g.get(k)! }));
}

/** Lage je Gruppe: links Seite, rechts Höhe; Punkte = Serien, Strich = Mittel (rot nur, wenn sicher und relevant). */
export function vergleichLage(el: HTMLElement, serien: readonly Serie[], merkmal: Merkmal) {
  const d = mitFleck(serien);
  if (!d.length) { el.innerHTML = leerHinweis('Keine Serien für diese Filter (Zeitraum, Entfernung, Mindesttreffer).'); return; }
  const gruppen = gruppieren(d, merkmal);
  const W = Math.max(300, el.clientWidth || 760), schmal = W < 560, zeile = schmal ? 92 : 60, L = schmal ? 8 : 170, R = 8, luecke = 28, O = 30;
  const H = O + gruppen.length * zeile + 30;
  const pw = (W - L - R - luecke) / 2;
  const amax = Math.max(10, ...d.flatMap((s) => [Math.abs(s.lage![0]), Math.abs(s.lage![1])]));
  const ymax = Math.ceil(amax / 10) * 10, schritt = ymax > 60 ? 25 : ymax > 30 ? 10 : 5;
  const X = (panel: 0 | 1, v: number) => L + panel * (pw + luecke) + pw / 2 + (v / ymax) * (pw / 2);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Lage nach ${merkmal}">`;
  ([[0, 'Seite', 'links', 'rechts'], [1, 'Höhe', 'tief', 'hoch']] as const).forEach(([p, titel, minus, plus]) => {
    const x0 = L + p * (pw + luecke);
    svg += `<text x="${x0 + pw / 2}" y="14" text-anchor="middle" font-size="13" font-weight="700" fill="#17181C">${titel}</text>`;
    svg += `<text x="${x0}" y="14" font-size="11" fill="#5F594F">${minus}</text><text x="${x0 + pw}" y="14" text-anchor="end" font-size="11" fill="#5F594F">${plus}</text>`;
    for (let v = -ymax; v <= ymax; v += schritt) {
      if (Math.abs(v) % schritt) continue;
      svg += `<line x1="${X(p, v)}" x2="${X(p, v)}" y1="${O - 6}" y2="${H - 26}" stroke="${v === 0 ? '#9C968C' : '#ECE7DD'}" stroke-width="${v === 0 ? 1.5 : 1}"/>`;
      if (Math.abs(v) < ymax && (!schmal || v % (schritt * 2) === 0)) svg += `<text x="${X(p, v)}" y="${H - 10}" text-anchor="middle" font-size="11" fill="#5F594F">${v > 0 ? '+' : ''}${v}</text>`;
    }
  });
  gruppen.forEach(({ name, serien: gs }, i) => {
    const wenig = gs.length < 5, farbe = wenig ? '#B3402A' : '#5F594F';
    const mitte = O + i * zeile + zeile / 2, y = schmal ? mitte + 12 : mitte;
    const anzahl = `${gs.length} Serie${gs.length === 1 ? '' : 'n'}${wenig ? ' – zu wenig' : ''}`;
    if (schmal) svg += `<text x="0" y="${mitte - 30}" font-size="15" font-weight="600" fill="#17181C">${esc(name)}<tspan font-size="12" font-weight="400" fill="${farbe}"> · ${anzahl}</tspan></text>`;
    else svg += `<text x="0" y="${y - 3}" font-size="15" font-weight="600" fill="#17181C">${esc(name.length > 20 ? name.slice(0, 19) + '…' : name)}</text><text x="0" y="${y + 15}" font-size="12" fill="${farbe}">${anzahl}</text>`;
    const g = mittlereLage(gs)!, fleckMed = median(gs.map((s) => s.fleck!));
    ([0, 1] as const).forEach((p) => {
      gs.forEach((s, j) => {
        const x = X(p, Math.max(-ymax, Math.min(ymax, s.lage![p]))), yy = y + ((j % 3) - 1) * 6;
        svg += `<g class="klickbar" data-nr="${s.nr}"><circle cx="${x}" cy="${yy}" r="9" fill="transparent"/><circle cx="${x}" cy="${yy}" r="4.5" fill="#17181C" fill-opacity="${wenig ? 0.35 : 0.7}"/></g>`;
      });
      const w = p === 0 ? g.seite : g.hoehe, rot = auffaellig(w, fleckMed);
      const xm = X(p, Math.max(-ymax, Math.min(ymax, w.m)));
      svg += `<line x1="${xm}" x2="${xm}" y1="${y - 16}" y2="${y + 16}" stroke="${rot ? '#D8432B' : '#5F594F'}" stroke-width="4" stroke-linecap="round"><title>${esc(`${name}: ${Math.abs(w.m).toFixed(1)} mm ${w.m >= 0 ? (p ? 'hoch' : 'rechts') : p ? 'tief' : 'links'} ± ${w.se.toFixed(1)} mm${rot ? ' – auffällig' : ''}`)}</title></line>`;
      svg += `<text x="${xm}" y="${y - 20}" text-anchor="middle" font-size="12" font-weight="700" fill="${rot ? '#D8432B' : '#5F594F'}">${w.m >= 0 ? '+' : '−'}${Math.abs(w.m).toFixed(0)}</text>`;
    });
  });
  el.innerHTML = svg + '</svg>';
}

// ---------- Gesamtbild ----------
export function gesamtbild(el: HTMLElement, werteEl: HTMLElement, serien: readonly Serie[]) {
  const d = [...serien].sort((a, b) => +a.zeit - +b.zeit);
  if (!d.length) { el.innerHTML = leerHinweis('Keine Serien für diese Filter.'); werteEl.innerHTML = ''; return; }
  const g = gesamt(d);
  const ids = new Set(d.map((s) => s.scheibe));
  const scheibe = ids.size === 1 ? SCHEIBEN.find((s) => s.id === [...ids][0]) : SCHEIBEN[0];
  const radien = scheibe?.ringRadien ?? [];
  const weitester = Math.max(...g.treffer.map(([x, y]) => Math.hypot(x, y)), 10);
  const aussen = radien.length ? Math.max(radien[radien.length - 1], weitester * 1.05) : weitester * 1.15;
  const S = 560, mitte = S / 2, mass = (S / 2 - 10) / aussen;
  const P = ([x, y]: [number, number]) => [mitte + x * mass, mitte - y * mass];
  let svg = `<svg viewBox="0 0 ${S} ${S}" role="img" aria-label="Alle Treffer"><rect width="${S}" height="${S}" rx="14" fill="#F7F4EE"/>`;
  // Schwarzer Spiegel: BDS 9 bis Ring 7 (r 100 mm), BDS 10 Ring 7 (r 100 mm)
  [...radien].reverse().forEach((r) => {
    const schwarz = scheibe?.id === 'bds-10' ? r === 100 : r <= 100;
    svg += `<circle cx="${mitte}" cy="${mitte}" r="${r * mass}" fill="${schwarz ? '#2A2C33' : '#FFFFFF'}" stroke="${schwarz ? '#7D7A73' : '#C9C3B8'}" stroke-width="1.2"/>`;
  });
  if (!radien.length) svg += `<path d="M${mitte - 12} ${mitte}h24M${mitte} ${mitte - 12}v24" stroke="#B9B2A6" stroke-width="1.5"/>`;
  d.forEach((s, i) => {
    const deckung = 0.25 + 0.75 * i / Math.max(1, d.length - 1);
    s.treffer.forEach((p) => { const [x, y] = P(p); svg += `<circle cx="${x}" cy="${y}" r="5" fill="#D8432B" fill-opacity="${deckung.toFixed(2)}" stroke="#fff" stroke-width="1"/>`; });
  });
  if (g.lage && g.fleck) {
    const [cx, cy] = P(g.lage);
    svg += `<circle cx="${cx}" cy="${cy}" r="${(g.fleck / 2) * mass}" fill="none" stroke="#F4EFE6" stroke-width="7"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${(g.fleck / 2) * mass}" fill="none" stroke="#D8432B" stroke-width="3.5"/>`;
    svg += `<path d="M${cx - 9} ${cy}h18M${cx} ${cy - 9}v18" stroke="#F4EFE6" stroke-width="3"/>`;
  }
  el.innerHTML = svg + '</svg>';
  werteEl.innerHTML =
    `<div><span class="etikett">Gemeinsamer Fleck</span><span class="rot">${g.fleck ? mm(g.fleck) + ' mm' : '–'}</span></div>
     <div><span class="etikett">Lage</span>${lage(g.lage)}</div>
     <div><span class="etikett">Treffer</span>${g.treffer.length}</div>` +
    (ids.size > 1 ? `<div><span class="etikett">Hinweis</span><span class="klein">verschiedene Scheiben – Ringe der BDS Nr. 9</span></div>` : '');
}

// ---------- Tabelle und CSV ----------
const SPALTEN: [string, (s: Serie) => string | number, boolean?][] = [
  ['Datum', (s) => datum(s.zeit)], ['Uhrzeit', (s) => uhr(s.zeit)],
  ['Treffer', (s) => s.anzahl, true], ['Fleck mm', (s) => (s.fleck !== null ? mm(s.fleck) : '–'), true],
  ['Lage', (s) => lage(s.lage)], ['Entfernung', (s) => (s.entfernungM !== undefined ? `${s.entfernungM} m` : '–')],
  ['Scheibe', (s) => scheibenName(s.scheibe)],
  ['Waffe', (s) => s.angaben?.waffe ?? ''], ['Munition', (s) => s.angaben?.munition ?? ''],
  ['Anschlag', (s) => anschlagText(s.angaben?.anschlag) ?? ''], ['Tagesform', (s) => s.angaben?.tagesform ?? ''],
  ['Notiz', (s) => s.angaben?.notiz ?? ''], ['Datei', (s) => s.datei],
];

export function tabelle(el: HTMLElement, serien: readonly Serie[]) {
  const d = [...serien].sort((a, b) => +b.zeit - +a.zeit);
  el.innerHTML =
    `<thead><tr>${SPALTEN.map(([t, , z]) => `<th${z ? ' class="zahl"' : ''}>${t}</th>`).join('')}</tr></thead><tbody>` +
    d.map((s) => `<tr class="klickbar" data-nr="${s.nr}">${SPALTEN.map(([, f, z]) => `<td${z ? ' class="zahl"' : ''}>${esc(String(f(s)))}</td>`).join('')}</tr>`).join('') +
    '</tbody>';
}

export function csv(serien: readonly Serie[]): string {
  const d = [...serien].sort((a, b) => +a.zeit - +b.zeit);
  const zeilen = [SPALTEN.map((s) => s[0]), ...d.map((s) => SPALTEN.map(([, f]) => String(f(s))))];
  return '\ufeff' + zeilen.map((z) => z.map((w) => `"${w.replace(/"/g, '""')}"`).join(';')).join('\r\n');
}

// ---------- Einzelne Serie ansehen ----------
export function serieInfo(s: Serie): string {
  const a = s.angaben ?? {};
  const teile = [
    `${datum(s.zeit)}, ${uhr(s.zeit)} Uhr`,
    `${s.anzahl} Treffer`,
    s.fleck !== null ? `Fleck ${mm(s.fleck)} mm` : null,
    s.lage ? `Lage ${lage(s.lage)}` : null,
    s.entfernungM !== undefined ? `${s.entfernungM} m` : null,
    scheibenName(s.scheibe),
    a.waffe, a.munition, anschlagText(a.anschlag), a.tagesform && `Tagesform ${a.tagesform}`, a.notiz && `„${a.notiz}“`,
  ].filter(Boolean) as string[];
  return `<p class="infozeile">${teile.map(esc).join(' · ')}</p><p class="dateizeile">${esc(s.datei)} · ${s.quelle === 'png' ? 'Daten aus dem PNG' : s.quelle === 'qr' ? 'aus dem QR-Code' : 'Beispieldaten'}</p>`;
}
