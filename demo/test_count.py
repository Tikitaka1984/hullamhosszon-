# Különböző létszámok, érvénytelen értékek, első kör mintája, moderálási nézet mérete.
import pathlib
from playwright.sync_api import sync_playwright, expect
import fontstub
html = pathlib.Path(__file__).with_name('egy-hullamhosszon-demo.html').read_text(encoding='utf-8')
out = pathlib.Path('/tmp/demoshots')
with sync_playwright() as p:
    b = p.chromium.launch()
    for width, height in [(1280, 860), (390, 780)]:
        for n in [4, 6, 10, 30, 39]:
            pg = b.new_page(viewport={'width': width, 'height': height}); errors = []; req = []
            pg.on('pageerror', lambda e: errors.append(str(e)))
            pg.route('**/*', lambda r: r.fulfill(content_type='text/html', body='<style>body{margin:0}iframe{border:0;width:100vw;height:100vh}</style><iframe sandbox="allow-scripts"></iframe>') if r.request.url == 'http://demo.test/' else fontstub.other(r, req))
            pg.goto('http://demo.test/'); pg.evaluate('h => document.querySelector("iframe").srcdoc = h', html)
            f = pg.frame_locator('iframe')
            if n == 4:
                for bad in ['3', '40', '', '5.5']:
                    f.locator('#count').fill(bad); f.get_by_role('button', name='Új szoba').click()
                    expect(f.locator('#toast')).to_contain_text('4 és 39'); expect(f.locator('#pw')).to_be_visible()
            f.locator('#count').fill(str(n)); f.locator('#count').press('Enter')
            expect(f.get_by_text(f'Játékosok ({n})')).to_be_visible(timeout=10000)
            fr = pg.frames[1]
            if n == 39:
                f.locator('[data-view=display]').first.click(); expect(f.get_by_text('Csatlakozott: 39')).to_be_visible(); pg.screenshot(path=str(out / f'n{n}-{width}-varo.png'))
                f.locator('[data-view=player]').click(); f.locator('#nick').fill('Próba'); f.locator('#nick').press('Enter'); expect(f.get_by_text('Bent vagy!')).to_be_visible()
                f.locator('[data-view=host]').first.click()
            total = n + (1 if n == 39 else 0)
            f.get_by_role('button', name='Játék indítása').click()
            expect(f.get_by_text(f'Beérkezett: {n} / {total}')).to_be_visible(timeout=10000)
            f.get_by_role('button', name='Lezárás most').click()
            expect(f.locator('.group').first).to_be_visible()
            hints = f.locator('.group:has(.hint) input'); assert hints.count() == 2, hints.count()
            size = fr.evaluate('[document.documentElement.scrollHeight, innerHeight, document.documentElement.scrollWidth <= innerWidth + 1]')
            assert size[2], 'vízszintes túlcsordulás'
            expect(f.get_by_role('button', name='Jóváhagyás és pontozás')).to_be_in_viewport(ratio=1)
            assert f.locator('.detail:visible').count() == 0
            print(f'{width} px, {n} diák: moderálási oldal {size[0]/size[1]:.1f} képernyő magas')
            if n == 30: pg.screenshot(path=str(out / f'n{n}-{width}-mod.png'))
            hints.nth(0).check(); hints.nth(1).check(); f.get_by_role('button', name='Kijelöltek összevonása').click()
            expect(f.locator('.group:has(.hint)')).to_have_count(0)
            f.get_by_role('button', name='Jóváhagyás és pontozás').click()
            f.locator('[data-view=display]').first.click(); expect(f.locator('.bar.point')).to_have_count(1)
            expect(f.locator('.sheep-note')).to_contain_text('A lila bárány új gazdája:') if n != 39 else None
            if n == 30: pg.screenshot(path=str(out / f'n{n}-{width}-eredmeny.png'))
            f.locator('[data-view=host]').first.click()
            # még három kör, változó válaszokkal
            for _ in range(3):
                nxt = f.get_by_role('button', name='Következő kérdés')
                if not nxt.count(): break
                nxt.click(); expect(f.get_by_text(f'Beérkezett: {n} / {total}')).to_be_visible(timeout=10000)
                f.get_by_role('button', name='Lezárás most').click(); f.get_by_role('button', name='Jóváhagyás és pontozás').click()
                expect(f.get_by_role('button', name='Jóváhagyás és pontozás')).to_have_count(0)
            assert not errors and not req, (errors, req)
            pg.close()
    print('SIKERES')
    b.close()
