# Egyeszközös tantermi változat: egyetlen önálló HTML-oldal, hálózati adatbázis nélkül.
import base64, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
rd = lambda p: (root / p).read_text(encoding='utf-8')
web = rd('web/app.js')

def cut(a, b):
    assert web.count(a) == 1 and web.count(b) == 1, (a, b)
    return web[web.index(a):web.index(b)]

# Közös elemek az éles felületből: segédek, eredménysávok, kérdésválasztó, tömörített moderálás
helpers = cut('  const MODES = ', '  async function rpc(')
questions = cut('  function nextQuestion(', '  function hostGame(token)')
moderation = cut('        const groups = new Map();\n        for (const a of s.answers)',
                 "        out.push(card(h('p', { class: 'question' }, s.question),\n          h('p', { class: 'note' }, 'A tanári képernyőn")
assert moderation.count('refresh') == 0 and "act('eh_host_split'" in moderation
local = rd('tanterem/app.js')
assert local.count('/*MODERALAS*/') == 1
app = ("(() => {\n  const app = document.getElementById('app');\n  const toastBox = document.getElementById('toast');\n"
       + helpers + questions + local.replace('/*MODERALAS*/', moderation.rstrip()))

# Beágyazott betűkészlet az önálló, hálózat nélküli kiadáshoz.
css = rd('web/style.css')
for font in (root/'web/fonts').glob('*.woff2'):
    css = css.replace('fonts/'+font.name,'data:font/woff2;base64,'+base64.b64encode(font.read_bytes()).decode())
css += '/* '+rd('web/fonts/OFL.txt')+' */'
safe = lambda s: s.replace('</script', '<\\/script')
scripts = [rd('web/studio.js'), rd('web/limits.js'), rd('demo/engine.js'), rd('web/questions.js'), app]
html = '''<!DOCTYPE html>
<html lang="hu">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Egy hullámhosszon! 2.2 – Question Bank Edition</title>
<style>
''' + css + '''</style>
</head>
<body>
<main id="app" aria-live="polite"></main>
<div id="toast" role="alert" hidden></div>
<div id="ask" role="dialog" aria-modal="true" aria-labelledby="ask-text" hidden><div class="card"><p id="ask-text"></p><div class="row"><button type="button" id="ask-yes">Igen</button><button type="button" class="secondary" id="ask-no">Mégse</button></div></div></div>
''' + ''.join('<script>\n' + safe(s) + '\n</script>\n' for s in scripts) + '</body>\n</html>\n'
(root / 'tanterem/egy-hullamhosszon-tantermi.html').write_text(html, encoding='utf-8')
(root / 'tanterem/app.built.js').write_text(app, encoding='utf-8')
print(len(html), 'karakter')
