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
 const templateFile=path.join(path.dirname(caseFolder('PDC-2000-001')),'briefing-templates.json');
 const library=()=>readJSON(templateFile,{"opening":{"id":"opening","title":"Opening Statement","content":"Your Honor, members of the jury, and members of the court,\n\nMy name is _[character name]_, and alongside my fellow attorneys, I represent _[your client]_ in the case of _[name of the case]_.\n\nWe are here today because _[what is your client accused of and by who]_.\n\nOur position in this case is that _[what do you think should happen]_.\n\nThroughout this trial, our legal team intends to demonstrate the following:\n\nFirst, _[argument #1]_.\n\nSecond, _[argument #2]_.\n\nFinally, _[argument #3]_.\n\nThe evidence we intend to present will help demonstrate _[why was your client unfairly treated]_.\n\nYou will also hear testimony from witnesses who will help the court understand _[why your client was unfairly treated]_.\n\nAn important law, policy, right, or legal principle that the court should consider is _[legal precedent]_ because _[ruling that explains the precedents relevance to your argument]_.\n\nWe ask the court to carefully consider the evidence, listen to the witnesses, and evaluate the circumstances surrounding this case.\n\nBy the end of this trial, we intend to demonstrate why _[your main argument]_.\n\nThank you, Your Honor."},"closing":{"id":"closing","title":"Closing Argument","content":"Your Honor, members of the jury, and members of the court,\n\nAt the beginning of this trial, our legal team stated that _[what was your opening argument]_.\n\nThroughout these proceedings, the court has heard testimony and examined evidence regarding _[what did your evidence prove]_.\n\nOne of the most significant pieces of evidence presented was _[identify the name of the evidence]_. This is important because _[what did the evidence represent]_.\n\nAdditionally, the testimony provided by _[your key witness, the one who helped you prove your argument]_ demonstrated that _[what did his testimony prove]_.\n\nAnother important fact established during this trial was _[what is an important fact your think the jury and judges should remember]_.\n\nThe opposing legal team argued that _[what the other team argue]_. However, our team believes this argument is insufficient because _[why is their argument lacking]_.\n\nWhen considering the applicable laws, rights, or policies, it is important to recognize that _[mention your legal precedent and why it was important]_.\n\nAlthough _[what was your weakest argument]_, the evidence presented supports our position because _[why was it your weakest but still it helped]_.\n\nBased on the facts, testimony, and evidence presented, we believe that the appropriate decision is _[what do you think the jury should decide]_.\n\nWe respectfully ask the court to take in the fact and rule based on what is legally relevant.\n\nThis decision is important not only because _[why doues your client need this]_, but also because this decision not only impacts my clients present, but also their future.\n\nThank you, Your Honor."}});
 if(id==='briefing-templates'){
 if(!judge)return fail(403,'Restricted action');
 const records=library();
 if(req.method==='GET'){send(res,200,{records:Object.values(records)});return true;}
 const b=await body(req);
 if(req.method==='DELETE'){if(!Object.hasOwn(records,section)||b.confirm!==section)return fail(400,'Confirmation required');delete records[section];}
 else if(['POST','PUT'].includes(req.method)){const key=req.method==='POST'?crypto.randomUUID():section;if(req.method==='PUT'&&!Object.hasOwn(records,key))return fail(404,'Template unavailable');const title=String(b.title||'').trim(),content=String(b.content||'').trim();if(!title||title.length>150||!content||content.length>20000)return fail(400,'Invalid template');records[key]={id:key,title,content};}else return fail(405,'Unsupported method');
 writeJSON(templateFile,records);send(res,200,{ok:true});return true;
 }
 if(id==='question-bank'){
 if(!judge)return fail(403,'Restricted action');
 const bankFile=path.join(path.dirname(caseFolder('PDC-2000-001')),'question-bank.json');
 if(req.method==='GET'){send(res,200,{records:readJSON(bankFile)});return true;}
 if(req.method!=='PUT')return fail(405,'Unsupported method');
 const b=await body(req),category=String(b.category||'').trim().slice(0,100),questions=Array.isArray(b.questions)?b.questions.map(q=>String(q).trim().slice(0,1000)).filter(Boolean):[];
 if(!category||questions.length!==10)return fail(400,'Category and ten questions required');
 if(['__proto__','constructor','prototype'].includes(category))return fail(400,'Invalid category');const records=readJSON(bankFile);records[category]=questions;writeJSON(bankFile,records);send(res,200,{ok:true});return true;
 }
 if(id==='cases'&&req.method==='GET'){send(res,200,{cases:Object.values(readCases()).filter(allowed).map(({id,title,status})=>({id,title,status}))});return true;}
 const c=getCase(id);if(!c||!allowed(c))return fail(404,'Case unavailable');
 const file=n=>path.join(caseFolder(id),n+'.json'),members=readJSON(file('participants'));
 const who=staff?url.searchParams.get('characterId'):s.id;
 if(section==='briefing'&&req.method==='GET'&&who&&Object.hasOwn(members,who)){send(res,200,{briefing:readJSON(file('briefings'))[who]||{}});return true;}
 if(section==='templates'){
 const records=readJSON(file('template-assignments')), drafts=readJSON(file('template-drafts'));
 const visible=a=>a.released===true&&a.characterIds.includes(s.id);
 if(req.method==='GET'){send(res,200,{records:judge?Object.values(records):staff?[]:Object.values(records).filter(visible).map(({characterIds,...a})=>a),drafts:judge?Object.values(drafts):staff?[]:Object.values(drafts).filter(d=>d.characterId===s.id&&records[d.assignmentId]&&visible(records[d.assignmentId]))});return true;}
 const b=await body(req);
 if(judge){
 if(req.method==='POST'){const t=library()[b.templateId],characterIds=Array.isArray(b.characterIds)?[...new Set(b.characterIds)]:[];if(!Object.hasOwn(library(),b.templateId)||!characterIds.length||characterIds.some(x=>!Object.hasOwn(members,x)))return fail(400,'Select template and valid recipients');const key=crypto.randomUUID();records[key]={id:key,title:t.title,content:t.content,characterIds,released:b.released===true};}
 else if(req.method==='PUT'&&Object.hasOwn(records,noteId)){records[noteId].released=b.released===true;}
 else if(req.method==='DELETE'&&Object.hasOwn(records,noteId)&&b.confirm===noteId){delete records[noteId];}else return fail(400,'Invalid assignment action');
 writeJSON(file('template-assignments'),records);send(res,200,{ok:true});return true;
 }
 if(staff||c.status!=='Active'||req.method!=='PUT'||!Object.hasOwn(records,noteId)||!visible(records[noteId]))return fail(403,'Read only or unavailable');
 const key=noteId+':'+s.id,old=drafts[key];if((old?.updatedAt||null)!==(b.version||null))return fail(409,'Draft changed. Reload before saving.');
 const content=String(b.content||''),authors=Array.isArray(b.authors)?b.authors.map(x=>String(x).trim()).filter(Boolean):[];if(content.length>30000||!authors.length||authors.length>12||authors.some(x=>x.length>120))return fail(400,'Enter student authors and valid text');
 drafts[key]={assignmentId:noteId,characterId:s.id,characterName:chars[s.id].name,authors,content,updatedAt:new Date().toISOString()};writeJSON(file('template-drafts'),drafts);send(res,200,{ok:true});return true;
 }
 if(section==='assignments'){
 const records=readJSON(file('assignments'));
 if(req.method==='GET'){const visible=Object.values(records).filter(a=>staff||c.status==='Closed'||((a.released===true||(a.releaseAt&&Date.parse(a.releaseAt)<=Date.now()))&&(a.characterIds||[]).includes(s.id)));send(res,200,{records:visible.map(a=>staff?a:{id:a.id,title:a.title,summary:a.summary,documentIds:a.documentIds||[]})});return true;}
 if(!judge)return fail(403,'Read only');
 const b=await body(req);
 if(req.method==='DELETE'){if(!Object.hasOwn(records,noteId)||b.confirm!==noteId)return fail(400,'Confirmation required');delete records[noteId];}
 else if(['POST','PUT'].includes(req.method)){if(req.method==='PUT'&&!Object.hasOwn(records,noteId))return fail(404,'Assignment unavailable');const title=String(b.title||'').trim().slice(0,150),summary=String(b.summary||'').slice(0,20000),teamId=String(b.teamId||''),characterIds=Array.isArray(b.characterIds)?[...new Set(b.characterIds)]:[],documentIds=Array.isArray(b.documentIds)?[...new Set(b.documentIds)]:[],releaseAt=b.releaseAt?String(b.releaseAt):null;const teams=readJSON(file('teams'));const registry=readJSON(path.join(path.dirname(path.dirname(caseFolder(id))),'registry','registry.json'));if(!title||!characterIds.length||!Object.hasOwn(teams,teamId)||characterIds.some(x=>!Object.hasOwn(members,x)||members[x].teamId!==teamId)||documentIds.some(x=>!Object.hasOwn(registry.documents||{},x)||registry.documents[x].caseId!==id||registry.documents[x].category==='ID Badge')||(releaseAt&&!Number.isFinite(Date.parse(releaseAt))))return fail(400,'Invalid assignment, recipients, documents or release date');const key=req.method==='POST'?crypto.randomUUID():noteId;records[key]={id:key,title,summary,teamId,characterIds,documentIds,released:b.released===true,releaseAt};}else return fail(405,'Unsupported method');writeJSON(file('assignments'),records);send(res,200,{ok:true});return true;
 }
 if(section==='content'){
 const records=readJSON(file('interactive'));
 if(req.method==='GET'){send(res,200,{records:staff?Object.values(records):Object.values(records).filter(r=>r.released&&(r.everyone||r.characterIds.includes(s.id)||r.teamIds.includes(members[s.id].teamId))).map(({id,title,summary,category})=>({id,title,summary,category}))});return true;}
 if(!judge)return fail(403,'Read only');
 const b=await body(req),latest=readJSON(file('interactive'));
 if(req.method==='DELETE'){if(b.confirm!==noteId||!Object.hasOwn(latest,noteId))return fail(400,'Confirmation required');delete latest[noteId];}
 else if(req.method==='POST'||req.method==='PUT'){const key=req.method==='POST'?crypto.randomUUID():noteId;if(req.method==='PUT'&&!Object.hasOwn(latest,key))return fail(404,'Record unavailable');const title=String(b.title||'').trim().slice(0,150),summary=String(b.summary||'').slice(0,20000);if(!title||!['Evidence','Court Files'].includes(b.category))return fail(400,'Title and category required');const characterIds=Array.isArray(b.characterIds)?b.characterIds:[],teamIds=Array.isArray(b.teamIds)?b.teamIds:[];const teams=readJSON(file('teams'));if(characterIds.some(x=>!Object.hasOwn(members,x))||teamIds.some(x=>!Object.hasOwn(teams,x)))return fail(400,'Invalid recipients');latest[key]={id:key,title,summary,category:b.category,released:b.released===true,everyone:b.everyone===true,characterIds,teamIds};}else return fail(405,'Unsupported method');writeJSON(file('interactive'),latest);send(res,200,{ok:true});return true;
 }

 if(section==='shared'){
 const topic=String(c.libraryTopic||'').trim();if(!topic)return fail(400,'Assign a library topic first');
 const sharedFile=path.join(path.dirname(caseFolder(id)),'shared-'+crypto.createHash('sha256').update(topic).digest('hex')+'.json'),records=readJSON(sharedFile);
 if(req.method==='GET'){send(res,200,{records:Object.values(records).filter(r=>judge||(r.grants||[]).some(g=>g.caseId===id&&(s.role==='faculty'||g.characterIds.includes(s.id)))).map(r=>judge?r:{id:r.id,title:r.title,summary:r.summary})});return true;}
 if(!judge||!['POST','PUT','DELETE'].includes(req.method))return fail(403,'Read only');
 const b=await body(req);if(req.method==='DELETE'){if(!Object.hasOwn(records,noteId)||b.confirm!==noteId)return fail(400,'Confirmation required');delete records[noteId];writeJSON(sharedFile,records);send(res,200,{ok:true});return true;}if(req.method==='PUT'&&!Object.hasOwn(records,noteId))return fail(404,'Record unavailable');const title=String(b.title||'').trim().slice(0,150),summary=String(b.summary||'').slice(0,20000),grants=Array.isArray(b.grants)?b.grants:[];
 if(!title||!summary||!grants.length||grants.some(g=>{const target=getCase(g.caseId);return !target||target.libraryTopic!==topic||!Array.isArray(g.characterIds)||g.characterIds.some(x=>!Object.hasOwn(readJSON(path.join(caseFolder(g.caseId),'participants.json')),x));}))return fail(400,'Invalid shared record or recipients');
 const key=req.method==='PUT'?noteId:crypto.randomUUID();records[key]={id:key,title,summary,grants};writeJSON(sharedFile,records);send(res,200,{ok:true});return true;
 }
 if(section==='activities'){
 const activities=readJSON(file('activities')), submissions=readJSON(file('submissions'));
 const role=String(chars[s.id]?.role||'').toLowerCase();
 const teamId=members[s.id]?.teamId;const submissionKey=a=>a.id+':'+(a.mode==='team'&&teamId?'team:'+teamId:s.id);const visible=a=>a.released===true&&(a.characterIds||[]).includes(s.id)&&(!a.role||a.role.toLowerCase()===role)&&(a.mode!=='team'||!!teamId);
 if(req.method==='GET'){send(res,200,staff?{activities:Object.values(activities),submissions:Object.values(submissions)}:{activities:Object.values(activities).filter(visible).map(({characterIds,...a})=>a),submissions:Object.values(activities).filter(visible).map(a=>submissions[submissionKey(a)]).filter(Boolean)});return true;}
 const b=await body(req);
 if(judge&&req.method==='POST'){
 const title=String(b.title||'').trim().slice(0,150),questions=Array.isArray(b.questions)?b.questions.map(q=>String(q).trim().slice(0,1000)).filter(Boolean):[];
 const characterIds=Array.isArray(b.characterIds)?[...new Set(b.characterIds)]:[];
 if(!title||questions.length!==10||!characterIds.length||characterIds.some(x=>!Object.hasOwn(members,x)||(b.role&&String(chars[x]?.role||'').toLowerCase()!==String(b.role).toLowerCase())||(b.mode==='team'&&!members[x].teamId)))return fail(400,'Title, ten questions and valid recipients required');
 const key=crypto.randomUUID();activities[key]={id:key,title,questions,characterIds,role:String(b.role||'').slice(0,100),released:b.released===true,mode:b.mode==='team'?'team':'individual',length:String(b.length||'3–4 sentences').slice(0,100),createdAt:new Date().toISOString()};writeJSON(file('activities'),activities);send(res,200,{ok:true});return true;
 }
 if(judge&&req.method==='PUT'&&Object.hasOwn(activities,noteId)){activities[noteId].released=b.released===true;writeJSON(file('activities'),activities);send(res,200,{ok:true});return true;}
 if(staff||c.status!=='Active'||req.method!=='PUT')return fail(403,'Read only');
 const a=Object.hasOwn(activities,noteId)?activities[noteId]:null;if(!a||!visible(a))return fail(404,'Activity unavailable');
 if(a.mode==='team'&&!teamId)return fail(400,'Team assignment required');const key=submissionKey(a),old=submissions[key];if(old?.status==='submitted')return fail(409,'Already submitted');if((old?.updatedAt||null)!==(b.version||null))return fail(409,'Draft changed since you opened it. Reload before saving.');
 const answers=Array.isArray(b.answers)?b.answers.map(x=>String(x).slice(0,6000)):[],summaryFields=Object.fromEntries(['caseNumber','caseName','date','judges','verdict','consequences'].map(k=>[k,String(b.summaryFields?.[k]||'').trim().slice(0,1000)])),summary=b.summaryFields?Object.entries(summaryFields).map(([k,v])=>k+': '+v).join('\n'):String(b.summary||'').slice(0,6000);
 if(answers.length!==a.questions.length)return fail(400,'Invalid answers');
 if(b.submit===true&&(!['Guilty','Not guilty','Liable','Not liable'].includes(summaryFields.verdict)||!/^\d{4}-\d{2}-\d{2}$/.test(summaryFields.date)||!b.summaryFields||Object.entries(summaryFields).some(([k,v])=>k!=='consequences'&&!v)||(['Guilty','Liable'].includes(summaryFields.verdict)&&!summaryFields.consequences)||answers.some(x=>!x.trim())))return fail(400,'Complete summary and all answers');
 submissions[key]={activityId:noteId,teamId:a.mode==='team'?teamId:null,characterId:s.id,characterName:chars[s.id].name,role:chars[s.id].role,caseId:id,caseTitle:c.title,trialDate:c.trialDate||'',answers,summary,summaryFields,status:b.submit===true?'submitted':'draft',updatedAt:new Date().toISOString(),submittedAt:b.submit===true?new Date().toISOString():null};writeJSON(file('submissions'),submissions);send(res,200,{ok:true});return true;
 }
 if(section==='notes'&&who&&Object.hasOwn(members,who)){
 if(req.method==='GET'){send(res,200,{notes:(readJSON(file('notes'))[who]||[]).filter(n=>!n.hidden).map(n=>{if(judge||!staff)return n;const {studentAuthors,...safe}=n;return safe;})});return true;}
 if((staff&&!judge)||(!staff&&c.status!=='Active'))return fail(403,'Read only');
 const b=await body(req),db=readJSON(file('notes')),arr=db[who]||[];
 if(req.method==='DELETE'){if(b.confirm!==noteId)return fail(400,'Confirmation required');db[who]=noteId==='all'&&judge?[]:arr.filter(n=>n.id!==noteId);}
 else if(!staff&&['POST','PUT'].includes(req.method)){const studentAuthors=Array.isArray(b.studentAuthors)?[...new Set(b.studentAuthors.map(x=>typeof x==='string'?x.trim():'').filter(Boolean))]:[];if(!studentAuthors.length||studentAuthors.length>12||studentAuthors.some(x=>x.length>120))return fail(400,'Enter the names of all student authors (1–12)');const content=String(b.content||'').trim();if(!content||content.length>2000)return fail(400,'Enter 1–2000 characters');if(req.method==='POST'){if(arr.length>=200)return fail(400,'Notebook full');arr.push({id:crypto.randomUUID(),author:chars[who].name,studentAuthors,content,createdAt:new Date().toISOString()});}else{const n=arr.find(n=>n.id===noteId&&!n.hidden);if(!n)return fail(404,'Note unavailable');n.content=content;n.studentAuthors=studentAuthors;n.updatedAt=new Date().toISOString();}db[who]=arr;}else return fail(403,'Restricted action');writeJSON(file('notes'),db);send(res,200,{ok:true});return true;
 }
 return fail(404,'Unavailable');
}
module.exports={handleDossier};
