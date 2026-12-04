  /* ---------------- Tantermi változat: egy eszköz, papíralapú válaszok ---------------- */
  const KEY = 'eh_tanterem';
  // Rögzített óra: a motor határideje így sosem jár le, a beírás nem versenyfutás.
  let engine = createEngine(() => 0);
  let ui = { token: null, stage: 'write', drafts: {} };
  const selected = new Set(), opened = new Set();
  let roster = store.get('eh_diakok') || ''; // tárhely nélkül is megmarad, amíg az oldal nyitva van
  let clock = 0, secondsLeft = null, panel = null;

  const save = () => store.set(KEY, JSON.stringify({ engine: engine.dump(), ui }));
  function restore() {
    const raw = store.get(KEY);
    if (!raw) return;
    try {
      const d = JSON.parse(raw);
      engine.load(d.engine);
      ui = d.ui;
      engine.call('eh_host_state', { p_token: ui.token });
    } catch {
      engine = createEngine(() => 0); ui = { token: null, stage: 'write', drafts: {} }; store.del(KEY);
    }
  }
  const room = () => engine.rooms[0];
  const state = () => engine.call('eh_host_state', { p_token: ui.token });
  const host = (fn, args) => engine.call(fn, { p_token: ui.token, ...args });
  const btn = (label, onclick, cls, disabled) => h('button', { type: 'button', class: cls || false, onclick, disabled: !!disabled }, label);
  function act(fn, args) {
    try { host(fn, args); } catch (err) { toast(err.message); }
    save(); render();
  }
  const stopClock = () => { clearInterval(clock); clock = 0; secondsLeft = null; };

  function ask(text) {
    return new Promise((done) => {
      const dlg = document.getElementById('ask');
      document.getElementById('ask-text').textContent = text;
      dlg.hidden = false;
      const close = (v) => { dlg.hidden = true; done(v); };
      document.getElementById('ask-yes').onclick = () => close(true);
      document.getElementById('ask-no').onclick = () => close(false);
      document.getElementById('ask-no').focus();
    });
  }

  /* --- Előkészítés --- */
  function parseNames(text) {
    const names = text.split('\n').map(n => n.normalize('NFC').replace(/\s+/g, ' ').trim()).filter(Boolean);
    if (names.length < 4 || names.length > 40) return { error: `4 és 40 közötti diák kell (most: ${names.length}).` };
    const bad = names.find(n => [...n].length < 2 || [...n].length > 20);
    if (bad) return { error: `A név 2–20 karakter legyen: „${bad}”.` };
    const seen = new Set();
    for (const n of names) {
      if (seen.has(n.toLowerCase())) return { error: `Kétszer szerepel: „${n}”.` };
      seen.add(n.toLowerCase());
    }
    return { names };
  }
  const numbered = (n) => Array.from({ length: n }, (_, i) => `${i + 1}. diák`).join('\n');

  function setup() {
    store.del('eh_names'); // a korábbi, csapatos változat névsora
    const count = h('input', { type: 'number', id: 'count', min: '4', max: '40', step: '1', inputmode: 'numeric', value: '25' });
    const names = h('textarea', { id: 'names', rows: '10', placeholder: 'Anna\nBence\nCsilla\nDávid' });
    names.value = roster;
    const tally = h('p', { class: 'note', id: 'tally' });
    const recount = () => { tally.textContent = `Beírt diákok: ${names.value.split('\n').filter(n => n.trim()).length} (4–40 lehet)`; };
    names.addEventListener('input', recount);
    recount();
    const forget = () => { names.value = roster = ''; store.del('eh_diakok'); recount(); };
    const mode = h('select', { id: 'mode' }, Object.entries(MODES).map(([v, t]) => h('option', { value: v }, t)));
    const secs = h('select', { id: 'secs' }, [[45, '45 mp'], [30, '30 mp'], [60, '60 mp'], [20, '20 mp'], [0, 'időmérő nélkül']].map(([v, t]) => h('option', { value: v }, t)));
    secs.value = store.get('eh_secs') || '45';
    const make = () => {
      const n = Number(count.value);
      if (!Number.isInteger(n) || n < 4 || n > 40) return toast('A létszám 4 és 40 közötti egész szám legyen.');
      names.value = numbered(n); recount();
    };
    const create = () => {
      const r = parseNames(names.value);
      if (r.error) return toast(r.error);
      roster = r.names.join('\n'); store.set('eh_diakok', roster); store.set('eh_secs', secs.value);
      engine = createEngine(() => 0);
      const made = engine.call('eh_create_room', { p_mode: mode.value, p_seconds: Number(secs.value) });
      for (const n of r.names) engine.call('eh_join', { p_code: made.code, p_nickname: n });
      ui = { token: made.host_token, stage: 'write', drafts: {} };
      toastBox.hidden = true;
      save(); render(); window.scrollTo(0, 0);
    };
    app.replaceChildren(...title(),
      card(h('h2', null, 'Így játsszátok'),
        h('ol', null,
          h('li', null, 'A kérdés megjelenik a kivetített képernyőn.'),
          h('li', null, 'Minden diák egyénileg játszik: papírra írja a nevét és a válaszát.'),
          h('li', null, '„Tollakat le!” Ezután a tanár beírja a válaszokat.'),
          h('li', null, 'A program csoportosít. Pontot a legalább kétfős, egyedül legnagyobb csoport tagjai kapnak.'),
          h('li', null, 'Ha pontosan egy válasz egyedi, annak adója kapja a lila bárányt. Akinél a bárány van, nem nyerhet.'))),
      card(h('h2', null, 'Diákok'),
        h('label', { for: 'names' }, 'Névsor, soronként egy diák (keresztnév vagy becenév, ne teljes név)'), names,
        tally,
        h('p', { class: 'note' }, 'Azonos keresztnévnél tegyen mellé betűt, például: Anna K., Anna T.'),
        h('div', { class: 'row' }, btn('Névsor törlése', forget, 'secondary small')),
        h('label', { for: 'count' }, 'Nevek nélkül is játszható. Hány diák? (4–40)'), count,
        h('div', { class: 'row' }, btn('Számozott diáklista készítése', make, 'secondary'))),
      card(h('h2', null, 'Beállítások'),
        h('label', { for: 'mode' }, 'Játékhossz'), mode,
        h('p', { class: 'note' }, 'Egész osztállyal a 10 vagy 5 körös játék ajánlott: 8 pontig játszva sok lehet a holtverseny.'),
        h('label', { for: 'secs' }, 'Gondolkodási idő'), secs,
        h('div', { class: 'row' }, btn('Játék létrehozása', create, 'big'))));
  }

  /* --- Részek --- */
  function scoreboard(s) {
    const per = s.players.length > 12 ? Math.ceil(s.players.length / 3) : s.players.length;
    const tables = [];
    for (let i = 0; i < s.players.length; i += per) {
      tables.push(h('table', null, h('tbody', null, s.players.slice(i, i + per).map(p => h('tr', null,
        h('td', null, p.nickname + (p.sheep ? ' 🐑' : '')), h('td', null, p.score + ' pont'))))));
    }
    return card(h('h2', null, 'Állás'), h('div', { class: 'scores' }, tables));
  }

  function writing(s) {
    const limit = room().seconds;
    const face = h('span', null, (secondsLeft ?? limit) + ' mp');
    const startBtn = btn('Visszaszámlálás indítása', () => {
      clearInterval(clock);
      secondsLeft = limit; face.textContent = limit + ' mp';
      const end = Date.now() + limit * 1000;
      clock = setInterval(() => {
        secondsLeft = Math.max(0, Math.ceil((end - Date.now()) / 1000));
        const el = document.querySelector('[data-clock] span');
        if (el) el.textContent = secondsLeft ? secondsLeft + ' mp' : 'Lejárt!';
        if (!secondsLeft) clearInterval(clock);
      }, 200);
    }, 'secondary');
    return card(h('p', { class: 'question' }, s.question),
      h('p', { class: 'center' }, 'Írjátok papírra a neveteket és azt a választ, amit szerintetek a többség ír!'),
      limit ? h('div', { class: 'timer', 'data-clock': true }, face) : null,
      h('div', { class: 'row mid' }, limit ? startBtn : null,
        btn('Tollakat le! Válaszok beírása', () => { stopClock(); ui.stage = 'entry'; save(); render(); window.scrollTo(0, 0); }),
        btn('Kérdés átugrása', () => { stopClock(); ui.drafts = {}; act('eh_host_skip', { p_round: s.round }); }, 'secondary')));
  }

  function entry(s) {
    const list = [...room().players].filter(p => p.active);
    const counter = h('p', { class: 'center note' });
    const count = () => { counter.textContent = `Beírva: ${list.filter(p => (ui.drafts[p.id] || '').trim()).length} / ${list.length}. Az üresen hagyott sor azt jelenti: nincs válasz.`; };
    // target: ide ír a gyorsgomb; typing: a félig begépelt sor még nem kap saját gombot
    let target = null, typing = null;
    const chips = h('div', { class: 'chiprow' });
    const quick = h('div', { class: 'quick' },
      h('p', { class: 'note' }, 'Ismétlődő válasz: kattintson a diák sorába, majd a válasz gombjára.'), chips);
    const mark = (i) => {
      target = i;
      inputs.forEach((el, j) => el.parentElement.classList.toggle('sel', j === i));
    };
    const suggest = () => {
      const found = new Map();
      inputs.forEach((el, i) => {
        const text = el.value.replace(/\s+/g, ' ').trim();
        if (!text || i === typing) return;
        const key = text.normalize('NFC').toLowerCase();
        if (!found.has(key)) found.set(key, { text, n: 0 });
        found.get(key).n++;
      });
      quick.hidden = !found.size;
      chips.replaceChildren(...[...found.values()].map(f => {
        const chip = btn(`${f.text} (${f.n})`, () => fill(f.text), 'secondary small');
        chip.addEventListener('mousedown', (e) => e.preventDefault());
        return chip;
      }));
    };
    // A gomb után a következő üres sor jön, így véletlenül nem ír felül kitöltött sort.
    const fill = (text) => {
      const empty = (el) => !el.value.trim();
      const i = target ?? inputs.findIndex(empty);
      if (i < 0) return;
      inputs[i].value = text; ui.drafts[list[i].id] = text; typing = null; count(); save();
      const next = inputs.slice(i + 1).find(empty) || inputs.find(empty);
      if (next) next.focus(); else { done.focus(); suggest(); }
    };
    const inputs = list.map((p, i) => {
      const input = h('input', { type: 'text', id: 'a' + i, maxlength: 80, autocomplete: 'off', spellcheck: 'false' });
      input.value = ui.drafts[p.id] || '';
      input.addEventListener('focus', () => { typing = null; mark(i); suggest(); input.scrollIntoView({ block: 'nearest' }); });
      input.addEventListener('input', () => { typing = i; ui.drafts[p.id] = input.value; count(); save(); });
      input.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        (inputs[i + 1] || done).focus();
      });
      return input;
    });
    count();
    const record = () => {
      try {
        for (const p of list) {
          const text = (ui.drafts[p.id] || '').trim();
          if (text) engine.call('eh_submit', { p_token: p.token, p_round: s.round, p_text: text });
        }
        host('eh_host_close', { p_round: s.round });
        ui.stage = 'write';
      } catch (err) { toast(err.message); }
      save(); render(); window.scrollTo(0, 0);
    };
    const done = btn('Válaszok rögzítése', record, 'big');
    done.id = 'record';
    done.addEventListener('focus', () => { typing = null; mark(null); suggest(); });
    const grid = h('div', { class: 'entry' }, list.map((p, i) => h('div', null, h('label', { for: 'a' + i }, p.nickname), inputs[i])));
    suggest();
    return card(h('p', { class: 'question' }, s.question), counter, grid, quick,
      h('div', { class: 'row' }, done),
      h('div', { class: 'row' }, btn('Vissza a kérdéshez', () => { ui.stage = 'write'; save(); render(); }, 'secondary')));
  }

  // A rögzítés visszavonása: a beírt szövegek megmaradnak, a csoportosítás újraindul.
  function reopen() {
    const r = room();
    r.answers = r.answers.filter(a => a.round !== r.round);
    r.phase = 'answering';
    ui.stage = 'entry'; selected.clear(); opened.clear();
    save(); render();
  }

  function review(s) {
/*MODERALAS*/
    return card(h('p', { class: 'question' }, s.question),
      h('p', { class: 'note' }, 'Az azonos jelentésű válaszokat (és az elgépeléseket) jelölje ki, majd vonja össze. A nevek a ▾ gombbal nyithatók le.'),
      blocks.length ? blocks : h('p', null, 'Nem érkezett válasz.'),
      h('div', { class: 'actions' }, mergeBtn,
        btn('Jóváhagyás és pontozás', () => { ui.drafts = {}; act('eh_host_approve', { p_round: s.round }); window.scrollTo(0, 0); })),
      h('div', { class: 'row' }, btn('Vissza a beíráshoz', reopen, 'secondary'),
        btn('Kör törlése', () => { ui.drafts = {}; act('eh_host_skip', { p_round: s.round }); }, 'secondary')));
  }

  function outcome(s) {
    const out = [];
    if (s.phase === 'finished') out.push(h('h2', { class: 'center winner' }, s.end_reason === 'stopped' ? 'A játék lezárva (hivatalos győztes nélkül).' : s.winners.length ? '🎉 Győztes: ' + s.winners.join(', ') : 'Nincs jogosult győztes.'));
    if (s.round) {
      const parts = [h('p', { class: 'question' }, s.question || '')];
      if (s.result && s.result.status === 'invalid') parts.push(h('p', { class: 'center' }, '4-nél kevesebb érvényes válasz: nincs pont, a bárány nem mozdul, a kör nem számít.'));
      if (s.result && s.result.status === 'skipped') parts.push(h('p', { class: 'center' }, 'A kör pontozás nélkül zárult.'));
      const bars = resultBars(s.groups);
      parts.push(h('div', { class: bars.length > 6 ? 'cols' : false }, bars));
      const owner = s.players.find(p => p.sheep);
      if (s.result && s.result.sheep_moved && owner) parts.push(sheep(true), h('p', { class: 'sub sheep-note' }, 'A lila bárány új gazdája: ' + owner.nickname));
      out.push(card(...parts));
    }
    return out;
  }

  /* --- Fő nézet --- */
  function render() {
    if (!ui.token) { panel = null; return setup(); }
    const s = state();
    const y = window.scrollY;
    const top = [h('p', { class: 'sub' }, `${MODES[s.mode]} • ${s.round}. kérdés • érvényes körök: ${s.valid_rounds}`)];
    if (s.phase === 'answering') top.push(ui.stage === 'entry' ? entry(s) : writing(s));
    else if (s.phase === 'review') top.push(review(s));
    else top.push(...outcome(s));
    if (!panel) {
      panel = questionPanel(async (round, q) => {
        ui.stage = 'write'; ui.drafts = {}; selected.clear(); opened.clear();
        act('eh_host_next', { p_round: round, p_qid: q.id, p_question: q.text });
        window.scrollTo(0, 0);
      });
    }
    const bottom = [];
    if (['lobby', 'result', 'finished'].includes(s.phase)) bottom.push(scoreboard(s));
    bottom.push(h('div', { class: 'row end' },
      s.phase !== 'finished' ? btn('Játék befejezése', async () => { if (await ask('Biztosan befejezi a játékot?')) { stopClock(); act('eh_host_end', {}); } }, 'secondary small') : null,
      btn('Új játék (a mostani törlődik)', async () => {
        if (!await ask('A pontok és a válaszok törlődnek. A névsor megmarad az előkészítő képernyőn, ott törölhető. Folytatja?')) return;
        stopClock(); engine = createEngine(() => 0); ui = { token: null, stage: 'write', drafts: {} };
        store.del(KEY); selected.clear(); opened.clear(); render(); window.scrollTo(0, 0);
      }, 'secondary small')));
    app.replaceChildren(h('div', null, top), panel.el, h('div', null, bottom));
    panel.update(s);
    window.scrollTo(0, y);
  }

  restore();
  render();
})();
