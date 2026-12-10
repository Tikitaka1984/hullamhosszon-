/* Egy hullámhosszon! – tanári, kivetítő- és diáknézet */
(() => {
  const app = document.getElementById('app');
  const toastBox = document.getElementById('toast');
  const CFG = window.CONFIG || {};
  const MODES = { classic: '8 pontig (klasszikus)', r10: '10 kör', r5: '5 kör' };

  // Saját tervezésű kabala (állandó, megbízható SVG)
  const SHEEP = '<svg class="sheep" viewBox="0 0 120 100" role="img" aria-label="Lila bárány">' +
    '<g fill="#7252A3"><circle cx="38" cy="42" r="20"/><circle cx="60" cy="33" r="22"/><circle cx="82" cy="43" r="20"/><circle cx="78" cy="60" r="19"/><circle cx="56" cy="64" r="21"/><circle cx="35" cy="60" r="18"/></g>' +
    '<g stroke="#2b2140" stroke-width="7" stroke-linecap="round"><path d="M45 79v13M71 79v13"/></g>' +
    '<ellipse cx="88" cy="54" rx="19" ry="22" fill="#2b2140"/><ellipse cx="70" cy="44" rx="10" ry="5" fill="#2b2140" transform="rotate(25 70 44)"/>' +
    '<circle cx="83" cy="49" r="5" fill="#fff"/><circle cx="96" cy="49" r="5" fill="#fff"/><circle cx="84" cy="50" r="2.4" fill="#111"/><circle cx="95" cy="50" r="2.4" fill="#111"/>' +
    '<path d="M83 64q7 6 13 0" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/></svg>';

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* privát mód */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* privát mód */ } }
  };

  // DOM-segéd: minden felhasználói szöveg textContentként kerül ki (XSS ellen)
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c !== false && c != null) el.append(c);
    return el;
  }
  const sheep = (hop) => {
    const d = document.createElement('div');
    d.innerHTML = SHEEP;
    if (hop) d.firstChild.classList.add('hop');
    return d.firstChild;
  };
  const card = (...k) => h('section', { class: 'card' }, ...k);
  // A lila bárány aktuális gazdája (kivetítő, diák és tanári nézet)
  const sheepBar = (name) => {
    const ic = sheep();
    return h('div', { class: 'sheepbar' }, ic, h('span', null, name ? ['A lila bárány most itt van: ', h('strong', null, name)] : 'A lila bárány még senkinél nincs.'));
  };
  const wave = () => {
    const d = document.createElement('div');
    d.innerHTML = '<svg class="wave" viewBox="0 0 342 40" aria-hidden="true"><path d="M3 20Q21 0 45 20T87 20T129 20T171 20T213 20T255 20T297 20T339 20" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>';
    return d.firstChild;
  };
  const title = () => [h('h1', null, 'Egy hullámhosszon!'), wave(), h('p', { class: 'sub' }, 'Találjátok el, mit ír a többség!')];

  // Eredménysávok: a hossz a legnagyobb csoporthoz arányos
  const resultBars = (groups) => {
    const max = Math.max(1, ...groups.map(g => g.count));
    return groups.map(g => {
      const fill = h('span', { class: 'fill', 'aria-hidden': 'true' });
      fill.style.width = Math.round(g.count / max * 100) + '%';
      return h('div', { class: 'bar' + (g.point ? ' point' : '') }, fill,
        h('span', { class: 'lbl' }, g.label), h('span', { class: 'num' }, g.count + ' fő' + (g.point ? ' • +1' : '')));
    });
  };

  let toastTimer;
  function toast(msg) {
    toastBox.textContent = msg; toastBox.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastBox.hidden = true; }, 4500);
  }

  async function rpc(fn, args) {
    const headers = { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_KEY };
    if (CFG.SUPABASE_KEY.startsWith('eyJ')) headers.Authorization = 'Bearer ' + CFG.SUPABASE_KEY;
    let res;
    try {
      res = await fetch(CFG.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/rpc/' + fn,
        { method: 'POST', headers, body: JSON.stringify(args), signal: AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined });
    } catch { throw new Error('Nincs kapcsolat a szerverrel. Próbálja újra!'); }
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) throw new Error((data && data.message) || 'Szerverhiba (' + res.status + ')');
    return data;
  }

  // Lekérdező ciklus: csak változáskor rajzol újra, így a gépelés nem vész el
  let stop = () => {};
  function poll(fetcher, render, onGone, every) {
    stop();
    let alive = true, sig = '', timer, deadline = 0, offline = false, busy = false, again = false;
    const tick = () => {
      const el = document.querySelector('[data-timer]');
      if (el) el.textContent = Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) + ' mp';
    };
    const clock = setInterval(tick, 250);
    async function run() {
      if (busy) { again = true; return; }
      busy = true; clearTimeout(timer);
      try {
        const s = await fetcher();
        if (!alive) return;
        if (offline) { offline = false; toastBox.hidden = true; }
        deadline = Date.now() + (s.remaining || 0) * 1000;
        const next = JSON.stringify({ ...s, remaining: 0 });
        if (next !== sig) { sig = next; render(s, refresh); }
        tick();
      } catch (e) {
        if (!alive) return;
        if (/NINCS_(SZOBA|JATEKOS)/.test(e.message)) { stop(); onGone(); return; }
        offline = true; toast(e.message);
      } finally { busy = false; }
      if (alive) timer = setTimeout(run, again ? 0 : every + Math.random() * 300);
      again = false;
    }
    function refresh(force) { if (force) sig = ''; return run(); }
    stop = () => { alive = false; clearTimeout(timer); clearInterval(clock); };
    run();
  }

  /* ---------------- Diák ---------------- */
  // Rövid szabályismertető a diákoknak (saját megfogalmazás)
  const rules = (open) => h('details', { class: 'card rules', open: !!open },
    h('summary', null, 'Így játssz'),
    h('ol', null,
      h('li', null, 'Minden körben kapsz egy kérdést. Titokban írj be egy rövid választ.'),
      h('li', null, 'A cél: azt írd, amit szerinted a legtöbben. Ha a legnagyobb egyező csoportban vagy (legalább ketten), +1 pont jár.'),
      h('li', null, 'Ha te vagy az egyetlen, aki egyedi választ adott, megkapod a lila bárányt. Pontot gyűjthetsz vele, de amíg nálad van, nem nyerhetsz.'),
      h('li', null, 'A bárányt akkor veszíted el, ha egy későbbi körben valaki más lesz az egyetlen kilógó válasz adója.'),
      h('li', null, 'Nyerni bárány nélkül lehet: klasszikus módban az egyedüli éllovas 8 ponttól, az 5 vagy 10 körös módban a végén a legtöbb pontot gyűjtő játékos nyer.')),
    h('p', { class: 'note' }, 'A tanár a hasonló válaszokat egy csoportba vonhatja össze.'));
  function playerJoin() {
    stop();
    const code = h('input', { type: 'text', id: 'code', maxlength: 6, autocapitalize: 'characters', autocomplete: 'off', value: new URLSearchParams(location.search).get('szoba') || '' });
    const nick = h('input', { type: 'text', id: 'nick', maxlength: 20, autocomplete: 'off' });
    const btn = h('button', { type: 'submit' }, 'Csatlakozom');
    app.replaceChildren(...title(), sheep(),
      card(h('form', {
        onsubmit: async (e) => {
          e.preventDefault(); btn.disabled = true;
          try {
            const r = await rpc('eh_join', { p_code: code.value, p_nickname: nick.value });
            store.set('eh_player', r.token); store.set('eh_room', code.value.trim().toUpperCase()); playerGame(r.token);
          } catch (err) { toast(err.message); btn.disabled = false; }
        }
      },
        h('label', { for: 'code' }, 'Szobakód'), code,
        h('label', { for: 'nick' }, 'Becenév (ne a teljes neved!)'), nick,
        h('div', { class: 'row' }, btn))),
      rules(false),
      h('p', { class: 'center note' }, h('a', { href: '#tanar' }, 'Tanári belépés')));
  }

  function playerGame(token) {
    poll(() => rpc('eh_player_state', { p_token: token }), (s, refresh) => {
      const out = [h('div', { class: 'who' }, h('strong', null, s.nickname), h('span', { class: 'pill' }, `${s.score} pont`))];
      if (s.sheep) out.push(card(sheep(true), h('p', { class: 'center' }, h('strong', null, 'Nálad van a lila bárány!'), ' Gyűjthetsz pontot, de amíg nálad van, nem nyerhetsz.')));
      if (!s.sheep && s.phase !== 'lobby') out.push(sheepBar(s.sheep_holder));
      if (s.phase === 'lobby') {
        out.push(card(h('p', { class: 'center' }, 'Bent vagy! Várjuk, hogy induljon a játék.')));
        out.push(rules(true));
      } else if (s.phase === 'answering') {
        const parts = [wave(), h('div', { class: 'timer' }, h('span', { 'data-timer': true })), h('p', { class: 'question' }, s.question)];
        if (s.my_answer != null) {
          parts.push(h('p', { class: 'good' }, 'Elküldve: ' + s.my_answer));
        } else {
          const input = h('input', { type: 'text', id: 'ans', maxlength: 80, autocomplete: 'off' });
          const send = h('button', { type: 'submit', class: 'big' }, 'Küldés');
          parts.push(h('p', { class: 'center note' }, 'Írd azt, amit szerinted a többség ír!'));
          parts.push(h('form', {
            onsubmit: async (e) => {
              e.preventDefault(); if (!input.value.trim()) return;
              send.disabled = true;
              try { await rpc('eh_submit', { p_token: token, p_round: s.round, p_text: input.value }); await refresh(true); }
              catch (err) { toast(err.message); send.disabled = false; }
            }
          }, h('label', { for: 'ans' }, 'A válaszod'), input, h('div', { class: 'row' }, send)));
        }
        out.push(card(...parts));
      } else if (s.phase === 'review') {
        out.push(card(h('p', { class: 'center' }, 'Lezárva. A tanár ellenőrzi a válaszokat…')));
      } else {
        const m = s.mine;
        let msg = 'Ebben a körben nem küldtél választ.';
        if (s.result && s.result.status === 'skipped') msg = 'Ez a kör pontozás nélkül zárult.';
        else if (m && m.hidden) msg = 'A válaszod most nem számított bele.';
        else if (m && s.result.status === 'invalid') msg = 'Kevés válasz érkezett, ezért nincs pont.';
        else if (m && m.point) msg = `Egy hullámhosszon! ${m.count} fős csoport, +1 pont.`;
        else if (m) msg = m.count === 1 ? 'Most egyedi választ adtál.' : `A csoportod létszáma: ${m.count}. Most nem járt pont.`;
        out.push(card(h('p', { class: 'center' }, msg)));
        if (s.phase === 'finished') {
          const end = s.end_reason === 'stopped' ? 'A tanár lezárta a játékot.' :
            s.won ? 'Győztél! 🎉' : s.winners.length ? 'Győztes: ' + s.winners.join(', ') : 'Most nem lett győztes.';
          out.push(card(h('h2', { class: 'center' }, end), h('div', { class: 'row' },
            h('button', { onclick: () => { store.del('eh_player'); playerJoin(); } }, 'Új szobához csatlakozom'))));
        }
      }
      app.replaceChildren(...out);
    }, () => { store.del('eh_player'); playerJoin(); toast('A szoba megszűnt, vagy a tanár eltávolított.'); }, 2000);
  }

  /* ---------------- Tanár ---------------- */
  function hostLogin() {
    stop();
    const pass = h('input', { type: 'password', id: 'pw', autocomplete: 'current-password' });
    const mode = h('select', { id: 'mode' }, Object.entries(MODES).map(([v, t]) => h('option', { value: v }, t)));
    const secs = h('select', { id: 'secs' }, [20, 30, 45, 60, 10].map(v => h('option', { value: v }, v + ' mp')));
    const btn = h('button', { type: 'submit' }, 'Új szoba');
    app.replaceChildren(...title(), card(h('h2', null, 'Tanári belépés'), h('form', {
      onsubmit: async (e) => {
        e.preventDefault(); btn.disabled = true;
        try {
          const r = await rpc('eh_create_room', { p_password: pass.value, p_mode: mode.value, p_seconds: Number(secs.value) });
          store.set('eh_host', r.host_token); hostGame(r.host_token);
        } catch (err) { toast(err.message); btn.disabled = false; }
      }
    }, h('label', { for: 'pw' }, 'Tanári jelmondat'), pass,
      h('label', { for: 'mode' }, 'Játékhossz'), mode,
      h('label', { for: 'secs' }, 'Válaszadási idő'), secs,
      h('div', { class: 'row' }, btn))));
  }

  const baseUrl = () => location.origin + location.pathname;

  function nextQuestion(used, category) {
    const pool = window.QUESTIONS.filter(q => !used.includes(q.id) && (!category || q.category === category));
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // Saját kérdések: soronként egy. Az azonosító a szövegből képződik, így az elhangzott kérdés nem ismétlődik.
  function parseOwn(text) {
    const list = [], bad = [], seen = new Set();
    text.split('\n').forEach((line, i) => {
      const t = line.normalize('NFC').replace(/\s+/g, ' ').trim();
      if (!t) return;
      const len = [...t].length;
      if (len < 3 || len > 200) { bad.push(i + 1); return; }
      const id = 'S:' + t.toLocaleLowerCase('hu');
      if (!seen.has(id)) { seen.add(id); list.push({ id, text: t }); }
    });
    return { list, bad };
  }

  // A kérdésválasztó egyszer jön létre, és nem rajzolódik újra, hogy a frissítés ne zavarja a gépelést.
  function questionPanel(start) {
    let state = null;
    const source = h('select', { id: 'qsource' },
      h('option', { value: 'bank' }, 'Beépített kérdésbank'), h('option', { value: 'own' }, 'Saját kérdések'));
    source.value = store.get('eh_source') === 'own' ? 'own' : 'bank';
    const cat = h('select', { id: 'cat' }, h('option', { value: '' }, 'Minden kategória (véletlenszerű)'),
      [...new Set(window.QUESTIONS.map(q => q.category))].map(c => h('option', { value: c }, c)));
    cat.value = store.get('eh_cat') || '';
    const own = h('textarea', { id: 'own', rows: '6', placeholder: 'Mi a legjobb dolog a nagyszünetben?\nMelyik tantárgyból lenne a legjobb egy kirándulás?' });
    own.value = store.get('eh_own') || '';
    const info = h('p', { class: 'note' });
    const bankBox = h('div', null, h('label', { for: 'cat' }, 'Kategória'), cat);
    const ownBox = h('div', null, h('label', { for: 'own' }, 'Írja be a kérdéseket, soronként egyet'), own, info);
    const go = h('button', { type: 'button' });
    const el = h('div', { class: 'card' }, h('label', { for: 'qsource' }, 'Kérdések forrása'), source, bankBox, ownBox, h('div', { class: 'row' }, go));
    const pick = () => source.value === 'own'
      ? parseOwn(own.value).list.find(q => !state.used.includes(q.id))
      : nextQuestion(state.used, cat.value);

    function paint() {
      if (!state) return;
      el.hidden = !['lobby', 'result'].includes(state.phase);
      const isOwn = source.value === 'own', q = pick();
      bankBox.hidden = isOwn;
      ownBox.hidden = !isOwn;
      if (isOwn) {
        const { list, bad } = parseOwn(own.value);
        const left = list.filter(x => !state.used.includes(x.id)).length;
        info.textContent = `Beírt kérdés: ${list.length} • még nem hangzott el: ${left}.` +
          (q ? ` Következő: „${q.text}”` : '') +
          (bad.length ? ` Nem használható sor (3–200 karakter kell): ${bad.join(', ')}.` : '');
      }
      go.textContent = q ? (state.phase === 'lobby' ? 'Játék indítása' : 'Következő kérdés')
        : !isOwn ? 'Elfogytak a kérdések ebben a kategóriában'
          : parseOwn(own.value).list.length ? 'Elfogytak a saját kérdések: írjon be újat' : 'Írjon be legalább egy kérdést';
      go.disabled = !q || state.players.length < 4;
    }
    source.onchange = () => { store.set('eh_source', source.value); paint(); };
    cat.onchange = () => { store.set('eh_cat', cat.value); paint(); };
    own.oninput = () => { store.set('eh_own', own.value); paint(); };
    go.onclick = async () => {
      const q = pick();
      if (!q) return;
      go.disabled = true;
      await start(state.round, q);
    };
    return { el, update(s) { state = s; paint(); } };
  }

  function hostGame(token) {
    const selected = new Set(), opened = new Set();
    let selRound = 0, redraw = async () => {};
    const top = h('div'), bottom = h('div');
    const panel = questionPanel(async (round, q) => {
      try { await rpc('eh_host_next', { p_token: token, p_round: round, p_qid: q.id, p_question: q.text }); }
      catch (err) { toast(err.message); }
      await redraw(true);
    });
    poll(() => rpc('eh_host_state', { p_token: token }), (s, refresh) => {
      redraw = refresh;
      if (s.round !== selRound) { selected.clear(); opened.clear(); selRound = s.round; }
      const act = async (fn, args, ev) => {
        if (ev) ev.currentTarget.disabled = true;
        try { await rpc(fn, { p_token: token, ...args }); }
        catch (err) { toast(err.message); }
        await refresh(true);
      };
      const btn = (label, onclick, cls, disabled) => h('button', { type: 'button', class: cls || false, onclick, disabled: !!disabled }, label);
      const playerTable = () => card(h('h2', null, `Játékosok (${s.players.length}) – csak a tanári képernyőn`),
        h('table', null, h('tbody', null, s.players.map(p => h('tr', null,
          h('td', null, p.nickname + (p.sheep ? ' 🐑' : '') + (s.phase === 'answering' && p.answered ? ' ✓' : '')),
          h('td', null, p.score + ' pont'),
          h('td', null, btn('Eltávolít', () => { if (confirm(p.nickname + ' eltávolítása?')) act('eh_host_kick', { p_player: p.id }); }, 'secondary small')))))));

      const displayUrl = baseUrl() + '#kivetito=' + s.display_token;
      const out = [h('p', { class: 'sub' }, `Szoba: ${s.code} • ${MODES[s.mode]} • ${s.round}. kérdés • érvényes körök: ${s.valid_rounds}`),
        h('p', { class: 'center' }, h('a', { href: displayUrl, target: '_blank', rel: 'noopener' }, 'Kivetítő megnyitása új ablakban'))];
      if (s.phase !== 'lobby') out.push(sheepBar((s.players.find(p => p.sheep) || {}).nickname));

      if (s.phase === 'lobby') {
        out.push(card(h('div', { class: 'code' }, s.code),
          h('p', { class: 'center note' }, 'Diákok: ' + baseUrl() + '?szoba=' + s.code),
          s.players.length < 4 ? h('p', null, 'Az indításhoz legalább 4 játékos kell.') : null));
      } else if (s.phase === 'answering') {
        const n = s.players.filter(p => p.answered).length;
        out.push(card(h('div', { class: 'timer' }, h('span', { 'data-timer': true })), h('p', { class: 'question' }, s.question),
          h('p', { class: 'center' }, `Beérkezett: ${n} / ${s.players.length}`),
          h('div', { class: 'row' }, btn('Lezárás most', (ev) => act('eh_host_close', { p_round: s.round }, ev)),
            btn('Kérdés átugrása', (ev) => act('eh_host_skip', { p_round: s.round }, ev), 'secondary'))));
      } else if (s.phase === 'review') {
        const groups = new Map();
        for (const a of s.answers) { if (!groups.has(a.group)) groups.set(a.group, []); groups.get(a.group).push(a); }
        const similar = new Map();
        for (const [g, list] of groups) for (const a of list) if (a.similar) { if (!similar.has(a.similar)) similar.set(a.similar, new Set()); similar.get(a.similar).add(g); }
        const mergeLabel = () => 'Kijelöltek összevonása' + (selected.size ? ` (${selected.size})` : '');
        const mergeBtn = btn(mergeLabel(), () => { const g = [...selected]; selected.clear(); act('eh_host_merge', { p_round: s.round, p_groups: g }); }, 'secondary', selected.size < 2);
        const blocks = [...groups].sort((a, b) => b[1].length - a[1].length).map(([g, list]) => {
          const hint = list.some(a => similar.has(a.similar) && similar.get(a.similar).size > 1);
          const shown = list.filter(a => !a.hidden), off = list.length - shown.length;
          // Csukott sorban is látszik minden eltérő írásmód, hogy semmi ne maradjon ellenőrizetlen
          const forms = new Map();
          for (const a of (shown.length ? shown : list)) {
            const k = a.text.toLocaleLowerCase('hu'), f = forms.get(k) || { text: a.text, n: 0 };
            f.n++; forms.set(k, f);
          }
          const name = [...forms.values()].sort((a, b) => b.n - a.n).map(f => f.text).join(' • ');
          const box = h('input', { type: 'checkbox', 'aria-label': 'Csoport kijelölése: ' + name, onchange: (e) => {
            e.target.checked ? selected.add(g) : selected.delete(g);
            mergeBtn.textContent = mergeLabel(); mergeBtn.disabled = selected.size < 2;
          } });
          box.checked = selected.has(g);
          const detail = h('div', { class: 'detail' }, list.map(a => h('div', { class: 'answer' + (a.hidden ? ' off' : '') },
            h('span', { class: 'txt' }, a.text, h('small', null, ' – ' + a.nickname)),
            list.length > 1 ? btn('Külön', () => { selected.clear(); act('eh_host_split', { p_round: s.round, p_answer: a.id }); }, 'secondary small') : null,
            btn(a.hidden ? 'Visszaállít' : 'Elrejt', () => act('eh_host_hide', { p_round: s.round, p_answer: a.id, p_hidden: !a.hidden }), 'secondary small'))));
          const toggle = h('button', { type: 'button', class: 'secondary small toggle', 'aria-label': 'Nevek és műveletek: ' + name });
          const paintToggle = () => {
            detail.hidden = !opened.has(g);
            toggle.textContent = opened.has(g) ? '▴' : '▾';
            toggle.setAttribute('aria-expanded', String(opened.has(g)));
          };
          toggle.onclick = () => { opened.has(g) ? opened.delete(g) : opened.add(g); paintToggle(); };
          paintToggle();
          return h('div', { class: 'group' },
            h('header', null, box,
              h('span', { class: 'forms' + (shown.length ? '' : ' off') }, name,
                hint ? h('span', { class: 'hint' }, 'hasonló') : null,
                off ? h('span', { class: 'hint hidden-count' }, `elrejtve: ${off}`) : null),
              h('span', { class: 'num' }, `${shown.length} fő`), toggle),
            detail);
        });
        out.push(card(h('p', { class: 'question' }, s.question),
          h('p', { class: 'note' }, 'A tanári képernyőn nevek jelennek meg: ne vetítse ki! Az azonos jelentésű válaszokat jelölje ki és vonja össze. A nevek a ▾ gombbal nyithatók le.'),
          blocks.length ? blocks : h('p', null, 'Nem érkezett válasz.'),
          h('div', { class: 'actions' }, mergeBtn,
            btn('Jóváhagyás és pontozás', (ev) => act('eh_host_approve', { p_round: s.round }, ev))),
          h('div', { class: 'row' }, btn('Kör törlése', (ev) => act('eh_host_skip', { p_round: s.round }, ev), 'secondary'))));
      } else {
        const parts = [h('p', { class: 'question' }, s.question || '')];
        if (s.result && s.result.status === 'invalid') parts.push(h('p', null, '4-nél kevesebb érvényes válasz: nincs pont, a bárány nem mozdul, a kör nem számít.'));
        if (s.result && s.result.status === 'skipped') parts.push(h('p', null, 'A kör pontozás nélkül zárult.'));
        parts.push(...resultBars(s.groups));
        if (s.phase === 'finished') parts.push(h('h2', { class: 'center' }, s.end_reason === 'stopped' ? 'A játék lezárva (hivatalos győztes nélkül).' : s.winners.length ? 'Győztes: ' + s.winners.join(', ') : 'Nincs jogosult győztes.'));
        out.push(card(...parts));
      }
      const rest = [playerTable(), h('div', { class: 'row' },
        s.phase !== 'finished' ? btn('Játék befejezése', () => { if (confirm('Biztosan befejezi a játékot?')) act('eh_host_end', {}); }, 'secondary') : null,
        btn('Szoba törlése (minden adat)', async () => {
          if (!confirm('A szoba, a becenevek és a válaszok véglegesen törlődnek. Folytatja?')) return;
          try { await rpc('eh_host_delete', { p_token: token }); stop(); store.del('eh_host'); hostLogin(); }
          catch (err) { toast(err.message); }
        }, 'secondary'))];
      const y = window.scrollY;
      if (!panel.el.isConnected) app.replaceChildren(top, panel.el, bottom);
      top.replaceChildren(...out);
      bottom.replaceChildren(...rest);
      panel.update(s);
      window.scrollTo(0, y);
    }, () => { store.del('eh_host'); hostLogin(); toast('A szoba már nem létezik.'); }, 1500);
  }

  /* ---------------- Kivetítő ---------------- */
  function display(token) {
    document.body.classList.add('wide');
    poll(() => rpc('eh_display_state', { p_token: token }), (s) => {
      const out = [];
      if (s.phase !== 'lobby') out.push(sheepBar(s.sheep_holder));
      if (s.phase === 'lobby') {
        const url = baseUrl() + '?szoba=' + s.code;
        const qr = window.qrcode(0, 'M'); qr.addData(url); qr.make();
        const box = h('div', { class: 'qr' }); box.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 12, scalable: true });
        out.push(...title(), card(box, h('div', { class: 'code' }, s.code), h('p', { class: 'center' }, baseUrl()),
          h('p', { class: 'center' }, `Csatlakozott: ${s.player_count}`), h('ul', { class: 'chips' }, s.nicknames.map(n => h('li', null, n)))));
      } else if (s.phase === 'answering') {
        out.push(h('div', { class: 'timer' }, h('span', { 'data-timer': true })), card(h('p', { class: 'question' }, s.question), h('p', { class: 'center' }, `Beérkezett válaszok: ${s.answered} / ${s.player_count}`)), sheep());
      } else if (s.phase === 'review') {
        out.push(card(h('p', { class: 'question' }, s.question), h('p', { class: 'center' }, 'Mindjárt kiderül, kik vannak egy hullámhosszon…')), sheep());
      } else {
        if (s.phase === 'finished') out.push(h('h1', null, s.end_reason === 'stopped' ? 'Vége a játéknak!' : s.winners.length ? '🎉 ' + s.winners.join(', ') + ' 🎉' : 'Most nem lett győztes.'));
        const parts = [h('p', { class: 'question' }, s.question || '')];
        if (s.result && s.result.status !== 'scored') parts.push(h('p', { class: 'center' }, 'Ez a kör pontozás nélkül zárult.'));
        const bars = resultBars(s.groups);
        parts.push(h('div', { class: bars.length > 6 ? 'cols' : false }, bars));
        out.push(card(...parts));
        if (s.result && s.result.sheep_moved) out.push(sheep(true), h('p', { class: 'sub' }, 'A lila bárány új gazdához került' + (s.sheep_holder ? ': ' + s.sheep_holder : '') + '!'));
      }
      app.replaceChildren(...out);
    }, () => { app.replaceChildren(...title(), card(h('p', { class: 'center' }, 'Ez a szoba már nem létezik.'))); }, 1500);
  }

  /* ---------------- Útvonal ---------------- */
  function route() {
    stop();
    document.body.classList.remove('wide');
    if (!CFG.SUPABASE_URL || !CFG.SUPABASE_KEY) {
      app.replaceChildren(...title(), sheep(), card(h('p', null, 'A játék még nincs beállítva: töltse ki a config.js fájlt a README.md alapján.')));
      return;
    }
    const hash = location.hash.slice(1);
    if (hash.startsWith('kivetito=')) return display(hash.slice(9));
    if (hash === 'tanar') { const t = store.get('eh_host'); return t ? hostGame(t) : hostLogin(); }
    const wanted = new URLSearchParams(location.search).get('szoba');
    const t = store.get('eh_player');
    if (t) {
      // Ha a link egy másik szobára mutat, új belépés kell
      if (wanted && store.get('eh_room') !== wanted.toUpperCase()) { store.del('eh_player'); return playerJoin(); }
      return playerGame(t);
    }
    playerJoin();
  }
  window.addEventListener('hashchange', route);
  route();
})();
