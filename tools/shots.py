import sys, asyncio
from playwright.async_api import async_playwright
base = sys.argv[1]; out = sys.argv[2]; tag = sys.argv[3] if len(sys.argv) > 3 else ''
sizes = {'phone': (390, 844), 'ipad': (820, 1180), 'desktop': (1440, 900)}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/opt/google/chrome/chrome', args=['--no-sandbox'])
        for n, (w, h) in sizes.items():
            c = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1)
            pg = await c.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(base); await pg.wait_for_selector('.artist-card'); await pg.wait_for_timeout(1500)
            await pg.screenshot(path=f'{out}/{tag}{n}_home.png')
            await pg.goto(base + '#/artist/jennie/albums'); await pg.wait_for_timeout(2500)
            await pg.screenshot(path=f'{out}/{tag}{n}_jennie_albums.png')
            await pg.goto(base + '#/artist/jennie/album/1795979743'); await pg.wait_for_timeout(3000)
            await pg.screenshot(path=f'{out}/{tag}{n}_ruby.png')
            if n != 'ipad':
                await pg.goto(base + '#/artist/wonyoung/albums'); await pg.wait_for_timeout(2000)
                await pg.screenshot(path=f'{out}/{tag}{n}_wonyoung.png')
            if n == 'phone':
                await pg.goto(base + '#/artist/jennie/songs'); await pg.wait_for_timeout(800)
                await pg.click('[data-fav]'); await pg.screenshot(path=f'{out}/{tag}{n}_songs.png')
                await pg.goto(base + '#/favorites'); await pg.wait_for_timeout(500)
                await pg.screenshot(path=f'{out}/{tag}{n}_favorites.png')
                await pg.goto(base + '#/artist/todo-artist/albums'); await pg.wait_for_timeout(500)
                await pg.screenshot(path=f'{out}/{tag}{n}_todo.png')
                await pg.goto(base + '#/artist/jennie/timeline'); await pg.wait_for_timeout(1500)
                await pg.screenshot(path=f'{out}/{tag}{n}_timeline.png')
                await pg.goto(base + '#/search'); await pg.fill('#gq', 'zen'); await pg.wait_for_timeout(800)
                await pg.screenshot(path=f'{out}/{tag}{n}_search.png')
                await pg.goto(base + '#/settings'); await pg.wait_for_timeout(500)
                await pg.click('[data-act=discreet].switch'); await pg.goto(base + '#/artist/jennie/albums'); await pg.wait_for_timeout(1500)
                await pg.screenshot(path=f'{out}/{tag}{n}_discreet.png')
            print(n, 'errors:', errs)
            await c.close()
        await b.close()
asyncio.run(main())
