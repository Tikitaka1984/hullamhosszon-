/* Demó-motor: a supabase/setup.sql szabályainak memóriában futó másolata. Nincs hálózat, nincs tárolás. */
function createEngine(now = () => Date.now()) {
  const limits = typeof module !== 'undefined' ? require('../web/limits.js') : gameLimits;
  const rooms = [];
  let seq = 0;
  const fail = (m) => { throw new Error(m); };
  const uid = () => 'id' + (++seq) + '-' + Math.random().toString(36).slice(2, 8);
  const clean = (s) => String(s == null ? '' : s).normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  const len = (s) => [...s].length;
  const active = (r) => r.players.filter(p => p.active);
  const phaseOf = (r) => r.phase === 'answering' && now() > r.deadline + 1000 ? 'review' : r.phase;
  const hostRoom = (t) => rooms.find(r => r.host === t) || fail('NINCS_SZOBA');
  const find = (t) => {
    for (const r of rooms) { const p = r.players.find(x => x.token === t); if (p) return [r, p]; }
    return [null, null];
  };
  const current = (r) => r.answers.filter(a => a.round === r.round && r.players.some(p => p.id === a.player && p.active));
  const sheepHolder = (r) => (r.players.find(p => p.id === r.sheep && p.active) || {}).nickname || null;
  const winnerNames = (r) => r.players.filter(p => r.winners.includes(p.id)).map(p => p.nickname).sort();
  const remaining = (r) => Math.max(0, Math.ceil((r.deadline - now()) / 1000)) || 0;
  const groupBy = (list) => { const m = new Map(); for (const a of list) { if (!m.has(a.group)) m.set(a.group, []); m.get(a.group).push(a); } return m; };
  // leggyakoribb írásmód; a Map beszúrási sorrendje miatt egyenlőségnél a korábban beérkezett
  const commonBody = (list) => { const m = new Map(); for (const a of list) m.set(a.body, (m.get(a.body) || 0) + 1); return [...m].reduce((best, x) => x[1] > best[1] ? x : best)[0]; };
  const publicGroups = (r) => [...groupBy(current(r).filter(a => !a.hidden).sort((a, b) => a.id - b.id)).values()]
    .map(l => ({ label: commonBody(l), count: l.length, point: l.some(a => a.awarded) }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'hu'));
  const similar = (s) => s.replace(/[áéíóöőúüű]/g, c => 'aeiooouuu'['áéíóöőúüű'.indexOf(c)]).replace(/[^a-z0-9]/g, '');
  const moderable = (r, round) => { if (r.round !== round || phaseOf(r) !== 'review') fail('Most nem moderálható.'); };
  const showGroups = (r, ph) => (ph === 'result' || ph === 'finished') && r.result && r.result.status !== 'skipped' ? publicGroups(r) : [];

  const lead = r => Math.max(0, ...active(r).map(p => p.score));
  const progress = r => ({ mode: r.mode, valid_rounds: r.valid, leader_score: lead(r) });
  const api = {
    eh_host_limits({ p_token, p_round, p_previous, p_mode }) {
      const r = hostRoom(p_token);
      if (r.phase !== 'result' || r.round !== p_round || r.mode !== p_previous)
        fail('A játék állapota megváltozott. Csak két kör között lehet módosítani.');
      const current = limits(r.mode), next = limits(p_mode);
      if (!!current.rounds !== !!next.rounds || !!current.points !== !!next.points)
        fail('Játék közben a mód nem változhat.');
      if (next.rounds && next.rounds <= r.valid) fail('A körszám legyen nagyobb a teljesített körök számánál.');
      if (next.points < current.points && next.points <= lead(r)) fail('Az új ponthatár legyen nagyobb az éllovas pontszámánál.');
      r.mode = p_mode;
    },
    eh_create_room({ p_mode, p_seconds }) {
      limits(p_mode);
      const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const r = { code: Array.from({ length: 6 }, () => abc[Math.floor(Math.random() * 32)]).join(''), host: uid(), display: uid(),
        phase: 'lobby', mode: p_mode, seconds: p_seconds, round: 0, valid: 0, question: null, used: [], deadline: 0,
        sheep: null, result: null, winners: [], endReason: null, players: [], answers: [] };
      rooms.push(r);
      return { code: r.code, host_token: r.host, display_token: r.display };
    },
    eh_host_state({ p_token }) {
      const r = hostRoom(p_token), ph = phaseOf(r);
      return { code: r.code, display_token: r.display, phase: ph, ...progress(r), round: r.round,
        question: r.question, used: r.used, result: r.result, end_reason: r.endReason, remaining: remaining(r), winners: winnerNames(r),
        players: active(r).sort((a, b) => b.score - a.score || a.seq - b.seq).map(p => ({ id: p.id, nickname: p.nickname, score: p.score,
          sheep: p.id === r.sheep, answered: r.answers.some(a => a.player === p.id && a.round === r.round) })),
        answers: ph === 'review' ? current(r).sort((a, b) => a.group - b.group || a.id - b.id).map(a => ({ id: a.id, group: a.group,
          text: a.body, hidden: a.hidden, nickname: r.players.find(p => p.id === a.player).nickname, similar: similar(a.norm) })) : [],
        groups: showGroups(r, ph) };
    },
    eh_host_next({ p_token, p_round, p_qid, p_question }) {
      const r = hostRoom(p_token), q = clean(p_question);
      if (r.round !== p_round || !['lobby', 'result'].includes(r.phase)) return;
      if (active(r).length < 4) fail('Legalább 4 játékos szükséges.');
      if (r.used.includes(p_qid)) fail('Ez a kérdés már szerepelt.');
      if (len(q) < 3 || len(q) > 200) fail('Hibás kérdésszöveg.');
      Object.assign(r, { phase: 'answering', round: r.round + 1, question: q, result: null, deadline: now() + r.seconds * 1000 });
      r.used.push(p_qid);
    },
    eh_host_close({ p_token, p_round }) { const r = hostRoom(p_token); if (r.round === p_round && r.phase === 'answering') r.phase = 'review'; },
    eh_host_skip({ p_token, p_round }) {
      const r = hostRoom(p_token);
      if (r.round === p_round && ['answering', 'review'].includes(r.phase)) { r.phase = 'result'; r.result = { status: 'skipped' }; }
    },
    eh_host_merge({ p_token, p_round, p_groups }) {
      const r = hostRoom(p_token); moderable(r, p_round);
      const min = Math.min(...p_groups);
      for (const a of r.answers) if (a.round === p_round && p_groups.includes(a.group)) a.group = min;
      r.phase = 'review';
    },
    eh_host_split({ p_token, p_round, p_answer }) {
      const r = hostRoom(p_token); moderable(r, p_round);
      const list = r.answers.filter(a => a.round === p_round);
      const g = Math.max(...list.map(a => Math.max(a.group, a.id))) + 1;
      for (const a of list) if (a.id === p_answer) a.group = g;
      r.phase = 'review';
    },
    eh_host_hide({ p_token, p_round, p_answer, p_hidden }) {
      const r = hostRoom(p_token); moderable(r, p_round);
      for (const a of r.answers) if (a.round === p_round && a.id === p_answer) a.hidden = p_hidden;
      r.phase = 'review';
    },
    eh_host_approve({ p_token, p_round }) {
      const r = hostRoom(p_token);
      if (r.round !== p_round || phaseOf(r) !== 'review') return;
      const { rounds, points } = limits(r.mode);
      let reason = null;
      let sheep = r.sheep, valid = r.valid, moved = false, done = false, winners = [];
      const groups = [...groupBy(current(r).filter(a => !a.hidden)).values()];
      const count = groups.reduce((n, l) => n + l.length, 0);
      if (count >= 4) {
        valid++;
        const max = Math.max(...groups.map(l => l.length));
        const top = groups.filter(l => l.length === max);
        if (top.length === 1 && max >= 2) for (const a of top[0]) { a.awarded = true; r.players.find(p => p.id === a.player).score++; }
        const singles = groups.filter(l => l.length === 1);
        if (singles.length === 1) { const n = singles[0][0].player; moved = n !== sheep; sheep = n; }
        const eligible = (min) => active(r).filter(p => p.id !== sheep && p.score >= min);
        const best = (list) => { const m = Math.max(...list.map(p => p.score)); return list.filter(p => p.score === m).map(p => p.id); };
        if (points) {
          const c = eligible(points);
          if (c.length) { const w = best(c); if (w.length === 1) { winners = w; done = true; reason = 'points'; } }
        }
        if (!done && rounds && valid >= rounds) {
          reason = 'rounds';
          done = true; const c = eligible(1); winners = c.length ? best(c) : [];
        }
      }
      Object.assign(r, { phase: done ? 'finished' : 'result', endReason: reason, valid, sheep, winners,
        result: { status: count >= 4 ? 'scored' : 'invalid', sheep_moved: moved } });
    },
    eh_host_kick({ p_token, p_player }) {
      const r = hostRoom(p_token);
      for (const p of r.players) if (p.id === p_player) p.active = false;
      if (r.sheep === p_player) r.sheep = null;
    },
    eh_host_end({ p_token }) {
      const r = hostRoom(p_token);
      if (r.phase === 'finished') return;
      r.result = r.phase === 'result' && r.result ? r.result : { status: 'skipped' };
      Object.assign(r, { phase: 'finished', endReason: 'stopped', winners: [] });
    },
    eh_host_delete({ p_token }) { rooms.splice(rooms.indexOf(hostRoom(p_token)), 1); },
    eh_join({ p_code, p_nickname }) {
      const r = rooms.find(x => x.code === String(p_code).trim().toUpperCase()), n = clean(p_nickname);
      if (!r || r.phase === 'finished') fail('Nincs ilyen nyitott szoba.');
      if (len(n) < 2 || len(n) > 20) fail('A becenév 2–20 karakter legyen.');
      if (active(r).length >= 40) fail('A szoba megtelt (40 játékos).');
      if (r.players.length >= 200) fail('Túl sok csatlakozási kísérlet ebben a szobában.');
      if (active(r).some(p => p.nickname.toLowerCase() === n.toLowerCase())) fail('Ez a becenév már foglalt.');
      const p = { id: uid(), token: uid(), nickname: n, score: 0, active: true, seq: ++seq };
      r.players.push(p);
      return { token: p.token };
    },
    eh_submit({ p_token, p_round, p_text }) {
      const [r, p] = find(p_token), b = clean(p_text);
      if (!p || !p.active) fail('NINCS_JATEKOS');
      if (r.round !== p_round || phaseOf(r) !== 'answering') fail('A válaszadás már lezárult.');
      if (len(b) < 1 || len(b) > 80) fail('A válasz 1–80 karakter legyen.');
      if (r.answers.some(a => a.round === p_round && a.player === p.id)) fail('Ebben a körben már válaszolt.');
      const norm = b.toLowerCase(), same = r.answers.find(a => a.round === p_round && a.norm === norm), id = ++seq;
      r.answers.push({ id, round: p_round, player: p.id, body: b, norm, group: same ? same.group : id, hidden: false, awarded: false });
    },
    eh_player_state({ p_token }) {
      const [r, p] = find(p_token);
      if (!p || !p.active) fail('NINCS_JATEKOS');
      const ph = phaseOf(r), a = r.answers.find(x => x.round === r.round && x.player === p.id);
      let mine = null;
      if ((ph === 'result' || ph === 'finished') && a && r.result && r.result.status !== 'skipped') {
        mine = a.hidden ? { hidden: true } : { hidden: false, count: current(r).filter(x => x.group === a.group && !x.hidden).length, point: a.awarded };
      }
      return { mode: r.mode, valid_rounds: r.valid, nickname: p.nickname, score: p.score, sheep: p.id === r.sheep, sheep_holder: sheepHolder(r), phase: ph, round: r.round, question: r.question, result: r.result,
        remaining: remaining(r), my_answer: a ? a.body : null, mine, end_reason: r.endReason, winners: winnerNames(r), won: r.winners.includes(p.id) };
    },
    eh_display_state({ p_token }) {
      const r = rooms.find(x => x.display === p_token) || fail('NINCS_SZOBA'), ph = phaseOf(r);
      return { ...progress(r), code: r.code, phase: ph, round: r.round, question: r.question, result: r.result, end_reason: r.endReason, winners: winnerNames(r),
        winner_score: r.players.find(p => r.winners.includes(p.id))?.score ?? null,
        sheep_holder: sheepHolder(r),
        remaining: remaining(r), player_count: active(r).length, nicknames: ph === 'lobby' ? active(r).map(p => p.nickname) : [],
        answered: current(r).length, groups: showGroups(r, ph) };
    }
  };
  return {
    rooms,
    // Mentés és visszatöltés (tantermi változat). A sorszámlálót is őrizni kell, különben ütköznének az azonosítók.
    dump: () => JSON.stringify({ rooms, seq }),
    load(text) {
      const d = JSON.parse(text);
      if (!d || !Array.isArray(d.rooms) || !Number.isInteger(d.seq)) fail('Sérült mentés.');
      seq = d.seq; rooms.length = 0; rooms.push(...d.rooms);
    },
    call(fn, args = {}) {
      if (!api[fn]) fail('Ismeretlen művelet.');
      const v = api[fn](args);
      return v === undefined ? null : JSON.parse(JSON.stringify(v));
    }
  };
}
if (typeof module !== 'undefined') module.exports = createEngine;
