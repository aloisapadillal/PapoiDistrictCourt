'use strict';
// Read-only readiness audit, executed inside the trusted server process.
// No endpoint, credentials, sessions, student content or evidence bytes are exposed.
const fs=require('node:fs'),path=require('node:path');
const {PDFDocument}=require('pdf-lib');
const {readCases,readJSON,caseFolder}=require('./cases');
const {handleDossier}=require('./dossier');
const {handleRegistry}=require('./registry');
const root=path.join(__dirname,'private');
async function run(chars,valid){
 const cases=readCases(),registry=readJSON(path.join(root,'registry','registry.json'),{masters:{},documents:{}}),failures=[];
 const counts={characters:0,credentials:0,activeDashboards:0,noOpenCase:0,reads:0,pdfs:0,privateEvidenceChecks:0,lawyers:0,judges:0,jurors:0,scheduledWitnesses:0,uploadRoles:0,chiefCharacterFiles:0};
 const check=(ok,code)=>{if(!ok)failures.push(code);return ok;};
 async function call(handler,actor,route){
  let out;const req={method:'GET',headers:{}},url=new URL(route,'http://localhost');
  try{await handler(req,{},url,{auth:()=>actor,send:(_,status,data)=>{out={status,data}},body:async()=>({}),getCharacters:()=>chars});}catch(e){failures.push('handler-exception:'+actor.id+':'+url.pathname);return null;}
  counts.reads++;if(!check(out?.status===200,'read:'+actor.id+':'+url.pathname+':'+out?.status))return null;return out.data;
 }
 const assigned=(d,id,m,a)=>d.released===true&&((d.characterIds||[]).includes(id)||(d.teamIds||[]).includes(m[id]?.teamId))||Object.values(a).some(x=>(x.documentIds||[]).includes(d.id)&&(x.characterIds||[]).includes(id)&&(x.released===true||(x.releaseAt&&Date.parse(x.releaseAt)<=Date.now())));
 const roleOf=(b,ch)=>b.designation||(/defendant|accused|witness/i.test(b.trialRole||ch.role)?'Witness':/attorney|lawyer|counsel|prosecut/i.test(b.trialRole||ch.role)?'Lawyer':/judge|justice|magistr/i.test(b.trialRole||ch.role)?'Judge':/juror|jury/i.test(b.trialRole||ch.role)?'Juror':/typograph|stenograph/i.test(b.trialRole||ch.role)?'Typographer':/illustrat/i.test(b.trialRole||ch.role)?'Court illustrator':'Other');
 const roster=Object.entries(chars).filter(([,c])=>!c.archived);
 for(const [id,ch] of roster){
  counts.characters++;
  if(check(typeof ch.accessCode==='string'&&valid(ch.accessCode,ch),'credential:'+id))counts.credentials++;
  const actor={role:'character',id};
  const list=await call(handleDossier,actor,'/api/dossier/cases');
  await call(handleRegistry,actor,'/api/registry/documents');
  if(!list)continue;
  const expected=Object.values(cases).filter(c=>['Active','Closed'].includes(c.status)&&Object.hasOwn(readJSON(path.join(caseFolder(c.id),'participants.json')),id)).map(c=>c.id).sort();
  check(JSON.stringify(list.cases.map(c=>c.id).sort())===JSON.stringify(expected),'case-visibility:'+id);
  if(!list.cases.length)counts.noOpenCase++;
  for(const trial of list.cases){
   const cid=trial.id,base='/api/dossier/'+cid,folder=caseFolder(cid),members=readJSON(path.join(folder,'participants.json')),a=readJSON(path.join(folder,'assignments.json'));
   counts.activeDashboards++;
   const brief=await call(handleDossier,actor,base+'/briefing');if(!brief)continue;
   const b=brief.briefing,role=roleOf(b,ch);
   if(role==='Juror'){counts.jurors++;const j=await call(handleDossier,actor,base+'/juror-record');check(!!j?.verdictOptions?.length&&Array.isArray(j?.questions),'jury-form:'+id);continue;}
   if(['Typographer','Court illustrator'].includes(role)){counts.uploadRoles++;await call(handleRegistry,actor,'/api/registry/work?caseId='+cid);continue;}
   const scripts=await call(handleDossier,actor,base+'/templates');
   for(const section of ['notes','content','activities','assignments'])await call(handleDossier,actor,base+'/'+section);
   if(cases[cid]?.libraryTopic)await call(handleDossier,actor,base+'/shared');
   const d=await call(handleRegistry,actor,'/api/registry/documents?caseId='+cid);
   if(d){
    const evidence=d.documents.filter(x=>x.category==='Evidence');
    for(const doc of Object.values(registry.documents||{}).filter(x=>x.caseId===cid&&x.category==='Evidence')){
     const privateAssigned=assigned(doc,id,members,a),shouldSee=!!doc.presentedAt||doc.released===true&&doc.everyone===true||privateAssigned;
     const found=evidence.find(x=>x.id===doc.id);counts.privateEvidenceChecks++;
     check(!!found===shouldSee,'evidence-visibility:'+id+':'+doc.id);
     if(found)check(found.canPresent===(role==='Lawyer'&&trial.status==='Active'&&privateAssigned&&!doc.presentedAt&&!doc.everyone),'present-permission:'+id+':'+doc.id);
    }
   }
   if(cid==='PDC-2026-004'){
    if(role==='Lawyer'||role==='Judge'){
     counts[role==='Lawyer'?'lawyers':'judges']++;
     const guide=await call(handleDossier,actor,base+'/legal-precedent');
     check(!!guide?.content&&!!b.legalGuide&&!!b.responsibilities&&scripts?.records?.length>0,'legal-preparation:'+id);
    }
    if(['PAR-001','TCH-001','TCH-002','TCH-003','PRI-001','PRI-002'].includes(id)){
     counts.scheduledWitnesses++;check(!!b.pretrialStatement&&!!b.responsibilities&&scripts?.records?.length>0,'witness-preparation:'+id);
    }
   }
  }
 }
 for(const trial of Object.values(cases).filter(c=>['Active','Closed'].includes(c.status))){
  const members=readJSON(path.join(caseFolder(trial.id),'participants.json'));
  for(const id of Object.keys(members).filter(id=>chars[id]&&!chars[id].archived)){
   const result=await call(handleDossier,{role:'judge',id:'chief-audit'},'/api/dossier/'+trial.id+'/character-work?characterId='+id);
   if(result?.characterId===id)counts.chiefCharacterFiles++;else failures.push('chief-file:'+id);
  }
 }
 for(const d of Object.values(registry.documents||{}).filter(d=>d.caseId==='PDC-2026-004'&&d.category==='Evidence')){
  try{const pdf=await PDFDocument.load(fs.readFileSync(path.join(root,'registry','documents',d.id+'.pdf')));if(check(pdf.getPageCount()===d.pages.length,'pdf-page-count:'+d.id))counts.pdfs++;}catch{failures.push('pdf-open:'+d.id);}
 }
 return {counts,failures};
}
module.exports={run};
