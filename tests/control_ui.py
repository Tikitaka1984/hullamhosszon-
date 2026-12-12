"""Playwright ellenőrzés a helyi devserverrel. A képek célmappája az első argumentum."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect

out = Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/control')
out.mkdir(parents=True, exist_ok=True)
root = Path(__file__).resolve().parents[1]
url = 'http://localhost:8787/'
expect.set_options(timeout=12000)


def shot(page, name):
    page.screenshot(path=out / (name+'.jpg'), quality=88, full_page=True, animations='disabled')


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    errors = []
    page = browser.new_page(viewport={'width':1366,'height':920})
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('https://offline.test/', lambda r: r.fulfill(path=root/'public/index.html'))
    page.context.set_offline(True)
    page.goto('https://offline.test/')
    page.get_by_text('Tantermi játék',exact=True).click()
    expect(page.locator('#points')).to_have_value('8')
    page.select_option('#mode','combined')
    expect(page.locator('#rounds')).to_have_value('10')
    page.get_by_role('button',name='15 kör',exact=True).click()
    page.get_by_role('button',name='Győzelmi ponthatár növelése').click()
    expect(page.locator('#points')).to_have_value('9')
    page.get_by_role('button',name='Győzelmi ponthatár csökkentése').click()
    page.reload()
    page.get_by_text('Tantermi játék',exact=True).click()
    expect(page.locator('#mode')).to_have_value('combined')
    expect(page.locator('#rounds')).to_have_value('15')
    shot(page,'tanari-beallitas')
    page.fill('#count','6')
    page.get_by_text('Számozott diáklista készítése').click()
    page.fill('#rounds','1.5')
    page.get_by_text('Játék létrehozása').click()
    expect(page.locator('#toast')).to_contain_text('egész')
    page.fill('#rounds','1')
    expect(page.locator('.limitWarning')).to_contain_text('magasabb')
    page.get_by_text('Játék létrehozása').click()
    page.get_by_text('Játék indítása').click()
    expect(page.locator('.gameProgress')).to_contain_text('Utolsó forduló')
    page.get_by_text('Kérdés átugrása').click()
    page.get_by_text('Tanári előnézet megnyitása').click()
    page.locator('.limitsEdit summary').click()
    page.fill('#rounds','50')
    page.fill('#points','12')
    page.get_by_text('Határok mentése').click()
    page.reload()
    expect(page.locator('.gameProgress')).to_contain_text('0 / 50')
    expect(page.locator('.gameProgress')).to_contain_text('12 pont')
    page.get_by_text('Tanári előnézet megnyitása').click()
    page.select_option('#cat','Ételek és italok')
    expect(page.locator('#cat').locator('..').locator('.limitWarning')).to_contain_text('50 körre')
    page.set_viewport_size({'width':360,'height':800})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    print('Offline beállítás, mentés, módosítás, készletjelzés rendben')
    page.close()

    for mode in ['rounds','points','combined']:
        ctx=browser.new_context(viewport={'width':1366,'height':768})
        teacher=ctx.new_page()
        teacher.on('pageerror', lambda e: errors.append(str(e)))
        teacher.goto(url+'#tanar')
        teacher.fill('#pw','teszt-jelmondat-123')
        teacher.select_option('#mode',mode)
        if mode!='points':
            teacher.fill('#rounds','15')
        teacher.select_option('#secs','60')
        teacher.get_by_text('Új szoba').click()
        code=teacher.locator('.code').inner_text()
        token=teacher.evaluate('localStorage.eh_host')

        def rpc(fn,**args):
            res=ctx.request.post(url+'rest/v1/rpc/eh_'+fn,data=args)
            assert res.ok,res.text()
            return res.json() if res.body() else None

        def host(fn,**args):
            return rpc('host_'+fn,p_token=token,**args)

        players=[rpc('join',p_code=code,p_nickname=n)['token'] for n in ['Anna','Márk','Csilla','Bence','Lili','Dani']]
        for i in range(3):
            host('next',p_round=i,p_qid='T'+str(i),p_question='Mi a legjobb reggeli?')
            for j,t in enumerate(players):
                rpc('submit',p_token=t,p_round=i+1,p_text='tojás' if j<4 else 'alma')
            host('close',p_round=i+1)
            host('approve',p_round=i+1)
        expect(teacher.locator('.limitsEdit')).to_be_visible()
        teacher.locator('.limitsEdit summary').click()
        expect(teacher.locator('#mode')).to_have_count(0)
        if mode!='points':
            teacher.fill('#rounds','3')
            expect(teacher.locator('.limitsEdit .limitWarning')).to_contain_text('Legalább')
            teacher.fill('#rounds','10')
        if mode!='rounds':
            teacher.fill('#points','3')
            expect(teacher.locator('.limitsEdit .limitWarning')).to_contain_text('Csökkentéskor')
            teacher.fill('#points','10')
        teacher.get_by_text('Határok mentése').click()
        expect(teacher.locator('.gameProgress')).to_contain_text('10')
        teacher.reload()
        expect(teacher.locator('.gameProgress')).to_contain_text('10')
        with ctx.expect_page() as opened:
            teacher.get_by_text('Kivetítő megnyitása', exact=False).click()
        display=opened.value
        display.on('pageerror', lambda e: errors.append(str(e)))
        host('next',p_round=3,p_qid='T3',p_question='Melyik étel fogyna el leggyorsabban egy iskolai büfében?')
        for t in players[:4]:
            rpc('submit',p_token=t,p_round=4,p_text='pizza')
        expect(display.locator('.meter')).to_contain_text('4 / 6')
        expect(display.locator('.gameProgress')).to_contain_text('10')
        assert 'Anna' not in display.locator('body').inner_text()
        shot(display,mode)
        student=browser.new_page(viewport={'width':360,'height':800})
        student.add_init_script("localStorage.eh_player='"+players[-1]+"'")
        student.goto(url)
        expect(student.locator('#ans')).to_be_visible()
        expect(student.locator('.gameProgress')).to_contain_text('10')
        assert student.evaluate('document.documentElement.scrollWidth <= innerWidth')
        student.close()
        host('delete')
        ctx.close()
        print(mode, 'rendben')
    assert not errors,errors
    browser.close()
