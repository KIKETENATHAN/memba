const {db}=require('./database');
db.exec("CREATE TABLE IF NOT EXISTS media(id INTEGER PRIMARY KEY,kind TEXT,title TEXT,url TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);CREATE TABLE IF NOT EXISTS volunteers(id INTEGER PRIMARY KEY,name TEXT,phone TEXT,ward TEXT,help TEXT,consent_at TEXT DEFAULT CURRENT_TIMESTAMP,status TEXT DEFAULT 'New');CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY,purpose TEXT,phone TEXT,amount INTEGER,status TEXT,reference TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);");
db.exec("CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,name TEXT NOT NULL,email TEXT,phone TEXT,subject TEXT,message TEXT NOT NULL,status TEXT DEFAULT 'Unread',created_at TEXT DEFAULT CURRENT_TIMESTAMP)");

db.exec("CREATE TABLE IF NOT EXISTS removed_media(url TEXT PRIMARY KEY);CREATE TABLE IF NOT EXISTS media_imports(url TEXT PRIMARY KEY)");
const fsCatalog=require('node:fs'),pathCatalog=require('node:path');
for(const name of fsCatalog.readdirSync(pathCatalog.join(__dirname,'assets')).filter(n=>/^memba-studio-.*\.jpg$/.test(n))){
 const url='assets/'+name;
 if(!db.prepare('SELECT url FROM media_imports WHERE url=?').get(url)){
  db.prepare('INSERT INTO media_imports VALUES(?)').run(url);
  db.prepare('INSERT INTO media(kind,title,url) VALUES(?,?,?)').run('photo','Memba portrait / '+name.replace('memba-studio-','').replace('.jpg',''),url);
 }
}
module.exports=async function dashboard(req,res,url,{json,body,authenticated}){
 const route=url.pathname;
 if(route==='/api/media/removed'&&req.method==='GET'){json(res,200,db.prepare('SELECT url FROM removed_media').all());return true;}
 if(route==='/api/media'&&req.method==='GET'){json(res,200,db.prepare('SELECT * FROM media ORDER BY id DESC').all());return true;}
 if(route==='/api/volunteers'&&req.method==='POST'){
  const v=await body(req);
  if(v.consent!==true||!['name','phone','ward','help'].every(k=>typeof v[k]==='string'&&v[k].trim().length>0&&v[k].length<2001)||! /^(?:\+?254|0)[17]\d{8}$/.test(v.phone.replace(/\s/g,''))){json(res,400,{error:'Complete all fields, enter a valid Kenyan phone number and accept consent.'});return true;}
  const recent=db.prepare("SELECT COUNT(*) AS n FROM volunteers WHERE phone=? AND consent_at>datetime('now','-1 hour')").get(v.phone).n;
  if(recent>=3){json(res,429,{error:'Your details have already been received. Please try later.'});return true;}
  db.prepare('INSERT INTO volunteers(name,phone,ward,help) VALUES(?,?,?,?)').run(v.name.trim(),v.phone.trim(),v.ward.trim(),v.help.trim());json(res,201,{ok:true});return true;
 }
 if(!route.startsWith('/api/admin/'))return false;
 if(!authenticated)return false;
 if(route==='/api/admin/dashboard'&&req.method==='GET'){json(res,200,{volunteers:db.prepare('SELECT * FROM volunteers ORDER BY id DESC LIMIT 500').all(),payments:db.prepare('SELECT * FROM payments ORDER BY id DESC LIMIT 500').all(),media:db.prepare('SELECT * FROM media ORDER BY id DESC').all(),messages:db.prepare('SELECT * FROM messages ORDER BY id DESC LIMIT 500').all(),paymentConnected:false});return true;}
 if(route==='/api/admin/messages/status'&&req.method==='POST'){const v=await body(req);if(!['Unread','Read','Replied'].includes(v.status))throw Error('Invalid status');db.prepare('UPDATE messages SET status=? WHERE id=?').run(v.status,Number(v.id));json(res,200,{ok:true});return true;}
 if(route==='/api/admin/media'&&req.method==='POST'){
  const m=await body(req);let link;
  if(!['photo','video'].includes(m.kind)||typeof m.title!=='string'||!m.title.trim()||m.title.length>200)throw Error('Invalid media');
  if(m.image){
   const match=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(m.image);if(!match)throw Error('Invalid image');
   const bytes=Buffer.from(match[2],'base64');if(bytes.length>5000000)throw Error('Image too large');
   const valid=match[1]==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):match[1]==='jpeg'?bytes[0]===255&&bytes[1]===216:bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
   if(!valid)throw Error('Invalid image bytes');
   const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
   const dir=path.join(process.env.DATA_DIR||path.join(__dirname,'data'),'uploads');fs.mkdirSync(dir,{recursive:true});
   const file=crypto.randomUUID()+'.'+(match[1]==='jpeg'?'jpg':match[1]);fs.writeFileSync(path.join(dir,file),bytes);link='/uploads/'+file;
  }else{const parsed=new URL(m.url);if(parsed.protocol!=='https:'||parsed.username||parsed.password)throw Error('Use HTTPS');link=parsed.href;}
  db.prepare('INSERT INTO media(kind,title,url) VALUES(?,?,?)').run(m.kind,m.title.trim(),link);json(res,201,{ok:true});return true;
 }
 if(route==='/api/admin/media/delete'&&req.method==='POST'){const v=await body(req);const item=db.prepare('SELECT url FROM media WHERE id=?').get(Number(v.id));if(item){db.prepare('INSERT OR IGNORE INTO removed_media VALUES(?)').run(item.url);db.prepare('DELETE FROM media WHERE id=?').run(Number(v.id));}json(res,200,{ok:true});return true;}
 if(route==='/api/admin/volunteers/status'&&req.method==='POST'){const v=await body(req);if(!['New','Contacted','Confirmed'].includes(v.status))throw Error('Invalid status');db.prepare('UPDATE volunteers SET status=? WHERE id=?').run(v.status,Number(v.id));json(res,200,{ok:true});return true;}
 return false;
};
