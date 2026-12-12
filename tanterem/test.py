# Tantermi változat: teljes játékmenet, mentés frissítés után, elszigetelt keret, mobilszélesség.
import pathlib, random
from playwright.sync_api import sync_playwright, expect
import sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'demo'))
import fontstub
html = pathlib.Path(__file__).with_name('egy-hullamhosszon-tantermi.html').read_text(encoding='utf-8')
out = pathlib.Path('/tmp/tshots'); out.mkdir(exist_ok=True)

def serve(route, req, sandbox):
    u = route.request.url
    if u == 'http://t.test/':
        if sandbox:
            route.fulfill(content_type='text/html', body='<style>body{margin:0}iframe{border:0;width:100vw;height:100vh}</style><iframe sandbox="allow-scripts"></iframe>')
        else:
            route.fulfill(content_type='text/html; charset=utf-8', body=html)
    else:
        fontstub.other(route, req)

def show_preview(f):
    toggle = f.get_by_role('button', name='Tanári előnézet megnyitása')
    if toggle.count():
        expect(f.locator('#qsource')).to_be_hidden()
        toggle.click()

def start_round(f):
    show_preview(f)
    f.get_by_role('button', name=__import__('re').compile('^(Játék indítása|Következő kérdés)$')).click()

def enter(f, answers):
    f.get_by_role('button', name='Tollakat le! Válaszok beírása').click()
    f.locator('#a0').click()
    for i, a in enumerate(answers):
        expect(f.locator(f'#a{i}')).to_be_focused()
        f.locator(f'#a{i}').fill(a); f.locator(f'#a{i}').press('Enter')

def scores(f):
    return dict((r.split('\t')[0], r.split('\t')[1]) for r in f.locator('table tr').all_inner_texts())

