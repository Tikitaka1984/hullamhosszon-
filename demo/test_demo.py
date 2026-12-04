# A kész demóoldal végigjátszása korlátozott keretben (sandbox), külső kérés nélkül.
import pathlib, re, sys
from playwright.sync_api import sync_playwright, expect
import fontstub
page_html = pathlib.Path(__file__).with_name('egy-hullamhosszon-demo.html').read_text(encoding='utf-8')
out = pathlib.Path('/tmp/demoshots'); out.mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    for width, height in [(1280, 860), (390, 780)]:
        pg = b.new_page(viewport={'width': width, 'height': height}); errors = []; requests = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        def handle(route):
            u = route.request.url
            if u == 'http://demo.test/': route.fulfill(content_type='text/html', body='<style>body{margin:0}iframe{border:0;width:100vw;height:100vh}</style><iframe sandbox="allow-scripts"></iframe>')
            else: fontstub.other(route, requests)
        pg.route('**/*', handle); pg.goto('http://demo.test/')
        pg.evaluate('h => document.querySelector("iframe").srcdoc = h', page_html)
        f = pg.frame_locator('iframe')
        view = lambda n: f.locator(f'[data-view={n}]').first.click()
        f.get_by_role('button', name='Új szoba').click()
        expect(f.get_by_text('Játékosok (6)')).to_be_visible(timeout=10000)
        view('display'); expect(f.locator('.qr')).to_contain_text('QR-kód helye'); pg.screenshot(path=str(out / f'{width}-a-varo.png'))
        view('player'); f.locator('#nick').fill('Tanár próba'); f.locator('#nick').press('Enter')
        expect(f.get_by_text('Bent vagy!')).to_be_visible()
        view('host'); f.get_by_role('button', name='Játék indítása').click()
        view('player'); f.locator('#ans').fill('valami egyedi'); f.get_by_role('button', name='Küldés').click(); expect(f.get_by_text('Elküldve')).to_be_visible()
        view('host'); expect(f.get_by_text('Beérkezett: 7 / 7')).to_be_visible(timeout=10000)
        f.get_by_role('button', name='Lezárás most').click()
        expect(f.locator('.hint').first).to_be_visible()
        boxes = f.locator('.group:has(.hint) input'); assert boxes.count() == 2
        boxes.nth(0).check(); boxes.nth(1).check(); f.get_by_role('button', name='Kijelöltek összevonása').click()
        expect(f.locator('.group header', has_text='3 fő')).to_be_visible(); pg.screenshot(path=str(out / f'{width}-b-moderalas.png'))
        f.get_by_role('button', name='Jóváhagyás és pontozás').click()
        view('display'); expect(f.locator('.bar.point')).to_contain_text('3 fő'); pg.screenshot(path=str(out / f'{width}-c-eredmeny.png'))
        # saját párbeszédablak: Mégse, majd befejezés helyett folytatás a győzelemig
        view('host'); f.get_by_role('button', name='Játék befejezése').click(); f.locator('#ask-no').click()
        rounds = 1
        while f.get_by_role('button', name='Következő kérdés').count() and rounds < 29:
            f.get_by_role('button', name='Következő kérdés').click()
            expect(f.get_by_text(re.compile(r'Beérkezett: 6 / 7'))).to_be_visible(timeout=10000)
            f.get_by_role('button', name='Lezárás most').click(); f.get_by_role('button', name='Jóváhagyás és pontozás').click()
            expect(f.get_by_role('button', name='Lezárás most')).to_have_count(0)
            expect(f.get_by_role('button', name='Jóváhagyás és pontozás')).to_have_count(0)
            pg.wait_for_timeout(150); rounds += 1
            if rounds == 5 and width == 390: break
        if width == 1280:
            expect(f.get_by_text(re.compile('Győztes|Nincs jogosult'))).to_be_visible(); print('Győzelemig lejátszott körök:', rounds)
            view('display'); pg.wait_for_timeout(500); pg.screenshot(path=str(out / 'd-vege.png'))
            view('host')
        view('player'); pg.screenshot(path=str(out / f'{width}-e-diak.png')); view('host')
        f.get_by_role('button', name='Szoba törlése (minden adat)').click(); f.locator('#ask-yes').click()
        expect(f.locator('#pw')).to_be_visible()
        f.locator('#restart').click(); f.locator('#ask-yes').click(); expect(f.locator('#pw')).to_be_visible()
        frame = pg.frames[1]
        assert frame.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'túlcsordulás'
        assert not errors, errors
        assert not requests, requests
        print(width, 'px: SIKERES, oldalhiba és külső kérés nincs'); pg.close()
    b.close()
