"""Regenerates every Limassol Fitness logo file from the approved logo 01 path.

Run: python3 scripts/brand/generate.py   (needs rsvg-convert and Pillow)
The path below is the single source of truth; never redraw it by hand.
"""
import io, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PUB = os.path.join(ROOT, 'public')
TILE, CREAM = '#131211', '#F6F3EA'
PATH = 'M66 79H110V198H227V242H66Z M135 79H234V110H169V125H224V156H169V181H135Z'
RADIUS = 56  # subtle rounded tile, 17.5% of 320


def svg(shape='square', scale=1.0, bg=True):
    back = {'square': f'<rect width="320" height="320" fill="{TILE}"/>',
            'rounded': f'<rect width="320" height="320" rx="{RADIUS}" fill="{TILE}"/>',
            'disc': f'<circle cx="160" cy="160" r="160" fill="{TILE}"/>'}[shape] if bg else ''
    t = '' if scale == 1 else f' transform="translate(160 160) scale({scale}) translate(-160 -160)"'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320">'
            f'{back}<path{t} fill="{CREAM}" fill-rule="nonzero" d="{PATH}"/></svg>\n')


def render(src, size):
    out = subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size)], input=src.encode(),
                         capture_output=True, check=True).stdout
    return Image.open(io.BytesIO(out)).convert('RGBA')


def flat(img):  # opaque RGB, for full-bleed icons
    bg = Image.new('RGB', img.size, TILE)
    bg.paste(img, mask=img.split()[3])
    return bg


# Hand-fitted letter rectangles (x0, y0, x1, y1 inclusive) so 1px/2px gaps stay open at small sizes.
FIT = {
    16: dict(r=3, rects=[(3, 4, 4, 11), (3, 10, 10, 11), (6, 4, 7, 8), (6, 4, 11, 5), (6, 7, 10, 7)]),
    32: dict(r=6, rects=[(7, 8, 10, 23), (7, 20, 22, 23), (13, 8, 16, 17), (13, 8, 22, 10), (13, 13, 21, 15)]),
}


def fitted(size):
    spec, ss = FIT[size], 8
    mask = Image.new('L', (size * ss, size * ss), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * ss - 1, size * ss - 1), spec['r'] * ss, fill=255)
    img = Image.new('RGBA', (size, size), TILE)
    d = ImageDraw.Draw(img)
    for rect in spec['rects']:
        d.rectangle(rect, fill=CREAM)
    img.putalpha(mask.resize((size, size), Image.LANCZOS))
    return img


def og(font_bold, font_medium):
    W, H = 1200, 630
    img = Image.new('RGB', (W, H), TILE)
    mark = render(svg(bg=False), 600)          # letters only, on the same black
    img.paste(mark, (60 - 112, 315 - 300), mark)  # letters' left edge on the 72px margin
    d = ImageDraw.Draw(img)
    x = 520
    d.line((x, 170, x, 460), fill=CREAM, width=2)
    name = ImageFont.truetype(font_bold, 92)
    small = ImageFont.truetype(font_medium, 26)
    d.text((x + 56, 196), 'Limassol', font=name, fill=CREAM)
    d.text((x + 56, 296), 'Fitness', font=name, fill=CREAM)
    d.text((x + 58, 424), 'PERSONAL TRAINING  ·  LIMASSOL, CYPRUS', font=small, fill='#A8A49A')
    return img


def main():
    w = lambda name, text: open(os.path.join(PUB, name), 'w').write(text)
    w('lf-mark.svg', svg('square'))
    w('favicon.svg', svg('rounded'))
    w('lf-disc.svg', svg('disc'))

    full = lambda s: flat(render(svg('square'), s))
    full(180).save(os.path.join(PUB, 'apple-touch-icon.png'))
    full(192).save(os.path.join(PUB, 'logo-192.png'))
    full(512).save(os.path.join(PUB, 'logo-512.png'))
    full(1080).save(os.path.join(PUB, 'lf-avatar.png'))
    full(512).save(os.path.join(ROOT, 'src', 'assets', 'trainer-logo.png'))
    for s in (192, 512):  # letters shrunk to sit well inside the maskable safe zone
        flat(render(svg('square', 0.86), s)).save(os.path.join(PUB, f'logo-maskable-{s}.png'))

    i16, i32 = fitted(16), fitted(32)
    i48 = render(svg('rounded'), 48)
    i16.save(os.path.join(PUB, 'favicon-16.png'))
    i32.save(os.path.join(PUB, 'favicon-32.png'))
    render(svg('rounded'), 64).save(os.path.join(PUB, 'favicon.png'))
    i48.save(os.path.join(PUB, 'favicon.ico'), format='ICO', sizes=[(16, 16), (32, 32), (48, 48)],
             append_images=[i16, i32])

    if len(sys.argv) == 3:  # Inter Tight Bold and Medium .ttf (the site's heading face)
        og(sys.argv[1], sys.argv[2]).save(os.path.join(PUB, 'og-image.jpg'), quality=90, optimize=True)


if __name__ == '__main__':
    main()
