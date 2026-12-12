# Egyetlen önálló HTML-oldalt készít az éles felületből + demó-motorból.
import re, json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
rd = lambda p: (root / p).read_text(encoding='utf-8')
app = rd('web/app.js')

def rep(a, b, count=1):
    global app
    assert app.count(a) == count, (a, app.count(a))
    app = app.replace(a, b)

# 1) adatbázis helyett memóriamotor, 2) tárolás nélkül
start, end = app.index('  async function rpc('), app.index('  // Lekérdező ciklus')
app = app[:start] + '  async function rpc(fn, args) { return window.DEMO.call(fn, args); }\n\n' + app[end:]
start, end = app.index('  const store = {'), app.index('  // DOM-segéd')
app = app[:start] + '''  const mem = new Map();
  const store = { get: k => mem.has(k) ? mem.get(k) : null, set: (k, v) => mem.set(k, v), del: k => mem.delete(k) };

''' + app[end:]
# 3) a keretben a confirm() nem működik: saját párbeszédablak
rep("() => { if (confirm(p.nickname + ' eltávolítása?')) act('eh_host_kick', { p_player: p.id }); }",
    "async () => { if (await window.DEMO.ask(p.nickname + ' eltávolítása?')) act('eh_host_kick', { p_player: p.id }); }")
rep("() => { if (confirm('Biztosan befejezi a játékot?')) act('eh_host_end', {}); }",
    "async () => { if (await window.DEMO.ask('Biztosan befejezi a játékot?')) act('eh_host_end', {}); }")
rep("if (!confirm('A szoba", "if (!await window.DEMO.ask('A szoba")
# 4) hivatkozások helyett nézetváltás
rep("h('a', { href: displayUrl, target: '_blank', rel: 'noopener' }, 'Kivetítő megnyitása új ablakban')",
    "h('button', { type: 'button', class: 'secondary', onclick: () => window.DEMO.view('display') }, 'Kivetítő megnyitása')")
rep("h('a', { href: '#tanar' }, 'Tanári belépés')",
    "h('button', { type: 'button', class: 'secondary small', onclick: () => window.DEMO.view('host') }, 'Tanári belépés')")
rep("value: new URLSearchParams(location.search).get('szoba') || ''", "value: window.DEMO.code()")
rep("'Diákok: ' + baseUrl() + '?szoba=' + s.code", "'Az éles változatban itt jelenik meg a diákok belépési linkje.'")
rep("const url = baseUrl() + '?szoba=' + s.code;", "")
rep("const qr = window.qrcode(0, 'M'); qr.addData(url); qr.make();", "")
rep("box.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 24, scalable: true });", "box.textContent = 'QR-kód helye (az éles változatban)';")
rep("h('p', { class: 'center' }, baseUrl())", "h('p', { class: 'center note' }, 'Demó: a QR-kód és a szobakód telefonról nem használható.')")
rep("h('label', { for: 'pw' }, 'Tanári jelmondat'), pass,",
    "h('label', { for: 'pw' }, 'Tanári jelmondat (a demóban üresen hagyható)'), pass,")
rep("[20, 30, 45, 60, 10]", "[60, 20, 30, 45, 10]")
# saját kérdéshez a tanár adhat válaszlehetőségeket a szimulált diákoknak (csak a demóban)
rep("h('label', { for: 'own' }, 'Írja be a kérdéseket, soronként egyet'), own, info);",
    "h('label', { for: 'own' }, 'Írja be a kérdéseket, soronként egyet'), own, info,\n      h('label', { for: 'words' }, 'Csak a demóban: mit válaszoljanak a szimulált diákok a következő kérdésre? (legfeljebb 4 válasz, vesszővel; elhagyható)'), words);")
rep("    const info = h('p', { class: 'note' });",
    "    const info = h('p', { class: 'note' });\n    const words = h('input', { type: 'text', id: 'words', placeholder: 'pl. foci, beszélgetés, evés', oninput: (e) => { window.DEMO.words = e.target.value; } });")
rep("return { el, update(s) { state = s; paint(); } };", "return { el, update(s) { state = s; words.value = window.DEMO.words; paint(); } };")
rep("    const btn = h('button', { type: 'submit' }, 'Új szoba');",
    "    const count = h('input', { type: 'number', id: 'count', min: '4', max: '39', step: '1', inputmode: 'numeric', value: String(window.DEMO.count) });\n    const btn = h('button', { type: 'submit' }, 'Új szoba');")
