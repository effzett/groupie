/** GroupieTour – Bedienung: Einlesen, Filtern, Ansichten, Sichern. Speichert nichts im Browser. */
import './style.css';
import { beispielSerien } from './beispiel';
import { csv, gesamtbild, kennzahlen, lageKennzahlen, lageVerlauf, serieInfo, tabelle, verlauf, vergleich, vergleichLage, type Merkmal } from './ansichten';
import { TOUR_VERSION } from './version';
import { bildAusgeben, bildErzeugen, kachelnLesen } from './bild';
import { dateiLesen, istBild, type Befund } from './lesen';
import { filtern, haeufigsteEntfernung, schluessel, type Filter, type Serie } from './serien';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

let serien: Serie[] = [];
let befunde: Befund[] = [];
let beispiel = false;
let ansicht = 'verlauf';
let liest = false;
/** Filter „ab Visierverstellung“: Zeitpunkt der Serie mit der Visier-Notiz */
let abVisier: Serie | null = null;

// ---------- Einlesen ----------
async function einlesen(dateien: File[]) {
  if (liest) return;
  const bilder = dateien.filter(istBild);
  const uebersprungen = dateien.length - bilder.length;
  if (!bilder.length) {
    meldung(!dateien.length ? 'Keine Dateien erhalten.'
      : `${dateien.length} Datei${dateien.length === 1 ? '' : 'en'} erhalten, aber keine Bilder` + (dateien.some((f) => /\.zip$/i.test(f.name)) ? ' (Safari hat den Ordner als ZIP geschickt – bitte „Ordner laden“ benutzen).' : '.'));
    return;
  }
  if (beispiel) { serien = []; befunde = []; beispiel = false; }
  liest = true; knoepfeSperren(true);
  const bekannt = new Set(serien.map(schluessel));
  const fortschritt = $('fortschritt');
  fortschritt.hidden = false;
  fortschritt.textContent = `${bilder.length} Bilder erhalten – lese …`;
  let neu = 0;
  try {
    for (let i = 0; i < bilder.length; i++) {
      fortschritt.textContent = `Lese Bild ${i + 1} von ${bilder.length} …`;
      const b = await dateiLesen(bilder[i]);
      if (b.serie) {
        const k = schluessel(b.serie);
        if (bekannt.has(k)) {
          const erst = serien.find((s) => schluessel(s) === k);
          befunde.push({ datei: b.datei, status: 'doppelt', text: `gleiche Serie wie ${erst?.datei ?? 'eine andere Datei'}` });
          continue;
        }
        bekannt.add(k); b.serie.nr = serien.length; serien.push(b.serie); neu++;
      }
      befunde.push(b);
    }
  } catch (e) {
    meldung('Fehler beim Einlesen: ' + (e instanceof Error ? e.message : String(e)));
  } finally {
    fortschritt.hidden = true;
    liest = false; knoepfeSperren(false);
  }
  filterVorschlagen();
  alles();
  meldung(`${neu} Serie${neu === 1 ? '' : 'n'} eingelesen.` + (uebersprungen ? ` ${uebersprungen} andere Dateien übersprungen.` : ''));
}

function leeren() {
  serien = []; befunde = []; beispiel = false; abVisier = null;
  filterVorschlagen(); alles();
}

function beispielZeigen() {
  serien = beispielSerien().map((s, i) => ({ ...s, nr: i })); befunde = []; beispiel = true;
  filterVorschlagen(); alles();
}

function knoepfeSperren(an: boolean) {
  document.querySelectorAll<HTMLButtonElement | HTMLInputElement>('.leiste button, .leiste input').forEach((k) => (k.disabled = an));
  document.querySelectorAll('.leiste label.knopf').forEach((l) => l.classList.toggle('gesperrt', an));
}

// ---------- Filter ----------
function filterLesen(): Filter {
  const e = $<HTMLSelectElement>('entfernung').value;
  const von = $<HTMLInputElement>('von').value, bis = $<HTMLInputElement>('bis').value;
  return {
    abZeit: abVisier?.zeit,
    von: von ? new Date(von + 'T00:00') : undefined,
    bis: bis ? new Date(bis + 'T00:00') : undefined,
    entfernung: e === 'alle' ? 'alle' : Number(e),
    ohneEntfernungMit: $<HTMLInputElement>('ohneEntfernung').checked,
    scheibe: $<HTMLSelectElement>('scheibe').value,
    minTreffer: Number($<HTMLSelectElement>('minTreffer').value),
  };
}

