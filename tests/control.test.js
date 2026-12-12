// node tests/control.test.js ; SQL összehasonlításhoz: CONTROL_SQL=1 a helyi devserver mellett.
const assert = require('node:assert/strict');
const engine = require('../demo/engine.js');
const limits = require('../web/limits.js');
const fs = require('node:fs');

async function run(call, memory) {
  const trace = [];
  let room, players, round, mode;
  const host = (fn, args={}) => call('eh_host_'+fn,{p_token:room.host_token,p_round:round,...args});
  const state = async () => {
    const s = await call('eh_host_state',{p_token:room.host_token});
    const d = await call('eh_display_state',{p_token:room.display_token});
    const p = await call('eh_player_state',{p_token:players[0]});
    for (const x of [d,p]) {
      assert.equal(x.mode,s.mode);
      assert.equal(x.valid_rounds,s.valid_rounds);
      assert.equal(x.end_reason,s.end_reason);
    }
    assert.equal(d.leader_score,s.leader_score);
    trace.push([s.mode,s.round,s.phase,s.valid_rounds,s.end_reason,s.winners.slice().sort(),
      s.players.map(x=>[x.nickname,x.score,x.sheep]).sort()]);
    return s;
  };
  async function create(m) {
    room=await call('eh_create_room',{p_mode:m,p_password:'teszt-jelmondat-123',p_seconds:60});
    players=[]; round=0; mode=m;
    for (let i=0;i<4;i++) players.push((await call('eh_join',{p_code:room.code,p_nickname:'J'+i})).token);
  }
  async function start() {
    await host('next',{p_qid:'Q'+round,p_question:'Tesztkérdés?'});
    round++;
  }
  async function play(words='aabc') {
    await start();
    for(let i=0;i<words.length;i++) await call('eh_submit',{p_token:players[i],p_round:round,p_text:words[i]});
    await host('close');
    await Promise.all([host('approve'),host('approve')]);
    return state();
  }
  const edit = (next,extra={})=>host('limits',{p_previous:mode,p_mode:next,...extra});
  for (const m of ['r0','r51','r1.5','p0','p31','c10-0','c51-8','c5-31','r-1','c3','p1x',null])
    await assert.rejects(create(m));
  for (const n of [1,5,10,15,25,30,50]) {
    await create('r'+n);
    for(let i=1;i<=n;i++) {
      const s=await play();
      assert.equal(s.valid_rounds,i);
      assert.equal(s.leader_score,i);
      assert.equal(s.phase,i===n?'finished':'result');
      if(i===n) assert.deepEqual(s.winners.slice().sort(),['J0','J1']);
    }
    await start();
    assert.equal((await state()).round,n);
  }
  for(const n of [1,5,8,12,20,30]) {
    await create(n===8?'classic':'p'+n);
    let s;
    for(let i=0;i<n;i++) s=await play();
    assert.equal(s.phase,'result'); // ketten elérték a célt
    s=await play('abac');
    assert.equal(s.end_reason,'points');
    assert.deepEqual(s.winners,['J0']);
  }
  for(const [m,reason] of [['c2-9','rounds'],['c8-2','points'],['c2-2','points']]) {
    await create(m);
    await play();
    const s=await play('abac');
    assert.equal(s.end_reason,reason);
    assert.equal(s.leader_score,2);
    assert.deepEqual(s.winners,['J0']);
    await assert.rejects(edit('c9-8'));
  }
  await create('c1-1');
  assert.equal((await play()).end_reason,'rounds'); // holtverseny
  await create('p3');
  await play('aabc');
  await play('abac');
  await play('baaa'); // J0 két ponttal kapja a bárányt.
  const blocked=await play('abca');
  assert.equal(blocked.phase,'result');
  assert.ok(blocked.players.some(p=>p.nickname==='J0' && p.score===3 && p.sheep));
  await assert.rejects(edit('p2'));
  assert.deepEqual((await play('aaab')).winners,['J0']); // a bárány J3-hoz kerül
  await create('p1');
  await play('baaa'); // J0 a bárány gazdája
  let s=await play('aabc');
  assert.ok(s.players.find(x=>x.nickname==='J0' && x.sheep && x.score===1));
  assert.deepEqual(s.winners,['J1']);
  await create('r10');
  await play();
  await edit('r15');
  mode='r15';
  await assert.rejects(edit('r20',{p_round:0}));
  await edit('r2');
  assert.equal((await play()).end_reason,'rounds');
  await create('classic');
  await play();
  await edit('p12');
  mode='p12';
  await edit('p2');
  assert.equal((await play('abac')).end_reason,'points');
  await create('c10-8');
  await assert.rejects(edit('c15-12'));
  await start();
  await assert.rejects(edit('c15-12'));
  await host('close');
  await assert.rejects(edit('c15-12'));
  await host('skip');
  assert.equal((await state()).valid_rounds,0);
  assert.equal((await play('aaa')).valid_rounds,0);
  s=await play('aaab');
  for(const m of ['p9','r9','c1-7','c3-1','c0-7','c8-31']) await assert.rejects(edit(m));
  for(const token of [players[0],room.display_token]) await assert.rejects(edit('c15-12',{p_token:token}));
  const attempts=await Promise.allSettled([edit('c15-12'),edit('c15-12')]);
  assert.equal(attempts.filter(x=>x.status==='fulfilled').length,1);
  mode='c15-12';
  assert.deepEqual((await state()).players,s.players);
  await edit('c2-2');
  assert.equal((await state()).phase,'result');
  assert.equal((await play()).end_reason,'rounds');
  if(memory) {
    for(const m of ['classic','r5','r10']) {
      await create(m);
      await play();
      const copy=engine();
      copy.load(memory.dump());
      assert.equal(copy.call('eh_host_state',{p_token:room.host_token}).mode,m);
    }
  }
  return trace;
}

(async()=>{
  for(let rounds=1;rounds<=50;rounds++) {
    for(let points=1;points<=30;points++) {
      assert.deepEqual(limits('c'+rounds+'-'+points),{rounds,points});
    }
  }
  const E=engine();
  const trace=await run(async(f,a)=>E.call(f,a),E);
  assert.deepEqual(limits('classic'),{rounds:0,points:8});
  const setup=fs.readFileSync('supabase/setup.sql','utf8');
  const migration=fs.readFileSync('supabase/teacher-control-2.1.sql','utf8');
  const functions=migration.match(/create or replace function [\s\S]*?end \$\$;/g);
  assert.equal(functions.length,6);
  for(const fn of functions) assert.ok(setup.includes(fn));
  console.log('JS játékmenetek és SQL-fájlok egyező függvényszövege rendben.');
  if(process.env.CONTROL_SQL==='1'){
    const sql=await run(async(fn,args)=>{
      const res=await fetch('http://localhost:8787/rest/v1/rpc/'+fn,{method:'POST',body:JSON.stringify(args)});
      const text=await res.text();
      if(!res.ok) throw Error(text);
      return text?JSON.parse(text):null;
    });
    assert.deepEqual(sql,trace);
    console.log('JS és SQL játékmenet egyezik.');
  } else console.log('SQL-futtatás kihagyva.');
})().catch(e=>{console.error(e);process.exitCode=1;});
