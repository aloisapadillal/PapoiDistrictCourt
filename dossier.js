const {readJSON,writeJSON,readCases,getCase,caseFolder}=require('./cases');
const path=require('path'),crypto=require('crypto');
async function handleDossier(req,res,url,{auth,send,body,getCharacters}){
 if(!url.pathname.startsWith('/api/dossier/'))return false;
 const s=auth(req),fail=(status,error)=>{send(res,status,{error});return true;};
 if(!s)return fail(401,'Sign in required');
 const chars=getCharacters(),staff=['judge','faculty'].includes(s.role),judge=s.role==='judge';
 if(!staff&&(!chars[s.id]||chars[s.id].archived))return fail(403,'Character unavailable');
 const [id,section,noteId]=url.pathname.slice(13).split('/');
 const allowed=c=>judge||(s.role==='faculty'&&['Active','Closed'].includes(c.status))||(['Active','Closed'].includes(c.status)&&Object.hasOwn(readJSON(path.join(caseFolder(c.id),'participants.json')),s.id));
 if(id==='cases'&&req.method==='GET'){send(res,200,{cases:Object.values(readCases()).filter(allowed).map(({id,title,status})=>({id,title,status}))});return true;}
 const c=getCase(id);if(!c||!allowed(c))return fail(404,'Case unavailable');
 const file=n=>path.join(caseFolder(id),n+'.json'),members=readJSON(file('participants'));
 const who=staff?url.searchParams.get('characterId'):s.id;
 if(section==='briefing'&&req.method==='GET'&&who&&Object.hasOwn(members,who)){send(res,200,{briefing:readJSON(file('briefings'))[who]||{}});return true;}
 if(section==='content'){
 const records=readJSON(file('interactive'));
 if(req.method==='GET'){send(res,200,{records:staff?Object.values(records):Object.values(records).filter(r=>r.released&&(r.everyone||r.characterIds.includes(s.id)||r.teamIds.includes(members[s.id].teamId))).map(({id,title,summary,category})=>({id,title,summary,category}))});return true;}
 if(!judge)return fail(403,'Read only');
 const b=await body(req),latest=readJSON(file('interactive'));
 if(req.method==='DELETE'){if(b.confirm!==noteId||!Object.hasOwn(latest,noteId))return fail(400,'Confirmation required');delete latest[noteId];}
 else if(req.method==='POST'||req.method==='PUT'){const key=req.method==='POST'?crypto.randomUUID():noteId;if(req.method==='PUT'&&!Object.hasOwn(latest,key))return fail(404,'Record unavailable');const title=String(b.title||'').trim().slice(0,150),summary=String(b.summary||'').slice(0,20000);if(!title||!['Evidence','Court Files'].includes(b.category))return fail(400,'Title and category required');const characterIds=Array.isArray(b.characterIds)?b.characterIds:[],teamIds=Array.isArray(b.teamIds)?b.teamIds:[];const teams=readJSON(file('teams'));if(characterIds.some(x=>!Object.hasOwn(members,x))||teamIds.some(x=>!Object.hasOwn(teams,x)))return fail(400,'Invalid recipients');latest[key]={id:key,title,summary,category:b.category,released:b.released===true,everyone:b.everyone===true,characterIds,teamIds};}else return fail(405,'Unsupported method');writeJSON(file('interactive'),latest);send(res,200,{ok:true});return true;
 }
 if(section==='notes'&&who&&Object.hasOwn(members,who)){
 if(req.method==='GET'){send(res,200,{notes:(readJSON(file('notes'))[who]||[]).filter(n=>!n.hidden)});return true;}
 if((staff&&!judge)||(!staff&&c.status!=='Active'))return fail(403,'Read only');
 const b=await body(req),db=readJSON(file('notes')),arr=db[who]||[];
 if(req.method==='DELETE'){if(b.confirm!==noteId)return fail(400,'Confirmation required');db[who]=noteId==='all'&&judge?[]:arr.filter(n=>n.id!==noteId);}
 else if(!staff&&['POST','PUT'].includes(req.method)){const content=String(b.content||'').trim();if(!content||content.length>2000)return fail(400,'Enter 1–2000 characters');if(req.method==='POST'){if(arr.length>=200)return fail(400,'Notebook full');arr.push({id:crypto.randomUUID(),author:chars[who].name,content,createdAt:new Date().toISOString()});}else{const n=arr.find(n=>n.id===noteId&&!n.hidden);if(!n)return fail(404,'Note unavailable');n.content=content;n.updatedAt=new Date().toISOString();}db[who]=arr;}else return fail(403,'Restricted action');writeJSON(file('notes'),db);send(res,200,{ok:true});return true;
 }
 return fail(404,'Unavailable');
}
module.exports={handleDossier};
