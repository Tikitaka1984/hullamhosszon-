/* Egy hullámhosszon! – tanári, kivetítő- és diáknézet */
(() => {
  const app = document.getElementById('app');
  const toastBox = document.getElementById('toast');
  const CFG = window.CONFIG || {};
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
      if (el) tickClock(el, Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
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
      h('li', null, 'A cél: azt írd, amit szerinted a legtöbben. Az egyetlen legnagyobb, legalább kétfős csoport tagjai +1 pontot kapnak. Holtversenynél nincs pont.'),
      h('li', null, 'Ha te vagy az egyetlen, aki egyedi választ adott, megkapod a lila bárányt. Pontot gyűjthetsz vele, de amíg nálad van, nem nyerhetsz.'),
      h('li', null, 'A bárányt akkor veszíted el, ha egy későbbi körben valaki más lesz az egyetlen kilógó válasz adója.'),
      h('li', null, 'A ponthatárnál egyedüli vezetés kell. A körlimitnél a legtöbb ponttal közösen is lehet nyerni. Legalább egy pont kell, a bárány gazdája nem nyerhet.')),
    h('p', { class: 'note' }, 'A tanár a hasonló válaszokat egy csoportba vonhatja össze.'));
  function playerJoin() {
    stop();
    screen('mobile');
    const code = h('input', { type: 'text', id: 'code', placeholder:'ABC123', required:true, maxlength: 6, autocapitalize: 'characters', autocomplete: 'off', value: new URLSearchParams(location.search).get('szoba') || '' });
    const nick = h('input', { type: 'text', id: 'nick', required:true, maxlength: 20, autocomplete: 'off' });
    const btn = h('button', { type: 'submit' }, 'Csatlakozom');
    app.replaceChildren(h('div',{class:'joinLogo'},logo(),sheep()),
      card(h('h2',null,'Belépés a játékba'), h('form', {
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

  // A vizuális nézet azokon a telefonokon is zsugorodik, ahol a billentyűzet
  // a dokumentum átméretezése nélkül nyílik meg.
  window.visualViewport?.addEventListener('resize',()=>{
    const input=document.activeElement;
    if(input?.id!=='ans') return;
    const rect=input.form.getBoundingClientRect();
    const view=window.visualViewport;
    const delta=rect.bottom-view.offsetTop-view.height+12;
    if(delta>0) window.scrollBy(0,Math.min(delta,rect.top-view.offsetTop));
  });

  function playerGame(token) {
    screen('mobile');
    let draftKey;
    // A lap saját munkamenete megőrzi a félbehagyott beírást frissítéskor is.
    const saveDraft = value => {
      try {
        if (value) sessionStorage.setItem(draftKey,value);
        else sessionStorage.removeItem(draftKey);
      } catch { /* tárhely nélkül az élő mező marad */ }
    };
    poll(() => rpc('eh_player_state', { p_token: token }), (s, refresh) => {
      const key='eh_draft_'+token+'_'+s.round;
      // A báránygazda távozása gépelés közben ne cserélje le a mezőt.
      if(draftKey===key && s.phase==='answering' && s.my_answer==null && app.querySelector('#ans')) {
        app.querySelector('.sheepbar')?.replaceWith(sheepBar(s.sheep_holder));
        return;
      }
      if(draftKey && (draftKey!==key || s.phase!=='answering' || s.my_answer!=null)) saveDraft('');
      draftKey=key;
      const out = [h('div', { class: 'who' }, h('strong', null, s.nickname), h('span', { class: 'pill' }, `${s.score} pont`))];
      out.push(gameProgress(s));
      if (s.sheep) out.push(h('div',{class:'sheepbar'},sheep('pass'), h('p', { class: 'center' }, h('strong', null, 'Nálad van a lila bárány!'), ' Gyűjthetsz pontot, de amíg nálad van, nem nyerhetsz.')));
      if (!s.sheep && s.phase !== 'lobby') out.push(sheepBar(s.sheep_holder));
      if (s.phase === 'lobby') {
        out.push(card(sheep('wait'), h('p', { class: 'center' }, 'Bent vagy! Várjuk, hogy induljon a játék.')));
        out.push(rules(true));
      } else if (s.phase === 'answering') {
        const parts = [h('div',{class:'who'},s.round+'. kérdés',timer()), h('p', { class: 'question' }, s.question)];
        if (s.my_answer != null) {
          parts.push(h('p', { class: 'good' },icon('check'), 'Elküldve: ' + s.my_answer),sheep('wait'));
        } else {
          const input = h('input', { type: 'text', id: 'ans', maxlength: 80, autocomplete: 'off', enterkeyhint:'send',
            oninput:e=>saveDraft(e.target.value) });
          try { input.value=sessionStorage.getItem(key)||''; } catch { /* privát mód */ }
          const send = h('button', { type: 'submit', class: 'big' }, icon('send'),'Küldés');
          parts.push(h('p', { class: 'center note' }, 'Írd azt, amit szerinted a többség ír!'));
          parts.push(h('form', {
            onsubmit: async (e) => {
              e.preventDefault(); if (send.disabled || !input.value.trim()) return;
              send.disabled = input.readOnly = true;
              try { await rpc('eh_submit', { p_token: token, p_round: s.round, p_text: input.value }); saveDraft(''); await refresh(true); }
              catch (err) { toast(err.message); send.disabled = input.readOnly = false; }
            }
          }, h('label', { for: 'ans' }, 'A válaszod'), input, h('div', { class: 'row' }, send)));
        }
        out.push(card(...parts));
      } else if (s.phase === 'review') {
        out.push(card(sheep('think'), h('p', { class: 'center' }, 'Lezárva. A tanár ellenőrzi a válaszokat…')));
      } else {
        const m = s.mine;
        let msg = 'Ebben a körben nem küldtél választ.';
        if (s.result && s.result.status === 'skipped') msg = 'Ez a kör pontozás nélkül zárult.';
        else if (m && m.hidden) msg = 'A válaszod most nem számított bele.';
        else if (m && s.result.status === 'invalid') msg = 'Kevés válasz érkezett, ezért nincs pont.';
        else if (m && m.point) msg = `Egy hullámhosszon! ${m.count} fős csoport, +1 pont.`;
        else if (m) msg = m.count === 1 ? 'Most egyedi választ adtál.' : `A csoportod létszáma: ${m.count}. Most nem járt pont.`;
        out.push(card(sheep(s.won?'win':m?.point?'clap':'wait'),h('p', { class: m?.point?'good':'center' }, msg)));
        if (s.phase === 'finished') {
          const end = s.end_reason === 'stopped' ? 'A tanár lezárta a játékot.' :
            s.won ? 'Győztél!' : s.winners.length ? (s.winners.length>1 ? 'Közös győzelem: ' : 'Győztes: ') + s.winners.join(', ') : 'Most nem lett győztes.';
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
    screen('login');
    const pass = h('input', { type: 'password', id: 'pw', autocomplete: 'current-password' });
    const settings = gameControl();
    const secs = h('select', { id: 'secs' }, [20, 30, 45, 60, 10].map(v => h('option', { value: v }, v + ' mp')));
    const btn = h('button', { type: 'submit' }, 'Új szoba');
    app.replaceChildren(...title(), card(h('h2', null, 'Tanári belépés'), h('form', {
      onsubmit: async (e) => {
        e.preventDefault(); btn.disabled = true;
        try {
          const r = await rpc('eh_create_room', { p_password: pass.value, p_mode: settings.read(), p_seconds: Number(secs.value) });
          store.set('eh_host', r.host_token); hostGame(r.host_token);
        } catch (err) { toast(err.message); btn.disabled = false; }
      }
    }, h('label', { for: 'pw' }, 'Tanári jelmondat'), pass,
      settings.el,
      h('label', { for: 'secs' }, 'Válaszadási idő'), secs,
      h('div', { class: 'row' }, btn))), !window.DEMO && h('p',{class:'center'},h('a',{href:'#'},'Diákbelépés')));
  }

  const baseUrl = () => location.origin + location.pathname;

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

  function hostGame(token) {
    screen('host');
    let phaseKey='';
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
      const key=s.round+s.phase;
      if(phaseKey && phaseKey!==key) {
        if(s.phase==='answering') play(s.round===1?'start':'round');
        if(s.phase==='result' || (s.phase==='finished' && s.end_reason!=='stopped')) play(s.winners.length?'win':s.result?.sheep_moved?'pass':'reveal');
      }
      phaseKey=key;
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
          h('td', null, p.nickname, p.sheep ? sheep('pass') : null, (s.phase === 'answering' && p.answered ? ' ✓' : '')),
          h('td', null, p.score + ' pont'),
          h('td', null, btn('Eltávolít', () => { if (confirm(p.nickname + ' eltávolítása?')) act('eh_host_kick', { p_player: p.id }); }, 'secondary small')))))));

      const displayUrl = baseUrl() + '#kivetito=' + s.display_token;
      const status = s.round ? `${s.round}. kérdés • érvényes körök: ${s.valid_rounds}` : 'Váróterem';
      const out = [h('div', { class: 'hostStatus' },
        h('strong', null, `Szoba: ${s.code} • ${MODES[kindOf(gameLimits(s.mode))]} • ${status}`),
        h('a', { href: displayUrl, target: '_blank', rel: 'noopener' }, 'Kivetítő megnyitása új ablakban'))];
      out.push(gameProgress(s));
      if (s.phase==='result') out.push(gameControl(s,async args=>{
        try { await rpc('eh_host_limits',{p_token:token,...args}); }
        finally { await refresh(true); }
      }));
      if (s.phase !== 'lobby') out.push(sheepBar((s.players.find(p => p.sheep) || {}).nickname));

      if (s.phase === 'lobby') {
        out.push(card(h('div', { class: 'code' }, s.code),
          h('p', { class: 'center note' }, 'Diákok: ' + baseUrl() + '?szoba=' + s.code),
          s.players.length < 4 ? h('p', null, 'Az indításhoz legalább 4 játékos kell.') : null));
      } else if (s.phase === 'answering') {
        const n = s.players.filter(p => p.answered).length;
        out.push(card(timer(), h('p', { class: 'question' }, s.question),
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
    screen('display');
    let key='',names=[],count,players,meter,progress,holder;
    poll(() => rpc('eh_display_state', { p_token: token }), (s) => {
      const current=s.round+s.phase;
      const changed=key!==current;
      if(s.phase==='lobby') {
        if(changed) {
          const url = baseUrl() + '?szoba=' + s.code;
          const qr = window.qrcode(0, 'M'); qr.addData(url); qr.make();
          const box = h('div', { class: 'qr' }); box.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 24, scalable: true });
          count=h('p',{class:'joined'}); players=h('ul',{class:'chips'});
          app.replaceChildren(h('section',{class:'lobby'},logo(),
            h('div',{class:'ticket'},box,h('div',{class:'code'},s.code),h('p', { class: 'center' }, baseUrl())),
            hostFigure()), count,players);
        }
        count.textContent='Csatlakozott: '+s.player_count+' / 40';
        players.replaceChildren(...s.nicknames.map(n=>h('li',{class:names.includes(n)?null:'new'},n)));
        names=s.nicknames;
      } else if(s.phase==='answering'||s.phase==='review') {
        if(changed) {
          if(s.phase==='answering') play(s.round===1?'start':'round');
          meter=h('strong');
          progress=h('progress',{'aria-label':'Beérkezett válaszok'});
          holder=s.sheep_holder;
          app.replaceChildren(questionStage(s,s.phase==='answering'?timer():null,
            s.phase==='review'?'Mindjárt kiderül, kik vannak egy hullámhosszon…':h('div',{class:'meter'},meter,progress)),sheepBar(s.sheep_holder));
        }
        if(holder!==s.sheep_holder) {
          holder=s.sheep_holder;
          app.querySelector('.sheepbar').replaceWith(sheepBar(holder));
        }
        meter.textContent=`Beérkezett válaszok: ${s.answered} / ${s.player_count}`;
        progress.max=s.player_count||1; progress.value=s.answered;
      } else {
        app.replaceChildren(results(s,changed));
      }
      const prior=app.querySelector('.gameProgress');
      if (prior) prior.replaceWith(gameProgress(s)); else app.prepend(gameProgress(s));
      key=current;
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