rep("e.preventDefault(); btn.disabled = true;\n        try {\n          const r = await rpc('eh_create_room'",
    "e.preventDefault();\n        const n = Number(count.value);\n        if (!Number.isInteger(n) || n < 4 || n > 39) return toast('A szimulált diákok száma 4 és 39 közötti egész szám legyen.');\n        window.DEMO.count = n; btn.disabled = true;\n        try {\n          const r = await rpc('eh_create_room'")
rep("      h('label', { for: 'secs' }, 'Válaszadási idő'), secs,",
    "      h('label', { for: 'secs' }, 'Válaszadási idő'), secs,\n      h('label', { for: 'count' }, 'Szimulált diákok száma (4–39, csak a demóban)'), count,")
# 5) útvonalak helyett demó-nézetek
app = app[:app.index('  /* ---------------- Útvonal')] + '''  /* ---------------- Demó-nézetek ---------------- */
  window.DEMO.mount = (view) => {
    stop();
    toastBox.hidden = true;
    document.body.classList.toggle('wide', view === 'display');
    window.scrollTo(0, 0);
    if (view === 'host') { const t = store.get('eh_host'); return t ? hostGame(t) : hostLogin(); }
    if (view === 'display') {
      const room = window.DEMO.room();
      if (room) return display(room.display);
      app.replaceChildren(...title(), sheep(), card(h('p', { class: 'center' }, 'Előbb a „Tanár” nézetben nyisson új szobát.')));
      return;
    }
    const t = store.get('eh_player');
    return t ? playerGame(t) : playerJoin();
  };
  window.DEMO.reset = () => {
    stop();
    const keep = ['eh_own', 'eh_source', 'eh_limits'].filter(k => mem.has(k)).map(k => [k, mem.get(k)]);
    mem.clear();
    for (const [k, v] of keep) mem.set(k, v);
  };
  window.DEMO.view('host');
})();
'''

# Demó-kérdések: 30 db az eredeti 200-ból és a 30 új, ezekhez van szimulált válasz (az első a leggyakoribb)
A = {
 'Q002':'toll|radír|ceruza|vonalzó', 'Q003':'beszélgetés|evés|telefonozás|pihenés', 'Q004':'pizza|szendvics|melegszendvics|csoki',
 'Q022':'sonka|sajt|gomba|szalámi', 'Q023':'csoki|vanília|eper|puncs', 'Q024':'nutella|lekvár|kakaó|túró',
 'Q042':'zokni|távirányító|kulcs|hajgumi', 'Q043':'zseblámpa|telefon|gyertya|elemlámpa', 'Q048':'fekete|fehér|kék|piros',
 'Q062':'Monopoly|Activity|sakk|Uno', 'Q063':'vígjáték|horror|akció|animáció', 'Q067':'oroszlán|majom|zsiráf|elefánt',
 'Q082':'galamb|kutya|ló|gepárd', 'Q083':'lajhár|macska|medve|koala', 'Q087':'rózsa|tulipán|napraforgó|margaréta',
 'Q101':'repülés|láthatatlanság|teleportálás|gondolatolvasás', 'Q102':'tengerpartra|a múltba|mesevilágba|az űrbe', 'Q103':'zöld|kék|lila|piros',
 'Q124':'csengő|pittyegés|madárcsicsergés|kacsahápogás', 'Q125':'róka|panda|macska|sárkány', 'Q127':'fekete|ezüst|kék|neonzöld',
 'Q141':'Görögország|Horvátország|Olaszország|Spanyolország', 'Q143':'törölköző|naptej|napszemüveg|labda', 'Q145':'Bécs|Prága|Róma|Párizs',
 'Q161':'foci|kosárlabda|röplabda|kézilabda', 'Q163':'piros|kék|fekete|zöld', 'Q164':'polip|macska|gorilla|medve',
 'Q182':'banánhéj|lufi|sajt|spagetti', 'Q183':'répa|hajszárító|naptej|fagyi', 'Q184':'banán|ananász|hot dog|uborka',
  'Q201':'kakaó|tea|kávé|egyik sem', 'Q202':'tengerpartra|hegyekbe|nagyvárosba|haza', 'Q203':'repülővel|autóval|vonattal|hajóval', 'Q204':'chips|csoki|gumicukor|keksz', 'Q205':'kutyát|macskát|nyulat|halat', 'Q206':'este|délután|reggel|soha', 'Q207':'űrhajóssal|élsportolóval|séffel|senkivel', 'Q208':'az ókorba|a középkorba|a reformkorba|egyikbe sem', 'Q209':'kést|gyufát|kötelet|telefont', 'Q210':'bowling|mozi|kirándulás|szabadulószoba', 'Q211':'bagoly|bálna|borz|bivaly', 'Q212':'Pécs|Pápa|Paks|Pásztó', 'Q213':'eper|alma|cseresznye|málna', 'Q214':'Mátyás király|Szent István|IV. Béla|Nagy Lajos', 'Q215':'Petőfi Sándor|Arany János|Ady Endre|József Attila', 'Q216':'hűtő|kanál|tűzhely|só', 'Q217':'sárkány|tündér|törpe|egyszarvú', 'Q218':'mosogatás|porszívózás|vasalás|ablakmosás', 'Q219':'labda|tányér|óra|kerék', 'Q220':'rendőr|tűzoltó|pilóta|katona', 'Q221':'4|8|6|3', 'Q222':'30|20|60|45', 'Q223':'2|3|4|1', 'Q224':'14|10|7|30', 'Q225':'3|2|5|1', 'Q226':'3|4|5|2', 'Q227':'5|4|6|3', 'Q228':'5|10|2|24', 'Q229':'3|5|2|10', 'Q230':'1|10|18|5'}
