"""Capture the five App Store screenshots from the local harness (6.7" iPhone, 1290x2796).
Start the harness first:  bunx vite --config screenshot-harness/vite.config.ts
Then:                      python3 screenshot-harness/capture.py [en|ru]
Any request that leaves 127.0.0.1 (except web fonts) aborts the run."""
import asyncio, sys, os
from playwright.async_api import async_playwright, expect

LANG = sys.argv[1] if len(sys.argv) > 1 else 'en'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', LANG)
BASE = 'http://127.0.0.1:8090/?lang=' + LANG
ALLOWED = ('http://127.0.0.1:8090', 'data:', 'blob:', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com')

async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 430, 'height': 932}, device_scale_factor=3, timezone_id='Asia/Nicosia', locale='en-GB')
        leaked = []
        async def guard(route):
            if route.request.url.startswith(ALLOWED): await route.continue_()
            else: leaked.append(route.request.url); await route.abort()
        await ctx.route('**/*', guard)

        async def fresh():
            pg = await ctx.new_page()
            await pg.goto(BASE)
            await expect(pg.get_by_role('heading', level=2).first).to_be_visible(timeout=20000)
            return pg

        async def settle(pg):
            # Wait until opening animations have finished so nothing is half-transparent.
            await pg.wait_for_function("document.getAnimations().every(a => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity)")

        shots = []
        pg = await fresh()
        await settle(pg); await pg.screenshot(path=f'{OUT}/1-dashboard.png'); shots.append('1-dashboard')

        await pg.get_by_role('button', name='Book a Session' if LANG == 'en' else 'Забронировать занятие').first.click()
        await expect(pg.get_by_text('Book Session' if LANG == 'en' else 'Запись на тренировку', exact=True)).to_be_visible()
        await settle(pg); await pg.screenshot(path=f'{OUT}/2-schedule.png'); shots.append('2-schedule')
        await pg.close()

        pg = await fresh()
        # Tap the card edge: the calorie ring itself toggles grams/percent.
        await pg.get_by_role('button', name='Add meal' if LANG == 'en' else 'Добавить приём пищи').first.click(position={'x': 12, 'y': 12})
        await expect(pg.get_by_role('button', name='Day score' if LANG == 'en' else 'Оценка дня')).to_be_visible()
        await settle(pg); await pg.screenshot(path=f'{OUT}/3-nutrition.png'); shots.append('3-nutrition')
        await pg.close()

        pg = await fresh()
        await pg.get_by_role('button', name='Add measurement' if LANG == 'en' else 'Добавить замер').first.click()
        await expect(pg.locator('.recharts-surface').first).to_be_visible()
        await settle(pg); await pg.screenshot(path=f'{OUT}/4-measurements.png'); shots.append('4-measurements')
        await pg.close()

        pg = await fresh()
        await pg.get_by_role('button', name='silver tier').click()
        await expect(pg.get_by_role('heading', name='Achievements' if LANG == 'en' else 'Достижения', level=2)).to_be_visible()
        await settle(pg); await pg.screenshot(path=f'{OUT}/5-achievements.png'); shots.append('5-achievements')

        await b.close()
        if leaked: raise SystemExit('Blocked outside requests: ' + ', '.join(sorted(set(leaked))))
        print('Saved', shots, 'to', OUT)

asyncio.run(main())
