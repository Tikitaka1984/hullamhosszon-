# Saját kérdések a demóban: gépelés frissítés közben, hibás sorok, sorrend, elfogyás, újrakezdés.
import pathlib
from playwright.sync_api import sync_playwright, expect
import fontstub
html = pathlib.Path(__file__).with_name('egy-hullamhosszon-demo.html').read_text(encoding='utf-8')
out = pathlib.Path('/tmp/demoshots')
with sync_playwright() as p:
    b = p.chromium.launch()
    for width, height in [(1280, 860), (390, 780)]:
        pg = b.new_page(viewport={'width': width, 'height': height}); errors = []; req = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.route('**/*', lambda r: r.fulfill(content_type='text/html', body='<style>body{margin:0}iframe{border:0;width:100vw;height:100vh}</style><iframe sandbox="allow-scripts"></iframe>') if r.request.url == 'http://demo.test/' else fontstub.other(r, req))
        pg.goto('http://demo.test/'); pg.evaluate('h => document.querySelector("iframe").srcdoc = h', html)
        f = pg.frame_locator('iframe')
        pg.screenshot(path=str(out / f'own-{width}-belepes.png'))
        f.locator('#count').fill('10'); f.get_by_role('button', name='Új szoba').click()
        f.locator('#qsource').select_option('own')
        go = f.locator('#qsource ~ .row button')
        expect(go).to_have_text('Írjon be legalább egy kérdést'); expect(go).to_be_disabled()
        # gépelés, miközben a diákok csatlakoznak: nem veszhet el a fókusz és a szöveg
        text = 'Mi a legjobb dolog a nagyszünetben?\nab\n\nMelyik <b>tantárgy</b> a "legjobb"?\n  mi a legjobb dolog a NAGYSZÜNETBEN?  '
        f.locator('#own').press_sequentially(text, delay=45)
        expect(f.locator('#own')).to_be_focused(); assert f.locator('#own').input_value() == text
        expect(f.get_by_text('Játékosok (10)')).to_be_visible(timeout=10000); expect(f.locator('#own')).to_be_focused()
        expect(f.locator('#own ~ p')).to_contain_text('Beírt kérdés: 2 • még nem hangzott el: 2.')
        expect(f.locator('#own ~ p')).to_contain_text('Nem használható sor (3–200 karakter kell): 2.')
        f.locator('#words').fill('foci, beszélgetés, evés'); pg.screenshot(path=str(out / f'own-{width}-lista.png'))
        # nézetváltás után megmarad a lista és a mező
        f.locator('[data-view=player]').click(); f.locator('[data-view=host]').first.click()
        assert f.locator('#own').input_value() == text and f.locator('#words').input_value() == 'foci, beszélgetés, evés'
        expect(go).to_have_text('Játék indítása'); go.click()
        expect(f.locator('.question').first).to_have_text('Mi a legjobb dolog a nagyszünetben?'); expect(f.locator('#qsource')).to_be_hidden()
        def finish_round(words_expected):
            expect(f.get_by_text('Beérkezett: 10 / 10')).to_be_visible(timeout=10000)
            f.get_by_role('button', name='Lezárás most').click()
            expect(f.locator('.group').first).to_be_visible()
            body = f.locator('body').inner_text()
            for w in words_expected: assert w in body, w
            f.get_by_role('button', name='Jóváhagyás és pontozás').click()
            expect(f.locator('#qsource')).to_be_visible()
        finish_round(['foci', 'beszélgetés', 'evés'])
        expect(go).to_have_text('Következő kérdés'); assert f.locator('#words').input_value() == ''
        expect(f.locator('#own ~ p')).to_contain_text('még nem hangzott el: 1.')
        go.click(); expect(f.locator('.question').first).to_have_text('Melyik <b>tantárgy</b> a "legjobb"?')
        finish_round(['A válasz'])  # a ritkább szimulált válaszok véletlenszerűek
        expect(go).to_have_text('Elfogytak a saját kérdések: írjon be újat'); expect(go).to_be_disabled()
        # menet közben új sor
        f.locator('#own').press('Control+End'); f.locator('#own').press_sequentially('\nHova mennél kirándulni?')
        expect(go).to_be_enabled(); go.click(); expect(f.locator('.question').first).to_have_text('Hova mennél kirándulni?')
        finish_round(['A válasz'])
        # visszaváltás a kérdésbankra menet közben
        f.locator('#qsource').select_option('bank'); expect(f.locator('#own')).to_be_hidden(); expect(f.locator('#cat')).to_be_visible()
        go.click(); finish_round([])
        pg.screenshot(path=str(out / f'own-{width}-bank.png'))
        f.locator('#qsource').select_option('own')
        saved = f.locator('#own').input_value()
        f.locator('#restart').click(); f.locator('#ask-yes').click(); f.get_by_role('button', name='Új szoba').click()
        assert f.locator('#qsource').input_value() == 'own' and f.locator('#own').input_value() == saved
        assert pg.frames[1].evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'túlcsordulás'
        assert not errors and not req, (errors, req)
        print(width, 'px: saját kérdések SIKERES'); pg.close()
    b.close()
