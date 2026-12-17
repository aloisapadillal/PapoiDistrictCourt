'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'private'), row='__papoi_snapshot_v1__';
const enabled=process.env.NODE_ENV==='production';
const PDF_LIMIT=50*1024*1024, META_LIMIT=16*1024*1024;
const pdfPath=rel=>/^registry\/(masters|documents)\/[0-9a-f-]{36}\.pdf$/.test(rel);
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
let version=null, baseline='', queue=Promise.resolve(), cache=new Map();
function makeDirs(dir){for(const rel of ['registry/masters','registry/documents'])fs.mkdirSync(path.join(dir,rel),{recursive:true,mode:0o700});}
function snapshot(){
 const files={},pdfs={};let bytes=0;
 function walk(dir,prefix=''){for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
 const rel=prefix+e.name, full=path.join(dir,e.name);
 if(e.isDirectory())walk(full,rel+'/');
 else if(e.isFile()){
  if(pdfPath(rel)){
   const st=fs.statSync(full);if(st.size>PDF_LIMIT)throw Object.assign(Error('PDF exceeds 50 MB. Split or compress the file.'),{status:413});
   const stamp=[st.size,st.mtimeMs,st.ctimeMs,st.ino].join(':');
   let entry=cache.get(rel);
   if(!entry||entry.stamp!==stamp){entry={stamp,hash:digest(fs.readFileSync(full))};cache.set(rel,entry);}
   pdfs[rel]=entry.hash;
  }else{const b=fs.readFileSync(full);bytes+=b.length;if(bytes>META_LIMIT)throw Error('Storage capacity exceeded');files[rel]=b.toString('base64');}
 }else throw Error('Unsupported private file');
 }}
 fs.mkdirSync(root,{recursive:true});makeDirs(root);walk(root);
 for(const rel of cache.keys())if(!Object.hasOwn(pdfs,rel))cache.delete(rel);
 return {files,pdfs};
}
function credentials(){
 const key=process.env.SUPABASE_SECRET_KEY,url=process.env.SUPABASE_URL;
 if(!key||!url)throw Error('Storage configuration missing');
 const headers={apikey:key};if(key.startsWith('eyJ'))headers.Authorization='Bearer '+key;
 return {headers,url:url.replace(/\/$/,'')};
}
async function object(method,hash,bytes){
 if(!/^[a-f0-9]{64}$/.test(hash))throw Error('Invalid PDF reference');
 const {headers,url}=credentials();
 if(method==='POST'){headers['Content-Type']='application/pdf';headers['x-upsert']='true';}
 const res=await fetch(url+'/storage/v1/object/'+(method==='GET'?'authenticated/':'')+'papoi-private/registry-pdfs/'+hash+'.pdf',{method,headers,body:bytes,signal:AbortSignal.timeout(90000)});
 if(!res.ok)throw Error('Private PDF storage request failed: '+res.status);
 if(method==='GET'){const b=Buffer.from(await res.arrayBuffer());if(digest(b)!==hash)throw Error('Private PDF integrity check failed');return b;}
 await res.arrayBuffer();
}
async function restore(state){
 const {files,pdfs={}}=state;
 if(!files||typeof files!=='object'||Array.isArray(files)||!pdfs||typeof pdfs!=='object'||Array.isArray(pdfs))throw Error('Invalid snapshot');
 for(const [rel,b] of Object.entries(files)){if(rel.split('/').some(s=>!s||s==='.'||s==='..'||s.includes('\\'))||typeof b!=='string')throw Error('Invalid snapshot path');}
 for(const [rel,hash] of Object.entries(pdfs)){if(!pdfPath(rel)||!/^[a-f0-9]{64}$/.test(hash)||Object.hasOwn(files,rel))throw Error('Invalid PDF reference');}
 const stage=fs.mkdtempSync(root+'-restore-'),backup=root+'-backup-'+crypto.randomUUID();
 try{
  for(const [rel,b] of Object.entries(files)){const f=path.join(stage,rel);fs.mkdirSync(path.dirname(f),{recursive:true,mode:0o700});fs.writeFileSync(f,Buffer.from(b,'base64'),{mode:0o600});}
  makeDirs(stage);
  for(const [rel,hash] of Object.entries(pdfs)){
   const f=path.join(stage,rel),old=path.join(root,rel);let reused=false;
   if(fs.existsSync(old)&&digest(fs.readFileSync(old))===hash){fs.copyFileSync(old,f);reused=true;}
   if(!reused)fs.writeFileSync(f,await object('GET',hash),{mode:0o600});
  }
  if(fs.existsSync(root))fs.renameSync(root,backup);
  try{fs.renameSync(stage,root);}catch(e){if(fs.existsSync(backup))fs.renameSync(backup,root);throw e;}
  cache.clear();fs.rmSync(backup,{recursive:true,force:true});
 }finally{fs.rmSync(stage,{recursive:true,force:true});}
}
async function api(method,query,body){
 const {headers,url}=credentials();
 Object.assign(headers,{'Content-Type':'application/json',Prefer:'return=representation'});
 const res=await fetch(url+'/rest/v1/papoi_files?'+query,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
 if(!res.ok)throw Error('Storage request failed: '+res.status);
 return res.json();
}
const filter='path=eq.'+encodeURIComponent(row);
async function load(){
 const rows=await api('GET',filter+'&select=content');
 if(rows.length){const s=rows[0].content;if(!s.version)throw Error('Invalid storage version');if(s.version!==version){
  const state={files:s.files,pdfs:s.pdfs||{}};await restore(state);version=s.version;baseline=JSON.stringify(state);
 }}else if(version!==null)throw Error('Storage snapshot missing');
}
async function save(){
 const state=snapshot(), serialized=JSON.stringify(state);
 if(version!==null&&serialized===baseline)return;
 const known=new Set(Object.values(baseline?JSON.parse(baseline).pdfs||{}:{}));
 for(const [rel,hash] of Object.entries(state.pdfs)){
  if(known.has(hash))continue;
  const bytes=fs.readFileSync(path.join(root,rel));
  if(digest(bytes)!==hash)throw Error('PDF changed during save');
  await object('POST',hash,bytes);known.add(hash);
 }
 const next=crypto.randomUUID(), data={content:{version:next,...state},content_type:'application/json',updated_at:new Date().toISOString()};
 const rows=version===null?await api('POST','',{path:row,...data}):await api('PATCH',filter+'&content->>version=eq.'+encodeURIComponent(version),data);
 if(rows.length!==1)throw Error('Storage conflict');
 version=next;baseline=serialized;
}
// A retention sweep only queues hashes of expired student uploads. Commit the
// manifest before deleting any object, and retain shared or still-referenced PDFs.
async function cleanupExpiredObjects(){
 const file=path.join(root,'submission-gc.json');if(!fs.existsSync(file))return;
 const pending=JSON.parse(fs.readFileSync(file,'utf8')),hashes=Object.keys(pending).filter(h=>/^[a-f0-9]{64}$/.test(h));if(!hashes.length)return;
 const rows=await api('GET',filter+'&select=content');
 const current=rows[0]?.content;if(current?.version!==version)return;
 const live=new Set(Object.values(current.pdfs||{}));
 const removable=hashes.filter(h=>!live.has(h));
 if(removable.length){
  const {headers,url}=credentials();headers['Content-Type']='application/json';
  const res=await fetch(url+'/storage/v1/object/papoi-private',{method:'DELETE',headers,body:JSON.stringify({prefixes:removable.map(h=>'registry-pdfs/'+h+'.pdf')}),signal:AbortSignal.timeout(20000)});
  if(!res.ok)throw Error('Expired student file cleanup failed: '+res.status);
  await res.arrayBuffer();
 }
 for(const h of hashes)delete pending[h];
 fs.writeFileSync(file,JSON.stringify(pending),{mode:0o600});await save();
}
async function maintain(){require('./retention').sweep();await save();try{await cleanupExpiredObjects();}catch(e){console.error('Submission cleanup deferred:',e.message);}}
async function init(){if(!enabled)return;for(let attempt=0;attempt<5;attempt++){try{await load();makeDirs(root);await maintain();if(await require('./registry').repairTrial1Packet()){await save();console.log('Trial 1 evidence assignments restored');}console.log('Persistent private storage initialized');return;}catch(e){if(e.message!=='Storage conflict'||attempt===4)throw e;console.warn('Startup storage conflict; reloading committed snapshot before retry');version=null;baseline='';await new Promise(resolve=>setTimeout(resolve,250*(attempt+1)));}}}
function wrap(handler){return (req,res)=>{
 if(!enabled||!req.url.startsWith('/api/'))return handler(req,res);
 const task=async()=>{
 if(res.destroyed)return;
 const head=res.writeHead.bind(res),end=res.end.bind(res);let args=null,ending=null;
 res.writeHead=(...a)=>{args=a;return res;};res.end=(...a)=>{ending=a;return res;};
 try{await load();await maintain();await handler(req,res);if(!ending)throw Error('Unsupported API response');await save();
 res.writeHead=head;res.end=end;if(args)head(...args);end(...ending);
 }catch(e){console.error('Persistent storage error:',e.message);res.writeHead=head;res.end=end;
 try{if(baseline)await restore(JSON.parse(baseline));}catch{console.error('Storage recovery failed');version=null;}
 if(!res.headersSent){for(const k of res.getHeaderNames())res.removeHeader(k);head(e.status===413?413:503,{'Content-Type':'application/json','Cache-Control':'no-store'});end(JSON.stringify({error:e.status===413?e.message:'Persistent storage unavailable; retry later'}));}else res.destroy();
 }};
 queue=queue.then(task,task);
 };}
module.exports={init,wrap};
