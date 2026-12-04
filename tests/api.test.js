// Szabály-, jogosultsági és párhuzamossági tesztek.  Futtatás: lásd README.md
const assert=require('assert');
const {Client}=require(process.env.PG_MODULE||'pg');
const BASE='http://localhost:8787/rest/v1/rpc/';
async function rpc(fn,a){const r=await fetch(BASE+fn,{method:'POST',body:JSON.stringify(a)});const t=await r.text();const d=t?JSON.parse(t):null;if(!r.ok)throw new Error(d.message);return d;}
const fails=async(p,re)=>assert.rejects(p,e=>re.test(e.message));
const db=new Client({host:process.env.PGHOST,port:+process.env.PGPORT,database:'eh',user:'postgres'});
let results=[],q=0;
async function test(name,f){try{await f();results.push(['PASS',name]);}catch(e){results.push(['FAIL',name+' → '+e.message]);}}
async function room(n,mode='classic'){
  const r=await rpc('eh_create_room',{p_password:'teszt-jelmondat-123',p_mode:mode,p_seconds:60});
  r.p=[];for(let i=0;i<n;i++)r.p.push((await rpc('eh_join',{p_code:r.code,p_nickname:'J'+i})).token);
  r.h=()=>rpc('eh_host_state',{p_token:r.host_token});
  r.host=(fn,a={})=>rpc(fn,{p_token:r.host_token,...a});
  return r;
}
async function play(r,answers){
  const s=await r.h();const n=s.round+1;
  await r.host('eh_host_next',{p_round:s.round,p_qid:'T'+(q++),p_question:'Tesztkérdés?'});
  for(let i=0;i<answers.length;i++)if(answers[i]!=null)await rpc('eh_submit',{p_token:r.p[i],p_round:n,p_text:answers[i]});
  await r.host('eh_host_close',{p_round:n});return n;
}
async function round(r,answers){const n=await play(r,answers);await r.host('eh_host_approve',{p_round:n});return r.h();}
const by=(s,i)=>s.players.find(p=>p.nickname==='J'+i);
const groups=a=>a.flatMap((n,g)=>Array(n).fill('v'+g));
const set=(r,i,score,sheep)=>db.query(`update hh.players set score=$1 where token=$2`,[score,r.p[i]]).then(()=>sheep&&db.query(`update hh.rooms set sheep=(select id from hh.players where token=$1) where host_token=$2`,[r.p[i],r.host_token]));

