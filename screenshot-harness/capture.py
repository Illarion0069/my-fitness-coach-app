"""Capture clean App Store screenshots from the local stand (6.7" iPhone, 1290x2796) plus crop data for compose.py.
Start the stand first:  bunx vite --config screenshot-harness/vite.config.ts
Then:                    python3 screenshot-harness/capture.py en   (and ru)
Every request outside http://127.0.0.1:8090 is aborted; any such attempt fails the run.
An isolation self-test runs first; if it fails, nothing is captured."""
import asyncio, sys, os, json, shutil, re
from urllib.parse import urlsplit
from playwright.async_api import async_playwright, expect

LANG = sys.argv[1] if len(sys.argv) > 1 else 'en'
EN = LANG == 'en'
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out', LANG, 'clean')
BASE = 'http://127.0.0.1:8090/?lang=' + LANG
W, H, DPR = 430, 932, 3

def allowed(url: str) -> bool:
    p = urlsplit(url)
    if p.scheme in ('data', 'blob'):
        return True
    return p.scheme == 'http' and p.hostname == '127.0.0.1' and p.port == 8090

SELF_TEST = """async () => {
  const fails = [];
  const rejects = async (name, fn) => { try { await fn(); fails.push(name); } catch (e) {} };
  await rejects('fetch external', () => fetch('https://example.com/'));
  await rejects('fetch lookalike host', () => fetch('http://127.0.0.1.example.com:8090/'));
  await rejects('fetch other port', () => fetch('http://127.0.0.1:8091/'));
  await rejects('fetch google fonts', () => fetch('https://fonts.googleapis.com/css2?family=Inter'));
  await rejects('websocket', async () => new WebSocket('ws://127.0.0.1:8090/'));
  await rejects('xhr', async () => { const x = new XMLHttpRequest(); x.open('GET', 'https://example.com/'); });
  await rejects('service worker', () => navigator.serviceWorker.register('/sw.js'));
  if (navigator.sendBeacon('https://example.com/', 'x') !== false) fails.push('sendBeacon');
  const { supabase } = await import('/fakeSupabase.ts');
  for (const [name, p] of [
    ['insert', supabase.from('profiles').insert({})], ['update', supabase.from('profiles').update({}).eq('id', 'x')],
    ['upsert', supabase.from('nutrition_logs').upsert({})], ['delete', supabase.from('scheduled_sessions').delete().eq('id', 'x')],
    ['rpc', supabase.rpc('anything')], ['function', supabase.functions.invoke('analyze-nutrition')],
    ['function book', supabase.functions.invoke('book-session')], ['upload', supabase.storage.from('avatars').upload('x', new Blob())],
  ]) { const r = await p; if (!r || !r.error) fails.push('write allowed: ' + name); }
  const real = document.querySelectorAll('script[src*="supabase.co"]').length;
  if (real) fails.push('real backend script');
  return fails;
}"""

SETTLE = """() => document.fonts.status === 'loaded'
  && document.getAnimations().every(a => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity)
  && [...document.querySelectorAll('.recharts-line-curve')].every(p => { const d = p.getAttribute('stroke-dasharray'); return !d || / 0px$/.test(d); })"""