/** Auswahllisten aus den Daten füllen; Entfernung vorbelegen mit der häufigsten. */
function filterVorschlagen() {
  const entf = [...new Set(serien.map((s) => s.entfernungM).filter((e): e is number => e !== undefined))].sort((a, b) => a - b);
  const ohne = serien.filter((s) => s.entfernungM === undefined).length;
  const anz = (e: number) => serien.filter((s) => s.entfernungM === e).length;
  const sel = $<HTMLSelectElement>('entfernung');
  const vorher = sel.value;
  sel.innerHTML = `<option value="alle">alle</option>` + entf.map((e) => `<option value="${e}">${e} m (${anz(e)})</option>`).join('');
  const h = haeufigsteEntfernung(serien);
  sel.value = entf.includes(Number(vorher)) ? vorher : h !== null ? String(h) : 'alle';
  $('ohneEntfernungBox').hidden = ohne === 0 || sel.value === 'alle';
  $('ohneEntfernungZahl').textContent = String(ohne);

  const ids = [...new Set(serien.map((s) => s.scheibe))].sort();
  const sch = $<HTMLSelectElement>('scheibe'), sv = sch.value;
  sch.innerHTML = `<option value="alle">alle</option>` + ids.map((id) => `<option value="${id}">${id.toUpperCase()}</option>`).join('');
  sch.value = ids.includes(sv) ? sv : 'alle';
  $('scheibeBox').hidden = ids.length < 2;
}

// ---------- Anzeige ----------
function alles() {
  const leer = !serien.length;
  $('leer').hidden = !leer;
  $('inhalt').hidden = leer;
  $('filter').hidden = leer;
  $('beispielHinweis').hidden = !beispiel;
  $('leeren').hidden = leer;
  $('neu').hidden = leer || /iP(hone|ad|od)/.test(navigator.userAgent);
  bericht();
  if (leer) { $('status').textContent = 'Noch keine Ergebnisbilder geladen.'; return; }
  const f = filterLesen();
  $('ohneEntfernungBox').hidden = !serien.some((s) => s.entfernungM === undefined) || f.entfernung === 'alle';
  const d = filtern(serien, f);
  $('status').textContent = beispiel ? 'Beispieldaten: 20 erfundene Serien' : `${serien.length} Serie${serien.length === 1 ? '' : 'n'} geladen`;
  $('anzahlGezeigt').textContent = d.length === serien.length ? `alle ${d.length} Serien` : `${d.length} von ${serien.length} Serien`;
  if (f.von && f.bis && f.von > f.bis) $('anzahlGezeigt').textContent = '„von“ liegt nach „bis“ – keine Serien';
  $('visierChip').hidden = !abVisier;
  if (abVisier) $('visierText').textContent = `ab Visierverstellung ${abVisier.zeit.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })}, ${abVisier.zeit.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} („${abVisier.angaben?.notiz ?? ''}“)`;
  $('mischHinweis').hidden = !(f.entfernung === 'alle' && new Set(d.map((s) => s.entfernungM ?? -1)).size > 1);
  zeichnen(d);
}

function zeichnen(d: Serie[]) {
  if (ansicht === 'verlauf') verlaufZeichnen(d);
  if (ansicht === 'vergleich') vergleichZeichnen(d);
  if (ansicht === 'gesamt') gesamtbild($('gesamtDiagramm'), $('gesamtWerte'), d);
  if (ansicht === 'serien') tabelle($('tabelle'), d);
}

function vergleichZeichnen(d: Serie[]) {
  const m = $<HTMLSelectElement>('merkmal').value as Merkmal, lage = $<HTMLSelectElement>('vergleichGroesse').value === 'lage';
  $('vergleichLegende').hidden = !lage; $('vergleichHinweis').hidden = lage;
  if (lage) vergleichLage($('vergleichDiagramm'), d, m); else vergleich($('vergleichDiagramm'), d, m);
}

function verlaufZeichnen(d: Serie[]) {
  const lage = $<HTMLSelectElement>('groesse').value === 'lage', gleich = $<HTMLSelectElement>('achse').value === 'serie';
  $('verlaufTitel').textContent = lage ? 'Deine Lage über die Zeit' : 'Dein Fleck über die Zeit';
  $('legendeFleck').hidden = lage; $('legendeLage').hidden = !lage;
  if (lage) { lageVerlauf($('verlaufDiagramm'), d, gleich); lageKennzahlen($('kennzahlen'), d); }
  else { verlauf($('verlaufDiagramm'), d, gleich); kennzahlen($('kennzahlen'), d); }
}

