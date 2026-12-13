const sb=require('./supabase-auth');
const {handleResolution}=require('./resolution');
const {handleDossier}=require('./dossier');
const { handleRegistry } = require('./registry');
const { handleCases } = require('./cases');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const PORT=Number(process.env.PORT||3000),HOST=process.env.HOST||(process.env.NODE_ENV==='production'?'0.0.0.0':'127.0.0.1'),ROOT=__dirname,DIR=path.join(ROOT,'private');
const DOCS=path.join(DIR,'documents.json'),CHAR=path.join(DIR,'characters.json'),ADMIN=path.join(DIR,'admin.json'),FACULTY=path.join(DIR,'faculty.json'),NOTES=path.join(DIR,'notes.json');
fs.mkdirSync(DIR,{recursive:true});const SESSION_FILE=path.join(DIR,'sessions.json'),attempts=new Map(),production=process.env.NODE_ENV==='production';
function read(f,fallback={}){return fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):fallback;}
function write(f,data){const tmp=f+'.'+crypto.randomBytes(6).toString('hex')+'.tmp';fs.writeFileSync(tmp,JSON.stringify(data,null,2),{mode:0o600});fs.renameSync(tmp,f);}
function send(res,status,obj,headers={}){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers});res.end(JSON.stringify(obj));}
function hash(code,salt){return crypto.scryptSync(code,salt,64).toString('hex');}
function valid(code,rec){if(!rec)return false;try{return crypto.timingSafeEqual(Buffer.from(hash(code,rec.salt),'hex'),Buffer.from(rec.codeHash,'hex'));}catch{return false;}}
function cookie(req){return (req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('papoi_session='))?.slice(14);}
const sessions={get(key){return read(SESSION_FILE)[key];},set(key,value){const db=read(SESSION_FILE);for(const k of Object.keys(db))if(db[k].expires<=Date.now())delete db[k];db[key]=value;write(SESSION_FILE,db);},delete(key){const db=read(SESSION_FILE);if(Object.hasOwn(db,key)){delete db[key];write(SESSION_FILE,db);}},[Symbol.iterator](){return Object.entries(read(SESSION_FILE))[Symbol.iterator]();}};
function auth(req){if(req.authRejected)return null;if(req.verifiedPrincipal)return req.verifiedPrincipal;const token=cookie(req);if(!token)return null;const key=crypto.createHash('sha256').update(token).digest('hex'),s=sessions.get(key);if(!s||s.expires<Date.now()||(s.badgeId&&read(BADGE).id!==s.badgeId)){sessions.delete(key);return null;}return s;}
function setSession(res,principal){const seconds=principal.role==='character'?14400:43200;const token=crypto.randomBytes(32).toString('hex');sessions.set(crypto.createHash('sha256').update(token).digest('hex'),{...principal,expires:Date.now()+seconds*1000});return {'Set-Cookie':`papoi_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${seconds}${production?'; Secure':''}`};}
async function body(req){let data='',size=0;for await(const chunk of req){size+=chunk.length;if(size>12000000)throw Error('Too large');data+=chunk;}return JSON.parse(data||'{}');}
function requireRole(req,res,role){const s=auth(req);if(!s||s.role!==role){send(res,403,{error:'Not authorized'});return null;}return s;}
function requireViewer(req,res){const s=auth(req);if(!s||!['judge','faculty'].includes(s.role)){send(res,403,{error:'Not authorized'});return null;}return s;}
function strip(r,id){return {characterId:id,name:r.name||'',age:r.age||null,photo:r.photo||'',dob:r.dob||'',address:r.address||'',role:r.role||'',background:r.background||'',objectives:r.objectives||[],privateInstructions:r.privateInstructions||'',evidence:r.evidence||[]};}
function publicCharacter(r,id){return {...strip(r,id),archived:Boolean(r.archived)};}
function noteList(id){return (read(NOTES)[id]||[]).filter(n=>!n.hidden);}
const BADGE=path.join(DIR,'chief-badge.json');
const badgeHash=t=>crypto.createHash('sha256').update(t).digest('hex');
function revokeBadge(){write(BADGE,{});for(const [k,v] of sessions)if(v.badgeId)sessions.delete(k);}
const storage=require('./persistent-storage');
const server=http.createServer(storage.wrap(async(req,res)=>{
res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self'; worker-src 'self'; connect-src 'self'; img-src 'self' data: blob:; base-uri 'none'; frame-ancestors 'none'; object-src 'none'"
);
 const url=new URL(req.url,'http://localhost');
 if(req.method==='GET'&&url.pathname==='/'&&url.searchParams.has('faculty')){const key=process.env.FACULTY_VISITOR_TOKEN||'', supplied=url.searchParams.get('faculty')||'';if(!key||!crypto.timingSafeEqual(crypto.createHash('sha256').update(key).digest(),crypto.createHash('sha256').update(supplied).digest()))return send(res,403,{error:'Invalid faculty pass'});res.writeHead(303,{Location:'/', 'Cache-Control':'no-store','Referrer-Policy':'no-referrer',...setSession(res,{role:'faculty'})});return res.end();}

 try{
  const existing=url.pathname.startsWith('/api/')?auth(req):null;
  if(existing?.supabaseToken){try{
   let token=existing.supabaseToken,refresh=existing.supabaseRefresh;
   const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString());
   if(claims.exp*1000<Date.now()+60000&&refresh){
    const response=await fetch(new URL('/auth/v1/token?grant_type=refresh_token',process.env.SUPABASE_URL),{method:'POST',headers:{apikey:process.env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:refresh}),signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error('Session refresh failed');
    const next=await response.json();token=next.access_token;refresh=next.refresh_token;
    const verified=await sb.principal(token);
    sessions.set(crypto.createHash('sha256').update(cookie(req)).digest('hex'),{...verified,supabaseToken:token,supabaseRefresh:refresh,expires:existing.expires});
    req.verifiedPrincipal={...verified,supabaseToken:token};
   }else req.verifiedPrincipal={...await sb.principal(token),supabaseToken:token};
  }catch{req.authRejected=true;}}
  if(!['GET','HEAD'].includes(req.method)){const origin=req.headers.origin;const expected=`http${production?'s':''}://${req.headers.host}`;if(origin&&origin!==expected)return send(res,403,{error:'Origin rejected'});if (
    !String(req.headers['content-type'] || '').startsWith('application/json') &&
    !(
        req.method === 'POST' &&
        ((url.pathname === '/api/registry/masters' && String(req.headers['content-type'] || '').startsWith('application/pdf')) || (url.pathname === '/api/registry/work' && ['application/pdf','image/png','image/jpeg'].includes(String(req.headers['content-type']||'').split(';')[0].trim())))
    ))return send(res,415,{error:'JSON required'});}
  
if (await handleResolution(req,res,url,{auth,send,body,getCharacters:()=>read(CHAR)})) return;
if (await handleDossier(req,res,url,{auth,send,body,getCharacters:()=>read(CHAR)})) return;
if (await handleCases(req, res, url, {
    auth,
    send,
    body
})) return;
if (await handleRegistry(req, res, url, {
    auth,
    send,
    body,
    getCharacters: () => read(CHAR)
})) return;
  if(req.method==='POST'&&url.pathname==='/api/admin/badge'){
   if(!requireRole(req,res,'judge'))return;
   const b=await body(req);
   if(b.action==='revoke'){revokeBadge();return send(res,200,{ok:true});}
   if(b.action!=='create')return send(res,400,{error:'Invalid action'});
   if(auth(req).badgeId)return send(res,403,{error:'Sign in with your password to issue a new badge'});
   revokeBadge();const token=crypto.randomBytes(32).toString('hex'),id=crypto.randomUUID();write(BADGE,{hash:badgeHash(token),id});return send(res,200,{token});
  }
  if(req.method==='POST'&&url.pathname==='/api/badge/login'){
   const b=await body(req),rec=read(BADGE),token=b.token;
   if(typeof token!=='string'||! /^[a-f0-9]{64}$/.test(token)||!rec.hash||!crypto.timingSafeEqual(Buffer.from(rec.hash,'hex'),Buffer.from(badgeHash(token),'hex')))return send(res,401,{error:'Invalid or revoked badge'});
   const previous=cookie(req);if(previous)sessions.delete(badgeHash(previous));
   return send(res,200,{ok:true},setSession(res,{role:'judge',badgeId:rec.id}));
  }
  if(req.method==='POST'&&url.pathname==='/api/login'){
   const key=req.socket.remoteAddress||'unknown',entry=attempts.get(key)||{n:0,until:0};if(entry.until>Date.now())return send(res,429,{error:'Too many attempts. Try again in 15 minutes.'});
   const b=await body(req),isAdmin=b.accountType==='judge',id=String(b.characterId||'').trim().toUpperCase(),code=String(b.accessCode||'');
   if(b.accountType==='supabase'||b.accountType==='faculty'){
    try{const email=String(b.accountType==='faculty'?b.email||'':process.env.CHIEF_JUSTICE_EMAIL||'').trim();if(email.length>254||!email.includes('@')||!code||code.length>256)throw Error('Invalid credentials');const principal=await sb.login(email,code);if(principal.role!==(b.accountType==='faculty'?'faculty':'judge'))throw Error('Assigned role required');attempts.delete(key);return send(res,200,{ok:true,accountType:principal.role},setSession(res,principal));}
    catch{entry.n++;if(entry.n>=5){entry.until=Date.now()+900000;entry.n=0;}attempts.set(key,entry);return send(res,401,{error:'Invalid credentials or staff access not assigned'});}
   }
   if(!['judge','character'].includes(b.accountType))return send(res,400,{error:'Invalid account type'});
   if(production&&(isAdmin||id==='FACULTY'))return send(res,403,{error:'Use Staff / Supabase email'});
   const isFaculty=!isAdmin&&id==='FACULTY';
   const rec=isAdmin?read(ADMIN,null):isFaculty?read(FACULTY,null):read(CHAR)[id];const ok=code.length<=256&&(!rec?.archived)&&valid(code,rec);

   if(!ok){entry.n++;if(entry.n>=5){entry.until=Date.now()+15*60*1000;entry.n=0;}attempts.set(key,entry);return send(res,401,{error:'Invalid credentials'});}
   attempts.delete(key);return send(res,200,{ok:true,accountType:isAdmin?'judge':isFaculty?'faculty':'character'},setSession(res,isAdmin?{role:'judge'}:isFaculty?{role:'faculty'}:{role:'character',id}));
  }
  if(req.method==='POST'&&url.pathname==='/api/admin/password'){
   if(!requireRole(req,res,'judge'))return;
   if(auth(req)?.supabaseToken)return send(res,400,{error:'Manage your password in Supabase'});
   const b=await body(req),current=b.currentPassword,next=b.newPassword;
   const key='password:'+ (req.socket.remoteAddress||'unknown'),entry=attempts.get(key)||{n:0,until:0};
   if(entry.until>Date.now())return send(res,429,{error:'Too many attempts. Try again in 15 minutes.'});
   const rec=read(ADMIN,null);
   if(typeof current!=='string'||current.length>256||!valid(current,rec)){entry.n++;if(entry.n>=5){entry.until=Date.now()+900000;entry.n=0;}attempts.set(key,entry);return send(res,401,{error:'Incorrect current password'});}
   if(typeof next!=='string'||next.length<12||next.length>256||next!==b.confirmPassword||next===current)return send(res,400,{error:'Use a different password of 12–256 characters and confirm it.'});
   const salt=crypto.randomBytes(32).toString('hex');write(ADMIN,{...rec,salt,codeHash:hash(next,salt)});attempts.delete(key);
   for(const [k,v] of sessions)if(v.role==='judge')sessions.delete(k);
   return send(res,200,{ok:true},setSession(res,{role:'judge'}));
  }
  if(req.method==='GET'&&url.pathname==='/api/me'){
   const s=auth(req);if(!s)return send(res,401,{error:'Not authenticated'});
   if(s.role==='judge')return send(res,200,{accountType:'judge'});
   if(s.role==='faculty')return send(res,200,{accountType:'faculty'});
   const r=read(CHAR)[s.id];if(!r||r.archived)return send(res,401,{error:'Character unavailable'});
   const {characterId,name,age,dob,address,role,photo}=strip(r,s.id);return send(res,200,{accountType:'character',characterId,name,age,dob,address,role,photo});
  }
  if(req.method==='POST'&&url.pathname==='/api/logout'){
   const token=cookie(req);if(token)sessions.delete(crypto.createHash('sha256').update(token).digest('hex'));
   return send(res,200,{ok:true},{'Set-Cookie':`papoi_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${production?'; Secure':''}`});
  }
  if(auth(req)?.role==='character' && ['/api/notes','/api/documents'].some(p=>url.pathname===p||url.pathname.startsWith(p+'/')))return send(res,403,{error:'Use your case dossier'});
  if(req.method==='GET'&&url.pathname==='/api/notes'){
   const s=auth(req);if(!s)return send(res,401,{error:'Not authenticated'});
   const id=['judge','faculty'].includes(s.role)?String(url.searchParams.get('characterId')||'').toUpperCase():s.id;

   if(!/^[A-Z]{3}-\d{3}$/.test(id)||!read(CHAR)[id])return send(res,404,{error:'Character not found'});
   return send(res,200,{notes:noteList(id)});
  }
  if(req.method==='POST'&&url.pathname==='/api/notes'){
   const s=requireRole(req,res,'character');if(!s)return;
   const b=await body(req),author=String(b.author||'').trim(),content=String(b.content||'').trim();
   if(!author||author.length>40||!content||content.length>2000)return send(res,400,{error:'Use a name (up to 40 characters) and a note (up to 2000 characters).'});
   const db=read(NOTES),arr=db[s.id]||[];if(arr.length>=200)return send(res,400,{error:'Notebook is full. Ask the judge to archive notes.'});
   const note={id:crypto.randomUUID(),author,content,createdAt:new Date().toISOString(),hidden:false};arr.push(note);db[s.id]=arr;write(NOTES,db);return send(res,201,{note});
  }
  if(req.method==='GET'&&url.pathname==='/api/admin/credentials'){
   if(!requireRole(req,res,'judge'))return;
   const db=read(CHAR);
   return send(res,200,{characters:Object.entries(db).map(([id,r])=>({characterId:id,name:r.name||'',role:r.role||'',age:r.age??'',dob:r.dob||'',address:r.address||'',accessCode:r.accessCode||'',archived:Boolean(r.archived)}))});
  }
  if(req.method==='GET'&&url.pathname==='/api/admin/characters'){
   if(!requireViewer(req,res))return;

   const db=read(CHAR);return send(res,200,{characters:Object.entries(db).map(([id,r])=>({characterId:id,name:r.name||'',role:r.role||'',archived:Boolean(r.archived)}))});
  }
  if(req.method==='GET'&&url.pathname.startsWith('/api/admin/characters/')){
   if(!requireViewer(req,res))return;

   const id=decodeURIComponent(url.pathname.split('/').pop()).toUpperCase(),r=read(CHAR)[id];if(!r)return send(res,404,{error:'Character not found'});return send(res,200,{...publicCharacter(r,id),...(auth(req).role==='judge'?{accessCode:r.accessCode||null}:{} )});
  }
  if(req.method==='POST'&&url.pathname==='/api/admin/characters'){
   if(!requireRole(req,res,'judge'))return;
   const b=await body(req),role=String(b.role||'').trim(),name=String(b.name||'').trim(),age=Number(b.age),caseDate=String(b.caseDate||new Date().toISOString().slice(0,10));
   if(!role||role.length>120||name.length>120||!Number.isInteger(age)||age<1||age>110||!/^\d{4}-\d{2}-\d{2}$/.test(caseDate)||!Number.isFinite(Date.parse(caseDate)))return send(res,400,{error:'Enter a role, name, valid age and case date'});
   const db=read(CHAR),prefix=(String(b.prefix||'WIT').trim().toUpperCase());
   if(!/^[A-Z]{3}$/.test(prefix))return send(res,400,{error:'ID prefix must be three letters'});
   let i=1,id;do{id=prefix+'-'+String(i++).padStart(3,'0');}while(db[id]&&i<1001);
   if(db[id])return send(res,409,{error:'No more IDs for this prefix'});
   const date=new Date(caseDate+'T12:00:00Z');if(Number.isNaN(date.getTime()))return send(res,400,{error:'Invalid case date'});
   const month=crypto.randomInt(1,13),day=crypto.randomInt(1,29);
   const year=date.getUTCFullYear()-age-((month>date.getUTCMonth()+1||(month===date.getUTCMonth()+1&&day>date.getUTCDate()))?1:0);
   const dob=`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
   const streets=['Cedar Lane','Maple Street','Oak Avenue','Willow Drive','Pine Road','Garden Way'];
   const address=String(b.address||'').trim().slice(0,180)||`${crypto.randomInt(10,999)} ${streets[crypto.randomInt(streets.length)]}, Papoi District`;
   let code;const used=new Set(Object.values(db).map(r=>r.accessCode).filter(Boolean));do{code='ST'+String(crypto.randomInt(0,100000)).padStart(5,'0');}while(used.has(code));const salt=crypto.randomBytes(16).toString('hex');
   db[id]={role,name,age,dob,address,background:'',privateInstructions:'',objectives:[],evidence:[],archived:false,accessCode:code,salt,codeHash:hash(code,salt)};
   write(CHAR,db);return send(res,201,{characterId:id,accessCode:code,name,role,dob,address});
  }
  if(req.method==='PUT'&&url.pathname.startsWith('/api/admin/characters/')){
   if(!requireRole(req,res,'judge'))return;
   const id=decodeURIComponent(url.pathname.split('/').pop()).toUpperCase(),db=read(CHAR);if(!db[id])return send(res,404,{error:'Character not found'});
   const b=await body(req);if(typeof b.role!=='string'||b.role.length>120||typeof b.background!=='string'||b.background.length>6000||typeof b.privateInstructions!=='string'||b.privateInstructions.length>6000||!Array.isArray(b.objectives)||b.objectives.length>30||b.objectives.some(x=>typeof x!=='string'||x.length>400)||!Array.isArray(b.evidence)||b.evidence.length>50||b.evidence.some(e=>typeof e.id!=='string'||typeof e.title!=='string'||typeof e.description!=='string'||e.id.length>50||e.title.length>200||e.description.length>1000))return send(res,400,{error:'Invalid character fields'});
   const age=b.age==null||b.age===''?db[id].age:Number(b.age);
   if(age!=null&&(!Number.isInteger(age)||age<1||age>110))return send(res,400,{error:'Enter a fictional age from 1 to 110'});
   let dob=String(b.dob??db[id].dob??'').trim(),address=String(b.address??db[id].address??'').trim();
   if(!dob&&age){const now=new Date(),month=crypto.randomInt(1,13),day=crypto.randomInt(1,29),year=now.getUTCFullYear()-age-((month>now.getUTCMonth()+1||(month===now.getUTCMonth()+1&&day>now.getUTCDate()))?1:0);dob=`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;}
   if(!address)address=`${crypto.randomInt(10,999)} ${['Cedar Lane','Maple Street','Oak Avenue','Willow Drive'][crypto.randomInt(4)]}, Papoi District`;
   if(dob&&(!/^\d{4}-\d{2}-\d{2}$/.test(dob)||!Number.isFinite(Date.parse(dob))))return send(res,400,{error:'Invalid birth date'});
   const photo=b.photo??db[id].photo??'';if(typeof photo!=='string'||(photo&&(!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photo)||photo.length>1500000)))return send(res,400,{error:'Use a JPEG, PNG or WebP under 1 MB'});
   db[id]={...db[id],age,photo,name:String(b.name??db[id].name??'').slice(0,120),dob:dob.slice(0,20),address:address.slice(0,180),role:b.role,background:b.background,privateInstructions:b.privateInstructions,objectives:b.objectives,evidence:b.evidence.map(e=>({id:e.id,title:e.title,description:e.description}))};write(CHAR,db);return send(res,200,{ok:true});
  }
  if(req.method==='POST'&&/^\/api\/admin\/characters\/[A-Z]{3}-\d{3}\/credentials$/.test(url.pathname)){
   if(!requireRole(req,res,'judge'))return;
   const id=url.pathname.split('/')[4],db=read(CHAR),r=db[id];if(!r)return send(res,404,{error:'Character not found'});
   if(r.accessCode)return send(res,200,{characterId:id,accessCode:r.accessCode});
   const used=new Set(Object.values(db).map(x=>x.accessCode).filter(Boolean));let code;
   do{code='ST'+String(crypto.randomInt(0,100000)).padStart(5,'0');}while(used.has(code));
   const salt=crypto.randomBytes(16).toString('hex');r.accessCode=code;r.salt=salt;r.codeHash=hash(code,salt);write(CHAR,db);
   return send(res,200,{characterId:id,accessCode:code,replacedOldCode:true});
  }
  if(req.method==='POST'&&/^\/api\/admin\/characters\/[A-Z]{3}-\d{3}\/archive$/.test(url.pathname)){
   if(!requireRole(req,res,'judge'))return;
   const id=url.pathname.split('/')[4],db=read(CHAR);if(!db[id])return send(res,404,{error:'Character not found'});
   const b=await body(req);if(typeof b.archived!=='boolean')return send(res,400,{error:'archived must be boolean'});
   db[id].archived=b.archived;write(CHAR,db);return send(res,200,{ok:true,archived:b.archived});
  }
  if(req.method==='DELETE'&&/^\/api\/admin\/characters\/[A-Z]{3}-\d{3}$/.test(url.pathname)){
   if(!requireRole(req,res,'judge'))return;
   const id=url.pathname.split('/')[4],db=read(CHAR);if(!db[id])return send(res,404,{error:'Character not found'});
   const b=await body(req);if(b.confirm!==id)return send(res,400,{error:'Type the exact character ID to confirm deletion'});
   delete db[id];write(CHAR,db);const notes=read(NOTES);delete notes[id];write(NOTES,notes);
   return send(res,200,{ok:true});
  }
  if(req.method==='GET'&&url.pathname==='/api/documents'){
   const session=auth(req);if(!session)return send(res,401,{error:'Not authenticated'});
   const db=read(DOCS);const docs=Object.values(db).filter(d=>session.role==='judge'||(session.role==='faculty')||(!d.official&&d.characterId===session.id));
   return send(res,200,{documents:docs});
  }
  if(req.method==='PUT'&&/^\/api\/documents\/[0-9a-f-]{36}$/.test(url.pathname)){
   if(!requireRole(req,res,'judge'))return;
   const id=url.pathname.split('/').pop(),db=read(DOCS),old=db[id];if(!old)return send(res,404,{error:'Document not found'});
   const b=await body(req);if(!Array.isArray(b.pages)||b.pages.length<1||b.pages.length>15)return send(res,400,{error:'Invalid pages'});
   if(!b.pages.every(p=>typeof p.template==='string'&&['Case File','Police File','Evidence 1','Evidence 2','Evidence 3','Claims','Statements','Judicial Authorization','File Sign Out','Restricted Access'].includes(p.template)&&p.fields&&typeof p.fields==='object'&&Object.values(p.fields).every(v=>typeof v==='string'&&v.length<=7000)&&(!p.photos||Array.isArray(p.photos)&&p.photos.length<=4&&p.photos.every(x=>typeof x==='string'&&/^data:image\/(jpeg|png|webp);base64,/.test(x)&&x.length<2500000))))return send(res,400,{error:'Invalid document page data'});
   db[id]={...old,pages:b.pages,title:String(b.title||old.title).slice(0,140),updatedAt:new Date().toISOString()};write(DOCS,db);return send(res,200,{document:db[id]});
  }
  if(req.method==='POST'&&url.pathname==='/api/documents'){
   const session=auth(req);if(!session)return send(res,401,{error:'Not authenticated'});
   const b=await body(req),template=String(b.template||''),title=String(b.title||'').trim(),content=String(b.content||''),characterId=String(b.characterId||'').toUpperCase();
   const templates=['Case File','Police File','Evidence 1','Evidence 2','Evidence 3','Claims','Statements','Judicial Authorization','File Sign Out','Restricted Access'];
   if(!templates.includes(template)||!title||title.length>140||content.length>7000||!read(CHAR)[characterId])return send(res,400,{error:'Invalid document fields'});
   if(session.role==='faculty')return send(res,403,{error:'Faculty is read-only'});
   if(session.role==='character'&&(characterId!==session.id||!['Claims','Statements'].includes(template)||b.official))return send(res,403,{error:'Template not authorized for this character'});
   const pages=Array.isArray(b.pages)?b.pages:null;if(pages&&(session.role!=='judge'||pages.length<1||pages.length>15||!pages.every(p=>templates.includes(p.template)&&p.fields&&typeof p.fields==='object'&&Object.values(p.fields).every(v=>typeof v==='string'&&v.length<=7000)&&(!p.photos||Array.isArray(p.photos)&&p.photos.length<=4&&p.photos.every(x=>typeof x==='string'&&/^data:image\/(jpeg|png|webp);base64,/.test(x)&&x.length<2500000)))))return send(res,400,{error:'Invalid document pages'});const db=read(DOCS),id=crypto.randomUUID();db[id]={id,template,title,content,characterId,official:session.role==='judge'&&Boolean(b.official),createdAt:new Date().toISOString(),...(pages?{pages}:{})};write(DOCS,db);
   return send(res,201,{document:db[id]});
  }
  if(req.method==='DELETE'&&url.pathname.startsWith('/api/documents/')){
   if(!requireRole(req,res,'judge'))return;
   const id=url.pathname.split('/').pop(),db=read(DOCS);if(!db[id])return send(res,404,{error:'Document not found'});
   delete db[id];write(DOCS,db);return send(res,200,{ok:true});
  }
  if(req.method==='POST'&&url.pathname==='/api/admin/notes/hide'){
   if(!requireRole(req,res,'judge'))return;
   const b=await body(req),id=String(b.characterId||'').toUpperCase(),db=read(NOTES),n=(db[id]||[]).find(n=>n.id===b.noteId);if(!n)return send(res,404,{error:'Note not found'});n.hidden=Boolean(b.hidden);write(NOTES,db);return send(res,200,{ok:true});
  }
  if(req.method==='GET'&&url.pathname.startsWith('/templates/')){
   const name=decodeURIComponent(url.pathname.slice(11));if(!/^[A-Za-z0-9 _-]+\.png$/.test(name))return send(res,404,{error:'Not found'});
   const file=path.join(ROOT,'public','templates',name);if(!fs.existsSync(file))return send(res,404,{error:'Not found'});
   res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'public, max-age=3600'});return fs.createReadStream(file).pipe(res);
  }
