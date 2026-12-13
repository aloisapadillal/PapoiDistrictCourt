'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {readCases,saveCases,caseFolder,readJSON,writeJSON}=require('./cases');
const root=path.join(__dirname,'private'),registryFile=path.join(root,'registry','registry.json'),gcFile=path.join(root,'submission-gc.json');
function expiry(c){const t=Date.parse(c?.workRetentionStartedAt||'');if(!['Closed','Archived'].includes(c?.status)||!Number.isFinite(t))return null;const date=new Date(t),day=date.getUTCDate();date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+3);const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();date.setUTCDate(Math.min(day,last));return date.toISOString();}
function sweep(now=Date.now()){
 const cases=readCases();let changed=false;const expired=[];
 for(const c of Object.values(cases)){
  if(!['Closed','Archived'].includes(c.status))continue;
  if(!c.workRetentionStartedAt||!Number.isFinite(Date.parse(c.workRetentionStartedAt))){c.workRetentionStartedAt=new Date(now).toISOString();changed=true;}
  if(!c.studentWorkPurgedAt&&Date.parse(expiry(c))<=now)expired.push(c);
 }
 if(expired.length){
  const registry=readJSON(registryFile,{masters:{},documents:{}}),work=registry.work||{},pending=readJSON(gcFile,{});
  for(const c of expired){
   for(const [name,isSubmitted] of [['juror-records',v=>!!v.submittedAt],['submissions',v=>v.status==='submitted'||!!v.submittedAt]]){const f=path.join(caseFolder(c.id),name+'.json');if(fs.existsSync(f)){const records=readJSON(f);for(const [key,value] of Object.entries(records))if(isSubmitted(value))delete records[key];writeJSON(f,records);}}
   for(const [id,w] of Object.entries(work))if(w.caseId===c.id&&/^[0-9a-f-]{36}$/.test(id)){
    // Never remove a file also registered as a court document or master.
    if(!Object.hasOwn(registry.documents||{},id)&&!Object.hasOwn(registry.masters||{},id)){const pdf=path.join(root,'registry','documents',id+'.pdf');if(fs.existsSync(pdf)){const hash=crypto.createHash('sha256').update(fs.readFileSync(pdf)).digest('hex');pending[hash]=true;fs.rmSync(pdf,{force:true});}}
    delete work[id];
   }
   c.studentWorkPurgedAt=new Date(now).toISOString();changed=true;
  }
  registry.work=work;writeJSON(registryFile,registry);writeJSON(gcFile,pending);
 }
 if(changed)saveCases(cases);
 return expired.map(c=>c.id);
}
module.exports={sweep,expiry};