const STATUSTEXT: Record<Befund['status'], string> = { png: 'gelesen', qr: 'gelesen', doppelt: 'doppelt', keine: 'keine Daten', fehler: 'Fehler' };
function bericht() {
  const box = $<HTMLDetailsElement>('bericht');
  box.hidden = !befunde.length;
  if (!befunde.length) return;
  const z = (s: Befund['status']) => befunde.filter((b) => b.status === s).length;
  const teile = [`${z('qr') + z('png')} gelesen (${z('qr')} per QR-Code, ${z('png')} aus PNG-Daten)`];
  if (z('doppelt')) teile.push(`${z('doppelt')} doppelt`);
  if (z('keine')) teile.push(`${z('keine')} ohne Groupie-Daten`);
  if (z('fehler')) teile.push(`${z('fehler')} nicht lesbar`);
  $('berichtKurz').textContent = 'Einlesebericht: ' + teile.join(' · ');
  const rang = { fehler: 0, keine: 1, doppelt: 2, qr: 3, png: 3 };
  const zeilen = [...befunde].sort((a, b) => rang[a.status] - rang[b.status] || a.datei.localeCompare(b.datei));
  $('berichtTabelle').innerHTML = '<tbody>' + zeilen.map((b) =>
    `<tr class="${b.status}"><td>${esc(b.datei)}</td><td>${STATUSTEXT[b.status]}</td><td>${esc(b.text)}</td></tr>`).join('') + '</tbody>';
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function meldung(text: string) {
  const t = $('toast'); t.textContent = text; t.hidden = false;
  clearTimeout((meldung as unknown as { uhr: number }).uhr);
  (meldung as unknown as { uhr: number }).uhr = window.setTimeout(() => (t.hidden = true), 4000);
}

// Unerwartete Fehler sichtbar machen statt stumm hängen zu bleiben
addEventListener('error', (e) => meldung('Fehler: ' + (e.message || 'unbekannt')));
addEventListener('unhandledrejection', (e) => meldung('Fehler: ' + ((e.reason as Error)?.message ?? String(e.reason))));

// ---------- Ereignisse ----------
function dateiwahl(id: string) {
  const inp = $<HTMLInputElement>(id);
  inp.addEventListener('change', () => { const f = [...(inp.files ?? [])]; inp.value = ''; einlesen(f); });
}
dateiwahl('ordner');
dateiwahl('bilder');
$('neu').addEventListener('click', () => { leeren(); $<HTMLInputElement>('ordner').click(); });
$('leeren').addEventListener('click', () => { leeren(); meldung('Alles geleert.'); });
$('beispiel').addEventListener('click', beispielZeigen);
$('beispielWeg').addEventListener('click', (e) => { e.preventDefault(); leeren(); });

/** Zweistellig eingetippte Jahre (Safari übernimmt „26“ als Jahr 0026) zu 20xx ergänzen. */
function jahrErgaenzen(inp: HTMLInputElement) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(inp.value);
  if (m && Number(m[1]) < 100) inp.value = `${2000 + Number(m[1])}-${m[2]}-${m[3]}`;
}
for (const id of ['von', 'bis']) $(id).addEventListener('change', () => jahrErgaenzen($<HTMLInputElement>(id)));
for (const id of ['entfernung', 'von', 'bis', 'scheibe', 'minTreffer', 'ohneEntfernung']) $(id).addEventListener('change', alles);
$('filterZurueck').addEventListener('click', () => {
  abVisier = null;
  $<HTMLInputElement>('von').value = ''; $<HTMLInputElement>('bis').value = '';
  $<HTMLSelectElement>('minTreffer').value = '2'; $<HTMLSelectElement>('scheibe').value = 'alle';
  $<HTMLInputElement>('ohneEntfernung').checked = true;
  filterVorschlagen(); alles();
});
$('merkmal').addEventListener('change', alles);
$('vergleichGroesse').addEventListener('change', alles);
$('achse').addEventListener('change', alles);
$('groesse').addEventListener('change', alles);