all_q = json.loads('[' + rd('web/questions.js').split('= [', 1)[1].rsplit('];', 1)[0] + ']')
qs = [q for q in all_q if q['id'] in A]
assert len(qs) == 60

demo_js = '''
(() => {
  const NAMES = ('Luca Marci Zsófi Bence Hanna Dávid Anna Máté Lili Levente Réka Ádám Boglárka Dani Eszter Gergő Fanni Balázs Nóra Kristóf ' +
    'Petra Milán Dorka Zalán Vivien Áron Jázmin Botond Kata Noel Emma Márk Laura Olivér Panna Roland Sára Tamás Viki').split(' ');
  const ANSWERS = %s;
  let engine = createEngine(), timers = [], bots = [], botRounds = 0;
  const later = (ms, f) => timers.push(setTimeout(() => { try { f(); } catch (e) { /* lezárt kör vagy eltávolított bot */ } }, ms));
  const pick = (list) => { const x = Math.random(); return list[x < .62 ? 0 : x < .82 ? 1 : x < .93 ? 2 : 3]; };

  function plan(list) {
    const [a, b, c, d] = list;
    // Az első körben rögzített minta: látszik a „hasonló” jelzés és a bárány mozgása
    if (botRounds++ === 0) {
      const rest = bots.length - 2, nb = rest < 4 ? 0 : Math.max(2, Math.floor(rest * 0.4));
      return [...Array(rest - nb).fill(a), a + '!', ...Array(nb).fill(b), c];
    }
    const out = Array.from({ length: bots.length }, () => pick(list));
    if (Math.random() < .45) { for (let i = 0; i < out.length; i++) if (out[i] === d) out[i] = a; out[Math.floor(Math.random() * out.length)] = d; }
    if (out.length > 6) for (let i = 0; i < out.length; i++) {
      const x = Math.random();
      if (out[i] !== d && x < .12) out[i] = x < .06 ? out[i] + '!' : out[i][0].toUpperCase() + out[i].slice(1);
    }
    return out;
  }

  const DEMO = window.DEMO = {
    count: 6,
    words: '',
    call(fn, args) {
      const before = fn === 'eh_host_next' ? DEMO.room()?.round : null;
      const result = engine.call(fn, args);
      if (fn === 'eh_create_room') {
        const code = result.code;
        const gap = Math.min(450, 3000 / DEMO.count);
        bots = Array(DEMO.count).fill(null); botRounds = 0;
        NAMES.slice(0, DEMO.count).forEach((n, i) => later(500 + i * gap, () => { bots[i] = engine.call('eh_join', { p_code: code, p_nickname: n }).token; }));
      }
      if (fn === 'eh_host_next') {
        const room = DEMO.room();
        if (room && room.round !== before) {
          let list = ANSWERS[args.p_qid];
          if (!list) {
            const given = [...new Set(DEMO.words.split(',').map(w => w.trim().slice(0, 70)).filter(Boolean))];
            list = given.concat(['A válasz', 'B válasz', 'C válasz', 'D válasz']).slice(0, 4);
            DEMO.words = '';
          }
          const words = plan(list), round = room.round;
          bots.forEach((token, i) => later(700 + Math.random() * 3300, () => engine.call('eh_submit', { p_token: token, p_round: round, p_text: words[i] })));
        }
      }
      return result;
    },
    room: () => engine.rooms[engine.rooms.length - 1],
    code: () => DEMO.room()?.code || '',
    ask(text) {
      return new Promise((done) => {
        const dlg = document.getElementById('ask');
        document.getElementById('ask-text').textContent = text;
        dlg.hidden = false;
        const close = (v) => { dlg.hidden = true; done(v); };
        document.getElementById('ask-yes').onclick = () => close(true);
        document.getElementById('ask-no').onclick = () => close(false);
        document.getElementById('ask-no').focus();
      });
    },
    view(name) {
      for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === name));
      DEMO.mount(name);
    },
    restart() {
      timers.forEach(clearTimeout); timers = []; bots = []; engine = createEngine();
      DEMO.reset(); DEMO.view('host');
    }
  };
  // Egyes keretek tiltják a natív űrlapküldést, ezért a submit eseményt mi váltjuk ki
  const submit = (form) => { const btn = form.querySelector('[type=submit]'); if (btn && !btn.disabled) form.dispatchEvent(new Event('submit', { cancelable: true })); };
  document.addEventListener('click', (e) => {
    const s = e.target.closest('form [type=submit]');
    if (s) { e.preventDefault(); submit(s.form); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('form input')) { e.preventDefault(); submit(e.target.form); }
  });
  document.addEventListener('click', (e) => {
    const v = e.target.closest('[data-view]');
    if (v) DEMO.view(v.dataset.view);
  });
  document.getElementById('restart').addEventListener('click', async () => { if (await DEMO.ask('Újrakezdi a demót?')) DEMO.restart(); });
})();
''' % json.dumps({k: v.split('|') for k, v in A.items()}, ensure_ascii=False)

