# Egyeszközös tantermi változat: egyetlen önálló HTML-oldal, hálózati adatbázis nélkül.
import re, pathlib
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

css = re.sub(r'/\* fonts-start.*?fonts-end \*/\n', '', rd('web/style.css'), flags=re.S) + '''
main{max-width:1100px}
.question{font-size:clamp(1.7rem,3.4vw,3rem)}
.timer{font-size:clamp(2.4rem,5vw,4rem)}
.card ol{margin:0;padding-left:1.3em}
.row.mid{justify-content:center}
.row.end{justify-content:flex-end}
.entry{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:0 16px}
.entry>div{border-radius:14px;padding:0 4px 4px}
.entry>div.sel{background:var(--lilac)}
.entry input{scroll-margin-bottom:170px}
.quick{position:sticky;bottom:0;z-index:2;background:#fff;border-top:3px solid var(--ink);margin:14px -18px 0;padding:6px 18px 10px;max-height:150px;overflow:auto}
.quick p{margin:0 0 6px}
.chiprow{display:flex;flex-wrap:wrap;gap:8px}
.chiprow button{min-height:40px;overflow-wrap:anywhere}
.scores{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:0 24px;align-items:start}
.winner{font-size:clamp(1.6rem,3vw,2.6rem)}
.sheep-note{font-size:1.2rem}
#ask{position:fixed;inset:0;z-index:10;background:rgba(23,18,15,.75);display:flex;align-items:center;justify-content:center;padding:20px}
#ask[hidden]{display:none}
#ask .card{max-width:420px}
'''
safe = lambda s: s.replace('</script', '<\\/script')
scripts = [rd('demo/engine.js'), rd('web/questions.js'), app]
html = '''<!DOCTYPE html>
<html lang="hu">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Egy hullámhosszon! – tantermi játék</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;600;700;800&amp;display=swap">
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
