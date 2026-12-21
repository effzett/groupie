"""Erzeugt erfundene Groupie-Ergebnisbilder zum Testen von GroupieTour.
Format wie Groupie: QR-Kurzform GR1/GR2 (Fehlerkorrektur Q), PNG mit iTXt-Block „groupie“.
Jedes Bild trägt sichtbar „TESTDATEN“."""
import json, math, os, random, struct, zlib, io
import segno
from PIL import Image, ImageDraw, ImageFont

random.seed(1993)
AUS = os.path.dirname(os.path.abspath(__file__))
F = '/usr/share/fonts/truetype/dejavu/'
def font(n, fett=False): return ImageFont.truetype(F + ('DejaVuSans-Bold.ttf' if fett else 'DejaVuSans.ttf'), n)
ROT, AN, CR, GR = (216, 67, 43), (23, 24, 28), (244, 239, 230), (95, 89, 79)

ANSCHLAEGE = ['aufgelegt', 'beidhaendig', 'einhaendig']
ANSCHLAG_TEXT = {'aufgelegt': 'aufgelegt', 'beidhaendig': 'beidhändig', 'einhaendig': 'einhändig'}
FORMEN = ['gut', 'mittel', 'schlecht']

def qr_text(s, mx=25):
    s = s.upper().replace('Ä', 'AE').replace('Ö', 'OE').replace('Ü', 'UE').replace('ß', 'SS')
    s = ''.join(c for c in s if c in '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*-.:')
    return ' '.join(s.split())[:mx].strip()

def b36(v):
    n = max(0, min(36 ** 3 - 1, round(v * 10) + 3000)); d = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'; s = ''
    while n: s = d[n % 36] + s; n //= 36
    return s.rjust(3, '0')

def kurzform(d):
    z = []
    if d.get('entfernungM'): z.append('E%d' % d['entfernungM'])
    a = d.get('angaben') or {}
    if a.get('waffe'): z.append('W' + qr_text(a['waffe']))
    if a.get('munition'): z.append('M' + qr_text(a['munition']))
    if a.get('anschlag'): z.append('A%d' % (ANSCHLAEGE.index(a['anschlag']) + 1))
    if a.get('tagesform'): z.append('T%d' % (FORMEN.index(a['tagesform']) + 1))
    if a.get('notiz'): z.append('N' + qr_text(a['notiz'], 40))
    t = d['zeit']; zeit = t[2:4] + t[5:7] + t[8:10] + t[11:13] + t[14:16]
    kopf = '%s/%d/%s' % (d['scheibe']['id'].upper(), round(d['kaliberMm'] * 10), zeit)
    tr = ''.join(b36(x) + b36(y) for x, y in d['treffer'])
    return ('GR2/%s/%s/%s' % (kopf, '+'.join(z), tr)) if z else ('GR1/%s/%s' % (kopf, tr))

def fleck(tr):
    n = len(tr)
    if n < 2: return None
    mx = sum(p[0] for p in tr) / n; my = sum(p[1] for p in tr) / n
    q = sum((x - mx) ** 2 + (y - my) ** 2 for x, y in tr)
    s = math.sqrt(q / 2) * math.exp(math.lgamma(n - 1) - math.lgamma(n - 0.5))
    return 2 * s * math.sqrt(2 * math.log(2)), (mx, my)

def png_mit_text(png_bytes, text):
    inhalt = b'groupie' + b'\0\0\0\0\0' + text.encode('utf-8')
    block = struct.pack('>I', len(inhalt)) + b'iTXt' + inhalt + struct.pack('>I', zlib.crc32(b'iTXt' + inhalt) & 0xffffffff)
    return png_bytes[:-12] + block + png_bytes[-12:]