css = re.sub(r'/\* fonts-start.*?fonts-end \*/\n', '', rd('web/style.css'), flags=re.S) + '''
.demobar{position:sticky;top:0;z-index:5;background:var(--bg);color:var(--ink);padding:8px 10px;text-align:center;border-bottom:3px solid var(--ink)}
.demobar nav{display:flex;gap:6px;justify-content:center;flex-wrap:wrap}
.demobar button{background:var(--bg);color:var(--ink);min-height:44px;padding:6px 14px;border-width:2px;border-radius:12px;box-shadow:none}
.demobar button[aria-pressed=true]{background:var(--purple);color:#fff}
.demobar p{margin:6px 0 0;font-size:.8rem}
.qr{margin:0 auto;border:3px dashed #8a93a6;border-radius:12px;min-height:150px;display:flex;align-items:center;justify-content:center;text-align:center;padding:12px;color:var(--ink)}
@media (max-width:480px){.demobar nav{flex-wrap:nowrap;gap:4px}.demobar button{padding:6px 8px;font-size:.85rem;margin:0;width:auto}.demobar p{font-size:.72rem}}
#ask{position:fixed;inset:0;z-index:10;background:rgba(23,18,15,.75);display:flex;align-items:center;justify-content:center;padding:20px}
#ask[hidden]{display:none}
#ask .card{max-width:420px}
body.wide .question{font-size:clamp(1.5rem,3.2vw,3rem)}
body.wide .code{font-size:clamp(2.4rem,6vw,5rem)}
body.wide .card{font-size:clamp(1.05rem,2vw,1.5rem)}
'''
safe = lambda s: s.replace('</script', '<\\/script')
scripts = [rd('web/studio.js'), rd('web/limits.js'), rd('demo/engine.js'),
           'window.CONFIG={};window.QUESTIONS=' + json.dumps(qs, ensure_ascii=False) + ';',
           demo_js, app]
html = '''<!DOCTYPE html>
<html lang="hu">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Egy hullámhosszon! – demó</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;600;700;800&amp;display=swap">
<style>
''' + css + '''</style>
</head>
<body>
<header class="demobar">
  <nav aria-label="Nézetváltás">
    <button type="button" data-view="host">Tanár</button>
    <button type="button" data-view="display">Kivetítő</button>
    <button type="button" data-view="player">Diák</button>
    <button type="button" id="restart">Újrakezdés</button>
  </nav>
  <p><strong>Demó:</strong> szimulált diákok, 60 beépített kérdés. Telefonok nem csatlakozhatnak; a frissítés törli a játékot.</p>
</header>
<main id="app" aria-live="polite"></main>
<div id="toast" role="alert" hidden></div>
<div id="ask" role="dialog" aria-modal="true" aria-labelledby="ask-text" hidden><div class="card"><p id="ask-text"></p><div class="row"><button type="button" id="ask-yes">Igen</button><button type="button" class="secondary" id="ask-no">Mégse</button></div></div></div>
''' + ''.join('<script>\n' + safe(s) + '\n</script>\n' for s in scripts) + '</body>\n</html>\n'
(root / 'demo/egy-hullamhosszon-demo.html').write_text(html, encoding='utf-8')
print(len(html), 'karakter')
