const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { db, passwordHash } = require('./database');
const root = __dirname;
const dashboard = require('./dashboard');
const attempts = new Map();
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.pdf':'application/pdf'};
const allowed = new Set(['index.html','manifesto.html','styles.css','script.js','navigation.js','cms.js','admin.html','admin.js','admin.css','admin-refined.css']);
function json(res,status,value) { res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value)); }
async function body(req) {
  let value = '';
  for await (const chunk of req) { value += chunk; if (value.length > 7200000) throw Error('Request too large'); }
  return JSON.parse(value || '{}');
}
function session(req) {
  const token = (req.headers.cookie || '').split(';').map(s=>s.trim()).find(s=>s.startsWith('admin_session='))?.slice(14);
  if (!token) return null;
  return db.prepare('SELECT token FROM sessions WHERE token=? AND expires>?').get(crypto.createHash('sha256').update(token).digest('hex'),Date.now());
}
const server = http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','SAMEORIGIN');
  res.setHeader('Referrer-Policy','same-origin');
  const url = new URL(req.url,'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) {
      if (!['GET','HEAD'].includes(req.method) && (!req.headers.origin || new URL(req.headers.origin).host !== req.headers.host || req.headers['x-admin-request'] !== '1')) return json(res,403,{error:'Invalid request origin'});
      if (url.pathname === '/api/content' && req.method === 'GET') {
        const page = url.searchParams.get('page');
        if (!['index','manifesto'].includes(page)) return json(res,400,{error:'Invalid page'});
        return json(res,200,db.prepare('SELECT key,value FROM content WHERE page=?').all(page));
      }
      if (url.pathname === '/api/admin/login' && req.method === 'POST') {
        const ip=req.socket.remoteAddress; const record=attempts.get(ip)||{count:0,until:Date.now()+900000};
        if(record.until<Date.now()){record.count=0;record.until=Date.now()+900000;}
        if(record.count>=10)return json(res,429,{error:'Too many attempts. Try again in 15 minutes.'});
        const input=await body(req); const admin=db.prepare('SELECT * FROM admins WHERE id=1').get();
        record.count++;attempts.set(ip,record);
        if(!admin || typeof input.password!=='string' || input.password.length>1024 || !crypto.timingSafeEqual(Buffer.from(admin.hash,'hex'),Buffer.from(passwordHash(input.password,admin.salt),'hex')))return json(res,401,{error:'Invalid login or admin not configured'});
        attempts.delete(ip);db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now());
        const token=crypto.randomBytes(32).toString('hex');
        db.prepare('INSERT INTO sessions VALUES(?,?)').run(crypto.createHash('sha256').update(token).digest('hex'),Date.now()+8*3600000);
        res.setHeader('Set-Cookie','admin_session='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800'+(process.env.NODE_ENV==='production'?'; Secure':''));
        return json(res,200,{ok:true});
      }
      if (await dashboard(req,res,url,{json,body,authenticated:!!session(req)})) return;
      if (!session(req)) return json(res,401,{error:'Please sign in'});
      if(url.pathname==='/api/admin/session') return json(res,200,{ok:true});
      if(url.pathname==='/api/admin/logout' && req.method==='POST'){
        db.prepare('DELETE FROM sessions WHERE token=?').run(session(req).token);
        res.setHeader('Set-Cookie','admin_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return json(res,200,{ok:true});
      }
      if(url.pathname==='/api/admin/content' && req.method==='POST'){
        const input=await body(req);
        if(!['index','manifesto'].includes(input.page)||!Array.isArray(input.entries)||input.entries.length>500)return json(res,400,{error:'Invalid content'});
        if(input.entries.some(e=>!/^text-\d+$/.test(e.key)||typeof e.value!=='string'||e.value.length>10000))return json(res,400,{error:'Invalid text'});
        db.exec('BEGIN');
        try{const save=db.prepare('INSERT INTO content(page,key,value) VALUES(?,?,?) ON CONFLICT(page,key) DO UPDATE SET value=excluded.value,updated_at=CURRENT_TIMESTAMP');for(const e of input.entries)save.run(input.page,e.key,e.value);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
        return json(res,200,{ok:true});
      }
      return json(res,404,{error:'Not found'});
    }
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end();}
    if(/^\/uploads\/[a-f0-9-]+\.(png|jpg|webp)$/.test(url.pathname)){
      const upload=path.join(process.env.DATA_DIR||path.join(root,'data'),url.pathname.slice(1));
      fs.readFile(upload,(err,data)=>{if(err){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':types[path.extname(upload)]});res.end(data);});return;
    }
    let file=url.pathname==='/'?'index.html':url.pathname==='/admin'?'admin.html':url.pathname.slice(1);
    if(!allowed.has(file) && !/^assets\/[a-zA-Z0-9_.-]+$/.test(file)){res.writeHead(404);return res.end('Not found');}
    fs.readFile(path.join(root,file),(error,data)=>{
      if(error){res.writeHead(404);return res.end('Not found');}
      res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:data);
    });
  } catch(error){json(res,400,{error:'Unable to process request'});}
});
server.listen(process.env.PORT||3000,process.env.HOST||'127.0.0.1',()=>console.log('Website and admin: http://localhost:'+(process.env.PORT||3000)+'/admin'));
