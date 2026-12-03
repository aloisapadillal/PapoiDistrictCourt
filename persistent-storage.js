'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'private'), row='__papoi_snapshot_v1__';
const enabled=process.env.NODE_ENV==='production';
let version=null, baseline='', queue=Promise.resolve();
function snapshot(){
 const files={};let bytes=0;
 function walk(dir,prefix=''){for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
 const rel=prefix+e.name, full=path.join(dir,e.name);
 if(e.isDirectory())walk(full,rel+'/');
 else if(e.isFile()){const b=fs.readFileSync(full);bytes+=b.length;if(bytes>16*1024*1024)throw Error('Storage capacity exceeded');files[rel]=b.toString('base64');}
 else throw Error('Unsupported private file');
 }}
 fs.mkdirSync(root,{recursive:true});walk(root);return files;
}
function restore(files){
 if(!files||typeof files!=='object'||Array.isArray(files))throw Error('Invalid snapshot');
 for(const [rel,b] of Object.entries(files)){if(rel.split('/').some(s=>!s||s==='.'||s==='..'||s.includes('\\'))||typeof b!=='string')throw Error('Invalid snapshot path');}
 fs.rmSync(root,{recursive:true,force:true});fs.mkdirSync(root,{recursive:true,mode:0o700});
 for(const [rel,b] of Object.entries(files)){const f=path.join(root,rel);fs.mkdirSync(path.dirname(f),{recursive:true,mode:0o700});fs.writeFileSync(f,Buffer.from(b,'base64'),{mode:0o600});}
}
async function api(method,query,body){
 const key=process.env.SUPABASE_SECRET_KEY,url=process.env.SUPABASE_URL;
 if(!key||!url)throw Error('Storage configuration missing');
 const headers={apikey:key,'Content-Type':'application/json',Prefer:'return=representation'};
 if(key.startsWith('eyJ'))headers.Authorization='Bearer '+key;
 const res=await fetch(url.replace(/\/$/,'')+'/rest/v1/papoi_files?'+query,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
 if(!res.ok)throw Error('Storage request failed: '+res.status);
 return res.json();
}
const filter='path=eq.'+encodeURIComponent(row);
async function load(){
 const rows=await api('GET',filter+'&select=content');
 if(rows.length){const s=rows[0].content;if(!s.version)throw Error('Invalid storage version');if(s.version!==version){restore(s.files);version=s.version;baseline=JSON.stringify(snapshot());}}
 else if(version!==null)throw Error('Storage snapshot missing');
}
async function save(){
 const files=snapshot(), serialized=JSON.stringify(files);
 if(version!==null&&serialized===baseline)return;
 const next=crypto.randomUUID(), data={content:{version:next,files},content_type:'application/json',updated_at:new Date().toISOString()};
 const rows=version===null?await api('POST','',{path:row,...data}):await api('PATCH',filter+'&content->>version=eq.'+encodeURIComponent(version),data);
 if(rows.length!==1)throw Error('Storage conflict');
 version=next;baseline=serialized;
}
async function init(){if(!enabled)return;await load();if(version===null)await save();console.log('Persistent private storage initialized');}
function wrap(handler){return (req,res)=>{
 if(!enabled||!req.url.startsWith('/api/'))return handler(req,res);
 const task=async()=>{
 if(res.destroyed)return;
 const head=res.writeHead.bind(res),end=res.end.bind(res);let args=null,ending=null;
 res.writeHead=(...a)=>{args=a;return res;};res.end=(...a)=>{ending=a;return res;};
 try{await load();await handler(req,res);if(!ending)throw Error('Unsupported API response');await save();
 res.writeHead=head;res.end=end;if(args)head(...args);end(...ending);
 }catch(e){console.error('Persistent storage error:',e.message);res.writeHead=head;res.end=end;
 try{if(baseline)restore(JSON.parse(baseline));}catch{console.error('Storage recovery failed');}
 if(!res.headersSent){for(const k of res.getHeaderNames())res.removeHeader(k);head(503,{'Content-Type':'application/json','Cache-Control':'no-store'});end(JSON.stringify({error:'Persistent storage unavailable; retry later'}));}else res.destroy();
 }};
 queue=queue.then(task,task);
 };}
module.exports={init,wrap};