(async()=>{
await db.connect();
for(const [label,dist,pts,sheep] of [['5/2/1',[5,2,1],5,7],['4/4',[4,4],0,null],['4/2/1/1',[4,2,1,1],4,null],['1/1/1/1',[1,1,1,1],0,null],['8 azonos',[8],8,null],['3/1 (szabálykönyv)',[3,1],3,3],['2/1/1 (szabálykönyv)',[2,1,1],2,null],['2/2 (szabálykönyv)',[2,2],0,null]]){
  await test('Pontozás '+label,async()=>{const a=groups(dist);const r=await room(a.length);const s=await round(r,a);
    assert.equal(s.players.reduce((x,p)=>x+p.score,0),pts);
    const h=s.players.find(p=>p.sheep);assert.equal(h?h.nickname:null,sheep==null?null:'J'+sheep);});
}
await test('Bárány: megtartás több egyedinél, majd átadás',async()=>{const r=await room(5);
  let s=await round(r,['a','a','a','a','b']);assert(by(s,4).sheep);
  s=await round(r,['a','a','a','b','c']);assert(by(s,4).sheep);
  s=await round(r,['b','a','a','a','a']);assert(by(s,0).sheep&&!by(s,4).sheep);});
await test('8 pont báránnyal nem nyer; 10 bárányos mellett a 8 pontos bárány nélküli nyer',async()=>{
  const r=await room(4);await set(r,0,9,true);await set(r,1,7);
  let s=await round(r,['a','a','b','b']);assert.equal(s.phase,'result');
  s=await round(r,[ 'a','a','a',null]);assert.equal(s.phase,'result','3 válasz: érvénytelen');
  s=await round(r,['a','a','c','d']);assert.equal(s.phase,'finished');assert.deepEqual(s.winners,['J1']);});
await test('Holtverseny 8-nál folytatódik, egyedüli éllovas nyer',async()=>{
  const r=await room(5);await set(r,0,7);await set(r,1,7);
  let s=await round(r,['a','a','b','c','d']);assert.equal(s.phase,'result');
  await set(r,0,9);s=await round(r,['x','y','z','w','v']);assert.deepEqual(s.winners,['J0']);});
await test('A bárány leadása után a 8 pontos játékos azonnal nyerhet',async()=>{
  const r=await room(4);await set(r,0,8,true);const s=await round(r,['a','a','a','b']);
  assert.equal(s.phase,'finished');assert.deepEqual(s.winners,['J0']);});
await test('5 körös mód: közös győzelem; érvénytelen kör nem számít',async()=>{
  const r=await room(4,'r5');let s;
  s=await round(r,['a',null,null,null]);assert.equal(s.valid_rounds,0);assert.equal(s.result.status,'invalid');
  for(let i=0;i<5;i++)s=await round(r,['a','a','b','c']);
  assert.equal(s.phase,'finished');assert.deepEqual(s.winners,['J0','J1']);});
await test('Összevonás, szétválasztás, elrejtés; pont csak jóváhagyáskor',async()=>{
  const r=await room(6);const n=await play(r,['Pizza','  pizza ','PIZZA!','hamburger','trágár','leves']);
  let s=await r.h();assert.equal(new Set(s.answers.map(a=>a.group)).size,5);
  assert.equal(s.answers.reduce((x,p)=>x+(p.similar==='pizza'),0),3);
  assert(s.players.every(p=>p.score===0));
  const g=[...new Set(s.answers.filter(a=>a.similar==='pizza'||a.text==='hamburger').map(a=>a.group))];
  await r.host('eh_host_merge',{p_round:n,p_groups:g});
  s=await r.h();await r.host('eh_host_split',{p_round:n,p_answer:s.answers.find(a=>a.text==='hamburger').id});
  s=await r.h();await r.host('eh_host_hide',{p_round:n,p_answer:s.answers.find(a=>a.text==='trágár').id,p_hidden:true});
  await r.host('eh_host_approve',{p_round:n});s=await r.h();
  assert.deepEqual([0,1,2,3,4,5].map(i=>by(s,i).score),[1,1,1,0,0,0]);
  assert(!s.players.some(p=>p.sheep),'két egyedi (hamburger, leves)');
  const d=await rpc('eh_display_state',{p_token:r.display_token});
  assert(!JSON.stringify(d).includes('trágár')&&!/"J\d"/.test(JSON.stringify(d)),'a kivetítő nem kap becenevet');
  assert.equal((await rpc('eh_player_state',{p_token:r.p[4]})).mine.hidden,true);});
await test('Dupla küldés és 10 párhuzamos jóváhagyás: nincs dupla pont',async()=>{
  const r=await room(4);const s0=await r.h();await r.host('eh_host_next',{p_round:0,p_qid:'D1',p_question:'Kérdés?'});
  const two=await Promise.allSettled([1,2,3].map(()=>rpc('eh_submit',{p_token:r.p[0],p_round:1,p_text:'a'})));
  assert.equal(two.filter(x=>x.status==='fulfilled').length,1);
  for(const i of [1,2,3])await rpc('eh_submit',{p_token:r.p[i],p_round:1,p_text:'a'});
  await r.host('eh_host_close',{p_round:1});
  await Promise.all(Array.from({length:10},()=>r.host('eh_host_approve',{p_round:1})));
  const s=await r.h();assert(s.players.every(p=>p.score===1));assert.equal(s.valid_rounds,1);});
await test('Titkosság: válaszadás közben más válasza egyik API-ban sem látszik',async()=>{
  const r=await room(4);await r.host('eh_host_next',{p_round:0,p_qid:'S1',p_question:'Kérdés?'});
  await rpc('eh_submit',{p_token:r.p[0],p_round:1,p_text:'TITOK123'});
  for(const v of [await r.h(),await rpc('eh_display_state',{p_token:r.display_token}),await rpc('eh_player_state',{p_token:r.p[1]})])
    assert(!JSON.stringify(v).includes('TITOK123'));});
await test('Lejárt idő: késő válasz elutasítva',async()=>{
  const r=await room(4);await r.host('eh_host_next',{p_round:0,p_qid:'L1',p_question:'Kérdés?'});
  await db.query(`update hh.rooms set deadline=now()-interval '5 seconds' where host_token=$1`,[r.host_token]);
  await fails(rpc('eh_submit',{p_token:r.p[0],p_round:1,p_text:'a'}),/lezárult/);assert.equal((await r.h()).phase,'review');});
await test('Jogosultság: anon nem olvas táblát; diák/kivetítő token nem ad tanári jogot; rossz jelmondat és kód elutasítva',async()=>{
  const r=await room(4);
  await db.query('set role anon');
  try{for(const sql of ['select * from hh.rooms','select * from hh.answers',"select hh.set_teacher_password('hacker-jelmondat-1')"])
    await assert.rejects(db.query(sql),/permission denied/);}finally{await db.query('reset role');}
  await fails(rpc('eh_host_end',{p_token:r.p[0]}),/NINCS_SZOBA/);
  await fails(rpc('eh_host_state',{p_token:r.display_token}),/NINCS_SZOBA/);
  await fails(rpc('eh_create_room',{p_password:'rossz',p_mode:'classic',p_seconds:20}),/Hibás/);
  await fails(rpc('eh_join',{p_code:'000000',p_nickname:'Valaki'}),/Nincs ilyen/);});
await test('40 játékos párhuzamosan: 41. elutasítva, 40 válasz megmarad',async()=>{
  const r=await room(0);const t0=Date.now();
  const all=await Promise.allSettled(Array.from({length:41},(_,i)=>rpc('eh_join',{p_code:r.code,p_nickname:'P'+i})));
  const ok=all.filter(x=>x.status==='fulfilled').map(x=>x.value.token);assert.equal(ok.length,40);
  await r.host('eh_host_next',{p_round:0,p_qid:'M1',p_question:'Kérdés?'});
  await Promise.all(ok.map((t,i)=>rpc('eh_submit',{p_token:t,p_round:1,p_text:i<25?'alma':'k'+(i%3)})));
  await Promise.all(ok.map(t=>rpc('eh_player_state',{p_token:t})));
  await r.host('eh_host_close',{p_round:1});await r.host('eh_host_approve',{p_round:1});
  const s=await r.h();assert.equal(s.players.reduce((x,p)=>x+p.score,0),25);
  console.log('40 kliens helyben, teljes kör (ms):',Date.now()-t0);});
await test('Eltávolítás és szobatörlés: minden adat törlődik',async()=>{
  const r=await room(5);await round(r,['a','a','a','a','b']);const s=await r.h();
  await r.host('eh_host_kick',{p_player:by(s,4).id});await fails(rpc('eh_player_state',{p_token:r.p[4]}),/NINCS_JATEKOS/);
  const id=(await db.query('select id from hh.rooms where host_token=$1',[r.host_token])).rows[0].id;
  await r.host('eh_host_delete');
  for(const t of ['players','answers'])assert.equal((await db.query(`select count(*)::int n from hh.${t} where room_id=$1`,[id])).rows[0].n,0);});
for(const x of results)console.log(x[0],x[1]);
console.log(`${results.filter(x=>x[0]==='PASS').length}/${results.length} sikeres`);
await db.end();process.exit(results.some(x=>x[0]==='FAIL')?1:0);
})();