document.querySelectorAll<HTMLButtonElement>('.reiter button').forEach((b) => b.addEventListener('click', () => {
  ansicht = b.dataset.ansicht!;
  document.querySelectorAll('.reiter button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
  document.querySelectorAll<HTMLElement>('.ansicht').forEach((a) => (a.hidden = a.id !== ansicht));
  alles();
}));
let breiteVorher = innerWidth;
addEventListener('resize', () => { if (Math.abs(innerWidth - breiteVorher) > 40) { breiteVorher = innerWidth; alles(); } });

// Ziehen & Ablegen auf die Seite (Computer)
addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('ziehen'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('ziehen'); });
addEventListener('drop', async (e) => {
  e.preventDefault(); document.body.classList.remove('ziehen');
  const dateien: File[] = [];
  const items = [...(e.dataTransfer?.items ?? [])];
  const eintraege = items.map((i) => i.webkitGetAsEntry?.()).filter((x): x is FileSystemEntry => !!x);
  if (eintraege.length) { for (const en of eintraege) await sammeln(en, dateien); }
  else dateien.push(...(e.dataTransfer?.files ?? []));
  einlesen(dateien);
});
async function sammeln(en: FileSystemEntry, ziel: File[], pfad = ''): Promise<void> {
  if (en.isFile) {
    const f = await new Promise<File>((ok, fehler) => (en as FileSystemFileEntry).file(ok, fehler));
    Object.defineProperty(f, 'webkitRelativePath', { value: pfad + f.name });
    ziel.push(f);
  } else if (en.isDirectory) {
    const leser = (en as FileSystemDirectoryEntry).createReader();
    for (;;) {
      const teil = await new Promise<FileSystemEntry[]>((ok, fehler) => leser.readEntries(ok, fehler));
      if (!teil.length) break;
      for (const k of teil) await sammeln(k, ziel, pfad + en.name + '/');
    }
  }
}

$('drucken').addEventListener('click', () => {
  // alle Ansichten zeichnen, damit der Ausdruck vollständig ist
  const d = filtern(serien, filterLesen());
  verlaufZeichnen(d);
  vergleichZeichnen(d);
  gesamtbild($('gesamtDiagramm'), $('gesamtWerte'), d); tabelle($('tabelle'), d);
  window.print();
});
$('csv').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv(filtern(serien, filterLesen()))], { type: 'text/csv' }));
  a.download = beispiel ? 'groupietour-beispiel.csv' : 'groupietour-serien.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});
$('alsBild').addEventListener('click', async () => {
  if (ansicht === 'serien') { meldung('Die Tabelle bitte als CSV oder über Drucken / PDF sichern.'); return; }
  const d = filtern(serien, filterLesen()).sort((a, b) => +a.zeit - +b.zeit);
  if (!d.length) { meldung('Keine Serien zum Speichern.'); return; }
  const tag = (z: Date) => z.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const f = filterLesen();
  const ent = f.entfernung === 'alle' ? 'alle Entfernungen' : `${f.entfernung} m${f.ohneEntfernungMit && serien.some((s) => s.entfernungM === undefined) ? ' (und ohne Angabe)' : ''}`;
  const zeilen = [`${d.length} Serien · ${tag(d[0].zeit)} – ${tag(d[d.length - 1].zeit)} · ${ent}`];
  if (abVisier) zeilen.push($('visierText').textContent ?? '');
  if (beispiel) zeilen.push('Beispieldaten (erfunden)');
  const titel = ansicht === 'verlauf' ? $('verlaufTitel').textContent ?? ''
    : ansicht === 'vergleich' ? `${$<HTMLSelectElement>('vergleichGroesse').value === 'lage' ? 'Lage' : 'Fleck'} nach ${$<HTMLSelectElement>('merkmal').selectedOptions[0].text}` : 'Alle Treffer auf einer Scheibe';
  const svg = document.querySelector<SVGSVGElement>(`#${ansicht} .diagramm svg`);
  const kacheln = kachelnLesen(ansicht === 'verlauf' ? $('kennzahlen') : ansicht === 'gesamt' ? $('gesamtWerte') : null);
  const heute = new Date();
  const knopf = $<HTMLButtonElement>('alsBild'); knopf.disabled = true;
  try {
    const blob = await bildErzeugen({ titel, zeilen, svg, kacheln, fuss: `GroupieTour ${TOUR_VERSION} · erstellt am ${tag(heute)}`, dateiname: '' });
    const p2 = (v: number) => String(v).padStart(2, '0');
    const name = `groupietour-${ansicht}-${heute.getFullYear()}-${p2(heute.getMonth() + 1)}-${p2(heute.getDate())}.png`;
    const r = await bildAusgeben(blob, name);
    if (r === 'gespeichert') meldung(`Bild gespeichert: ${name}`);
  } catch (e) {
    meldung('Bild konnte nicht erstellt werden: ' + (e instanceof Error ? e.message : String(e)));
  } finally { knopf.disabled = false; }
});