async def main():
    if os.path.isdir(OUT): shutil.rmtree(OUT)
    os.makedirs(OUT)
    crops = {}
    async with async_playwright() as p:
        b = await p.chromium.launch()
        blocked = []
        async def ctx_for(width):
            ctx = await b.new_context(viewport={'width': width, 'height': H}, device_scale_factor=DPR,
                                      timezone_id='Asia/Nicosia', locale='en-GB' if EN else 'ru-RU', service_workers='block')
            async def guard(route):
                if allowed(route.request.url): await route.continue_()
                else: blocked.append(route.request.url); await route.abort()
            await ctx.route('**/*', guard)
            ctx.on('websocket', lambda ws: blocked.append('websocket ' + ws.url))
            return ctx
        ctx = await ctx_for(W)

        async def fresh(c=None):
            pg = await (c or ctx).new_page()
            await pg.goto(BASE)
            await expect(pg.get_by_role('heading', level=2).first).to_be_visible(timeout=20000)
            return pg
        async def settle(pg):
            await pg.wait_for_function(SETTLE, timeout=15000)
        async def box(loc):
            bb = await loc.bounding_box()
            return {k: round(v) for k, v in bb.items()}

        pg = await fresh()
        fails = await pg.evaluate(SELF_TEST)
        if fails or blocked:
            raise SystemExit(f'Isolation self-test failed, nothing captured: {fails} {blocked}')
        print('Isolation self-test passed')

        # Dashboard
        await settle(pg)
        await pg.screenshot(path=f'{OUT}/dashboard.png')
        await pg.screenshot(path=f'{OUT}/dashboard-full.png', full_page=True)
        pkg = await box(pg.get_by_role('button', name=re.compile(r'^12 (sessions|занятий) \d+ .{1,3}12')))
        crops['dashboard_top'] = {'top': 0, 'bottom': pkg['y'] + pkg['height'] + 14}
        nxt = await box(pg.get_by_text('Next scheduled' if EN else 'Ближайшие', exact=True))
        addm = await box(pg.get_by_role('button', name='Add measurement' if EN else 'Добавить замер').first)
        crops['dashboard_rest'] = {'top': nxt['y'] - 14, 'bottom': addm['y'] + addm['height'] + 16, 'full': True}

        # Booking
        await pg.get_by_role('button', name='Book a Session' if EN else 'Забронировать занятие').first.click()
        title = pg.get_by_text('Book Session' if EN else 'Запись на тренировку', exact=True)
        await expect(title).to_be_visible()
        await settle(pg)
        sheet = await title.evaluate("""e => { let n = e; while (n && n.getBoundingClientRect().height < 400) n = n.parentElement;
          const r = n.getBoundingClientRect();
          const inner = [...n.querySelectorAll('button, p, span')].filter(x => x.offsetParent && x.getBoundingClientRect().height > 0).map(x => x.getBoundingClientRect().bottom);
          return { top: r.top, contentBottom: Math.max(...inner) }; }""")
        crops['schedule'] = {'top': round(sheet['top']) + 14, 'bottom': min(H, round(sheet['contentBottom']) + 40)}
        await pg.screenshot(path=f'{OUT}/schedule.png')
        await pg.close()

        # Nutrition diary
        pg = await fresh()
        await pg.get_by_role('button', name='Add meal' if EN else 'Добавить приём пищи').first.click(position={'x': 12, 'y': 12})
        await expect(pg.get_by_role('button', name='Day score' if EN else 'Оценка дня')).to_be_visible()
        await settle(pg)
        # Show today at the end of the day strip, as a user would after scrolling it.
        await pg.evaluate("""() => { for (const d of document.querySelectorAll('.overflow-x-auto')) d.scrollLeft = d.scrollWidth; }""")
        await settle(pg)
        lunch = await box(pg.get_by_role('button', name='Lunch' if EN else 'Обед').first)
        fab_top = await pg.evaluate("""() => Math.min(9999, ...[...document.querySelectorAll('button')].map(b => b.getBoundingClientRect())
          .filter(r => r.width > 0 && r.width < 90 && r.left > 300 && r.top > 600).map(r => r.top))""")
        crops['nutrition'] = {'top': 0, 'bottom': round(min(lunch['y'] + lunch['height'] + 14, fab_top - 12))}
        await pg.screenshot(path=f'{OUT}/nutrition.png')
        await pg.close()

        # Body measurements
        pg = await fresh()
        await pg.get_by_role('button', name='Add measurement' if EN else 'Добавить замер').first.click()
        chart = pg.locator('.recharts-wrapper').first
        await expect(chart).to_be_visible()
        await settle(pg)
        cb = await box(chart)
        crops['measurements'] = {'top': 0, 'bottom': min(H, cb['y'] + cb['height'] + 16)}
        await pg.screenshot(path=f'{OUT}/measurements.png')
        await pg.close()

        # Achievements at the standard width (clean shot)
        pg = await fresh()
        await pg.get_by_role('button', name='silver tier').click()
        heading = pg.get_by_role('heading', name='Achievements' if EN else 'Достижения', level=2)
        await expect(heading).to_be_visible()
        await settle(pg)
        await pg.screenshot(path=f'{OUT}/achievements.png')
        # Find a width where the badge row ends exactly between two badges, so no badge is cut in the layout.
        rights = await pg.evaluate("""() => {
          const row = [...document.querySelectorAll('div.overflow-x-auto')].find(d => d.querySelectorAll('button').length >= 9);
          const r = row.getBoundingClientRect();
          return { padRight: window.innerWidth - r.right, cards: [...row.querySelectorAll('button')].map(b => b.getBoundingClientRect().right) };
        }""")
        await pg.close()
        best = min((int(c + rights['padRight'] + 3) for c in rights['cards']), key=lambda w: (w < 400, abs(w - 470)))
        actx = await ctx_for(best)
        pg = await fresh(actx)
        await pg.get_by_role('button', name='silver tier').click()
        await expect(pg.get_by_role('heading', name='Achievements' if EN else 'Достижения', level=2)).to_be_visible()
        await settle(pg)
        card = pg.get_by_text('Free Session Streak' if EN else 'Стрик бесплатной тренировки').first
        cbot = await card.evaluate("e => { let n = e; while (n && n.getBoundingClientRect().height < 60) n = n.parentElement; return n.getBoundingClientRect().bottom; }")
        crops['achievements'] = {'top': 0, 'bottom': round(cbot) + 16, 'width': best}
        await pg.screenshot(path=f'{OUT}/achievements-layout.png')
        await actx.close()

        await b.close()
        if blocked:
            raise SystemExit('Blocked outside requests (run rejected): ' + ', '.join(sorted(set(blocked))))
        json.dump(crops, open(f'{OUT}/crops.json', 'w'), indent=1)
        print('Saved clean screenshots and crops to', OUT, crops)

asyncio.run(main())
