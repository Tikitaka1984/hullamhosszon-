# Böngészős teljes játék: tanár + kivetítő + 5 mobilnézetű diák.  python e2e.py [képmappa]
import sys, os
from playwright.sync_api import sync_playwright, expect
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(OUT, exist_ok=True)
URL = 'http://localhost:8787/'
errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    def page(w, h):
        pg = b.new_context(viewport={'width': w, 'height': h}).new_page()
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.on('dialog', lambda d: d.accept())
        return pg
    t = page(1000, 900); t.goto(URL + '#tanar')
    t.fill('#pw', 'teszt-jelmondat-123'); t.select_option('#mode', 'rounds'); t.fill('#rounds', '5'); t.select_option('#secs', '60')
    t.click('text=Új szoba'); code = t.locator('.code').inner_text()
    with t.context.expect_page() as ev: t.click('text=Kivetítő megnyitása')
    d = ev.value; d.set_viewport_size({'width': 1366, 'height': 768}); d.on('pageerror', lambda e: errors.append(str(e)))
    expect(d.locator('.qr svg')).to_be_visible()
    studs = []
    for i, name in enumerate(['Anna', 'Bence', 'Csilla', 'Dani', '<img src=x onerror=1>']):
        s = page(360, 740); s.goto(URL + '?szoba=' + code); s.fill('#nick', name); s.click('text=Csatlakozom')
        expect(s.locator('text=Bent vagy!')).to_be_visible(); studs.append(s)
    expect(d.locator('text=Csatlakozott: 5')).to_be_visible(timeout=8000); d.screenshot(path=OUT+'/1-kivetito-varo.png')
    t.click('text=Játék indítása')
    for i, (s, a) in enumerate(zip(studs, ['pizza', 'Pizza', 'PIZZA!', 'gyros', 'tészta'])):
        expect(s.locator('#ans')).to_be_visible(timeout=8000)
        s.fill('#ans', a)
        if i == 0:
            s.wait_for_timeout(4500)           # a frissítés nem törölheti a gépelést
            assert s.input_value('#ans') == a
            s.screenshot(path=OUT+'/2-diak-valasz.png')
        s.click('text=Küldés'); expect(s.locator('text=Elküldve')).to_be_visible()
    studs[1].reload(); expect(studs[1].locator('text=Elküldve: Pizza')).to_be_visible(timeout=8000)
    t.click('text=Lezárás most')
    expect(t.locator('.group').first).to_be_visible()
    boxes = t.locator('.group:has(.hint) input')
    assert boxes.count() == 2, boxes.count()
    boxes.nth(0).check(); boxes.nth(1).check(); t.click('text=Kijelöltek összevonása')
    expect(t.locator('.group header', has_text='3 fő')).to_be_visible()
    t.screenshot(path=OUT+'/3-tanar-moderalas.png', full_page=True)
    t.click('text=Jóváhagyás és pontozás')
    expect(d.locator('.bar.point')).to_contain_text('3 fő', timeout=8000)
    expect(studs[0].locator('text=+1 pont')).to_be_visible(timeout=8000)
    d.wait_for_timeout(1500); d.screenshot(path=OUT+'/4-kivetito-eredmeny.png')
    # még 4 kör: az 5. egyedi válaszadó kapja a bárányt
    for r in range(4):
        t.click('text=Következő kérdés')
        for i, s in enumerate(studs):
            expect(s.locator('#ans')).to_be_visible(timeout=8000)
            s.fill('#ans', 'más' if i == 4 else 'alma'); s.click('text=Küldés')
            expect(s.locator('text=Elküldve')).to_be_visible()
        t.click('text=Lezárás most'); t.click('text=Jóváhagyás és pontozás')
        if r == 0:
            expect(studs[4].locator('text=Nálad van a lila bárány')).to_be_visible(timeout=8000)
            studs[4].wait_for_timeout(1400); studs[4].screenshot(path=OUT+'/5-diak-barany.png', full_page=True)
    expect(t.locator('text=Győztes: Anna, Bence, Csilla')).to_be_visible(timeout=8000)
    expect(studs[0].locator('text=Győztél!')).to_be_visible(timeout=8000)
    expect(d.locator('h1', has_text='Anna, Bence, Csilla')).to_be_visible(timeout=8000)
    for pg in studs + [d]:
        assert pg.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), 'vízszintes túlcsordulás'
    assert t.locator('img').count() == 0, 'XSS'
    t.click('text=Szoba törlése'); expect(t.locator('#pw')).to_be_visible()
    expect(studs[0].locator('#nick')).to_be_visible(timeout=8000)
    b.close()
print('Oldalhibák:', errors)
assert not errors
print('E2E: SIKERES')
