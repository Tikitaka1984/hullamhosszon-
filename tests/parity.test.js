// A demó-motor és az SQL összevetése: azonos véletlen játékok, azonos eredmény.
const assert=require('assert'),{Client}=require(process.env.PG_MODULE||'pg'),createEngine=require('../demo/engine.js');
async function sql(fn,a){const r=await fetch('http://localhost:8787/rest/v1/rpc/'+fn,{method:'POST',body:JSON.stringify(a)});const t=await r.text();const d=t?JSON.parse(t):null;if(!r.ok)throw new Error(d.message);return d;}
let seed=Number(process.env.SEED||7);const rnd=n=>{seed=(seed*1103515245+12345)%2147483648;return Math.floor(seed/65536)%n;};
const words=['alma','Alma','alma!','körte','korte','szilva',' Szilva ','dió','meggy'];
(async()=>{
  const db=new Client({host:process.env.PGHOST,port:+process.env.PGPORT,database:'eh',user:'postgres'});await db.connect();
  let rounds=0,finished=0;
  for(let g=0;g<60;g++){
    const E=createEngine(),back=[sql,async(f,a)=>E.call(f,a)],mode=['classic','r5','r10'][g%3],n=4+rnd(5),R=[];
    for(const b of back){const r=await b('eh_create_room',{p_password:'teszt-jelmondat-123',p_mode:mode,p_seconds:60});r.p=[];
      for(let i=0;i<n;i++)r.p.push((await b('eh_join',{p_code:r.code,p_nickname:'J'+i})).token);R.push(r);}
    const both=f=>Promise.all(back.map((b,k)=>f(b,R[k])));
    const state=async()=>{const s=await both((b,r)=>b('eh_host_state',{p_token:r.host_token}));return s;};
    const norm=s=>({phase:s.phase,valid:s.valid_rounds,result:s.result,winners:s.winners,end:s.end_reason,
      players:s.players.map(p=>[p.nickname,p.score,p.sheep]).sort(),groups:s.groups.map(x=>[x.label,x.count,x.point]).sort()});
    for(let k=0;k<45;k++){
      let [a]=await state();if(a.phase==='finished'){finished++;break;}
      await both((b,r)=>b('eh_host_next',{p_token:r.host_token,p_round:a.round,p_qid:'P'+g+'-'+k,p_question:'Kérdés?'}));
      const vocab=2+rnd(6),ans=Array.from({length:n},()=>rnd(10)===0?null:words[Math.min(rnd(vocab),rnd(words.length))]);
      for(let i=0;i<n;i++)if(ans[i])await both((b,r)=>b('eh_submit',{p_token:r.p[i],p_round:a.round+1,p_text:ans[i]}));
      await both((b,r)=>b('eh_host_close',{p_token:r.host_token,p_round:a.round+1}));
      let s=await state();
      const idx=(st,i)=>[...st.answers].sort((x,y)=>x.nickname.localeCompare(y.nickname))[i];
      if(s[0].answers.length>2){const m=s[0].answers.length,i=rnd(m),j=rnd(m),op=rnd(5);
        if(op<3)await Promise.all(back.map((b,q)=>{const t={p_token:R[q].host_token,p_round:a.round+1},x=idx(s[q],i),y=idx(s[q],j);
          return op===0?b('eh_host_merge',{...t,p_groups:[x.group,y.group]}):op===1?b('eh_host_split',{...t,p_answer:x.id}):b('eh_host_hide',{...t,p_answer:x.id,p_hidden:true});}));}
      await both((b,r)=>b('eh_host_approve',{p_token:r.host_token,p_round:a.round+1}));
      s=await state();assert.deepStrictEqual(norm(s[1]),norm(s[0]),`játék ${g}, kör ${k}`);rounds++;
      for(let i=0;i<n;i++){const v=await both((b,r)=>b('eh_player_state',{p_token:r.p[i]}));
        for(const x of v)x.remaining=0;assert.deepStrictEqual(v[1],v[0],`diáknézet ${g}/${k}/${i}`);}
      {const v=await both((b,r)=>b('eh_display_state',{p_token:r.display_token}));for(const x of v){x.remaining=0;x.code=0;x.groups=x.groups.map(g=>JSON.stringify([g.label,g.count,g.point])).sort();}assert.deepStrictEqual(v[1],v[0],`kivetítő ${g}/${k}`);}
    }
    await sql('eh_host_delete',{p_token:R[0].host_token});
  }
  console.log(`Egyezés: 60 véletlen játék, ${rounds} kör, ${finished} befejezett játék – eltérés nincs.`);await db.end();
})().catch(e=>{console.error(e.message,JSON.stringify(e.actual),JSON.stringify(e.expected));process.exit(1);});
