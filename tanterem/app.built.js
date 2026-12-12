(() => {
  const app = document.getElementById('app');
  const toastBox = document.getElementById('toast');
  const MODES = { points: 'Pontszám', rounds: 'Körszám', combined: 'Körszám vagy pontszám' };
  const kindOf = ({rounds, points}) => rounds && points ? 'combined' : rounds ? 'rounds' : 'points';
  function gameControl(state, saveChange) {
    const current = state && gameLimits(state.mode);
    let last = {};
    try { last = JSON.parse(store.get('eh_limits')) || {}; } catch {}
    const mode = h('select', { id: 'mode' }, Object.entries(MODES).map(([v,t]) => h('option',{value:v},t)));
    mode.value = current ? kindOf(current) : Object.hasOwn(MODES,last.kind) ? last.kind : 'points';
    const note = h('p',{class:'note'}), summary = h('div',{class:'limitSummary','aria-live':'polite'});
    const warning = h('div',{class:'limitWarning',role:'status'});
    function field(key, label, unit, max, initial, presets) {
      const input = h('input',{type:'number',id:key,min:1,max,step:1,required:true,inputmode:'numeric',oninput:update});
      const prev = last[key];
      input.value = current?.[key] || (Number.isInteger(prev) && prev>=1 && prev<=max ? prev : initial);
      const button = (text, action, name) => h('button',{type:'button',class:'secondary small','aria-label':name,onclick:action},text);
      const step = n => { input.value = Math.max(1,Math.min(max,(Math.trunc(input.valueAsNumber)||0)+n)); update(); };
      const minus = button('−',()=>step(-1),label+' csökkentése');
      const plus = button('+',()=>step(1),label+' növelése');
      const choices = presets.map(v=>button(v+' '+unit,()=>{input.value=v; update();},v+' '+unit));
      const el = h('div',null,h('label',{for:key},label+' (1–'+max+')'),
        h('div',{class:'stepper'},minus,input,plus),h('div',{class:'presets'},choices));
      return {el,input, refresh(active) {
        el.hidden = input.disabled = !active;
        minus.disabled = input.valueAsNumber<=1;
        plus.disabled = input.valueAsNumber>=max;
        choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(input.valueAsNumber===presets[i])));
      }};
    }
    const rounds = field('rounds','Érvényes körök','kör',50,10,[5,10,15,20]);
    const points = field('points','Győzelmi ponthatár','pont',30,8,[5,8,10,15]);
    function read() {
      const r = rounds.input.disabled ? 0 : rounds.input.valueAsNumber;
      const p = points.input.disabled ? 0 : points.input.valueAsNumber;
      if (!rounds.input.validity.valid && !rounds.input.disabled) throw Error('A körszám 1 és 50 közötti egész szám legyen.');
      if (!points.input.validity.valid && !points.input.disabled) throw Error('A ponthatár 1 és 30 közötti egész szám legyen.');
      if (state && r && r<=state.valid_rounds) throw Error('Legalább '+(state.valid_rounds+1)+' kört adjon meg.');
      if (state && p<current.points && p<=state.leader_score) throw Error('Csökkentéskor a határ legyen több mint '+state.leader_score+' pont.');
      return r && p ? 'c'+r+'-'+p : r ? 'r'+r : p===8 ? 'classic' : 'p'+p;
    }
    function remember() {
      store.set('eh_limits',JSON.stringify({kind:mode.value,rounds:rounds.input.valueAsNumber,points:points.input.valueAsNumber}));
    }
    function update() {
      rounds.refresh(mode.value!=='points');
      points.refresh(mode.value!=='rounds');
      note.textContent = {
        points:'A ponthatárt elérő, bárány nélküli egyedüli éllovas nyer. Holtversenynél a játék folytatódik.',
        rounds:'Csak az érvényes körök számítanak. A végén több győztes is lehet.',
        combined:'Az első teljesülő feltétel zárja le a játékot. Egyszerre teljesülő céloknál a ponthatár dönt.'
      }[mode.value];
      warning.textContent='';
      try {
        const {rounds:r,points:p} = gameLimits(read());
        summary.textContent=[r && r+' érvényes kör',p && p+' pont'].filter(Boolean).join(' vagy ');
        if (r && p>r) warning.textContent='A ponthatár magasabb a körszámnál, így csak a körlimit érhető el.';
        if (!state) remember();
      } catch(e) { summary.textContent=''; warning.textContent=e.message; }
    }
    mode.onchange=update;
    update();
    const el=h('div',{class:'limits'},state ? null : [h('label',{for:'mode'},'Játékmód'),mode],
      note,rounds.el,points.el,summary,warning);
    if (!state) return {el,read};
    const saveButton=h('button',{class:'small',type:'button',onclick:async()=>{
      try {
        const next=read();
        saveButton.disabled=true;
        await saveChange({p_round:state.round,p_previous:state.mode,p_mode:next});
        remember();
      } catch(e) { toast(e.message); }
      finally { saveButton.disabled=false; }
    }},'Határok mentése');
    el.append(saveButton);
    return h('details',{class:'card limitsEdit'},h('summary',null,'Játékhossz módosítása'),el);
  }

  function gameProgress(s) {
    if (!s.mode) return h('div');
    const {rounds,points}=gameLimits(s.mode);
    const el=h('div',{class:'gameProgress'});
    const meter=(text,value,max)=>h('div',null,text,h('div',{class:'limitTrack','aria-hidden':'true'},
      h('div',{style:'width:'+Math.min(100,100*value/max)+'%'})));
    if (rounds) {
      const live=['answering','review'].includes(s.phase);
      const n=s.valid_rounds+(live?1:0);
      const left=Math.max(0,rounds-n);
      el.append(meter((live?'Kör ':'Érvényes körök ')+n+' / '+rounds+
        (live && n===rounds?' · Utolsó forduló':s.phase==='finished'?'':' · Hátra: '+left),n,rounds));
    }
    if (points) {
      const value=s.score ?? s.leader_score;
      el.append(meter((s.score==null?'Éllovas: ':'Saját: ')+value+' · Cél: '+points+' pont',value,points));
    }
    if (s.phase==='finished') el.append(h('strong',null,s.end_reason==='stopped'?'Tanári lezárás':
      s.end_reason==='points' || (!rounds && s.end_reason==='rules')?'A ponthatár teljesült':'A körszám teljesült'));
    return el;
  }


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
  const { icon, bandi: sheep, logo } = Studio;
  const card = (...k) => h('section', { class: 'card' }, ...k);
  const title = () => [logo()];
  const wave = () => icon('signal');
  const sheepBar = name => h('div', { class:'sheepbar' }, sheep('wait'),
    name ? h('span', null, 'A lila bárány gazdája: ', h('strong', null, name)) : 'A lila bárány még senkinél nincs.');
  const control = (label, key, onclick) => h('button', { type:'button', class:'tool', title:label, 'aria-label':label, onclick }, icon(key));
  const tools = h('div', {class:'tools'});
  const header = h('header', {class:'top'},
    h('div', {class:'edition'}, wave(), h('span',null,'TV Show Edition'), h('b',null,'2.2')), tools);
  document.body.prepend(Studio.stage());
  app.before(header);

  // A hang csak a gomb megnyomásakor indulhat el, és csak ebben az ablakban.
  let audio, soundOn=false;
  const cues = { start:[330,494,659,988], round:[494,740], end:[440,330,220],
    reveal:[392,494,587,784], pass:[659,392,523], win:[523,659,784,1047,784,1047] };
  function play(key) {
    if (!soundOn) return;
    cues[key].forEach((hz,i)=>{
      const osc=audio.createOscillator(), amp=audio.createGain(), t=audio.currentTime+i*.095;
      osc.type='sine'; osc.frequency.value=hz;
      amp.gain.setValueAtTime(.001,t); amp.gain.exponentialRampToValueAtTime(.13,t+.012);
      amp.gain.exponentialRampToValueAtTime(.001,t+.26);
      osc.connect(amp).connect(audio.destination); osc.start(t); osc.stop(t+.28);
    });
  }
  const sound = control('Hanghatások', 'mute', async () => {
    try {
      audio ??= new AudioContext();
      if (soundOn) await audio.suspend();
      else await audio.resume();
      soundOn=!soundOn;
      sound.setAttribute('aria-pressed',String(soundOn));
      sound.replaceChildren(icon(soundOn?'sound':'mute'));
      if (soundOn) play('round');
    } catch { toast('Ebben a böngészőben nem érhető el a hang.'); }
  });
  sound.setAttribute('aria-pressed','false');
  const full = control('Teljes képernyő','full',async()=>{
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { toast('A böngésző nem engedélyezte a teljes képernyőt.'); }
  });
  full.hidden=!document.fullscreenEnabled;
  document.addEventListener('fullscreenchange',()=>full.replaceChildren(icon(document.fullscreenElement?'exit':'full')));
  const guide = h('dialog',{class:'guide','aria-label':'Játékszabály'},
    control('Bezárás','close',()=>guide.close()),h('h2',null,'Játékszabály'),
    h('ol',null,...[
      '4–40 játékos játszhat egyénileg. Írd le titokban azt a választ, amelyre szerinted a legtöbben gondolnak! Használj papírt vagy a szobához csatlakoztatott telefont.',
      'A tanár összevonhatja az azonos jelentésű válaszokat. Legalább négy érvényes válasz kell a körhöz.',
      'Az egyetlen legnagyobb, legalább kétfős csoport tagjai 1 pontot kapnak. Holtversenynél nincs pont.',
      'Ha pontosan egy játékos adott egyedi választ, hozzá kerül a lila bárány. Vele is gyűjthetsz pontot, de csak nélküle nyerhetsz.',
      'A bárány nélküliek közül a ponthatárt elérő egyedüli éllovas nyer. A körlimitnél a legtöbb ponttal közösen is nyerhettek, legalább 1 ponttal. Kombinált játékban először a ponthatár dönt.'
    ].map(t=>h('li',null,t))));
  document.body.append(guide);
  const help = h('button',{class:'tool help',onclick:()=>guide.showModal()},icon('book'),'Játékszabály');
  function screen(mode,back) {
    document.body.dataset.screen=mode;
    document.body.classList.remove('gold');
    tools.replaceChildren(...(back?[back]:[]),...(mode==='home'?[help]:[]),...(mode==='mobile'?[]:[sound]),full);
  }
  function hostFigure(mood='welcome') {
    return h('div',{class:'presenter'},Studio.podium(),sheep(mood));
  }
  function timer(clock=false) {
    return h('div',{class:'timer','data-clock':clock},h('span',{'data-timer':true,'aria-live':'off'}));
  }
  function tickClock(el, seconds) {
    if (el.dataset.left===String(seconds)) return;
    const before=Number(el.dataset.left);
    el.dataset.left=seconds;
    el.textContent=seconds ? seconds+' mp' : 'Lejárt!';
    el.parentElement.classList.toggle('urgent',seconds<=5);
    if (!seconds && before>0) play('end');
    const mascot=el.closest('.onair')?.querySelector('.sheep');
    if (mascot && seconds<=5 && !mascot.classList.contains('count')) mascot.replaceWith(sheep('count'));
    if (mascot && seconds>5 && mascot.classList.contains('count')) mascot.replaceWith(sheep('think'));
  }
  function questionStage(s,clock,extra) {
    const wait=s.phase==='review';
    const panel=h('section',{class:'card onair'},
      h('div',{class:'round'},wave(),s.round+'. kérdés',wave()),
      h('p',{class:'question'+(s.question.length>110?' long':'')},s.question),
      h('div',{class:'cue'},sheep(wait?'wait':'think'),clock,extra));
    return panel;
  }

  // A szerver (offline a meglévő motor) dönti el, melyik csoport szerzett pontot.
  function resultBars(groups) {
    const total=groups.reduce((n,g)=>n+g.count,0);
    return groups.map((g,i)=>{
      const fill=h('span',{class:'fill','aria-hidden':true});
      const pct=g.count/total*100;
      fill.style.width=pct+'%';
      const bar=h('div',{class:'bar'+(g.point?' point':'')},fill,
        h('span',{class:'lbl'},g.label),h('span',{class:'num'},g.count+' fő'+(g.point?' • +1':'')),
        h('span',{class:'pct'},Math.round(pct)+'%'));
      bar.style.setProperty('--delay',Math.round(i*1250/Math.max(1,groups.length-1))+'ms');
      return bar;
    });
  }
  function results(s,animate=true) {
    const owner=s.sheep_holder || s.players?.find(p=>p.sheep)?.nickname;
    const moved=s.end_reason!=='stopped' && s.result?.sheep_moved && owner;
    const final=s.phase==='finished', won=final && s.winners.length>0 && s.end_reason!=='stopped';
    const score=s.winner_score ?? s.players?.find(p=>s.winners.includes(p.nickname))?.score;
    const point=s.groups.some(g=>g.point);
    const box=h('section',{class:'results'});
    const reaction=h('div',{class:'reaction'},sheep(won?'win':point?'clap':'wait'));
    if (final) {
      document.body.classList.toggle('gold',won);
      const label=s.end_reason==='stopped'?'A játék lezárva (hivatalos győztes nélkül).':won?
        (s.winners.length>1?'Közös győzelem':'Győztes'):'Nincs jogosult győztes.';
      box.append(h('div',{class:'finale'},reaction,h('div',null,h('p',{class:'round'},label),
        h('h1',{class:'winner'},won?s.winners.join(', '):'Vége a játéknak!'),
        won && score!=null?h('strong',{class:'prize'},score+' pont'):null)));
      if(won && animate) box.append(h('div',{class:'confetti','aria-hidden':true},
        Array.from({length:54},(_,i)=>h('i',{style:`left:${(i*47)%100}%;animation-delay:${i%13*.095}s;--turn:${i*47}deg`}))));
    }
    const note=s.result?.status==='invalid'?'4-nél kevesebb érvényes válasz: nincs pont, a bárány nem mozdul, a kör nem számít.':
      s.result?.status==='skipped'?'A kör pontozás nélkül zárult.':
      point?'Egy hullámhosszon!':s.groups.length>1 && s.groups[0].count===s.groups[1].count?'Holtverseny – most nincs pont.':'Ebben a körben nincs pont.';
    const content=h('div',{class:'card chart'},
      h('div',{class:'resultHead'},!final && reaction,h('div',null,h('p',{class:'question'},s.question),h('p',{class:'verdict'},note))),
      h('div',{class:s.groups.length>6?'cols':null},resultBars(s.groups)),
      owner && h('p',{class:'sheep-note'},moved?'A lila bárány új gazdája: ':'A lila bárány gazdája: ',h('strong',null,owner)));
    if(s.round) box.append(content);
    if(!animate || s.end_reason==='stopped') return box;
    play(won?'win':'reveal');
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return box;
    if(!final) reaction.replaceChildren(sheep('surprise'));
    const transition=moved?h('div',{class:'transfer'},sheep('pass'),h('strong',null,'Új gazdám van! ',owner)):null;
    const skip=control('Animáció átugrása','skip',finish);
    skip.append('Átugrás'); skip.classList.add('skip');
    const timers=[];
    const later=(ms,fn)=>timers.push(setTimeout(()=>{if(box.isConnected) fn();},ms));
    function finish() {
      timers.forEach(clearTimeout);
      box.classList.remove('reveal'); skip.remove(); transition?.remove();
      if(!final) reaction.replaceChildren(sheep(point?'clap':'wait'));
      box.querySelector('.confetti')?.remove();
    }
    box.classList.add('reveal'); box.append(skip);
    later(1600,()=> {
      if(!final) reaction.replaceChildren(sheep(point?'clap':'wait'));
      if(transition) { box.append(transition); play('pass'); }
    });
    later(moved||won?3700:2350,finish);
    return box;
  }

  let toastTimer;
  function toast(msg) {
    toastBox.textContent = msg; toastBox.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastBox.hidden = true; }, 4500);
  }

  function nextQuestion(used, category) {
    const pool = availableQuestions(used, category);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  const specialCategories = new Set(['Harry Potter', 'Marvel', 'Karácsony', 'Évszakok és ünnepek']);
  function availableQuestions(used, category) {
    const seen = new Set(used);
    return window.QUESTIONS.filter(q => !seen.has(q.id) &&
      (category ? q.category === category : !specialCategories.has(q.category)));
  }

  function restoredCategory(saved) {
    const aliases = new Map([
      ['Iskolai hétköznapok', 'Iskolai élet'], ['Iskolai Csordaszellem', 'Iskolai élet'],
      ['Hétköznapi élet', 'Hétköznapi helyzetek'], ['Hétköznapi kérdések', 'Hétköznapi helyzetek'],
      ['Abszurd és humoros', 'Humor és kínos helyzetek'], ['Vicces és abszurd kérdések', 'Humor és kínos helyzetek'],
      ['Digitális világ', 'Digitális világ és AI'], ['Modern világ és technológia', 'Digitális világ és AI'],
      ['Nehéz döntések – A vagy B?', 'Lehetetlen döntések – A vagy B'],
      ['Választós (A, B vagy C)', 'Választós – A, B vagy C'], ['Írj egy példát', 'Gyors asszociációk'],
      ['Hány? (számmal)', 'Számos kérdések'], ['Sport és játék', 'Sport és szabadidő'],
      ['Szabadidő és kikapcsolódás', 'Sport és szabadidő'], ['Utazás és nyaralás', 'Utazás és földrajz'],
      ['Magyar Csordaszellem', 'Magyarország és történelem']
    ]);
    const name = aliases.get(saved) || saved;
    return !specialCategories.has(name) && window.QUESTIONS.some(q => q.category === name) ? name : '';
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
    let state = null, preview = null, starting = false;
    const source = h('select', { id: 'qsource' },
      h('option', { value: 'bank' }, 'Beépített kérdésbank'), h('option', { value: 'own' }, 'Saját kérdések'));
    source.value = store.get('eh_source') === 'own' ? 'own' : 'bank';
    const cat = h('select', { id: 'cat' }, h('option', { value: '' }, 'Általános (különkiadások nélkül)'),
      [...new Set(window.QUESTIONS.map(q => q.category))].map(c => h('option', { value: c }, c)));
    const saved = store.get('eh_cat');
    cat.value = restoredCategory(saved);
    const fallback = h('p', { class: 'note', hidden: !saved || !!cat.value },
      'A korábbi kategória helyett az általános kérdések következnek. Különkiadáshoz válasszon témát!');
    if (saved && saved !== cat.value) store.set('eh_cat', cat.value);
    const own = h('textarea', { id: 'own', rows: '6', placeholder: 'Mi a legjobb dolog a nagyszünetben?\nMelyik tantárgyból lenne a legjobb egy kirándulás?' });
    own.value = store.get('eh_own') || '';
    const info = h('p', { class: 'note' });
    const prompt = h('p',{class:'preview'});
    const shuffle = h('button',{class:'secondary', type:'button', onclick:()=>{
      preview=nextQuestion([...state.used,preview.id],cat.value);
      paint();
    }},icon('shuffle'),'Másik kérdés');
    const stock = h('p',{class:'limitWarning'});
    const bankBox = h('div', null, h('label', { for: 'cat' }, 'Kategória'), cat, fallback,
      h('p',{class:'note'},'Előnézet • csak a tanár látja'),prompt,shuffle,stock);
    const ownBox = h('div', null, h('label', { for: 'own' }, 'Írja be a kérdéseket, soronként egyet'), own, info);
    const go = h('button', { type: 'button' });
    const el = h('div', { class: 'card picker' }, h('label', { for: 'qsource' }, 'Kérdések forrása'), source, bankBox, ownBox, h('div', { class: 'row' }, go));
    const pick = () => source.value === 'own'
      ? parseOwn(own.value).list.find(q => !state.used.includes(q.id))
      : (preview ??= nextQuestion(state.used, cat.value));

    function paint() {
      if (!state) return;
      el.hidden = !['lobby', 'result'].includes(state.phase);
      if (el.hidden) return;
      if (preview && state.used.includes(preview.id)) preview=null;
      const isOwn = source.value === 'own', q = pick();
      if (!isOwn) {
        const left=availableQuestions(state.used, cat.value).length;
        const needed=gameLimits(state.mode).rounds-state.valid_rounds;
        stock.textContent=!left ? 'Váltson kategóriát, vagy adjon meg saját kérdéseket.' :
          left<needed ? 'Még '+left+' kérdés van a kategóriában '+needed+' körre. Később váltson kategóriát vagy írjon saját kérdést.' : '';
        prompt.textContent=q?.text || 'Válasszon másik kategóriát!';
        shuffle.disabled=starting || !q || left < 2;
      }
      bankBox.hidden = isOwn;
      ownBox.hidden = !isOwn;
      if (isOwn) {
        const { list, bad } = parseOwn(own.value);
        const left = list.filter(x => !state.used.includes(x.id)).length;
        const needed = gameLimits(state.mode).rounds - state.valid_rounds;
        info.textContent = `Beírt kérdés: ${list.length} • még nem hangzott el: ${left}.` +
          (left < needed ? ` A tervezett ${needed} körhöz további kérdés kell.` : '') +
          (q ? ` Következő: „${q.text}”` : '') +
          (bad.length ? ` Nem használható sor (3–200 karakter kell): ${bad.join(', ')}.` : '');
      }
      go.textContent = q ? (state.phase === 'lobby' ? 'Játék indítása' : 'Következő kérdés')
        : !isOwn ? 'Elfogytak a kérdések ebben a kategóriában'
          : parseOwn(own.value).list.length ? 'Elfogytak a saját kérdések: írjon be újat' : 'Írjon be legalább egy kérdést';
      go.disabled = starting || !q || state.players.length < 4;
    }
    source.onchange = () => { store.set('eh_source', source.value); paint(); };
    cat.onchange = () => { fallback.hidden=true; preview=null; store.set('eh_cat', cat.value); paint(); };
    own.oninput = () => { store.set('eh_own', own.value); paint(); };
    go.onclick = async () => {
      const q = pick();
      if (!q) return;
      starting=go.disabled=cat.disabled=source.disabled=own.disabled=shuffle.disabled=true;
      try { await start(state.round, q); }
      finally { starting=cat.disabled=source.disabled=own.disabled=false; paint(); }
    };
    return { el, update(s) { state = s; paint(); } };
  }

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

  function home() {
    screen('home');
    const paper=btn('',setup,'launch');
    paper.append(icon('paper'),'Tantermi játék');
    const phone=h('a',{class:'launch phone',href:'telefon/'},icon('phone'),'Telefonos játék');
    app.replaceChildren(h('section',{class:'hero'},
      h('div',{class:'intro'},h('h1',null,logo()),
        h('p',{class:'lead'},'Találjátok el, mit ír a többség!')),
      hostFigure(),
      h('div',{class:'choices'},h('div',{class:'launches'},paper,/^https?:$/.test(location.protocol)?phone:null),
        h('p',{class:'meta'},icon('users'),'4–40 játékos',h('i'),'Egyéni játék'))));
    window.scrollTo(0,0);
  }

  const warning = text => h('p',{class:'warning'},text || 'Tanári nézet • Most takarja el a kivetítést!');
  function setup() {
    screen('setup',control('Vissza a főképernyőre','back',home));
    store.del('eh_names'); // a korábbi, csapatos változat névsora
    const count = h('input', { type: 'number', id: 'count', min: '4', max: '40', step: '1', inputmode: 'numeric', value: '25' });
    const names = h('textarea', { id: 'names', rows: '6', placeholder: 'Anna\nBence\nCsilla\nDávid' });
    names.value = roster;
    const tally = h('p', { class: 'note', id: 'tally' });
    const recount = () => { tally.textContent = `Beírt diákok: ${names.value.split('\n').filter(n => n.trim()).length} (4–40 lehet)`; };
    names.addEventListener('input', recount);
    recount();
    const forget = () => { names.value = roster = ''; store.del('eh_diakok'); recount(); };
    const settings = gameControl();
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
      try { settings.read(); } catch(e) { return toast(e.message); }
      roster = r.names.join('\n'); store.set('eh_diakok', roster); store.set('eh_secs', secs.value);
      engine = createEngine(() => 0);
      const made = engine.call('eh_create_room', { p_mode: settings.read(), p_seconds: Number(secs.value) });
      for (const n of r.names) engine.call('eh_join', { p_code: made.code, p_nickname: n });
      ui = { token: made.host_token, stage: 'write', drafts: {} };
      toastBox.hidden = true;
      save(); render(); window.scrollTo(0, 0);
    };
    app.replaceChildren(h('h1',null,'Tantermi játék'),
      h('div',{class:'setupGrid'},
      card(h('h2', null, 'Diákok'),
        h('label', { for: 'names' }, 'Névsor, soronként egy diák (keresztnév vagy becenév, ne teljes név)'), names,
        tally,
        h('p', { class: 'note' }, 'Azonos keresztnévnél tegyen mellé betűt, például: Anna K., Anna T.'),
        h('div', { class: 'row' }, btn('Névsor törlése', forget, 'secondary small')),
        h('label', { for: 'count' }, 'Nevek nélkül is játszható. Hány diák? (4–40)'), count,
        h('div', { class: 'row' }, btn('Számozott diáklista készítése', make, 'secondary'))),
      card(h('h2', null, 'Beállítások'),
        settings.el,
        h('label', { for: 'secs' }, 'Gondolkodási idő'), secs,
        h('div', { class: 'row' }, btn('Játék létrehozása', create, 'big')))));
  }

  /* --- Részek --- */
  function scoreboard(s) {
    const per = s.players.length > 12 ? Math.ceil(s.players.length / 3) : s.players.length;
    const tables = [];
    for (let i = 0; i < s.players.length; i += per) {
      tables.push(h('table', null, h('tbody', null, s.players.slice(i, i + per).map(p => h('tr', null,
        h('td', null, p.nickname, p.sheep ? sheep('pass') : null), h('td', null, p.score + ' pont'))))));
    }
    return card(h('h2', null, s.round?'Ranglista':'Játékosok ('+s.players.length+')'), h('div', { class: 'scores' }, tables));
  }

  function writing(s) {
    const limit = room().seconds;
    const dial=timer(true);
    const face=dial.firstChild;
    tickClock(face,secondsLeft ?? limit);
    const startBtn = btn('Visszaszámlálás indítása', () => {
      clearInterval(clock);
      tickClock(face,limit);
      startBtn.textContent='Időmérő újraindítása';
      const end = Date.now() + limit * 1000;
      clock = setInterval(() => {
        secondsLeft = Math.max(0, Math.ceil((end - Date.now()) / 1000));
        tickClock(face,secondsLeft);
        if (!secondsLeft) clearInterval(clock);
      }, 200);
    }, 'secondary');
    const stage=questionStage(s,limit?dial:null,h('p',null,'Írjátok papírra a neveteket és a többségnek tippelt választ!'));
    stage.append(h('div', { class: 'row mid' }, limit ? startBtn : null,
        btn('Tollakat le! Válaszok beírása', () => { stopClock(); ui.stage = 'entry'; save(); render(); window.scrollTo(0, 0); }),
        btn('Kérdés átugrása', () => { stopClock(); ui.drafts = {}; act('eh_host_skip', { p_round: s.round }); }, 'secondary')),
        h('p',{class:'center note'},'A válaszok beírása előtt takarja el a kivetítést!'));
    return stage;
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
    return card(h('p', { class: 'question' }, s.question),
      h('p', { class: 'note' }, 'Az azonos jelentésű válaszokat (és az elgépeléseket) jelölje ki, majd vonja össze. A nevek a ▾ gombbal nyithatók le.'),
      blocks.length ? blocks : h('p', null, 'Nem érkezett válasz.'),
      h('div', { class: 'actions' }, mergeBtn,
        btn('Jóváhagyás és pontozás', () => { ui.drafts = {}; act('eh_host_approve', { p_round: s.round }); window.scrollTo(0, 0); })),
      h('div', { class: 'row' }, btn('Vissza a beíráshoz', reopen, 'secondary'),
        btn('Kör törlése', () => { ui.drafts = {}; act('eh_host_skip', { p_round: s.round }); }, 'secondary')));
  }

  /* --- Fő nézet --- */
  let previous='';
  function render() {
    if (!ui.token) { panel = null; previous=''; return setup(); }
    const s = state();
    const y = window.scrollY, key=s.round+s.phase;
    const writingNow=s.phase==='answering' && ui.stage!=='entry';
    const onAir=writingNow || ['result','finished'].includes(s.phase);
    screen(onAir?'paper':'desk');
    const top = [gameProgress(s)];
    if (!onAir) top.push(warning());
    if (s.phase === 'answering') {
      top.push(writingNow ? writing(s) : entry(s));
      if (writingNow && previous && key!==previous) play(s.round===1?'start':'round');
    } else if (s.phase === 'review') top.push(review(s));
    else if (s.phase !== 'lobby') top.push(results(s,!!previous && previous!==key));
    previous=key;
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
    const teacher=h('div',null,s.phase==='result' ? gameControl(s,args=>{
      host('eh_host_limits',args); save(); render();
    }) : null,panel.el);
    if(s.phase==='result') {
      const toggle=btn('Tanári előnézet megnyitása',()=>{
        teacher.hidden=!teacher.hidden;
        toggle.textContent=!teacher.hidden?'Előnézet elrejtése':'Tanári előnézet megnyitása';
        if(!teacher.hidden) teacher.scrollIntoView({block:'nearest'});
      },'secondary');
      teacher.hidden=true;
      top.push(h('div',{class:'row mid'},toggle,h('span',{class:'note'},'Megnyitás előtt takarja el a kivetítést!')));
    }
    app.replaceChildren(h('div', null, top), teacher, h('div', null, bottom));
    panel.update(s);
    window.scrollTo(0, y);
  }

  restore();
  if(ui.token) render(); else home();
})();