// Ordnerauswahl gibt es auf iPhone/iPad nicht – dort nur Bilder wählen
if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
  $('ordnerKnopf').hidden = true; $('neu').hidden = true;
}
// ---------- Bild einer Serie ansehen ----------
let gezeigt: Serie[] = [];   // Reihenfolge zum Blättern: gefilterte Serien nach Zeit
let bildIndex = -1;
let bildUrl: string | null = null;
function bildZeigen(nr: number) {
  gezeigt = filtern(serien, filterLesen()).sort((a, b) => +a.zeit - +b.zeit);
  bildIndex = gezeigt.findIndex((s) => s.nr === nr);
  if (bildIndex < 0) return;
  bildAktualisieren();
  const dlg = $<HTMLDialogElement>('bildDialog');
  if (!dlg.open) dlg.showModal();
  zoomAusgleichen();
}
/**
 * Hat man auf dem Handy mit zwei Fingern hineingezoomt, um einen Punkt zu treffen, soll das Bildfenster trotzdem
 * in normaler Größe genau im sichtbaren Ausschnitt erscheinen. Der Zoom selbst bleibt – nach dem Schließen ist man
 * wieder an derselben Stelle.
 */
function zoomAusgleichen() {
  const dlg = $<HTMLDialogElement>('bildDialog'), vv = window.visualViewport;
  if (!dlg.open) return;
  const s = vv?.scale ?? 1;
  if (!vv || Math.abs(s - 1) < 0.01) { dlg.style.cssText = ''; return; }
  const b = document.documentElement.clientWidth, h = document.documentElement.clientHeight;
  dlg.style.cssText = `left:${vv.offsetLeft}px;top:${vv.offsetTop}px;width:${vv.width * s}px;height:${vv.height * s}px;transform:scale(${1 / s})`;
  void b; void h;
}
window.visualViewport?.addEventListener('resize', zoomAusgleichen);
window.visualViewport?.addEventListener('scroll', zoomAusgleichen);
function bildAktualisieren() {
  const s = gezeigt[bildIndex];
  if (bildUrl) URL.revokeObjectURL(bildUrl);
  bildUrl = s.bild ? URL.createObjectURL(s.bild) : null;
  const img = $<HTMLImageElement>('bildAnzeige');
  img.hidden = !bildUrl; if (bildUrl) img.src = bildUrl; else img.removeAttribute('src');
  $('bildFehlt').hidden = !!bildUrl;
  $('bildInfo').innerHTML = serieInfo(s);
  $('bildPos').textContent = `${bildIndex + 1} / ${gezeigt.length}`;
  $<HTMLButtonElement>('bildZurueck').disabled = bildIndex === 0;
  $<HTMLButtonElement>('bildWeiter').disabled = bildIndex === gezeigt.length - 1;
}
function blaettern(r: number) {
  const n = bildIndex + r;
  if (n >= 0 && n < gezeigt.length) { bildIndex = n; bildAktualisieren(); }
}
document.addEventListener('click', (e) => {
  const v = (e.target as Element).closest?.('[data-visier]');
  if (v) {
    const s = serien.find((x) => x.nr === Number(v.getAttribute('data-visier'))) ?? null;
    abVisier = abVisier && s && abVisier.nr === s.nr ? null : s;   // zweites Antippen hebt den Filter auf
    alles(); return;
  }
  const z = (e.target as Element).closest?.('[data-nr]');
  if (z && !(e.target as Element).closest('dialog')) bildZeigen(Number(z.getAttribute('data-nr')));
});
$('visierWeg').addEventListener('click', () => { abVisier = null; alles(); });
$('bildZu').addEventListener('click', () => $<HTMLDialogElement>('bildDialog').close());
$('bildZurueck').addEventListener('click', () => blaettern(-1));
$('bildWeiter').addEventListener('click', () => blaettern(1));
$('bildDialog').addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') blaettern(-1); if (e.key === 'ArrowRight') blaettern(1); });
$('bildDialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) $<HTMLDialogElement>('bildDialog').close(); });
$('bildDialog').addEventListener('close', () => { $('bildDialog').style.cssText = ''; if (bildUrl) { URL.revokeObjectURL(bildUrl); bildUrl = null; } });

// Stufe aus dem Bau: production = Produktion (groupie/tour/), test/test2 = Testordner
const TESTSTUFE = import.meta.env.MODE !== 'production';
if (TESTSTUFE) {
  $('version').textContent = `${import.meta.env.MODE === 'test2' ? 'Entwicklerversion' : 'Testversion'} ${TOUR_VERSION}`;
  $('version').hidden = false;
  $('beispiel').hidden = false; // Beispieldaten nur in den Testordnern
}
$<HTMLAnchorElement>('zuGroupie').href = import.meta.env.VITE_GROUPIE_URL || '../groupie/';
$('fussVersion').textContent = `GroupieTour ${TOUR_VERSION}`;
alles();
