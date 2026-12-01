"""Lay out the five App Store images (1290x2796) from the clean captures: black background,
milky-white + orange (#F97316) headline, large real interface fragments. Run after capture.py.
    python3 screenshot-harness/compose.py en   (and ru)"""
import sys, os, json
from PIL import Image, ImageDraw, ImageFont

LANG = sys.argv[1] if len(sys.argv) > 1 else 'en'
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'out', LANG, 'clean')
OUT = os.path.join(HERE, 'out', LANG, 'final')
os.makedirs(OUT, exist_ok=True)
CW, CH, DPR = 1290, 2796, 3
BG, WHITE, ORANGE = (0, 0, 0), (245, 240, 230), (249, 115, 22)
MARGIN_X, PANEL_W, GAP, RADIUS = 80, 1130, 56, 54
# Bebas Neue has no Cyrillic; Russian headlines use Oswald SemiBold, the same fallback the app uses for Russian headings.
FONT = os.path.join(HERE, 'fonts', 'BebasNeue.ttf' if LANG == 'en' else 'Oswald.ttf')
def load_font(size):
    f = ImageFont.truetype(FONT, size)
    if LANG != 'en': f.set_variation_by_name('SemiBold')
    return f
crops = json.load(open(os.path.join(SRC, 'crops.json')))

TITLES = {
 'en': ['Your training.|Your schedule.', 'Fuel your|performance.', 'See your|progress.', 'Stay|consistent.', 'Your fitness.|In one place.'],
 'ru': ['Твои тренировки.|Твоё расписание.', 'Питайся|для результата.', 'Следи|за прогрессом.', 'Сохраняй|регулярность.', 'Твой фитнес.|В одном месте.'],
}[LANG]
# Each image: list of (clean file, crop key)
SHOTS = [
 ('1-schedule', [('schedule.png', 'schedule')]),
 ('2-nutrition', [('nutrition.png', 'nutrition')]),
 ('3-progress', [('measurements.png', 'measurements')]),
 ('4-consistency', [('achievements-layout.png', 'achievements'), ('dashboard.png', 'dashboard_top')]),
 ('5-overview', [('dashboard-full.png', 'dashboard_rest')]),
]

def fragment(fname, key):
    im = Image.open(os.path.join(SRC, fname)).convert('RGB')
    c = crops[key]
    return im.crop((0, c['top'] * DPR, im.width, min(im.height, c['bottom'] * DPR)))

def rounded(im, r):
    m = Image.new('L', im.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, im.width - 1, im.height - 1), r, fill=255)
    return im, m

def headline(draw, text, top):
    # Two lines: first milky white, second orange. Shrink to fit the width.
    lines = text.split('|')
    size = 168
    while True:
        f = load_font(size)
        if max(draw.textlength(l.upper(), font=f) for l in lines) <= CW - 2 * MARGIN_X: break
        size -= 4
    y = top
    for i, l in enumerate(lines):
        draw.text((MARGIN_X, y), l.upper(), font=f, fill=WHITE if i == 0 else ORANGE)
        y += int(size * (0.98 if LANG == 'en' else 1.18))
    return y, size

report = []
for (name, frags), title in zip(SHOTS, TITLES):
    canvas = Image.new('RGB', (CW, CH), BG)
    d = ImageDraw.Draw(canvas)
    parts = [fragment(*f) for f in frags]
    # Measure headline height on a scratch canvas first, then centre headline + panels vertically.
    scratch = ImageDraw.Draw(Image.new('RGB', (10, 10)))
    probe_bottom, size = headline(scratch, title, 0)
    head_h = probe_bottom
    gap_head = 110
    avail = CH - 2 * 150 - head_h - gap_head - GAP * (len(parts) - 1)
    scaled = [p.resize((PANEL_W, round(p.height * PANEL_W / p.width)), Image.LANCZOS) for p in parts]
    total = sum(p.height for p in scaled)
    if total > avail:
        k = avail / total
        scaled = [p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS) for p in scaled]
        total = sum(p.height for p in scaled)
    group_h = head_h + gap_head + total + GAP * (len(scaled) - 1)
    top = max(150, (CH - group_h) // 2)
    y, _ = headline(d, title, top)
    y += gap_head
    for p in scaled:
        x = (CW - p.width) // 2
        im, m = rounded(p, RADIUS)
        canvas.paste(im, (x, y), m)
        y += p.height + GAP
    bottom_free = CH - (y - GAP)
    canvas.save(os.path.join(OUT, f'{name}.png'), optimize=True)
    report.append((name, size, [p.size for p in scaled], top, bottom_free))
for r in report: print(r)
