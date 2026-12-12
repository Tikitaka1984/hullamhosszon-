"""Kategóriaváltás és készletkezelés a kiadott HTML-ben és a telefonos kliensben."""
from pathlib import Path
from subprocess import check_output
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
phone = root / 'public/telefon'
special = ['Harry Potter', 'Marvel', 'Karácsony', 'Évszakok és ünnepek']
legacy = check_output(['git', 'show', '8eb92bb273b9eff1ee0ff3f68465544b69be0805:public/index.html'], cwd=root)


def serve(route):
    name = route.request.url.split('/')[-1].split('?')[0] or 'index.html'
    if name == 'config.js':
        route.fulfill(content_type='application/javascript', body=(root / 'demo/engine.js').read_text() + """
            window.CONFIG={SUPABASE_URL:location.origin,SUPABASE_KEY:'local'};
            let engine;
            window.fetch=async (url, opts)=>{
              engine ??= createEngine();
              const fn=url.split('/').pop();
              const result=engine.call(fn,JSON.parse(opts.body));
              if(fn==='eh_create_room') for(let i=0;i<5;i++)
                engine.call('eh_join',{p_code:result.code,p_nickname:'J'+i});
              return new Response(JSON.stringify(result));
            };
        """)
    elif (phone / name).is_file():
        route.fulfill(path=phone / name)
    else:
        route.abort()


def classroom(page):
    page.get_by_role('button', name='Tantermi játék').click()
    page.fill('#count','6')
    page.get_by_text('Számozott diáklista készítése').click()


def start_config(page):
    page.select_option('#mode','rounds')
    page.fill('#rounds','50')


def saved_game(browser):
    page = browser.new_page()
    page.context.set_offline(True)
    page.route('https://old.test/', lambda r: r.fulfill(content_type='text/html', body=legacy))
    page.goto('https://old.test/')
    classroom(page)
    start_config(page)
    page.get_by_text('Játék létrehozása').click()
    page.select_option('#cat','Iskolai hétköznapok')
    question = page.locator('.preview').text_content()
    page.get_by_text('Játék indítása').click()
    page.unroute('https://old.test/')
    page.route('https://old.test/', lambda r: r.fulfill(path=root/'public/index.html'))
    page.reload()
    expect(page.locator('.question')).to_have_text(question)
    expect(page.locator('.gameProgress')).to_contain_text('1 / 50')
    page.get_by_text('Kérdés átugrása').click()
    page.get_by_text('Tanári előnézet megnyitása').click()
    expect(page.locator('#cat')).to_have_value('Iskolai élet')
    page.evaluate("localStorage.eh_cat='Képzeletbeli helyzetek'")
    page.reload()
    page.get_by_text('Tanári előnézet megnyitása').click()
    expect(page.locator('#cat')).to_have_value('')
    expect(page.get_by_text('A korábbi kategória helyett',exact=False)).to_be_visible()
    print('2.1-es mentés, átnevezett és megszűnt kategória rendben')
    page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    saved_game(browser)
    for offline in [True, False]:
        page = browser.new_page()
        page.set_default_timeout(15000)
        page.add_init_script("localStorage.eh_cat='Marvel'")
        if offline:
            page.context.set_offline(True)
            page.route('https://game.test/', lambda r: r.fulfill(path=root / 'public/index.html'))
            page.goto('https://game.test/')
            classroom(page)
            start_config(page)
            page.get_by_text('Játék létrehozása').click()
        else:
            page.route('**/*', serve)
            page.goto('https://game.test/#tanar')
            page.fill('#pw', 'teszt-jelmondat-123')
            start_config(page)
            page.get_by_role('button', name='Új szoba').click()
        cat = page.locator('#cat')
        expect(cat).to_have_value('')
        preview = page.locator('.preview')
        bank = {q['text']: q['category'] for q in page.evaluate('QUESTIONS')}
        assert bank[preview.text_content()] not in special
        shuffle = page.get_by_text('Másik kérdés')
        warning = page.locator('#cat').locator('..').locator('.limitWarning')
        for name in sorted(set(bank.values())) + ['']:
            cat.select_option(name)
            n = list(bank.values()).count(name) if name else 430
            if n < 50:
                expect(warning).to_contain_text(f'{n} kérdés')
            else:
                expect(warning).to_be_empty()
            before = preview.text_content()
            shuffle.click()
            after = preview.text_content()
            assert before != after
            for question in (before, after):
                assert (bank[question] == name if name else bank[question] not in special)
        # Egyetlen tételre rövidített tesztkategória, az utolsó kérdés átugrása után üres.
        page.evaluate("""() => {
          const last=QUESTIONS.find(q=>q.category==='Harry Potter');
          window.QUESTIONS=QUESTIONS.filter(q=>q.category!=='Harry Potter'||q===last);
        }""")
        cat.select_option('Harry Potter')
        expect(shuffle).to_be_disabled()
        chosen = preview.text_content()
        page.get_by_text('Játék indítása').click()
        expect(page.locator('.question').first).to_have_text(chosen)
        page.get_by_text('Kérdés átugrása').click()
        if offline:
            page.get_by_text('Tanári előnézet megnyitása').click()
        expect(page.get_by_role('button', name='Elfogytak a kérdések', exact=False)).to_be_disabled()
        cat.select_option('Iskolai élet')
        expect(page.get_by_text('Következő kérdés')).to_be_enabled()
        page.select_option('#qsource','own')
        page.fill('#own','Egyedi kérdés?')
        page.get_by_text('Következő kérdés').click()
        expect(page.locator('.question').first).to_have_text('Egyedi kérdés?')
        print('Tanterem' if offline else 'Telefon', '– 18 kategória, általános mód, kimerülés és saját kérdés rendben')
        page.close()
    browser.close()
