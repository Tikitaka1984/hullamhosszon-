"""Kategóriaváltás és újrasorsolás hálózat nélkül, mindkét kiadásban."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
phone = root / 'public/telefon'
special = ['Harry Potter', 'Marvel', 'Karácsony', 'Évszakok és ünnepek']


def serve(route):
    name = route.request.url.split('/')[-1].split('?')[0] or 'index.html'
    if name == 'config.js':
        route.fulfill(content_type='application/javascript', body=(root / 'demo/engine.js').read_text() + """
            window.CONFIG={SUPABASE_URL:location.origin,SUPABASE_KEY:'local'};
            const engine=createEngine();
            window.fetch=async (url, opts)=>new Response(JSON.stringify(
              engine.call(url.split('/').pop(),JSON.parse(opts.body))));
        """)
    elif (phone / name).is_file():
        route.fulfill(path=phone / name)
    else:
        route.abort()


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for offline in [True, False]:
        page = browser.new_page()
        page.set_default_timeout(15000)
        page.add_init_script("localStorage.eh_cat='Marvel'")
        if offline:
            page.context.set_offline(True)
            page.route('https://game.test/', lambda r: r.fulfill(path=root / 'tanterem/egy-hullamhosszon-tantermi.html'))
            page.goto('https://game.test/')
            page.get_by_role('button', name='Tantermi játék').click()
            page.locator('#count').fill('6')
            page.get_by_text('Számozott diáklista készítése').click()
            page.get_by_text('Játék létrehozása').click()
            toggle = page.get_by_text('Tanári előnézet megnyitása')
            if toggle.count():
                toggle.click()
        else:
            page.route('**/*', serve)
            page.goto('https://game.test/#tanar')
            page.fill('#pw', 'teszt-jelmondat-123')
            page.get_by_role('button', name='Új szoba').click()
        cat = page.locator('#cat')
        expect(cat).to_have_value('')
        preview = page.locator('.preview')
        bank = {q['text']: q['category'] for q in page.evaluate('QUESTIONS')}
        assert bank[preview.text_content()] not in special
        for name in sorted(set(bank.values())) + ['']:
            cat.select_option(name)
            before = preview.text_content()
            page.get_by_text('Másik kérdés').click()
            after = preview.text_content()
            assert before != after
            for question in (before, after):
                assert (bank[question] == name if name else bank[question] not in special)
        print('Tanterem' if offline else 'Telefon', '– 18 kategória és általános mód rendben')
        page.close()
    browser.close()