with sync_playwright() as p:
    b = p.chromium.launch()
    for sandbox, (w, ht) in [(True, (1366, 768)), (False, (1366, 768)), (False, (390, 780))]:
        pg = b.new_page(viewport={'width': w, 'height': ht}); errors = []; req = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.route('**/*', lambda r: serve(r, req, sandbox))
        pg.goto('http://t.test/')
        if sandbox:
            pg.evaluate('h => document.querySelector("iframe").srcdoc = h', html)
            f = pg.frame_locator('iframe'); frame = lambda: pg.frames[1]
        else:
            f = pg; frame = lambda: pg.main_frame
        tag = f'{w}{"-keret" if sandbox else ""}'
        shot = lambda n: pg.screenshot(path=str(out / f'{tag}-{n}.png'), full_page=not sandbox)
        f.get_by_role('button', name='Tantermi játék').click()
        expect(f.locator('#names')).to_be_visible(); pg.wait_for_timeout(300); shot('01-elokeszites')
        # üres névsorral nem indul
        expect(f.locator('#names')).to_have_value('')
        f.get_by_role('button', name='Játék létrehozása').click(); expect(f.locator('#toast')).to_contain_text('most: 0')
        # hibás bevitel
        f.locator('#names').fill('A csapat\nB csapat\nC csapat'); f.get_by_role('button', name='Játék létrehozása').click()
        expect(f.locator('#toast')).to_contain_text('most: 3')
        f.locator('#names').fill('Alfa\nalfa\nBéta\nGamma'); f.get_by_role('button', name='Játék létrehozása').click()
        expect(f.locator('#toast')).to_contain_text('Kétszer szerepel')
        f.locator('#names').fill('Alfa\nX\nBéta\nGamma'); f.get_by_role('button', name='Játék létrehozása').click()
        expect(f.locator('#toast')).to_contain_text('2–20')
        f.locator('#count').fill('6'); f.get_by_role('button', name='Számozott diáklista készítése').click()
        f.get_by_role('button', name='Játék létrehozása').click()
        expect(f.locator('table tr')).to_have_count(6); shot('02-varo')
        assert f.locator('#cat option').count() == 19
        start_round(f); expect(f.locator('.question')).to_be_visible(); q1 = f.locator('.question').inner_text()
        f.get_by_role('button', name='Visszaszámlálás indítása').click(); pg.wait_for_timeout(1300)
        assert f.locator('[data-clock] span').inner_text() in ('44 mp', '43 mp'); shot('03-iras')
        enter(f, ['Bécs', 'Bécs', 'bécs!', 'Róma', 'Róma', 'Párizs'])
        expect(f.locator('#record')).to_be_focused(); expect(f.get_by_text('Beírva: 6 / 6')).to_be_visible(); shot('04-beiras')
        if not sandbox:
            pg.reload(); expect(f.locator('#a2')).to_have_value('bécs!')
        f.locator('#record').click(); expect(f.locator('.group')).to_have_count(4); shot('05-moderalas')
        # visszalépés a beíráshoz: a szövegek megmaradnak
        f.get_by_role('button', name='Vissza a beíráshoz').click(); expect(f.locator('#a3')).to_have_value('Róma'); f.locator('#record').click()
        expect(f.locator('.group')).to_have_count(4)
        boxes = f.locator('.group:has(.hint:text-is("hasonló")) header input'); assert boxes.count() == 2
        boxes.nth(0).check(); boxes.nth(1).check(); f.get_by_role('button', name='Kijelöltek összevonása (2)').click()
        expect(f.locator('.group')).to_have_count(3)
        if not sandbox:
            pg.reload(); expect(f.locator('.group')).to_have_count(3)
        f.get_by_role('button', name='Jóváhagyás és pontozás').click()
        expect(f.locator('.bar.point')).to_contain_text('3 fő • +1'); expect(f.locator('.sheep-note')).to_contain_text('6. diák')
        sc = scores(f); assert sc['1. diák'] == '1 pont' and sc['4. diák'] == '0 pont' and '6. diák' in sc and f.locator('tr:has(.sheep)').inner_text().startswith('6. diák'), sc
        shot('06-eredmeny')
        if not sandbox:
            pg.reload(); expect(f.locator('.bar.point')).to_contain_text('3 fő'); assert scores(f) == sc
        # 4-nél kevesebb válasz: érvénytelen kör
        start_round(f); assert f.locator('.question').inner_text() != q1
        enter(f, ['a', 'a', 'a', '', '', '']); f.locator('#record').click()
        f.get_by_role('button', name='Jóváhagyás és pontozás').click()
        expect(f.get_by_text('4-nél kevesebb érvényes válasz')).to_be_visible(); assert scores(f) == sc
        # átugrás
        start_round(f); f.get_by_role('button', name='Kérdés átugrása').click(); expect(f.get_by_text('pontozás nélkül')).to_be_visible()
        # klasszikus játék 8 pontig, saját kérdésekkel
        show_preview(f)
        f.locator('#qsource').select_option('own')
        f.locator('#own').fill('\n'.join(f'Saját kérdés {i}?' for i in range(1, 9)))
        for i in range(7):
            start_round(f); expect(f.locator('.question')).to_have_text(f'Saját kérdés {i+1}?')
            enter(f, ['x', 'x', 'x', 'y', 'y', 'z']); f.locator('#record').click()
            f.get_by_role('button', name='Jóváhagyás és pontozás').click()
        # három diák egyszerre éri el a 8-at: nincs egyedüli vezető, a játék folytatódik
        expect(f.locator('.winner')).to_have_count(0); assert scores(f)['1. diák'] == '8 pont'
        # a 3. diák egyedül vezet 9 ponttal: győz
        start_round(f); enter(f, ['x', 'x', 'y', 'y', 'y', 'z']); f.locator('#record').click(); f.get_by_role('button', name='Jóváhagyás és pontozás').click()
        expect(f.locator('.winner')).to_have_text('3. diák'); expect(f.locator('#qsource')).to_be_hidden(); shot('07-gyoztes')
        # új játék: megerősítés kell, a Mégse nem töröl
        f.get_by_role('button', name='Új játék (a mostani törlődik)').click(); f.locator('#ask-no').click(); expect(f.locator('.winner')).to_be_visible()
        f.get_by_role('button', name='Új játék (a mostani törlődik)').click(); f.locator('#ask-yes').click(); expect(f.locator('#names')).to_have_value('\n'.join(f'{i}. diák' for i in range(1, 7)))
        if not sandbox:
            assert frame().evaluate("localStorage.getItem('eh_tanterem')") is None
            pg.reload(); f.get_by_role('button', name='Tantermi játék').click(); expect(f.locator('#names')).to_be_visible()
        # 30 diák névsorral, a lapok véletlen sorrendben érkeznek, ismétlés gyorsgombbal
        nevek = [f'{n} {b}.' for b in 'KT' for n in ['Anna', 'Bence', 'Csilla', 'Dávid', 'Eszter', 'Ferenc', 'Gréta', 'Hunor', 'Imre', 'Janka', 'Kata', 'Levente', 'Márk', 'Nóra', 'Olivér']]
        f.locator('#names').fill('\n'.join(nevek)); expect(f.locator('#tally')).to_contain_text('30')
        f.get_by_role('button', name='Játék létrehozása').click(); expect(f.locator('table tr')).to_have_count(30); expect(f.locator('.scores table')).to_have_count(3); shot('10-diakok-varo')
        start_round(f); f.get_by_role('button', name='Tollakat le! Válaszok beírása').click()
        expect(f.locator('.quick')).to_be_hidden()
        words = ['alma'] * 17 + ['körte'] * 8 + ['barack'] * 4 + ['szilva']
        order = list(range(30)); random.Random(7).shuffle(order)
        typed = set()
        for k, i in enumerate(order[:-1]):
            f.locator(f'#a{i}').click()
            w = words[k]
            if w in typed:
                chip = f.locator('.chiprow button', has_text=w); expect(chip).to_be_visible(); chip.click()
            else:
                f.locator(f'#a{i}').fill(w); typed.add(w)
            expect(f.locator(f'#a{i}')).to_have_value(w)
        expect(f.get_by_text('Beírva: 29 / 30')).to_be_visible()
        # az utolsó sorban félig begépelt szöveget a gomb kiegészíti, és nem lesz belőle külön gomb
        last = order[-1]; f.locator(f'#a{last}').click(); f.locator(f'#a{last}').press_sequentially('al')
        assert f.locator('.chiprow button').count() == 3, f.locator('.chiprow button').all_inner_texts()
        shot('11-gyorsgombok')
        f.locator('.chiprow button', has_text='alma').click(); expect(f.locator(f'#a{last}')).to_have_value('alma')
        expect(f.locator('#record')).to_be_focused(); expect(f.get_by_text('Beírva: 30 / 30')).to_be_visible()
        before = [f.locator(f'#a{i}').input_value() for i in range(30)]
        f.locator('.chiprow button', has_text='körte').click()
        assert [f.locator(f'#a{i}').input_value() for i in range(30)] == before, 'kitöltött sort felülírt'
        f.locator('#record').click(); expect(f.locator('.group')).to_have_count(3)
        f.get_by_role('button', name='Jóváhagyás és pontozás').click(); expect(f.locator('.bar.point')).to_contain_text('18 fő')
        sc30 = scores(f); assert sum(v.startswith('1 ') for v in sc30.values()) == 18, sc30
        shot('12-diakok-eredmeny')
        # Enter után a következő sor látható marad, a gyorsgombsáv nem takarja el
        start_round(f); enter(f, ['x'] * 20); 
        box = f.locator('#a20').bounding_box(); bar = f.locator('.quick').bounding_box(); assert box['y'] + box['height'] <= bar['y'] + 1, (box, bar)
        f.get_by_role('button', name='Vissza a kérdéshez').click()
        # új játék után a névsor megmarad, külön gombbal törölhető
        f.get_by_role('button', name='Új játék (a mostani törlődik)').click(); f.locator('#ask-yes').click()
        expect(f.locator('#names')).to_have_value('\n'.join(nevek))
        f.get_by_role('button', name='Névsor törlése').click(); expect(f.locator('#names')).to_have_value('')
        if not sandbox:
            assert frame().evaluate("localStorage.getItem('eh_diakok')") is None
        # 40 játékos, kézi lezárás
        f.locator('#count').fill('40'); f.get_by_role('button', name='Számozott diáklista készítése').click(); f.get_by_role('button', name='Játék létrehozása').click()
        start_round(f); enter(f, ['alma'] * 20 + ['körte'] * 15 + [f'egyéni{i}' for i in range(5)]); f.locator('#record').click()
        expect(f.get_by_role('button', name='Jóváhagyás és pontozás')).to_be_in_viewport(ratio=1); shot('08-40-moderalas')
        f.get_by_role('button', name='Jóváhagyás és pontozás').click(); expect(f.locator('.bar.point')).to_contain_text('20 fő'); shot('09-40-eredmeny')
        f.get_by_role('button', name='Játék befejezése').click(); f.locator('#ask-yes').click(); expect(f.locator('.finale')).to_contain_text('hivatalos győztes nélkül')
        assert frame().evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'túlcsordulás'
        assert not errors and not req, (errors, req)
        print(tag, 'SIKERES')
        pg.close()
