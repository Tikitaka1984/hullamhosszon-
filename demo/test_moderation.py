# Tömörített moderálás: lenyitás, elrejtés, különválasztás, összevonás, megmaradó nyitott állapot.
import pathlib
from playwright.sync_api import sync_playwright, expect
import fontstub
html = pathlib.Path(__file__).with_name('egy-hullamhosszon-demo.html').read_text(encoding='utf-8')
out = pathlib.Path('/tmp/newshots'); out.mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    for width, height in [(1280, 860), (390, 780)]:
        pg = b.new_page(viewport={'width': width, 'height': height}); errors = []; req = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.route('**/*', lambda r: r.fulfill(content_type='text/html', body='<style>body{margin:0}iframe{border:0;width:100vw;height:100vh}</style><iframe sandbox="allow-scripts"></iframe>') if r.request.url == 'http://demo.test/' else fontstub.other(r, req))
        pg.goto('http://demo.test/'); pg.evaluate('h => document.querySelector("iframe").srcdoc = h', html)
        f = pg.frame_locator('iframe'); shot = lambda n: pg.screenshot(path=str(out / f'{width}-{n}.png'))
        view = lambda n: f.locator(f'[data-view={n}]').first.click()
        expect(f.locator('#pw')).to_be_visible(); pg.wait_for_timeout(300); shot('01-belepes')
        f.locator('#count').fill('30'); f.get_by_role('button', name='Új szoba').click()
        expect(f.get_by_text('Játékosok (30)')).to_be_visible(timeout=10000); shot('02-tanar-varo')
        view('display'); expect(f.get_by_text('Csatlakozott: 30')).to_be_visible(); shot('03-kivetito-varo')
        view('player'); shot('04-diak-belepes')
        f.locator('#nick').fill('Nagyon Hosszú Becenév'[:20]); f.locator('#nick').press('Enter'); expect(f.get_by_text('Bent vagy!')).to_be_visible()
        view('host'); f.get_by_role('button', name='Játék indítása').click()
        view('player'); expect(f.locator('#ans')).to_be_visible(); f.locator('#ans').fill('egyedi'); pg.wait_for_timeout(2200)
        assert f.locator('#ans').input_value() == 'egyedi'; shot('05-diak-valasz')
        f.locator('#ans').press('Enter'); expect(f.locator('.good')).to_be_visible(); shot('06-diak-elkuldve')
        view('display'); shot('07-kivetito-valaszadas')
        view('host'); expect(f.get_by_text('Beérkezett: 31 / 31')).to_be_visible(timeout=10000); f.get_by_role('button', name='Lezárás most').click()
        expect(f.locator('.group').first).to_be_visible(); shot('08-moderalas-csukott')
        first = f.locator('.group').first; toggle = first.locator('.toggle')
        assert first.locator('.detail').is_hidden() and toggle.get_attribute('aria-expanded') == 'false'
        n = int(first.locator('header .num').inner_text().split()[0])
        toggle.click(); expect(first.locator('.detail')).to_be_visible(); assert first.locator('.answer').count() == n
        # elrejtés újrarajzolást okoz: a sor nyitva marad
        first.locator('.answer').first.get_by_role('button', name='Elrejt').click()
        expect(first.locator('header .num')).to_have_text(f'{n - 1} fő'); expect(first.locator('.detail')).to_be_visible()
        expect(first.locator('.hidden-count')).to_have_text('elrejtve: 1'); shot('09-moderalas-nyitott')
        # Az előző kattintás helyén újrarajzolt gomb fölött ne maradjon a mutató.
        pg.mouse.move(1, 1)
        first.locator('.answer').first.get_by_role('button', name='Visszaállít').click(); expect(first.locator('header .num')).to_have_text(f'{n} fő')
        groups = f.locator('.group').count()
        first.locator('.answer').nth(1).get_by_role('button', name='Külön').click(); expect(f.locator('.group')).to_have_count(groups + 1)
        # a különválasztott és az eredeti csoport újra összevonható
        text = first.locator('.forms').evaluate('e => e.childNodes[0].textContent')
        same = f.locator('.group').filter(has=f.locator('.forms', has_text=text))
        before = f.locator('.group').count()
        hints = f.locator('.group:has(.forms .hint:text-is("hasonló")) header input')
        total = hints.count(); assert total >= 2, total
        for i in range(total): hints.nth(i).check()
        merge = f.get_by_role('button', name='Kijelöltek összevonása'); expect(merge).to_have_text(f'Kijelöltek összevonása ({total})'); merge.click()
        expect(f.locator('.group')).not_to_have_count(before)
        merged = f.locator('.group .forms', has_text=' • ')
        assert merged.count() >= 1, 'az eltérő írásmódok csukott sorban is látszanak'
        expect(f.get_by_role('button', name='Jóváhagyás és pontozás')).to_be_in_viewport(ratio=1)
        pg.wait_for_timeout(200); shot('10-moderalas-osszevonva')
        f.get_by_role('button', name='Jóváhagyás és pontozás').click(); expect(f.locator('#qsource')).to_be_visible(); shot('11-tanar-eredmeny')
        view('display'); expect(f.locator('.bar.point')).to_have_count(1); pg.wait_for_timeout(1400); shot('12-kivetito-eredmeny')
        view('player'); shot('13-diak-eredmeny')
        view('host'); f.get_by_role('button', name='Játék befejezése').click(); shot('14-parbeszed'); f.locator('#ask-yes').click(); view('display'); shot('15-kivetito-vege')
        assert pg.frames[1].evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'túlcsordulás'
        assert pg.frames[1].evaluate('document.fonts.check("800 20px \'Bricolage Grotesque\'", "őű")'), 'betűtípus'
        assert not errors and not req, (errors, req)
        print(width, 'px: tömörített moderálás SIKERES'); pg.close()
    b.close()
