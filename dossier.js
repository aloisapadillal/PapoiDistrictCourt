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
 const witnessDefaults={"student-testimony":{"id":"student-testimony","title":"Student Witness Testimony","content":"My name is _[character name]_. I am _[age]_ and attend _[school and grade]_.\nI know the individuals because _[relationship]_.\nBefore the incident, _[circumstances personally remembered]_.\nI personally saw or heard _[direct observations]_.\nMy involvement was _[actions or inaction]_.\nAt the time I believed _[perspective]_.\nAfterward I noticed _[observed consequences]_.\nThe court should understand _[important detail]_.\n\nPrepare: What did you witness, know, do, report or attempt to stop? What would you do differently?\nImprovise emotions, tone and opinions consistent with your briefing. Never invent evidence, conversations, accusations or actions."},"teacher-testimony":{"id":"teacher-testimony","title":"Teacher Witness Testimony","content":"My name is _[character name]_. I work at _[school]_ as _[position]_. My responsibilities include _[duties]_.\nI know the students because _[relationship]_.\nI first learned about the incident when _[source]_.\nI personally observed _[observations]_.\nI responded by _[documented intervention]_.\nRelevant policies were _[known policies]_.\nI contacted _[actual contacts and purpose]_.\nAfterward I observed _[consequences]_.\nMy professional perspective is _[reasoned opinion]_.\n\nPrepare: When did you know? What did you do? Did you follow policy? What could prevent harm? Separate firsthand observations from reports.\nImprovise teaching philosophy and professional reasoning, not undocumented interventions, communications or policies."},"police-testimony":{"id":"police-testimony","title":"Police Officer Testimony","content":"My name is _[character name]_. I serve as _[rank]_ with Papoi District Police Department.\nMy involvement began when _[assignment or report]_.\nThe initial report concerned _[incident]_.\nMy duties were _[assigned duties]_.\nI reviewed or collected _[authorized evidence]_.\nI obtained information from _[actual interviews]_.\nI established _[supported findings]_.\nI could not independently confirm _[limitations]_.\nMy findings appear in _[report]_.\n\nPrepare: How was evidence obtained and preserved? What is firsthand? What is corroborated? What remains uncertain?\nImprovise professional demeanor and explanations, never confessions, arrests, forensic results or interviews. Present findings, not a verdict."},"expert-testimony":{"id":"expert-testimony","title":"Expert Witness Testimony","content":"My name is _[character name]_. My assigned expertise is _[field]_. My role is to explain _[issue]_.\nMy first observation is _[your analysis]_.\nMy second observation is _[your analysis]_.\nMy third observation is _[your analysis]_.\nA relevant concept is _[explain concept]_. It matters because _[connection to facts]_.\nOne interpretation is _[your reasoning]_. An alternative is _[alternative explanation]_.\nMy limitations are _[uncertainties]_.\nMy professional opinion is _[original conclusion and reasoning]_.\n\nPrepare: What supports your opinion? What alternatives exist? What would strengthen it? What are your limits?\nDevelop your own analysis and recommendations. Research only when authorized. Never fabricate research, statistics, diagnoses, credentials or evidence. Inform the court rather than decide the verdict."}};
 const library=()=>readJSON(templateFile,{...witnessDefaults,"opening":{"id":"opening","title":"Opening Statement","content":"Your Honor, members of the jury, and members of the court,\n\nMy name is _[character name]_, and alongside my fellow attorneys, I represent _[your client]_ in the case of _[name of the case]_.\n\nWe are here today because _[what is your client accused of and by who]_.\n\nOur position in this case is that _[what do you think should happen]_.\n\nThroughout this trial, our legal team intends to demonstrate the following:\n\nFirst, _[argument #1]_.\n\nSecond, _[argument #2]_.\n\nFinally, _[argument #3]_.\n\nThe evidence we intend to present will help demonstrate _[why was your client unfairly treated]_.\n\nYou will also hear testimony from witnesses who will help the court understand _[why your client was unfairly treated]_.\n\nAn important law, policy, right, or legal principle that the court should consider is _[legal precedent]_ because _[ruling that explains the precedents relevance to your argument]_.\n\nWe ask the court to carefully consider the evidence, listen to the witnesses, and evaluate the circumstances surrounding this case.\n\nBy the end of this trial, we intend to demonstrate why _[your main argument]_.\n\nThank you, Your Honor."},"closing":{"id":"closing","title":"Closing Argument","content":"Your Honor, members of the jury, and members of the court,\n\nAt the beginning of this trial, our legal team stated that _[what was your opening argument]_.\n\nThroughout these proceedings, the court has heard testimony and examined evidence regarding _[what did your evidence prove]_.\n\nOne of the most significant pieces of evidence presented was _[identify the name of the evidence]_. This is important because _[what did the evidence represent]_.\n\nAdditionally, the testimony provided by _[your key witness, the one who helped you prove your argument]_ demonstrated that _[what did his testimony prove]_.\n\nAnother important fact established during this trial was _[what is an important fact your think the jury and judges should remember]_.\n\nThe opposing legal team argued that _[what the other team argue]_. However, our team believes this argument is insufficient because _[why is their argument lacking]_.\n\nWhen considering the applicable laws, rights, or policies, it is important to recognize that _[mention your legal precedent and why it was important]_.\n\nAlthough _[what was your weakest argument]_, the evidence presented supports our position because _[why was it your weakest but still it helped]_.\n\nBased on the facts, testimony, and evidence presented, we believe that the appropriate decision is _[what do you think the jury should decide]_.\n\nWe respectfully ask the court to take in the fact and rule based on what is legally relevant.\n\nThis decision is important not only because _[why doues your client need this]_, but also because this decision not only impacts my clients present, but also their future.\n\nThank you, Your Honor."}});
 if(id==='briefing-templates'){
 if(!judge)return fail(403,'Restricted action');
 const records=library();
 // Older records remain valid; explicit copies with matching original titles are grouped.
 for(const t of Object.values(records)){
  if(t.familyId)continue;
  const originalTitle=t.title.replace(/(?:\s*\(copy\))+$/i,'');
  const original=originalTitle!==t.title?Object.values(records).find(v=>v.id!==t.id&&v.title===originalTitle):null;
  t.familyId=original?.familyId||original?.id||t.id;
  t.familyTitle=original?.familyTitle||original?.title||t.title;
  t.versionName=original?'Copy':'Original';
 }
 if(req.method==='GET'){send(res,200,{records:Object.values(records)});return true;}
 const b=await body(req);
 let saved=null;
 if(req.method==='DELETE'){if(!Object.hasOwn(records,section)||b.confirm!==section)return fail(400,'Confirmation required');delete records[section];}
 else if(['POST','PUT'].includes(req.method)){
  const creating=req.method==='POST',key=creating?crypto.randomUUID():section,old=Object.hasOwn(records,key)?records[key]:null;
  if(!creating&&!old)return fail(404,'Template unavailable');
  const source=creating&&b.sourceId?Object.hasOwn(records,b.sourceId)?records[b.sourceId]:null:null;
  if(creating&&b.sourceId&&!source)return fail(404,'Source version unavailable');
  const title=String(b.title||'').trim(),content=String(b.content||'').trim(),versionName=String(b.versionName||old?.versionName||(source?'New version':'Original')).trim();
  if(!title||title.length>150||!content||content.length>20000||!versionName||versionName.length>80)return fail(400,'Invalid template or version name');
  const familyId=old?.familyId||source?.familyId||key,familyTitle=old?.familyTitle||source?.familyTitle||title;
  if(Object.values(records).some(v=>v.id!==key&&v.familyId===familyId&&v.versionName?.toLowerCase()===versionName.toLowerCase()))return fail(409,'Choose a distinct name for this version');
  saved=records[key]={id:key,title,content,familyId,familyTitle,versionName};
 }else return fail(405,'Unsupported method');
 writeJSON(templateFile,records);send(res,200,{ok:true,record:saved});return true;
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
 // Chief Justice character-file view: only work belonging to this character or their assigned team.
 if(section==='character-work'){
  if(!judge||req.method!=='GET'||!who||!Object.hasOwn(members,who))return fail(403,'Chief Justice character access required');
  const registry=readJSON(path.join(path.dirname(path.dirname(caseFolder(id))),'registry','registry.json'),{});
  const activities=readJSON(file('activities'));
  const templates=readJSON(file('template-assignments'));
  const teamId=members[who].teamId;
  const submissions=Object.values(readJSON(file('submissions'))).filter(v=>v.characterId===who||(teamId&&v.teamId===teamId&&(activities[v.activityId]?.characterIds||[]).includes(who))).map(v=>({...v,title:activities[v.activityId]?.title||'Classwork',questions:activities[v.activityId]?.questions||[]}));
  const drafts=Object.values(readJSON(file('template-drafts'))).filter(v=>v.characterId===who).map(v=>({...v,title:templates[v.assignmentId]?.title||'Script'}));
  send(res,200,{caseId:id,characterId:who,expiresAt:require('./retention').expiry(c),purgedAt:c.studentWorkPurgedAt||null,notes:(readJSON(file('notes'))[who]||[]).filter(n=>!n.hidden),juror:readJSON(file('juror-records'))[who]||null,drafts,submissions,uploads:Object.values(registry.work||{}).filter(w=>w.caseId===id&&w.characterId===who)});return true;
 }
 // Juror work is isolated per case and character; only Chief Justice can review all records.
 if(section==='juror-record'){
 const briefs=readJSON(file('briefings')), records=readJSON(file('juror-records'));
 const isJuror=key=>{const b=briefs[key]||{};if(['Witness','Lawyer','Judge','Juror','Police officer','Reporter','Visitor'].includes(b.designation))return b.designation==='Juror';const role=String(b.trialRole||chars[key]?.role||'');return !/defendant|accused|witness|attorney|lawyer|counsel|prosecut|judge|justice|magistr/i.test(role)&&/juror|jury/i.test(role);};
 if(judge&&req.method==='GET'){send(res,200,{records:Object.entries(records).filter(([key])=>Object.hasOwn(members,key)).map(([key,v])=>({...v,characterId:key,characterName:chars[key]?.name||key}))});return true;}
 if(staff||!Object.hasOwn(members,s.id)||!isJuror(s.id))return fail(403,'Juror access required');
 const trialType=id==='PDC-2026-004'||/civil/i.test(c.title)?'civil':id==='PDC-2026-005'||/criminal/i.test(c.title)?'criminal':'other';
 const verdictOptions=trialType==='civil'?['Liable','Not liable','Unable to reach a decision']:trialType==='criminal'?['Guilty','Not guilty','Unable to reach a decision']:['In favor of the petitioner','In favor of the respondent','Unable to reach a decision'];
 const old=records[s.id]||null;
 if(req.method==='GET'){
 const custom=briefs[s.id]?.preparationQuestions;
 const questions=Array.isArray(custom)?custom.map(String).filter(Boolean):String(custom||'').split(/\n/).map(x=>x.trim()).filter(Boolean);
 const legacyNotes=(readJSON(file('notes'))[s.id]||[]).filter(n=>!n.hidden).map(n=>n.content);
 send(res,200,{record:old,verdictOptions,questions:questions.length?questions.slice(0,12):['What facts were supported by evidence?','Which testimony was convincing, and why?','What remains uncertain?','Did the party with the burden of proof meet it?','How does the evidence support your verdict?'],legacyNotes});return true;
 }
 if(req.method!=='PUT'||c.status!=='Active')return fail(403,'Trial is read only');
 const b=await body(req);
 if((old?.updatedAt||null)!==(b.version||null))return fail(409,'Your work changed on another device. Reload before saving.');
 if(typeof b.notes!=='string'||typeof b.reasoning!=='string'||typeof b.verdict!=='string'||b.notes.length>20000||b.reasoning.length>10000||!['',...verdictOptions].includes(b.verdict))return fail(400,'Enter valid notes, verdict and reasoning');
 if(b.submit===true&&(!b.verdict||!b.reasoning.trim()))return fail(400,'Choose a verdict and explain your reasoning.');
 if(old?.submittedAt)return fail(409,'Your verdict has already been submitted.');
 const record={notes:b.notes,verdict:b.verdict,reasoning:b.reasoning,updatedAt:new Date().toISOString(),submittedAt:b.submit===true?new Date().toISOString():null};
 records[s.id]=record;writeJSON(file('juror-records'),records);send(res,200,{record});return true;
 }
 if(section==='templates'){
 const records=readJSON(file('template-assignments')), drafts=readJSON(file('template-drafts'));
 const visible=a=>a.released===true&&a.characterIds.includes(s.id);
 if(req.method==='GET'){send(res,200,{records:judge?Object.values(records):staff?[]:Object.values(records).filter(visible).map(({characterIds,...a})=>a),drafts:judge?Object.values(drafts):staff?[]:Object.values(drafts).filter(d=>d.characterId===s.id&&records[d.assignmentId]&&visible(records[d.assignmentId]))});return true;}
 const b=await body(req);
 if(judge){
 if(req.method==='POST'){const t=library()[b.templateId],characterIds=Array.isArray(b.characterIds)?[...new Set(b.characterIds)]:[];if(!Object.hasOwn(library(),b.templateId)||!characterIds.length||characterIds.some(x=>!Object.hasOwn(members,x)))return fail(400,'Select template and valid recipients');const key=crypto.randomUUID();records[key]={id:key,title:t.versionName&&t.versionName!=='Original'?t.title+' · '+t.versionName:t.title,content:t.content,characterIds,released:b.released===true};}
 else if(req.method==='PUT'&&Object.hasOwn(records,noteId)){records[noteId].released=b.released===true;}
 else if(req.method==='DELETE'&&Object.hasOwn(records,noteId)&&b.confirm===noteId){delete records[noteId];}else return fail(400,'Invalid assignment action');
 writeJSON(file('template-assignments'),records);send(res,200,{ok:true});return true;
 }
 if(staff||c.status!=='Active'||req.method!=='PUT'||!Object.hasOwn(records,noteId)||!visible(records[noteId]))return fail(403,'Read only or unavailable');
 const key=noteId+':'+s.id,old=drafts[key];if((old?.updatedAt||null)!==(b.version||null))return fail(409,'Draft changed. Reload before saving.');
 const content=String(b.content||''),authors=Array.isArray(b.authors)?b.authors.map(x=>String(x).trim()).filter(Boolean):[];if(content.length>30000||!authors.length||authors.length>12||authors.some(x=>x.length>120))return fail(400,'Enter student authors and valid text');
 drafts[key]={assignmentId:noteId,characterId:s.id,characterName:chars[s.id].name,authors,content,updatedAt:new Date().toISOString()};writeJSON(file('template-drafts'),drafts);send(res,200,{ok:true});return true;
 }
 if(section==='legal-precedent'){
 if(req.method!=='GET'||id!=='PDC-2026-004')return fail(404,'Guide unavailable');
 const b=readJSON(file('briefings'))[s.id]||{},role=String(b.designation||b.trialRole||chars[s.id]?.role||'');
 if(!judge&&(staff||!Object.hasOwn(members,s.id)||!/^(?:.*(?:lawyer|attorney|prosecutor)|judge)$/i.test(role)))return fail(403,'Guide restricted to trial lawyers and judges');
 send(res,200,{title:'Civil legal precedent and analysis guide',content:"TRIAL 01 — CIVIL LEGAL PRECEDENT GUIDE\nFor lawyers and judges only. Educational simulation; assume a public school and a civil challenge to school discipline. Use plaintiff/defendant, not criminal guilt. The actual claims and remedies will be supplied by the Chief Justice.\n\nTinker v. Des Moines, 393 U.S. 503 (1969): Students retain expressive rights at public school. School restrictions require a fact-supported basis such as material disruption or interference with others' rights. Mere discomfort with an unpopular opinion is insufficient.\nMorales side: Was the meme protected expression? What concrete disruption justified discipline? Were comparable participants treated differently, and why?\nSchool side: Was the expression directed at an identifiable peer? Did it interfere with learning or others' rights? What facts supported a reasonable forecast of disruption?\nLimit: Tinker concerned peaceful political expression, not targeted cyberbullying. Different facts may justify a different result.\nOpinion: https://supreme.justia.com/cases/federal/us/393/503/\n\nMahanoy Area School District v. B.L., 594 U.S. 180 (2021): A public school violated a student's speech rights by punishing her off-campus social media criticism on the facts presented. School authority outside campus is more limited, but serious targeted harassment and school-related online activity can justify intervention.\nMorales side: Where and when was the content posted? Was it criticism, humor or targeted harassment? What evidence shows actual or reasonably anticipated disruption?\nSchool side: Was the content on a school-controlled platform? Was a particular student recognizable? What evidence supports a serious impact or school connection?\nLimit: Mahanoy does not grant blanket immunity for online speech. Its facts differ from a school-board post targeting a peer.\nOfficial opinion: https://www.supremecourt.gov/opinions/20pdf/20-255_g3bi.pdf\n\nHOW TO USE PRECEDENT\n1. Identify the legal question and the rule from the actual holding.\n2. Compare the earlier case's facts with the evidence admitted in this trial.\n3. Explain similarities and differences; address the strongest opposing interpretation.\n4. Connect the rule to a requested civil remedy. A precedent is legal authority, not proof of what happened here.\nSentence stem: In [case and citation], the court held [rule]. Our case is similar/different because Exhibit [number] or testimony [name] establishes [fact]. Therefore [reasoned conclusion].\nGUIDE QUESTIONS FOR BOTH TEAMS\nWhat was posted, where, and to whom? Who created, shared or amplified it? Was the affected student identifiable? What did each participant know? What disruption or harm is supported by evidence? What policy applied and was notice given? Why were sanctions different? What remedy is supported by the actual claim? What facts weaken your own position?\nJUDGES\nAsk each side which holding applies, what evidence supports its factual analogy, and what distinguishes the precedent. Separate proven facts from allegations and opinions. For this simulation use preponderance of evidence (more likely than not) for disputed civil facts unless the Chief Justice specifies otherwise; constitutional legal questions are decided by applying the law. Do not treat intent alone, offense alone, or a policy violation alone as conclusive. Explain the ruling and appropriate remedy without deciding criminal guilt."});return true;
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
