# Az új kategóriák: minden kérdéshez a saját szimulált válaszai érkeznek.
import pathlib, json
from playwright.sync_api import sync_playwright, expect
import fontstub
html = pathlib.Path(__file__).with_name('egy-hullamhosszon-demo.html').read_text(encoding='utf-8')
with sync_playwright() as p:
    pg = p.chromium.launch().new_page(viewport={'width': 390, 'height': 780}); errors = []; req = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.route('**/*', lambda r: r.fulfill(content_type='text/html', body='<iframe sandbox="allow-scripts" style="border:0;width:100vw;height:100vh"></iframe>') if r.request.url == 'http://demo.test/' else fontstub.other(r, req))
    pg.goto('http://demo.test/'); pg.evaluate('h => document.querySelector("iframe").srcdoc = h', html)
    f = pg.frame_locator('iframe')
    # Kilenc mintakör után is kell az előnézet. A nyolcpontos játék hamarabb lezárulhat.
    f.locator('#mode').select_option('rounds')
    f.locator('#rounds').fill('10')
    f.get_by_role('button', name='Új szoba').click()
    expect(f.get_by_text('Játékosok (6)')).to_be_visible(timeout=10000)
    first = True
    for cat in ['Választós – A, B vagy C', 'Gyors asszociációk', 'Számos kérdések']:
        for _ in range(3):
            f.locator('#cat').select_option(cat)
            f.get_by_role('button', name='Játék indítása' if first else 'Következő kérdés').click(); first = False
            expect(f.get_by_text('Beérkezett: 6 / 6')).to_be_visible(timeout=10000)
            q = f.locator('.question').first.inner_text()
            f.get_by_role('button', name='Lezárás most').click(); expect(f.locator('.group').first).to_be_visible()
            forms = ' '.join(f.locator('.group .forms').all_inner_texts())
            assert 'A válasz' not in forms, (q, forms)
            if _ == 0: print(cat, '|', q, '|', forms.replace('\n', ' '))
            f.get_by_role('button', name='Jóváhagyás és pontozás').click()
            if not f.locator('#cat').is_visible(): expect(f.locator('#cat')).to_be_visible()
    pg.screenshot(path='/tmp/newshots/newq.png')
    assert not errors and not req, (errors, req)
    print('Új kérdések: SIKERES')
