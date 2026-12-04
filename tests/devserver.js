// Helyi tesztszerver: statikus fájlok + a Supabase RPC-végpont utánzata (anon szerepkörrel).
const http=require('http'),fs=require('fs'),path=require('path');
const {Pool,types}=require(process.env.PG_MODULE||'pg');
const pool=new Pool({host:process.env.PGHOST,port:+process.env.PGPORT,database:'eh',user:'postgres',max:20});
const web=path.join(__dirname,'..','web');
http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://x');
  if(u.pathname.startsWith('/rest/v1/rpc/')){
    let body='';for await(const c of req)body+=c;
    const fn=u.pathname.split('/').pop(); let c;
    try{
      if(!/^eh_\w+$/.test(fn))throw new Error('nincs');
      const a=JSON.parse(body||'{}'),k=Object.keys(a);
      c=await pool.connect(); await c.query('set role anon');
      const r=await c.query(`select public.${fn}(${k.map((n,i)=>`${n.replace(/\W/g,'')} => $${i+1}`).join(',')})::text as v`,k.map(n=>a[n]));
      const v=r.rows[0].v; res.writeHead(200,{'Content-Type':'application/json'}); res.end(v||'');
    }catch(e){res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({message:e.message}));}
    finally{if(c){await c.query('reset role');c.release();}}
    return;
  }
  let f=u.pathname==='/'?'index.html':u.pathname.slice(1);
  if(f==='config.js'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end(`window.CONFIG={SUPABASE_URL:location.origin,SUPABASE_KEY:'teszt'};`);}
  const dir=f.startsWith('fonts/')?path.join(web,'fonts'):web;
  fs.readFile(path.join(dir,path.basename(f)),(e,d)=>{
    if(e){res.writeHead(404);return res.end();}
    res.writeHead(200,{'Content-Type':{'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.woff2':'font/woff2'}[path.extname(f)]});res.end(d);});
}).listen(8787,()=>console.log('http://localhost:8787'));
