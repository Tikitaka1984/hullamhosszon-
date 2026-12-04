# Saját kérdések az éles felületen, valódi SQL-lel: gépelés csatlakozás közben, újratöltés, ismétlődés tiltása.
from playwright.sync_api import sync_playwright, expect
URL = 'http://localhost:8787/'; errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    def page(w, h):
        pg = b.new_context(viewport={'width': w, 'height': h}).new_page()
        pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('dialog', lambda d: d.accept()); return pg
    t = page(1000, 900); t.goto(URL + '#tanar'); t.fill('#pw', 'teszt-jelmondat-123'); t.select_option('#secs', '60'); t.click('text=Új szoba')
    code = t.locator('.code').inner_text(); t.select_option('#qsource', 'own')
    t.locator('#own').press_sequentially('Mi a legjobb ', delay=30)
    studs = []
    for name in ['Anna', 'Bence', 'Csilla', 'Dani']:
        s = page(360, 740); s.goto(URL + '?szoba=' + code); s.fill('#nick', name); s.click('text=Csatlakozom'); expect(s.locator('text=Bent vagy!')).to_be_visible(); studs.append(s)
    expect(t.get_by_text('Játékosok (4)')).to_be_visible(timeout=8000); expect(t.locator('#own')).to_be_focused()
    t.locator('#own').press_sequentially('nasi? 🍫\nMásodik saját kérdés ' + 'á' * 150, delay=3)
    go = t.locator('#qsource ~ .row button')
    t.reload(); expect(t.locator('#own')).to_have_value('Mi a legjobb nasi? 🍫\nMásodik saját kérdés ' + 'á' * 150)
    expect(go).to_be_enabled(); go.click()
    def play():
        for s in studs:
            expect(s.locator('#ans')).to_be_visible(timeout=8000); s.fill('#ans', 'csoki'); s.click('text=Küldés'); expect(s.locator('text=Elküldve')).to_be_visible()
        t.click('text=Lezárás most'); t.click('text=Jóváhagyás és pontozás'); expect(t.locator('#qsource')).to_be_visible(timeout=8000)
    expect(studs[0].get_by_text('Mi a legjobb nasi? 🍫')).to_be_visible(timeout=8000); play()
    go.click(); expect(studs[0].get_by_text('Második saját kérdés')).to_be_visible(timeout=8000); play()
    expect(go).to_be_disabled(); expect(go).to_have_text('Elfogytak a saját kérdések: írjon be újat')
    t.select_option('#qsource', 'bank'); go.click(); play()
    t.click('text=Szoba törlése'); expect(t.locator('#pw')).to_be_visible()
    assert not errors, errors
    print('Éles felület, saját kérdések: SIKERES')
    b.close()
