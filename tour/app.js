// GroupieTour – Klick-Entwurf. Nur Beispieldaten, kein Einlesen von Bildern.
'use strict';

// ---------- Beispieldaten (fest, damit jeder dasselbe sieht) ----------
let saat = 93;
function zufall() { saat = (saat * 1103515245 + 12345) % 2147483648; return saat / 2147483648; }
function normal() { const u = zufall() || 1e-9, v = zufall(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function wahl(liste, gewichte) {
  let r = zufall() * gewichte.reduce((a, b) => a + b, 0);
  for (let i = 0; i < liste.length; i++) { r -= gewichte[i]; if (r <= 0) return liste[i]; }
  return liste[liste.length - 1];
}

const MUNITION = { 'Geco 124 gr': [0, -6], 'S&B 115 gr': [8, 10], 'Magtech 124 gr': [-5, 2] };
const serien = [];
const start = new Date(2026, 6, 4); // ein Samstag
for (let i = 0; i < 20; i++) {
  const datum = new Date(start); datum.setDate(start.getDate() + i * 7 + (i % 3 === 0 ? 1 : 0));
  const munition = wahl(Object.keys(MUNITION), [5, 3, 2]);
  const waffe = wahl(['Glock 17', 'SIG P226'], [7, 3]);
  const anschlag = wahl(['beidhändig', 'aufgelegt', 'einhändig'], [7, 2, 1]);
  const form = wahl(['gut', 'mittel', 'schlecht'], [4, 4, 2]);
  const n = wahl([5, 10], [1, 2]);
  let sigma = 44 - i * 0.6;                       // langsamer Fortschritt
  if (anschlag === 'aufgelegt') sigma *= 0.75;
  if (anschlag === 'einhändig') sigma *= 1.3;
  if (form === 'schlecht') sigma *= 1.12;
  sigma *= 1 + 0.12 * normal();                   // Tagesschwankung
  const [lx, ly] = MUNITION[munition];
  const treffer = [];
  for (let k = 0; k < n; k++) treffer.push([lx + 4 * normal() + sigma * normal(), ly + 4 * normal() + sigma * normal()]);
  serien.push({ datum, waffe, munition, anschlag, form, treffer, datei: `groupie-${datum.toISOString().slice(0, 10)}.png` });
}

// ---------- Statistik wie in Groupie ----------
function auswerten(treffer) {
  const n = treffer.length;
  const cx = treffer.reduce((s, p) => s + p[0], 0) / n, cy = treffer.reduce((s, p) => s + p[1], 0) / n;
  const q = treffer.reduce((s, p) => s + (p[0] - cx) ** 2 + (p[1] - cy) ** 2, 0);
  const sigma = Math.sqrt(q / (2 * (n - 1)));
  return { fleck: 2 * sigma * Math.sqrt(2 * Math.log(2)), lage: [cx, cy], unsicher: 1 / (2 * Math.sqrt(n - 1)) };
}
serien.forEach(s => Object.assign(s, auswerten(s.treffer)));

const median = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const mm = v => Math.round(v).toString();
const datumKurz = d => d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
const datumLang = d => d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
const lageText = ([x, y]) => `${Math.abs(x) < 1 ? '' : (x > 0 ? 'rechts ' : 'links ') + mm(Math.abs(x)) + ' · '}${y > 0 ? 'hoch' : 'tief'} ${mm(Math.abs(y))}`;

function auswahl() {
  const tage = +document.getElementById('zeitraum').value;
  if (!tage) return serien;
  const grenze = serien[serien.length - 1].datum.getTime() - tage * 864e5;
  return serien.filter(s => s.datum.getTime() >= grenze);
}

const breite = id => Math.max(300, Math.round(document.getElementById(id).clientWidth || 760));

// ---------- Verlauf ----------
function verlauf() {
  const d = auswahl(), W = breite('verlaufDiagramm'), H = W < 560 ? 280 : 340, L = 44, R = 12, O = 16, U = 40;
  const t0 = d[0].datum.getTime(), t1 = d[d.length - 1].datum.getTime() || t0 + 1;
  const ymax = Math.ceil(Math.max(...d.map(s => s.fleck * (1 + s.unsicher))) / 25) * 25;
  const X = t => L + (W - L - R) * (t1 === t0 ? 0.5 : (t - t0) / (t1 - t0));
  const Y = v => O + (H - O - U) * (1 - v / ymax);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Fleck über die Zeit">`;
  for (let v = 0; v <= ymax; v += 25) {
    svg += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#ECE7DD"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="#5F594F">${v}</text>`;
  }
  svg += `<text x="12" y="${O + 4}" font-size="12" fill="#5F594F" transform="rotate(-90 12 ${O + 4})" text-anchor="end">Fleck in mm</text>`;
  d.forEach((s, i) => {
    if (i % Math.ceil(d.length / (W < 560 ? 4 : 8)) === 0) svg += `<text x="${X(s.datum.getTime())}" y="${H - 14}" text-anchor="middle" font-size="12" fill="#5F594F">${datumKurz(s.datum)}</text>`;
  });
  // Trend: gleitender Median über 5 Serien
  const trend = d.map((s, i) => [X(s.datum.getTime()), Y(median(d.slice(Math.max(0, i - 2), i + 3).map(z => z.fleck)))]);
  svg += `<polyline points="${trend.map(p => p.join(',')).join(' ')}" fill="none" stroke="#D8432B" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
  d.forEach(s => {
    const x = X(s.datum.getTime());
    svg += `<line x1="${x}" x2="${x}" y1="${Y(s.fleck * (1 + s.unsicher))}" y2="${Y(s.fleck * (1 - s.unsicher))}" stroke="#B9B2A6" stroke-width="2"/>`;
    svg += `<circle cx="${x}" cy="${Y(s.fleck)}" r="5.5" fill="#17181C"><title>${datumLang(s.datum)}: Fleck ${mm(s.fleck)} mm, ${s.treffer.length} Treffer, ${s.munition}, ${s.anschlag}</title></circle>`;
  });
  document.getElementById('verlaufDiagramm').innerHTML = svg + '</svg>';

  const k = Math.min(5, Math.floor(d.length / 2));
  const anfang = median(d.slice(0, k).map(s => s.fleck)), ende = median(d.slice(-k).map(s => s.fleck));
  const treffer = d.reduce((a, s) => a + s.treffer.length, 0);
  document.getElementById('kennzahlen').innerHTML =
    `<div><span class="etikett">Serien</span>${d.length}</div>
     <div><span class="etikett">Treffer</span>${treffer}</div>
     <div><span class="etikett">Fleck anfangs</span>${mm(anfang)} mm</div>
     <div><span class="etikett">Fleck zuletzt</span><span class="rot">${mm(ende)} mm</span></div>`;
}

// ---------- Vergleich ----------
function vergleich() {
  const merkmal = document.getElementById('merkmal').value, d = auswahl();
  const gruppen = {};
  d.forEach(s => (gruppen[s[merkmal]] ||= []).push(s.fleck));
  const namen = Object.keys(gruppen).sort((a, b) => gruppen[b].length - gruppen[a].length);
  const W = breite('vergleichDiagramm'), schmal = W < 560, zeile = schmal ? 78 : 56, L = schmal ? 8 : 170, R = 44, H = namen.length * zeile + 36;
  const xmax = Math.ceil(Math.max(...d.map(s => s.fleck)) / 25) * 25;
  const X = v => L + (W - L - R) * v / xmax;
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Fleck nach ${merkmal}">`;
  for (let v = 0; v <= xmax; v += 25) svg += `<line x1="${X(v)}" x2="${X(v)}" y1="6" y2="${H - 28}" stroke="#ECE7DD"/><text x="${X(v)}" y="${H - 10}" text-anchor="middle" font-size="12" fill="#5F594F">${v}</text>`;
  svg += `<text x="${W - 4}" y="${H - 10}" text-anchor="end" font-size="12" fill="#5F594F">mm</text>`;
  namen.forEach((name, i) => {
    const y = 10 + i * zeile + zeile / 2, werte = gruppen[name], wenig = werte.length < 5;
    const ty = schmal ? y - 26 : y - 3;
    svg += `<text x="0" y="${ty}" font-size="15" font-weight="600" fill="#17181C">${name}${schmal ? `<tspan font-size="12" font-weight="400" fill="${wenig ? '#B3402A' : '#5F594F'}"> · ${werte.length} Serien${wenig ? ' – zu wenig' : ''}</tspan>` : ''}</text>`;
    if (!schmal) svg += `<text x="0" y="${y + 15}" font-size="12" fill="${wenig ? '#B3402A' : '#5F594F'}">${werte.length} Serien${wenig ? ' – zu wenig Daten' : ''}</text>`;
    const y0 = y; { const y = schmal ? y0 + 6 : y0;
    werte.forEach((v, j) => svg += `<circle cx="${X(v)}" cy="${y + ((j % 3) - 1) * 7}" r="5" fill="#17181C" fill-opacity="${wenig ? .35 : .7}"/>`);
    const m = median(werte);
    svg += `<line x1="${X(m)}" x2="${X(m)}" y1="${y - 17}" y2="${y + 17}" stroke="#D8432B" stroke-width="4" stroke-linecap="round"/>`;
    svg += `<text x="${W - R + 8}" y="${y + 5}" font-size="14" font-weight="700" fill="#D8432B">${mm(m)}</text>`;
  } });
  document.getElementById('vergleichDiagramm').innerHTML = svg + '</svg>';
}

// ---------- Gesamtbild ----------
function gesamt() {
  const d = auswahl(), alle = d.flatMap(s => s.treffer), g = auswerten(alle);
  const S = 560, mitte = S / 2, mass = (S / 2 - 10) / 250; // Scheibe 500 mm
  const P = ([x, y]) => [mitte + x * mass, mitte - y * mass];
  let svg = `<svg viewBox="0 0 ${S} ${S}" role="img" aria-label="Alle Treffer">`;
  svg += `<rect width="${S}" height="${S}" rx="14" fill="#F7F4EE"/>`;
  for (let r = 250; r >= 25; r -= 25) {
    const schwarz = r <= 100;
    svg += `<circle cx="${mitte}" cy="${mitte}" r="${r * mass}" fill="${schwarz ? '#2A2C33' : '#FFFFFF'}" stroke="${schwarz ? '#7D7A73' : '#C9C3B8'}" stroke-width="1.2"/>`;
  }
  d.forEach((s, i) => {
    const deckung = 0.25 + 0.75 * i / Math.max(1, d.length - 1);
    s.treffer.forEach(p => { const [x, y] = P(p); svg += `<circle cx="${x}" cy="${y}" r="5" fill="#D8432B" fill-opacity="${deckung}" stroke="#fff" stroke-width="1"/>`; });
  });
  const [cx, cy] = P(g.lage);
  svg += `<circle cx="${cx}" cy="${cy}" r="${g.fleck / 2 * mass}" fill="none" stroke="#F4EFE6" stroke-width="7"/>`;
  svg += `<circle cx="${cx}" cy="${cy}" r="${g.fleck / 2 * mass}" fill="none" stroke="#D8432B" stroke-width="3.5"/>`;
  svg += `<path d="M${cx - 9} ${cy}h18M${cx} ${cy - 9}v18" stroke="#F4EFE6" stroke-width="3"/>`;
  document.getElementById('gesamtDiagramm').innerHTML = svg + '</svg>';
  document.getElementById('gesamtWerte').innerHTML =
    `<div><span class="etikett">Gemeinsamer Fleck</span><span class="rot">${mm(g.fleck)} mm</span></div>
     <div><span class="etikett">Lage</span>${lageText(g.lage)} mm</div>
     <div><span class="etikett">Treffer</span>${alle.length}</div>`;
}

// ---------- Tabelle ----------
const SPALTEN = [
  ['Datum', s => datumLang(s.datum)], ['Treffer', s => s.treffer.length, 1], ['Fleck mm', s => mm(s.fleck), 1],
  ['Lage mm', s => lageText(s.lage)], ['Waffe', s => s.waffe], ['Munition', s => s.munition],
  ['Anschlag', s => s.anschlag], ['Tagesform', s => s.form], ['Datei', s => s.datei],
];
function tabelle() {
  const d = auswahl();
  document.getElementById('tabelle').innerHTML =
    `<thead><tr>${SPALTEN.map(([t, , z]) => `<th${z ? ' class="zahl"' : ''}>${t}</th>`).join('')}</tr></thead><tbody>` +
    [...d].reverse().map(s => `<tr>${SPALTEN.map(([, f, z]) => `<td${z ? ' class="zahl"' : ''}>${f(s)}</td>`).join('')}</tr>`).join('') + '</tbody>';
}

// ---------- Bedienung ----------
function alles() { verlauf(); vergleich(); gesamt(); tabelle(); }

function toast(text) {
  const t = document.getElementById('toast'); t.textContent = text; t.hidden = false;
  clearTimeout(toast.uhr); toast.uhr = setTimeout(() => (t.hidden = true), 3500);
}

document.querySelectorAll('.reiter button').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.reiter button').forEach(x => x.setAttribute('aria-selected', x === b));
  document.querySelectorAll('.ansicht').forEach(a => (a.hidden = a.id !== b.dataset.ansicht));
  alles(); // Diagramme passend zur sichtbaren Breite zeichnen
}));
let breiteVorher = innerWidth;
addEventListener('resize', () => { if (Math.abs(innerWidth - breiteVorher) > 40) { breiteVorher = innerWidth; alles(); } });
document.getElementById('merkmal').addEventListener('change', vergleich);
document.getElementById('zeitraum').addEventListener('change', alles);
document.getElementById('entfernung').addEventListener('change', () => toast('Im Entwurf haben alle Beispielserien 25 m.'));

function geladen(e) {
  const bilder = [...e.target.files].filter(f => /^image\//.test(f.type) || /\.(png|jpe?g|webp|heic)$/i.test(f.name));
  document.getElementById('status').textContent =
    `${bilder.length} Bild${bilder.length === 1 ? '' : 'er'} gefunden – Einlesen kommt später, gezeigt werden weiter Beispieldaten`;
  e.target.value = '';
}
document.getElementById('ordner').addEventListener('change', geladen);
document.getElementById('bilder').addEventListener('change', geladen);

document.getElementById('alsBild').addEventListener('click', () => toast('„Als Bild speichern“ kommt später.'));
document.getElementById('drucken').addEventListener('click', () => window.print());
document.getElementById('csv').addEventListener('click', () => {
  const zeilen = [SPALTEN.map(s => s[0]), ...auswahl().map(s => SPALTEN.map(([, f]) => f(s)))];
  const text = '\ufeff' + zeilen.map(z => z.map(w => `"${String(w).replace(/"/g, '""')}"`).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  a.download = 'groupietour-beispiel.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});

alles();