def bild(d, gross_qr):
    n = len(d['treffer'])
    H = 1920 if gross_qr else 1350
    im = Image.new('RGB', (1080, H), CR); g = ImageDraw.Draw(im)
    g.text((50, 40), 'Groupie', font=font(64, True), fill=AN)
    g.text((50, 118), 'Hauptsache, die Gruppe stimmt.', font=font(28), fill=GR)
    g.rectangle((760, 52, 1030, 100), fill=(255, 246, 217), outline=(235, 217, 160), width=2)
    g.text((785, 58), 'TESTDATEN', font=font(30, True), fill=(138, 109, 31))
    # Scheibenausschnitt
    cx, cy, R = 540, 560, 360
    g.rectangle((cx - R - 10, cy - R - 10, cx + R + 10, cy + R + 10), fill=(42, 44, 51))
    k = R / 200  # zeigt ±200 mm
    for r in range(250, 0, -25):
        rr = r * k
        if rr > R + 60: continue
        g.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=(30, 31, 36) if r <= 100 else (236, 232, 224), outline=(140, 136, 128), width=2)
    for x, y in d['treffer']:
        px, py = cx + x * k, cy - y * k
        g.ellipse((px - 9, py - 9, px + 9, py + 9), fill=AN, outline=CR, width=3)
    f = fleck(d['treffer'])
    if f:
        fl, (mx, my) = f; rr = fl / 2 * k; px, py = cx + mx * k, cy - my * k
        g.ellipse((px - rr, py - rr, px + rr, py + rr), outline=ROT, width=6)
    # Werte
    y0 = cy + R + 40
    g.text((50, y0), 'DEIN FLECK', font=font(26, True), fill=GR)
    g.text((50, y0 + 34), ('%d mm' % round(f[0])) if f else '–', font=font(76, True), fill=ROT)
    zeit = d['zeit']; datum = '%s.%s.%s  %s Uhr' % (zeit[8:10], zeit[5:7], zeit[0:4], zeit[11:16])
    g.text((50, y0 + 130), '%d Treffer · %s' % (n, datum), font=font(28), fill=AN)
    zeile = []
    if d.get('entfernungM'): zeile.append('%d m' % d['entfernungM'])
    a = d.get('angaben') or {}
    for key in ('waffe', 'munition'):
        if a.get(key): zeile.append(a[key])
    if a.get('anschlag'): zeile.append(ANSCHLAG_TEXT[a['anschlag']])
    if a.get('tagesform'): zeile.append('Tagesform ' + a['tagesform'])
    if zeile: g.text((50, y0 + 172), ' · '.join(zeile)[:60], font=font(26), fill=GR)
    if a.get('notiz'): g.text((50, y0 + 208), '„%s“' % a['notiz'], font=font(26), fill=GR)
    qr = segno.make(kurzform(d), error='q', micro=False)
    if gross_qr:
        g.line((40, 1360, 1040, 1360), fill=GR, width=2)
        g.text((50, 1372), 'Daten zum Auswerten (QR-Code)', font=font(24), fill=GR)
        buf = io.BytesIO(); qr.save(buf, kind='png', scale=1, border=4); q = Image.open(buf).convert('RGB')
        s = 500 / q.width; q = q.resize((500, 500), Image.NEAREST); im.paste(q, (290, 1405))
    else:
        buf = io.BytesIO(); qr.save(buf, kind='png', scale=1, border=4); q = Image.open(buf).convert('RGB')
        q = q.resize((250, 250), Image.NEAREST); im.paste(q, (780, y0 + 10))
    return im

# ---------- Serien erfinden ----------
WAFFEN = ['Glock 17', 'SIG P226', 'CZ Shadow 2']
MUNITION = {'Geco 124 gr': (0, -6), 'S&B 115 gr': (8, 10), 'Magtech 124 gr': (-5, 2), 'Fiocchi 123 gr': (3, -2)}
NOTIZEN = ['3 Kaffee', 'neue Brille', 'windig', 'nach der Arbeit', 'Abzug geübt', '']
serien = []
tag = __import__('datetime').date(2026, 8, 1)
import datetime
i = 0
visier_gesetzt = False
while len(serien) < 34:
    tag += datetime.timedelta(days=random.choice([4, 5, 7]))
    if tag > datetime.date(2026, 12, 19): break
    for _ in range(random.choice([1, 1, 2])):
        i += 1
        v2 = tag >= datetime.date(2026, 9, 20) and random.random() < 0.85
        stunde = random.choice([17, 18, 19, 10, 11]); minute = random.randint(0, 59)
        zeit = '%sT%02d:%02d:00+%s' % (tag.isoformat(), stunde, minute, '02:00' if tag < datetime.date(2026, 10, 25) else '01:00')
        fortschritt = (tag - datetime.date(2026, 8, 1)).days / 140
        entf = 25
        if v2 and random.random() < 0.2: entf = random.choice([10, 50])
        a = {}
        if v2 and random.random() < 0.8:
            a['waffe'] = random.choices(WAFFEN, [6, 3, 1])[0]
            a['munition'] = random.choices(list(MUNITION), [5, 3, 2, 1])[0]
            a['anschlag'] = random.choices(ANSCHLAEGE, [2, 7, 1])[0]
            a['tagesform'] = random.choices(FORMEN, [4, 4, 2])[0]
            nz = random.choice(NOTIZEN)
            if nz and random.random() < 0.4: a['notiz'] = nz
        s = 46 - 12 * fortschritt
        if a.get('anschlag') == 'aufgelegt': s *= 0.72
        if a.get('anschlag') == 'einhaendig': s *= 1.3
        if a.get('tagesform') == 'schlecht': s *= 1.12
        s *= entf / 25 if entf != 25 else 1
        s *= 1 + 0.13 * random.gauss(0, 1)
        lx, ly = MUNITION.get(a.get('munition'), (2, -4))
        if tag < datetime.date(2026, 11, 10): lx += 8   # Visier zieht nach rechts …
        elif not visier_gesetzt:                         # … erste Serie danach: Visier verstellt
            visier_gesetzt = True; v2 = True; d_extra = True
            a = {'waffe': 'Glock 17', 'munition': 'Geco 124 gr', 'anschlag': 'beidhaendig', 'tagesform': 'gut', 'notiz': 'Visier 2 links'}
            entf = 25; lx, ly = MUNITION['Geco 124 gr']
        n = random.choices([5, 10, 6, 15], [5, 6, 2, 1])[0]
        n = {20: 45, 29: 72, 13: 1}.get(len(serien), n)
        tr = [[round(lx + 4 * random.gauss(0, 1) + s * random.gauss(0, 1), 1), round(ly + 4 * random.gauss(0, 1) + s * random.gauss(0, 1), 1)] for _ in range(n)]
        d = {'format': 'groupie-ergebnis', 'version': 1, 'app': '0.14.0' if v2 else '0.10.2', 'zeit': zeit,
             'scheibe': {'id': 'bds-9', 'name': 'BDS Nr. 9', 'ringRadienMm': [25 * k for k in range(1, 11)]}, 'kaliberMm': 9}
        if v2: d['entfernungM'] = entf
        if a: d['angaben'] = a
        d['treffer'] = tr
        f = fleck(tr)
        d['auswertung'] = {'anzahl': n, 'fleckMm': round(f[0], 1) if f else None, 'ringe': None,
                           'mittelpunktMm': [round(f[1][0], 1), round(f[1][1], 1)] if f else None}
        serien.append(d)
        if len(serien) >= 34: break