if (
    req.method === 'GET' &&
    [
        '/',
        '/app.js',
        '/robots.txt',
        '/sitemap.xml',
        '/manifest.webmanifest',
        '/sw.js',
        '/pwa.js',
        '/dossier-ui.js',
        '/dossier.css',
        '/style.css',
        '/document-studio.js',
        '/court-seal.png',
        '/chief-justice-seal.png',
        '/portal-qr.png',
        '/court-registry.js',
        '/court-registry.css',
        '/pdfjs/pdf.mjs',
        '/pdfjs/pdf.worker.mjs'
    ].includes(url.pathname)
) {
    const name = url.pathname === '/'
        ? 'index.html'
        : url.pathname.slice(1);

    const type = name.endsWith('.txt') ? 'text/plain' : name.endsWith('.xml') ? 'application/xml' : name.endsWith('.webmanifest') ? 'application/manifest+json' : (name.endsWith('.js') || name.endsWith('.mjs'))
        ? 'text/javascript'
        : name.endsWith('.css')
        ? 'text/css'
        : name.endsWith('.png')
        ? 'image/png'
        : 'text/html';

    let file=name==='court-seal.png'?require('./resolution').sealPath():path.join(ROOT, 'public', name==='chief-justice-seal.png'?'Chief Justice Logo.png':name);
    // PDF.js assets are installed by npm; missing static assets must never crash the server.
    if(name.startsWith('pdfjs/')&&!fs.existsSync(file))file=path.join(ROOT,'node_modules','pdfjs-dist','build',path.basename(name));
    if(!fs.existsSync(file)||!fs.statSync(file).isFile())return send(res,404,{error:'Asset unavailable'});
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'});
    const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());return stream.pipe(res);
}
  return send(res,404,{error:'Not found'});
 }catch(e){console.error('Request error:',e.message);return send(res,400,{error:'Invalid request'});}
}));storage.init().then(()=>server.listen(PORT,HOST,()=>{console.log(`Papoi portal: http://${HOST}:${PORT}`);if(production)require('./readiness-audit').run(read(CHAR),valid).then(result=>console.log('PDC_READINESS '+JSON.stringify(result))).catch(()=>console.error('PDC_READINESS audit failed'));})).catch(e=>{console.error('Startup storage failure:',e.message);process.exit(1);});
