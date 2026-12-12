"""TV Show 2.0. Helyi tests/devserver.js és tesztadatbázis mellett futtatható."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

URL = 'http://localhost:8787/'
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/eh-tv')
OUT.mkdir(exist_ok=True, parents=True)
ROOT = Path(__file__).resolve().parents[1]
PHONES = [(360, 800), (390, 844), (430, 932)]
SCREENS = [(1366, 768), (1920, 1080)]
errors = []


def fit(page, size):
    page.set_viewport_size(dict(zip(('width', 'height'), size)))
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), size


def shot(page, name):
    page.evaluate('document.fonts.ready')
    page.screenshot(path=OUT / (name + '.jpg'), quality=88)


def offline(browser):
    page = browser.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    requests = []
    page.on('request', lambda r: requests.append(r.url))
    page.context.set_offline(True)
    page.set_content((ROOT / 'public/index.html').read_text())
    for size in PHONES + SCREENS:
        fit(page, size)
        expect(page.locator('.launch').first).to_be_in_viewport(ratio=1)
    shot(page, 'nyitokep')
    expect(page.get_by_role('button', name='Hanghatások')).to_have_attribute('aria-pressed', 'false')
    page.get_by_role('button', name='Hanghatások').click()
    expect(page.get_by_role('button', name='Hanghatások')).to_have_attribute('aria-pressed', 'true')
    page.get_by_role('button', name='Tantermi játék').click()
    page.fill('#count', '12')
    page.get_by_text('Számozott diáklista készítése').click()
    page.get_by_text('Játék létrehozása').click()
    q = page.locator('.preview').text_content()
    page.get_by_text('Játék indítása').click()
    expect(page.locator('.question')).to_have_text(q)
    page.get_by_text('Visszaszámlálás indítása').click()
    shot(page, 'papir')
    assert not requests, requests
    page.evaluate("""() => {
      const poses={welcome:'Üdvözlés',wait:'Várakozás',think:'Gondolkodás',count:'Visszaszámlálás',
        surprise:'Meglepetés',clap:'Taps',pass:'Gazdaváltás',win:'Ünneplés'};
      const gallery=document.createElement('main');
      gallery.style='display:grid;grid-template-columns:repeat(4,1fr);gap:30px;text-align:center;padding:30px;width:100%;font-size:24px;font-weight:800';
      for(const [pose,label] of Object.entries(poses)) {
        const card=document.createElement('div'), actor=Studio.bandi(pose);
        actor.style='width:92%;margin-bottom:12px';
        card.append(actor,label);gallery.append(card);
      }
      document.body.replaceChildren(gallery);
    }""")
    page.emulate_media(reduced_motion='reduce')
    fit(page, (1280, 760))
    shot(page, 'bandi')
    page.close()


def run(browser, api, n):
    def rpc(fn, **data):
        response = api.post(URL+'rest/v1/rpc/eh_'+fn, data=data)
        assert response.ok, response.text()
        return response.json() if response.body() else None

    teacher = browser.new_page(viewport={'width': 1366, 'height': 768})
    teacher.on('pageerror', lambda e: errors.append(str(e)))
    teacher.goto(URL+'#tanar')
    teacher.fill('#pw', 'teszt-jelmondat-123')
    teacher.select_option('#mode', 'rounds'); teacher.fill('#rounds', '5')
    teacher.select_option('#secs', '60')
    teacher.get_by_text('Új szoba').click()
    code = teacher.locator('.code').inner_text()
    token = teacher.evaluate('localStorage.eh_host')
    with teacher.context.expect_page() as window:
        teacher.get_by_text('Kivetítő megnyitása', exact=False).click()
    display = window.value
    display.on('pageerror', lambda e: errors.append(str(e)))
    if n == 30:
        display.emulate_media(reduced_motion='reduce')
    expect(display.locator('.qr svg')).to_be_visible()
    # A mentett példa kapjon a válaszokhoz illő kérdést a valódi bankból.
    if n == 9:
        teacher.evaluate('window.realRandom=Math.random; Math.random=()=>0.5')
    teacher.select_option('#cat', 'Ételek és italok')
    if n == 9:
        teacher.evaluate('Math.random=()=>0')
    before = teacher.locator('.preview').text_content()
    teacher.get_by_text('Másik kérdés').click()
    q = teacher.locator('.preview').text_content()
    if n == 9:
        teacher.evaluate('Math.random=window.realRandom')
    assert before != q
    assert q in teacher.evaluate('QUESTIONS.filter(x=>x.category===document.querySelector("#cat").value).map(x=>x.text)')
    assert q not in display.locator('body').inner_text()
    mobile = browser.new_page()
    mobile.on('pageerror', lambda e: errors.append(str(e)))
    mobile.goto(URL+'?szoba='+code)
    expect(mobile.locator('#code')).to_have_value(code)
    for size in PHONES:
        fit(mobile, size)
        if n == 9 and size[0] == 390:
            shot(mobile, 'diak')
    mobile.fill('#nick', 'Anna')
    mobile.get_by_text('Csatlakozom').click()
    expect(mobile.get_by_text('Bent vagy!', exact=False)).to_be_visible()
    names = 'Márk Dóri Bence Janka Soma Luca Máté Petra Áron Lili Zalán'.split()
    bots = [rpc('join', p_code=code, p_nickname=names[i] if i<len(names) else f'Diák {i+2}')['token'] for i in range(n-1)]
    expect(display.get_by_text(f'Csatlakozott: {n} / 40')).to_be_visible(timeout=9000)
    expect(teacher.locator('.preview')).to_have_text(q)
    for size in SCREENS:
        fit(display, size)
        expect(display.locator('.qr')).to_be_in_viewport(ratio=1)
        if n == 9 and size[0]==1366:
            shot(display, 'varo')
            display.locator('.qr').screenshot(path=OUT/'qr.png')
            (OUT/'qr.txt').write_text(URL+'?szoba='+code)
    if n == 9:
        shot(teacher, 'tanar')
    teacher.get_by_text('Játék indítása').click()
    expect(display.locator('.question')).to_have_text(q, timeout=8000)
    expect(mobile.locator('#ans')).to_be_visible(timeout=8000)
    mobile.fill('#ans', 'Pizza')
    if n == 9:
        fit(mobile, PHONES[1])
        shot(mobile, 'valasz')
    mobile.reload()
    expect(mobile.locator('#ans')).to_have_value('Pizza', timeout=8000)
    for size in PHONES:
        fit(mobile, size)
        expect(mobile.locator('button[type=submit]')).to_be_in_viewport(ratio=1)
    fit(mobile, (360, 420))
    mobile.locator('#ans').focus()
    mobile.get_by_text('Küldés').click()
    expect(mobile.locator('.good')).to_contain_text('Pizza')
    for i, t in enumerate(bots):
        word = 'Pizza' if i < n//2-1 else 'Gyros'
        if n == 9:
            word = (['Pizza']*4 + ['Gyros']*3 + ['Hamburger'])[i]
        rpc('submit', p_token=t, p_round=1, p_text=word)
    expect(display.locator('progress')).to_have_attribute('value', str(n), timeout=8000)
    for size in SCREENS:
        fit(display, size)
        expect(display.locator('progress')).to_be_in_viewport(ratio=1)
        if n == 9 and size[0]==1366:
            shot(display, 'kerdes')
    teacher.get_by_text('Lezárás most').click()
    expect(display.get_by_text('Mindjárt kiderül', exact=False)).to_be_visible(timeout=8000)
    assert 'Pizza' not in display.locator('body').inner_text()
    teacher.get_by_text('Jóváhagyás és pontozás').click()
    expect(display.locator('.bar').first).to_be_visible(timeout=8000)
    assert teacher.locator('.preview').text_content() not in display.locator('body').inner_text()
    if n == 9:
        expect(display.locator('.bar.point')).to_contain_text('56%')
        expect(display.locator('.transfer')).to_be_visible(timeout=4000)
        expect(display.locator('.skip')).to_be_hidden(timeout=3000)
        fit(display, SCREENS[0])
        shot(display,'eredmeny')
        for r in range(2,6):
            rpc('host_next', p_token=token, p_round=r-1, p_qid=f'T{r}', p_question=['Mit ennél a strandon?', 'Mit rendelnél egy bulira?', 'Mit ennél vacsorára?', 'Mi a kedvenc ételed?'][r-2])
            for i, t in enumerate(bots):
                rpc('submit', p_token=t, p_round=r, p_text='Pizza' if i<2 else 'Gyros' if i<4 else 'Hamburger' if i<6 else 'Tészta')
            rpc('host_close', p_token=token, p_round=r)
            rpc('host_approve', p_token=token, p_round=r)
        expect(display.locator('.prize')).to_have_text('1 pont', timeout=8000)
        expect(display.locator('.winner')).to_contain_text('Anna')
        expect(display.locator('.confetti')).to_be_attached()
        display.wait_for_timeout(1150)
        shot(display, 'gyozelem')
    else:
        expect(display.locator('.bar.point')).to_have_count(0)
        expect(display.locator('.bar .pct').first).to_have_text('50%')
        if n == 30:
            expect(display.locator('.skip')).to_have_count(0)
            assert not display.evaluate('document.getAnimations().length')
        else:
            display.locator('.skip').click()
            expect(display.locator('.reveal')).to_have_count(0)
        rpc('host_end', p_token=token)
        expect(display.locator('.finale')).to_contain_text('hivatalos győztes nélkül', timeout=8000)
        expect(display.locator('.confetti')).to_have_count(0)
    rpc('host_delete', p_token=token)
    teacher.context.close()
    mobile.context.close()
    print(n, 'játékos – sikeres', flush=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    api = pw.request.new_context()
    offline(browser)
    for count in (9,12,30,40):
        run(browser, api, count)
    assert not errors, errors
    browser.close()