os.makedirs(AUS + '/whatsapp', exist_ok=True); os.makedirs(AUS + '/mail', exist_ok=True); os.makedirs(AUS + '/sonstiges', exist_ok=True)
liste = []
for j, d in enumerate(serien):
    gross = len(d['treffer']) > 30
    im = bild(d, gross)
    z = d['zeit']; stamm = z[:10] + '-' + z[11:13] + z[14:16]
    weg = 'mail' if j % 4 == 0 else 'whatsapp'
    if weg == 'mail':  # Original-PNG mit Datenblock
        buf = io.BytesIO(); im.save(buf, 'PNG'); open(f'{AUS}/mail/groupie-{stamm}.png', 'wb').write(png_mit_text(buf.getvalue(), json.dumps(d, ensure_ascii=False)))
        liste.append(f'mail/groupie-{stamm}.png')
    if weg == 'whatsapp' or j % 8 == 0:  # WhatsApp: verkleinert, JPEG, Datenblock weg (j%8==0: dieselbe Serie doppelt)
        w = 900 if gross else 960
        k = im.resize((w, round(im.height * w / 1080)), Image.LANCZOS)
        name = f'whatsapp/IMG-{z[:10].replace("-", "")}-WA{j:04d}.jpg'
        k.save(f'{AUS}/{name}', 'JPEG', quality=random.choice([60, 70, 75]))
        liste.append(name)

# Kein Groupie-Bild bzw. zu klein zum Lesen
foto = Image.new('RGB', (1200, 900), (120, 150, 170)); g = ImageDraw.Draw(foto)
for r in range(0, 900, 6): g.line((0, r, 1200, r), fill=(120 + r // 12, 150 - r // 20, 170 - r // 10))
g.text((60, 60), 'Schiessstand (kein Groupie-Bild)', font=font(44, True), fill=(255, 255, 255))
foto.save(f'{AUS}/sonstiges/schiessstand.jpg', quality=80); liste.append('sonstiges/schiessstand.jpg')
segno.make('https://vfs93.de', error='m').save(f'{AUS}/sonstiges/fremder-qr-code.png', scale=12); liste.append('sonstiges/fremder-qr-code.png')
klein = bild(serien[5], False).resize((260, 325), Image.LANCZOS); klein.save(f'{AUS}/sonstiges/sehr-klein.jpg', quality=50)
liste.append('sonstiges/sehr-klein.jpg')
open(f'{AUS}/sonstiges/notiz.txt', 'w').write('Keine Bilddatei – wird übersprungen.\n')

erwartet = {'serien': len(serien), 'v1': sum(1 for d in serien if 'entfernungM' not in d),
            'gross_qr': sum(1 for d in serien if len(d['treffer']) > 30), 'ein_treffer': sum(1 for d in serien if len(d['treffer']) < 2),
            'doppelt': sum(1 for j in range(len(serien)) if j % 8 == 0), 'dateien': len(liste)}
json.dump({'erwartet': erwartet, 'serien': [{'zeit': d['zeit'], 'n': len(d['treffer']), 'fleck': d['auswertung']['fleckMm'],
           'entfernung': d.get('entfernungM'), 'qr': kurzform(d)} for d in serien]}, open(os.path.join(AUS, 'erwartet.json'), 'w'), indent=1, ensure_ascii=False)
print(erwartet)
