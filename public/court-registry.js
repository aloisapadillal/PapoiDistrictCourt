
(() => {
    'use strict';

    const byId = id => document.getElementById(id);

    function element(tag, text, className) {
        const node = document.createElement(tag);
        if (text) node.textContent = text;
        if (className) node.className = className;
        return node;
    }

    function button(text, action) {
        const node = element('button', text);
        node.type = 'button';
        node.addEventListener('click', async () => {
            if(node.disabled)return;
            node.disabled=true;node.setAttribute('aria-busy','true');
            try {
                await action();
            } catch (error) {
                alert(error.message);
            } finally {node.disabled=false;node.removeAttribute('aria-busy');}
        });
        return node;
    }

    async function request(url, method = 'GET', data) {
        const options = {
            method,
            credentials: 'same-origin',
            cache: 'no-store'
        };

        if (method !== 'GET') {
            options.headers = {
                'Content-Type': 'application/json'
            };
            options.body = JSON.stringify(data || {});
        }

        const response = await fetch(url, options);
        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || 'Request failed');
        }

        return result;
    }

    function ask(message,action='Confirm',required=''){
        return new Promise(resolve=>{const dialog=element('dialog','','court-dialog');const input=element('input');const confirmButton=button(action,()=>{if(required&&input.value!==required)return;dialog.close('yes');});dialog.append(element('p',message));if(required){dialog.append(element('label','Type '+required+' to confirm'),input);confirmButton.disabled=true;input.addEventListener('input',()=>{confirmButton.disabled=input.value!==required;});}dialog.append(confirmButton,button('Cancel',()=>dialog.close('no')));dialog.addEventListener('close',()=>{const yes=dialog.returnValue==='yes';dialog.remove();resolve(yes);},{once:true});document.body.append(dialog);dialog.showModal();});
    }
    const admin = byId('admin');
    const createPanel = byId('createForm').closest('.detail');
    const characterPanel = byId('adminForm').closest('.detail');
    const notebookPanel = byId('adminNotes').closest('.detail');
    const oldDocuments = byId('documentForm').closest('.detail');

    const navigation = element('nav', '', 'registry-nav classroom-nav');navigation.setAttribute('aria-label','Chief Justice workspace');
    const workspace = element('div', '', 'registry-workspace');

    admin.insertBefore(navigation, createPanel);
    admin.insertBefore(workspace, createPanel);
    const officeHeading=admin.querySelector('.chief-office-heading');
    const compactHeader=element('div','','chief-compact-heading');
    const homeButton=button('← Dashboard',()=>navigate('Home'));
    homeButton.className='chief-home-button';
    const currentSection=element('span','','chief-current-section');
    compactHeader.append(homeButton,currentSection);compactHeader.hidden=true;
    admin.insertBefore(compactHeader,navigation);
    const homePage=element('section','','chief-home-page');
    homePage.hidden=true;workspace.append(homePage);
    const pageLabels={'Cases':'Cases','Characters':'Characters','Briefings':'Script Library','Court Files':'Document Library','Court Settings':'Court Settings'};
    const pages = {};
const questionBank={"General":["What happened in this trial?","Which fact is most important?","What evidence supports that fact?","What remains uncertain?","How did the parties disagree?","What rights were involved?","What responsibilities were involved?","How could harm have been prevented?","Was the outcome fair and why?","What lesson applies outside court?"],"Judges":["What issue must the court decide?","Which rules apply?","Which facts are established?","Which evidence is reliable?","What objections matter?","How did you remain impartial?","What competing rights exist?","What reasoning supports your decision?","What remedy is proportionate?","How would you explain the ruling?"],"Prosecution attorneys":["What claim must you prove?","What is your strongest evidence?","Which witness supports your claim?","What question would clarify intent?","How do you establish harm?","What weakness exists in your argument?","How would you respond to the defense?","What evidence contradicts your position?","What outcome do you request?","How did you uphold fairness?"],"Defense attorneys":["What is your client's position?","Which claim can you challenge?","What evidence supports your defense?","What alternative explanation exists?","What witness question would help?","What evidence weakens your position?","How do you distinguish intent and impact?","How would you respond to prosecution?","What outcome is justified?","How did you balance loyalty and truth?"],"Jurors":["What is the central dispute?","Which testimony was credible?","Which evidence was persuasive?","What facts are disputed?","What assumptions should you avoid?","How did you weigh competing accounts?","What standard applies to the decision?","What uncertainty remains?","What verdict does the evidence support?","How did deliberation affect your view?"],"Police officers":["What was reported?","What facts require investigation?","What evidence should be preserved?","How would you document its origin?","Which witness should be interviewed?","How would you avoid leading questions?","What information remains unverified?","How would you protect privacy?","What findings can you report objectively?","What would improve the investigation?"],"Reporters":["What is the newsworthy issue?","Which facts are confirmed?","Which claims need verification?","Whose perspective is missing?","What question would you ask a witness?","How would you protect minors' privacy?","What headline avoids bias?","How would you distinguish fact from opinion?","What harm could careless reporting cause?","How would you correct an error?"],"Defendants":["What allegation concerns you?","What is your account?","Which evidence supports your account?","What responsibility might you bear?","What impact did your actions have?","What could you have done differently?","Which claims do you dispute?","What rights should be protected?","What remedy would be fair?","What have you learned?"],"Plaintiffs":["What harm are you alleging?","What evidence supports your claim?","Who had a duty to act?","What actions could have prevented harm?","What facts remain disputed?","How did the harm affect daily life?","What response did you receive?","What remedy are you seeking?","Why is that remedy proportionate?","What change would prevent recurrence?"],"Witnesses":["What did you personally observe?","When did you learn about the event?","What did others tell you?","Which details are uncertain?","What evidence supports your memory?","What relationship might affect your view?","How would you answer a challenging question?","What information should you not speculate about?","How can you testify accurately?","What would you clarify for the court?"],"Students":["What choices did students face?","How did peer pressure affect decisions?","What boundaries were crossed?","What could a bystander do?","How can online sharing cause harm?","What rights should students respect?","When should an adult be told?","How can students repair harm?","What school support would help?","What would you do differently?"],"Teachers":["What did you observe?","What warning signs were present?","What duty did you have?","What intervention was available?","How would you document concerns?","Who should receive a report?","How would you protect confidentiality?","What support could help students?","What could improve the response?","How would you prevent recurrence?"],"School administration":["What policy applies?","What notice did the school receive?","What duty did the school have?","What response was taken?","Was the response timely?","What records support the response?","What barriers affected intervention?","How should privacy be protected?","What remedy should the school consider?","What policy improvement is needed?"],"Parents":["What concerns arose?","What information did you receive?","What support did your child need?","What communication occurred with school?","What evidence supports your concerns?","What response did you expect?","How can families support accountability?","What privacy concerns matter?","What remedy would help?","How could families and school cooperate?"]};

    function addPage(name) {
        const page = element('section', '', 'registry-page');
        page.hidden = true;
        workspace.append(page);
        pages[name] = page;
        return page;
    }

    const casePage = addPage('Cases');
    const characters = addPage('Characters');
    const templatePage=addPage('Briefings');
    const evidence = addPage('Court Files');
    const credentials = element('div');
    const courtSettings=addPage('Court Settings');

async function renderTemplateLibrary(initialFamily=null,initialVersion=null){
 const base='/api/dossier/briefing-templates', {records}=await request(base);
 const groups=new Map();
 for(const t of records){const key=t.familyId||t.id;if(!groups.has(key))groups.set(key,{id:key,title:t.familyTitle||t.title,versions:[]});groups.get(key).versions.push(t);}
 let dirty=false;
 const canLeave=()=>!dirty||confirm('Discard unsaved template changes?');
 const reset=()=>{dirty=false;templatePage.replaceChildren(element('h2','Script Library'));};
 function showList(){
  if(!canLeave())return;reset();
  templatePage.append(element('p','Choose a template to view its available versions.','muted'),button('+ Create template',()=>showEditor(null,null)));
  const list=element('div','','template-family-list');
  for(const g of groups.values()){
   const card=element('section','','detail template-library-card template-family-card');
   const info=element('div');info.append(element('h3',g.title),element('small',g.versions.length+' version'+(g.versions.length===1?'':'s'),'muted'));
   card.append(info,button('View',()=>showVersion(g,g.versions[0].id)));list.append(card);
  }
  if(!groups.size)list.append(element('p','No templates yet. Create one above.','muted'));
  templatePage.append(list);
 }
 function showVersion(g,id){
  if(!canLeave())return;reset();
  const t=g.versions.find(v=>v.id===id)||g.versions[0];if(!t){showList();return;}
  templatePage.append(button('← All templates',showList),element('h3',g.title));
  const select=element('select');select.id='template-version-select';
  for(const v of g.versions){const o=element('option',v.versionName||'Original');o.value=v.id;select.append(o);}select.value=t.id;
  const label=element('label','Version');label.htmlFor=select.id;select.onchange=()=>showVersion(g,select.value);
  const header=element('div','','template-version-header');header.append(label,select,element('p',g.versions.length+' version'+(g.versions.length===1?'':'s')+' of this template','muted'));
  const paper=element('section','','detail template-reading-view');paper.append(element('h3',t.title),element('div',t.content||'No template text.','preserve template-preview-text'));
  const actions=element('div','','template-library-actions');
  actions.append(button('Edit',()=>showEditor(g,t)),button('+ New version',()=>showEditor(g,t,true)),button('Delete version',async()=>{if(!await ask('Delete only this version? Other versions and existing trial copies remain.'))return;await request(base+'/'+encodeURIComponent(t.id),'DELETE',{confirm:t.id});await renderTemplateLibrary(g.id);}));
  templatePage.append(header,paper,actions);
 }
 function showEditor(g,t,copy=false){
  if(!canLeave())return;reset();
  const box=element('section','','detail template-inline-editor'),title=element('input'),version=element('input'),content=element('textarea'),status=element('p','','muted');
  const editing=!!t&&!copy;
  title.value=t?.title||'';title.maxLength=150;title.id='template-editor-title';
  version.value=copy?'':t?.versionName||'Original';version.placeholder='e.g. Civil trial, Criminal trial, Short version';version.maxLength=80;version.id='template-editor-version';
  content.value=t?.content||'';content.rows=18;content.id='template-editor-content';content.maxLength=20000;
  for(const [label,field] of [['Template title',title],['Version name',version],['Template text',content]]){const l=element('label',label);l.htmlFor=field.id;box.append(l,field);field.addEventListener('input',()=>dirty=true);}
  status.setAttribute('role','status');
  const back=()=>g?showVersion(g,t.id):showList();
  const actions=element('div','','template-library-actions');
  actions.append(button(editing?'Save changes':'Save new '+(copy?'version':'template'),async()=>{
   if(!title.value.trim()||!content.value.trim()||!version.value.trim())throw Error('Enter a title, version name and template text.');
   status.textContent='Saving…';
   try{const result=await request(base+(editing?'/'+encodeURIComponent(t.id):''),editing?'PUT':'POST',{title:title.value.trim(),content:content.value,versionName:version.value.trim(),...(copy?{sourceId:t.id}:{})});dirty=false;await renderTemplateLibrary(result.record.familyId,result.record.id);}catch(e){status.textContent=e.message;throw e;}
  }),button('Cancel',back));
  templatePage.append(button('← Back',back),element('h3',editing?'Edit version':copy?'Create new version':'Create template'),box,actions,status);title.focus({preventScroll:true});box.scrollIntoView({block:'start'});
 }
 if(initialFamily&&groups.has(initialFamily))showVersion(groups.get(initialFamily),initialVersion);else showList();
}
async function renderTrialTemplates(target,id){
 const base='/api/dossier/'+id+'/templates';
 const [lib,assigned,participants,roster,brief]=await Promise.all([request('/api/dossier/briefing-templates'),request(base),request('/api/cases/'+id+'/participants'),request('/api/admin/characters'),request('/api/cases/'+id+'/briefings')]);
 const area=element('section','','detail');target.append(area);const select=element('select');for(const t of lib.records){const o=element('option',(t.familyTitle||t.title)+' · '+(t.versionName||'Original'));o.value=t.id;select.append(o);}area.append(element('label','Template'),select);
 const checks=[];for(const c of roster.characters.filter(c=>Object.hasOwn(participants.records,c.characterId))){const label=element('label'),check=element('input');check.type='checkbox';check.value=c.characterId;label.append(check,document.createTextNode(c.name+' · '+window.papoiDesignation(brief.records[c.characterId]||{},c.role)));checks.push({check,c});area.append(label);}
 area.append(button('Select lawyers',()=>checks.forEach(({check,c})=>check.checked=window.papoiDesignation(brief.records[c.characterId]||{},c.role)==='Lawyer')),button('Select all',()=>checks.forEach(({check})=>check.checked=true)));
 const release=element('input');release.type='checkbox';release.checked=true;const label=element('label');label.append(release,document.createTextNode('Release immediately'));area.append(label,button('Assign template',async()=>{await request(base,'POST',{templateId:select.value,characterIds:checks.filter(x=>x.check.checked).map(x=>x.check.value),released:release.checked});area.remove();list.remove();await renderTrialTemplates(target,id);}));
 const list=element('section');target.append(list);for(const a of assigned.records){const card=element('section','','detail');card.append(element('h3',a.title),element('p',a.characterIds.map(x=>roster.characters.find(c=>c.characterId===x)?.name||x).join(', ')),button(a.released?'Lock':'Release',async()=>{await request(base+'/'+a.id,'PUT',{released:!a.released});area.remove();list.remove();await renderTrialTemplates(target,id);}),button('Remove assignment',async()=>{if(await ask('Remove assignment? Saved drafts remain in storage.')){await request(base+'/'+a.id,'DELETE',{confirm:a.id});area.remove();list.remove();await renderTrialTemplates(target,id);}}));for(const d of assigned.drafts.filter(d=>d.assignmentId===a.id)){const detail=element('details');detail.append(element('summary',d.characterName+' · '+d.authors.join(', ')),element('pre',d.content));card.append(detail);}list.append(card);}
}
async function openCase(caseId, initialSection = 'Overview') {
    const result = await request('/api/cases/' + caseId);
    const record = result.case;

    casePage.replaceChildren();

    casePage.append(
        button('← All Cases', async () => {
            await renderCases();
        }),
        element('h2', record.title),
        element('p', record.id+' · '+(record.classroom||'Class not set')+' · '+record.status,'muted')
    );

    const liveActions=element('div','','trial-live-actions');
    const statusText=element('span',record.status==='Active'?'Open to assigned students':record.status==='Closed'?'Trial closed · records available':record.status==='Archived'?'Archived · hidden from students':'Draft · hidden from students','muted');liveActions.append(statusText);
    if(record.status==='Draft')liveActions.append(button('Open trial to students',async()=>{if(!await ask('Open this trial to its assigned students? Released briefings and assigned records will become accessible.','Open trial'))return;await request('/api/cases/'+caseId,'PUT',{status:'Active'});await openCase(caseId,'Overview');}));
    if(record.status==='Active')liveActions.append(button('Trial status & closing',()=>showSection('Settings')));
    casePage.append(liveActions);
    const caseNavigation = element('nav', '', 'registry-nav case-navigation');caseNavigation.setAttribute('aria-label','Trial sections');
    const caseWorkspace = element('div', '', 'registry-page');

    const sections = [
        'Overview',
        'Briefings', 'Evidence', 'Court Records', 'Activities',
        'Notebooks', 'Shared Information', 'Final Resolution', 'Settings'
    ];

    async function showSection(name) {
        rememberChiefView({page:'Cases',caseId,section:name});
        caseWorkspace.replaceChildren();

        for (const item of caseNavigation.querySelectorAll('button[data-section]')) {const selected=item.dataset.section===name;item.classList.toggle('active',selected);item.setAttribute('aria-current',selected?'page':'false');}
        extraSections.open=extraSections.contains(caseNavigation.querySelector('button.active'));
        extraSections.querySelector('summary').classList.toggle('active',extraSections.open);

        caseWorkspace.append(element('h3', name));if(['Characters','Teams','Templates'].includes(name))caseWorkspace.append(button('Back to Briefings',()=>showSection('Briefings')));

        if (name === 'Overview') {
            caseWorkspace.append(
                element(
                    'p',
                    record.description || 'No description'
                )
            );
            const shortcuts=element('div','','trial-shortcuts');
            for(const [label,desc,section] of [['Upload & assign evidence','Add PDF exhibits and choose who can see them.','Evidence'],['Prepare briefings','Edit roles, teams, instructions and templates.','Briefings'],['Manage participants','Choose the characters in this trial.','Characters'],['Assign classwork','Prepare activities and review submissions.','Activities'],['View court records','Access case documents and written records.','Court Records'],['Trial settings','Open, close or edit this trial.','Settings']]){const card=button('',()=>showSection(section));card.className='trial-shortcut';card.append(element('strong',label),element('span',desc));shortcuts.append(card);}caseWorkspace.append(shortcuts);
        
} else if (['Characters','Teams','Briefings'].includes(name)) {
    if(name==='Briefings'){if(caseId==='PDC-2026-004'){const g=await request('/api/dossier/'+caseId+'/legal-precedent');const card=element('details','','detail');card.append(element('summary',g.title+' · Lawyers and judges only'),element('div',g.content,'preserve'));caseWorkspace.append(card);}const tools=element('div');tools.append(button('Manage participants',()=>showSection('Characters')),button('Manage teams',()=>showSection('Teams')),button('Templates',()=>showSection('Templates')));caseWorkspace.append(tools);}await caseRecords(record,name,caseWorkspace);
 } else if(name==='Templates'){await renderTrialTemplates(caseWorkspace,caseId); 
} else if (name === 'Court Records' || name === 'Evidence') {
    const pdfPanel=element('div');caseWorkspace.append(pdfPanel);await renderEvidence(pdfPanel,record.id,name);
    const written=element('details','','detail');written.append(element('summary',name==='Evidence'?'Written evidence (optional)':'Written court records (optional)'));caseWorkspace.append(written);await window.renderInteractiveAdmin(written,record.id,name);
} else if (name === 'Notebooks' || name === 'Credentials') {
    const {records:members}=await request('/api/cases/'+record.id+'/participants');
    const {characters}=await request('/api/admin/characters');const roster=characters.filter(c=>members[c.characterId]);
    if(name==='Credentials'){
        const all=await request('/api/admin/characters');
        const rows=[];
        for(const c of all.characters) rows.push(await request('/api/admin/characters/'+encodeURIComponent(c.characterId)));
        caseWorkspace.append(element('p','All registered characters and permanent credentials. Case assignment is not required.','muted'));
        const search=element('input');search.placeholder='Search credentials';
        const wrap=element('div','','registry-table-wrap'),table=element('table','','registry-table'),head=element('thead'),hr=element('tr'),body=element('tbody');
        for(const h of ['Name','Role','Character ID','Age','DOB','Address','Access Code','Action'])hr.append(element('th',h));head.append(hr);table.append(head,body);wrap.append(table);
        function displayCredentials(){body.replaceChildren();for(const c of rows){const values=[c.name,c.role,c.characterId,c.age,c.dob,c.address,c.accessCode];if(!values.join(' ').toLowerCase().includes(search.value.toLowerCase()))continue;const tr=element('tr');for(const v of values)tr.append(element('td',String(v??'—')||'—'));const action=element('td');if(c.accessCode)action.append(button('Copy',()=>navigator.clipboard.writeText(c.accessCode)));tr.append(action);body.append(tr);}}
        search.addEventListener('input',displayCredentials);caseWorkspace.append(search,wrap);displayCredentials();
        caseWorkspace.append(button('Export CSV',()=>{const quote=v=>{let t=String(v??'');if(/^[=+\-@\t\r]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"';};const csv=[['Name','Role','ID','Age','DOB','Address','Access Code'],...rows.map(c=>[c.name,c.role,c.characterId,c.age,c.dob,c.address,c.accessCode])].map(r=>r.map(quote).join(',')).join('\n');const link=element('a');link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));link.download=record.id+'-credentials.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);}));
    }else{const select=element('select'),notes=element('div');for(const c of roster){const o=element('option',c.name);o.value=c.characterId;select.append(o);}async function display(){notes.replaceChildren();if(!select.value)return;const {records}=await request('/api/cases/'+record.id+'/notes');for(const n of records[select.value]||[]){const card=element('div','','note');card.append(element('strong',(n.studentAuthors||[]).join(', ')||'Student authors not recorded'),element('small',new Date(n.createdAt).toLocaleString()),element('p',n.content),button('Delete note',async()=>{if(await ask('Delete this note?')){await request('/api/dossier/'+record.id+'/notes/'+n.id+'?characterId='+encodeURIComponent(select.value),'DELETE',{confirm:n.id});await display();}}));notes.append(card);}notes.append(button('Clear notebook',async()=>{if(await ask('Delete all notes for this character in this case?')){await request('/api/dossier/'+record.id+'/notes/all?characterId='+encodeURIComponent(select.value),'DELETE',{confirm:'all'});await display();}}));}select.addEventListener('change',()=>display().catch(e=>alert(e.message)));caseWorkspace.append(select,notes);await display();}
 } else if(name==='Shared Information'){
 if(!record.libraryTopic){caseWorkspace.append(element('p','Assign a library topic in Settings first.'));return;}
 const base='/api/dossier/'+record.id+'/shared',data=await request(base),all=await request('/api/dossier/cases'),title=element('input'),summary=element('textarea'),grants=[];
 let editing=null;title.placeholder='Shared record title';summary.placeholder='Shared overview, evidence or instructions';summary.rows=8;caseWorkspace.append(title,summary);
 const {characters}=await request('/api/admin/characters');
 for(const item of all.cases){const {case:trial}=await request('/api/cases/'+item.id);if(trial.libraryTopic!==record.libraryTopic)continue;const {records:members}=await request('/api/cases/'+item.id+'/participants');const group=element('details');group.append(element('summary',trial.title));const checks=[];for(const p of characters.filter(x=>Object.hasOwn(members,x.characterId))){const label=element('label'),check=element('input');check.type='checkbox';label.append(check,document.createTextNode(p.name));group.append(label);checks.push([p.characterId,check]);}grants.push([item.id,checks]);caseWorkspace.append(group);}
 caseWorkspace.append(button('Save shared record',async()=>{await request(base+(editing?'/'+editing:''),editing?'PUT':'POST',{title:title.value,summary:summary.value,grants:grants.map(([caseId,checks])=>({caseId,characterIds:checks.filter(x=>x[1].checked).map(x=>x[0])})).filter(g=>g.characterIds.length)});await openCase(record.id,name);}));
 for(const r of data.records)caseWorkspace.append(element('h3',r.title),element('p',r.summary),button('Edit shared record',()=>{editing=r.id;title.value=r.title;summary.value=r.summary;for(const [id,checks] of grants)for(const [cid,check] of checks)check.checked=!!r.grants.find(g=>g.caseId===id)?.characterIds.includes(cid);title.focus();}),button('Revoke shared record',async()=>{if(await ask('Remove this shared record from all assigned trials?')){await request(base+'/'+r.id,'DELETE',{confirm:r.id});await openCase(record.id,name);}}));
 } else if(name==='Activities'||name==='Submissions'){
 const base='/api/dossier/'+record.id+'/activities',data=await request(base);
 if(name==='Submissions'){const uploads=await request('/api/registry/work?caseId='+encodeURIComponent(record.id));const uploadPanel=element('section','','detail');uploadPanel.append(element('h3','Courtroom staff uploads'));if(!uploads.records.length)uploadPanel.append(element('p','No uploaded work yet.','muted'));for(const w of uploads.records){const card=element('div','','registry-record');const a=element('a',w.title);a.href='/api/registry/work/'+encodeURIComponent(w.id)+'?caseId='+encodeURIComponent(record.id);a.target='_blank';a.rel='noopener';card.append(element('strong',w.characterName+' · '+w.role),a,element('small',new Date(w.createdAt).toLocaleString()));uploadPanel.append(card);}caseWorkspace.append(uploadPanel);const jury=await request('/api/dossier/'+record.id+'/juror-record');const juryPanel=element('section','','detail');juryPanel.append(element('h3','Jury verdicts'));if(!jury.records.length)juryPanel.append(element('p','No juror work saved yet.','muted'));for(const j of jury.records){const card=element('details');card.append(element('summary',j.characterName+' · '+(j.submittedAt?'Submitted':'Draft')+' · '+(j.verdict||'No verdict')),element('h4','Notes'),element('p',j.notes||'No notes','preserve'),element('h4','Verdict'),element('p',j.verdict||'Not selected'),element('h4','Reasoning'),element('p',j.reasoning||'No reasoning','preserve'));juryPanel.append(card);}caseWorkspace.append(juryPanel,element('h3','Classwork submissions'));for(const s of data.submissions){const card=element('details');card.append(element('summary',s.characterName+' · '+s.role+(s.teamId?' · Team '+s.teamId:'')+' · '+s.status+' · '+s.updatedAt),element('p',s.summary));const a=data.activities.find(x=>x.id===s.activityId);s.answers.forEach((v,i)=>card.append(element('h4',a?.questions[i]||'Question '+(i+1)),element('p',v)));caseWorkspace.append(card);}if(!data.submissions.length)caseWorkspace.append(element('p','No submissions yet.'));}
 else {const title=element('input'),questions=element('textarea'),length=element('select'),role=element('select');const mode=element('select');for(const v of ['individual','team']){const o=element('option',v);o.value=v;mode.append(o);}title.placeholder='Activity title';questions.placeholder='Ten questions, one per line';questions.rows=12;const custom=await request('/api/dossier/question-bank'),sets={...questionBank,...custom.records};const bank=element('select');for(const k of Object.keys(sets)){const o=element('option',k);o.value=k;bank.append(o);}const loadBank=button('Load ten starter questions',()=>{questions.value=sets[bank.value].join('\n');});const bankName=element('input');bankName.placeholder='Custom question set name';caseWorkspace.append(element('h3','Question Bank'),bank,loadBank,bankName,button('Save questions to bank',async()=>{await request('/api/dossier/question-bank','PUT',{category:bankName.value||bank.value,questions:questions.value.split('\n').map(x=>x.trim()).filter(Boolean)});await openCase(record.id,name);}));for(const v of ['1–2 sentences','3–4 sentences','5–7 sentences','8–10 sentences']){const o=element('option',v);o.value=v;length.append(o);}const {records:members}=await request('/api/cases/'+record.id+'/participants'),{characters}=await request('/api/admin/characters'),roster=characters.filter(c=>Object.hasOwn(members,c.characterId));for(const v of ['General',...new Set(roster.map(c=>c.role))]){const o=element('option',v);o.value=v==='General'?'':v;role.append(o);}const recipients=element('div');let checks=[];function show(){recipients.replaceChildren();checks=roster.filter(c=>!role.value||c.role===role.value).map(c=>{const l=element('label'),i=element('input');i.type='checkbox';i.checked=true;l.append(i,document.createTextNode(c.name));recipients.append(l);return [c.characterId,i];});}role.onchange=show;show();caseWorkspace.append(title,role,mode,length,questions,recipients,button('Create locked activity',async()=>{await request(base,'POST',{title:title.value,role:role.value,mode:mode.value,length:length.value,questions:questions.value.split('\n').map(x=>x.trim()).filter(Boolean),characterIds:checks.filter(x=>x[1].checked).map(x=>x[0])});await openCase(record.id,name);}));for(const a of data.activities){caseWorkspace.append(element('h3',a.title+' · '+(a.released?'Released':'Locked')),button(a.released?'Lock':'Release',async()=>{await request(base+'/'+a.id,'PUT',{released:!a.released});await openCase(record.id,name);}));}}
} else if (name === 'Final Resolution') {
 const base='/api/resolution/'+record.id,{resolution:r}=await request(base),fields={};
 for(const [key,label] of Object.entries({plaintiff:'Prosecution / Plaintiff',defendant:'Defendant(s)',start:'Commenced',end:'Concluded',findings:'Charges / Claims and determinations (one per line)',ruling:'Final ruling, reasoning and orders',issued:'Date of issuance'})){const input=element(['findings','ruling'].includes(key)?'textarea':'input');if(['start','end','issued'].includes(key))input.type='date';input.value=r?.[key]||'';input.disabled=!!r?.released;fields[key]=input;caseWorkspace.append(element('label',label),input);}
 if(r){const a=element('a','Open resolution PDF');a.href=base+'/pdf';a.target='_blank';a.rel='noopener';caseWorkspace.append(a);}
 if(!r?.released){async function save(release){if(release&&!await ask('Finalize trial and release this resolution to all participants?'))return;await request(base,'PUT',{...Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value])),release});await openCase(record.id,'Final Resolution');}caseWorkspace.append(button('Save draft PDF',()=>save(false)),button('Finalize Trial and Release',()=>save(true)));}else caseWorkspace.append(element('p','Released · Final resolution is locked.'));
} else if (name === 'Settings') {

const settingsPanel = element('div', '', 'registry-record');

const titleInput = element('input');
titleInput.value = record.title;

const classroomInput = element('input');
classroomInput.value = record.classroom || '';

const descriptionInput = element('textarea');
descriptionInput.value = record.description || '';
descriptionInput.rows = 5;

const topicInput=element('input');topicInput.value=record.libraryTopic||'';topicInput.placeholder='e.g. Cyber-Bullying Case';
const trialInput=element('input');trialInput.type='number';trialInput.min='1';trialInput.max='999';trialInput.value=record.trialNumber||'';
const dateInput=element('input');dateInput.type='date';dateInput.value=record.trialDate||'';
const statusInput = element('select');

for (const status of ['Draft', 'Active', 'Closed', 'Archived']) {
    const option = element('option', status);
    option.value = status;
    statusInput.append(option);
}

statusInput.value = record.status;

settingsPanel.append(
    element('h3', 'General Settings'),
    element('label', 'Case Title'),
    titleInput,
    element('label', 'Class'),
    classroomInput,
    element('label', 'Case Description'),
    descriptionInput,
    element('label','Library topic (Chief Justice grouping)'),topicInput,element('label','Trial number'),trialInput,element('label','Trial date'),dateInput,
    element('label', 'Case Status'),
    statusInput,
    button('Save Changes', async () => {
        if (!titleInput.value.trim()) {
            alert('A case title is required.');
            return;
        }

        await request(
            '/api/cases/' + record.id,
            'PUT',
            {
                title: titleInput.value.trim(),
                classroom: classroomInput.value.trim(),
                description: descriptionInput.value.trim(),
                libraryTopic:topicInput.value.trim(),trialNumber:Number(trialInput.value)||0,trialDate:dateInput.value,
                status: statusInput.value
            }
        );

        alert('Case settings saved successfully.');
        await openCase(record.id);
    })
);

caseWorkspace.append(settingsPanel, button('Duplicate Case', () => caseForm(record))); 

    const dangerZone = element('div', '', 'registry-record');

    dangerZone.style.borderColor = '#783b3b';

    const heading = element('h3', 'Danger Zone');
    heading.style.color = '#ef7777';

    const deleteButton = button(
        'Delete Case Permanently',
        async () => {
            if (!(await ask('Permanently delete '+record.title+'? This cannot be undone.','Delete case',record.id))) return;

            await request(
                '/api/cases/' + record.id,
                'DELETE',
                { confirm: record.id }
            );

            await renderCases();
        }
    );

    deleteButton.style.background = '#852e2e';
    deleteButton.style.color = '#ffffff';

    dangerZone.append(
        heading,
        element('h4', 'Delete Case Permanently'),
        element(
            'p',
            'Permanently remove this case and its associated case records. Global character identities and credentials will be preserved.'
        ),
        deleteButton
    );

    caseWorkspace.append(dangerZone);


        } else {
            caseWorkspace.append(
                element('p', 'This section is not yet configured.')
            );
        }
    }
    const extraSections=element('details','','nav-more');extraSections.append(element('summary','More trial tools'));const extraList=element('div','','nav-more-items');extraSections.append(extraList);
    for (const name of sections) {
        const item = button(name==='Activities'?'Classwork':name==='Overview'?'Home':name, () => showSection(name));
        item.dataset.section = name;
        (['Overview','Briefings','Evidence','Activities','Court Records'].includes(name)?caseNavigation:extraList).append(item);
    }
    caseNavigation.append(extraSections);

    casePage.append(caseNavigation, caseWorkspace);

    await showSection(initialSection);
}

function caseForm(source) {
    casePage.replaceChildren();
    const form = element('div', '', 'assignment-form');
    const title = element('input'); title.value = source ? source.title + ' — Copy' : '';
    const classroom = element('input'); classroom.placeholder = 'e.g. 8A, 8B, 8C';
    const description = element('textarea'); description.rows = 5; description.value = source ? source.description : '';
    casePage.append(element('h2', source ? 'Duplicate Case' : 'Create New Case'));
    form.append(element('label','Case Title'),title,element('label','Class'),classroom);
    if (!source) form.append(element('label','Description'),description);
    else form.append(element('p','Copies participants, teams, briefings, written records and extracted PDFs. Copies start locked. No notebooks or resolutions are copied.'));
    form.append(button(source ? 'Duplicate Case' : 'Create Case', async () => {
        if (!title.value.trim()) throw new Error('Case title is required');
        await request(source ? '/api/cases/'+source.id+'/duplicate' : '/api/cases','POST',{title:title.value.trim(),classroom:classroom.value.trim(),description:description.value});
        await renderCases();
    }),button('Cancel',()=>renderCases()));
    casePage.append(form);
}

async function caseRecords(record, name, panel) {
    const section = {Characters:'participants',Teams:'teams',Briefings:'briefings'}[name];
    const url = '/api/cases/'+record.id+'/'+section;
    const {records} = await request(url);
    const {characters} = await request('/api/admin/characters');
    const {records:participants} = await request('/api/cases/'+record.id+'/participants');
    const {records:teams} = await request('/api/cases/'+record.id+'/teams');
    const form = element('div','','assignment-form');
    const save = async () => { await request(url,'PUT',{records}); await openCase(record.id,name); };
    if (name === 'Characters') {
        const eligible=characters.filter(c=>!c.archived);
        const choices=[];
        const count=element('p','','muted');
        const updateCount=()=>{count.textContent=choices.filter(x=>x.check.checked).length+' of '+eligible.length+' characters selected';};
        const original={...records};
        const selectAll=button('Select All',()=>{for(const {c,check} of choices){check.checked=true;records[c.characterId] ||= original[c.characterId] || {characterId:c.characterId,teamId:null,joinedAt:new Date().toISOString()};}updateCount();});
        selectAll.disabled=!eligible.length;
        selectAll.style.cssText='width:auto;align-self:flex-start;padding:6px 12px;font-size:0.85rem;min-height:0';
        form.append(selectAll);
        for (const c of eligible) {
            const check=element('input');check.type='checkbox';check.checked=!!records[c.characterId];
            choices.push({c,check});
            const label=element('label','','registry-check');label.append(check,element('span',c.name+' · '+c.role));
            check.addEventListener('change',()=>{if(check.checked) records[c.characterId] ||= original[c.characterId] || {characterId:c.characterId,teamId:null,joinedAt:new Date().toISOString()};else delete records[c.characterId];updateCount();});
            form.append(label);
        }
        updateCount();
    } else if (name === 'Teams') {
        const input=element('input'); input.placeholder='Team name';
        form.append(input,button('Add Team',async()=>{if(!input.value.trim())return; const id=crypto.randomUUID(); records[id]={id,name:input.value.trim()}; await save();}));
        const teamView=element('div');form.append(teamView);
        const roster=characters.filter(c=>participants[c.characterId]&&!c.archived);
        async function persist(){await request('/api/cases/'+record.id+'/participants','PUT',{records:participants});}
        function listTeams(){teamView.replaceChildren();for(const team of Object.values(records)){const card=element('div','','registry-record');const count=roster.filter(c=>participants[c.characterId].teamId===team.id).length;card.append(element('h3',team.name),element('p',count+' member(s)'),button('Open Team',()=>showTeam(team)));teamView.append(card);}if(!Object.keys(records).length)teamView.append(element('p','No teams yet.'));}
        function showTeam(team){teamView.replaceChildren(button('Back to Teams',listTeams),element('h3',team.name));const members=roster.filter(c=>participants[c.characterId].teamId===team.id);for(const c of members){const card=element('div','','registry-record');card.append(element('p',c.name+' · '+c.role),button('Remove member',async()=>{if(!await ask('Remove '+c.name+' from this team?'))return;participants[c.characterId].teamId=null;try{await persist();}catch(e){participants[c.characterId].teamId=team.id;throw e;}showTeam(team);}));teamView.append(card);}if(!members.length)teamView.append(element('p','No members yet.'));const available=roster.filter(c=>!participants[c.characterId].teamId);const add=button('Add Member',()=>{add.hidden=true;const picker=element('div','','assignment-form');const chosen=[];for(const c of available){const check=element('input');check.type='checkbox';check.addEventListener('change',()=>{if(check.checked)chosen.push(c.characterId);else chosen.splice(chosen.indexOf(c.characterId),1);});const label=element('label','','registry-check');label.append(check,element('span',c.name+' · '+c.role));picker.append(label);}picker.append(button('Add selected members',async()=>{if(!chosen.length)return;for(const id of chosen)participants[id].teamId=team.id;try{await persist();}catch(e){for(const id of chosen)participants[id].teamId=null;throw e;}showTeam(team);}),button('Cancel',()=>showTeam(team)));teamView.append(picker);});add.disabled=!available.length;teamView.append(add);if(!available.length)teamView.append(element('p','No unassigned case characters available.'));}
        listTeams();
    } else {
        const members=characters.filter(c=>participants[c.characterId]&&!c.archived);
        const categories=['Lawyers','Judges','Jurors','Visitors','Witnesses'];
        function category(c){return ({Lawyer:0,Judge:1,Juror:2,Witness:4})[window.papoiDesignation(records[c.characterId]||{},c.role)]??3;}
                const view=element('div');form.append(view);let dirty=false;
        async function leave(next){if(dirty){if(!await ask('Save current briefing before leaving?','Save and continue'))return;await request(url,'PUT',{records});dirty=false;}next();}
        function folders(){view.replaceChildren(element('h3','Confidential Briefings'));const grid=element('div','','briefing-folders');categories.forEach((name,i)=>{const count=members.filter(c=>category(c)===i).length;const card=button('',()=>list(i));card.classList.add('folder-color-'+i%4);const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 120 100');for(const [d,cls,fill] of [['M7 84V18Q7 10 16 10H43L57 24H104Q113 24 113 33V84Z','folder-front',''],['M15 32H105V81H15Z','','#ECE6D9'],['M7 54Q7 48 15 48H58L72 36H104Q113 36 113 45V85Q113 93 104 93H16Q7 93 7 85Z','folder-front','']]){const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',d);path.setAttribute('stroke','#33312E');path.setAttribute('stroke-width','2');if(cls)path.setAttribute('class',cls);if(fill)path.setAttribute('fill',fill);svg.append(path);}card.append(svg,element('strong',name),element('small',count+' character(s)'));grid.append(card);});view.append(grid);}
        function list(i){view.replaceChildren(button('Back to folders',folders),element('h3',categories[i]));const people=members.filter(c=>category(c)===i);for(const team of Object.values(teams).filter(t=>people.some(c=>participants[c.characterId].teamId===t.id))){view.append(button('Team · '+team.name,()=>teamAssignments(team,i)));}for(const c of people){const card=element('div','','registry-record');card.append(element('p',c.name+' · '+c.role),button('Open Briefing',()=>edit(c,i)));view.append(card);}if(!people.length)view.append(element('p','No characters in this folder.'));}
        async function teamAssignments(team,i){view.replaceChildren(button('Back to folder',()=>list(i)),element('h3',team.name+' · Assignments'),element('p','Team assignments become available to all trial participants when the trial closes. Individual briefings stay private.'));const base='/api/dossier/'+record.id+'/assignments';const [{records:assignments},{documents}]=await Promise.all([request(base),request('/api/registry/documents?caseId='+record.id)]);const title=element('input'),summary=element('textarea'),date=element('input'),release=element('input');title.placeholder='Assignment title';summary.placeholder='Shared trial guide or instructions';date.type='datetime-local';release.type='checkbox';let editing=null;const people=members.filter(c=>participants[c.characterId].teamId===team.id);const checks=people.map(c=>{const check=element('input');check.type='checkbox';check.checked=true;const label=element('label');label.append(check,document.createTextNode(c.name));return [c.characterId,check,label];});const docs=documents.filter(d=>d.category!=='ID Badge').map(d=>{const check=element('input');check.type='checkbox';const label=element('label');label.append(check,document.createTextNode(d.title));return [d.id,check,label];});const immediate=element('label');immediate.append(release,document.createTextNode('Release immediately'));view.append(title,summary,element('h4','Initial recipients'),...checks.map(x=>x[2]),element('h4','Attach existing documents'),...docs.map(x=>x[2]),immediate,element('label','Optional scheduled release (local time)'),date,button('Save assignment',async()=>{await request(base+(editing?'/'+editing:''),editing?'PUT':'POST',{title:title.value,summary:summary.value,teamId:team.id,characterIds:checks.filter(x=>x[1].checked).map(x=>x[0]),documentIds:docs.filter(x=>x[1].checked).map(x=>x[0]),released:release.checked,releaseAt:date.value?new Date(date.value).toISOString():null});await teamAssignments(team,i);}));for(const a of assignments.filter(a=>a.teamId===team.id)){view.append(element('h4',a.title),element('p',a.released?'Released':a.releaseAt||'Locked'),button('Edit assignment',()=>{editing=a.id;title.value=a.title;summary.value=a.summary;release.checked=a.released;date.value='';if(a.releaseAt){const d=new Date(a.releaseAt);date.value=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}for(const [id,check] of checks)check.checked=a.characterIds.includes(id);for(const [id,check] of docs)check.checked=a.documentIds.includes(id);}),button('Delete assignment',async()=>{if(await ask('Delete this team assignment?')){await request(base+'/'+a.id,'DELETE',{confirm:a.id});await teamAssignments(team,i);}}));}}
        function edit(c,i){view.replaceChildren(button('Back to '+categories[i],()=>leave(()=>list(i))),element('h3',c.name));const item=records[c.characterId]||(records[c.characterId]={});const editor=element('div','','assignment-form'),message=element('p');const designation=element('select');for(const v of ['Witness','Lawyer','Judge','Juror','Police officer','Reporter','Visitor','Typographer','Court illustrator']){const o=element('option',v);o.value=v;designation.append(o);}designation.value=window.papoiDesignation(item,c.role);designation.onchange=async()=>{item.designation=designation.value;await request(url,'PUT',{records});dirty=false;edit(c,category(c));};editor.append(element('label','Trial designation'),designation);for(const [key,label] of (designation.value==='Juror'?[['preparationQuestions','Optional jury guide questions (one per line)']]:window.papoiBriefingFields(designation.value))){const input=element('textarea');input.rows=5;input.value=Array.isArray(item[key])?item[key].join('\n'):item[key]||'';input.addEventListener('input',()=>{item[key]=input.value;dirty=true;});editor.append(element('label',label),window.papoiToolbar(input),input);}editor.append(button('Save Briefing',async()=>{await request(url,'PUT',{records});dirty=false;message.textContent='Briefing saved.';}),message);view.append(editor);}
        folders();
    }
    if(name==='Characters')form.append(button('Save Changes',save));panel.append(form);
}

function rememberChiefView(view){try{sessionStorage.setItem('papoi.chief.view',JSON.stringify(view));}catch{}}
async function renderCases() {
    rememberChiefView({page:'Cases'});
    casePage.replaceChildren();

    casePage.append(
        element('h2', 'My cases'),
        element('p', 'Choose a trial to prepare your class or manage the courtroom.', 'muted')
    );

casePage.append(button('+ Create New Case', () => caseForm()));

    const search=element('input');search.placeholder='Search cases by name, number, class or status';casePage.append(search);
    const result = await request('/api/cases');
    const records = element('div', '', 'registry-cards trial-list');
    const filter=element('select');filter.setAttribute('aria-label','Filter trials by status');for(const [v,label] of [['current','Current & upcoming'],['Active','Open trials'],['Draft','Draft trials'],['Closed','Completed trials'],['Archived','Archived trials'],['all','All trials']]){const opt=element('option',label);opt.value=v;filter.append(opt);}casePage.append(element('label','Show trials'),filter);
    const summary = element('div', '', 'case-stats');
    for (const [count,label] of [[result.cases.length,'Total cases'],[(await request('/api/admin/characters')).characters.length,'Registered characters']]) {
        const cell=element('div');cell.append(element('strong',String(count)),element('small',label));summary.append(cell);
    }
    casePage.insertBefore(summary,search);

    if (result.cases.length === 0) {
        records.append(
            element('p', 'No court cases have been created.')
        );
    }

    const grouped=new Map();
    for (const record of [...result.cases].sort((a,b)=>(a.libraryTopic||'').localeCompare(b.libraryTopic||'')||(a.trialNumber||0)-(b.trialNumber||0))) {
        const topic=record.libraryTopic||'Ungrouped trials';
        if(!grouped.has(topic)){const group=element('section');group.append(element('h3',topic));records.append(group);grouped.set(topic,group);}
        const card = element('div', '', 'registry-record case-tile');card.dataset.status=record.status;

        card.append(
            element('div', record.id+' · '+record.status,'case-kicker'),
            element('h3', (record.trialNumber?'Trial '+String(record.trialNumber).padStart(2,'0')+' — ':'')+record.title),
            element('p',record.trialDate||'Trial date not set'),
            element(
                'p',
                'Class: ' + (record.classroom || 'Unassigned')
            ),
            (()=>{const desc=element('details','','trial-description');desc.append(element('summary','Case description'),element('p',record.description||'No description'));return desc;})()
        );

const stats=element('details','','trial-description');stats.append(element('summary','Trial counts'));let loaded=false;stats.addEventListener('toggle',async()=>{if(!stats.open||loaded)return;loaded=true;try{const counts=await Promise.all([request('/api/cases/'+record.id+'/participants'),request('/api/registry/documents?caseId='+record.id),request('/api/cases/'+record.id+'/notes')]);const line=element('p',Object.keys(counts[0].records).length+' characters · '+counts[1].documents.length+' documents · '+Object.values(counts[2].records).filter(a=>Array.isArray(a)&&a.length).length+' notebooks');stats.append(line);}catch(e){loaded=false;stats.append(element('p','Counts unavailable. Reopen to retry.'));}});card.append(stats);
card.append(
    button('Open Case', async () => {
        await openCase(record.id);
    }),button('Evidence',()=>openCase(record.id,'Evidence'))
);

        grouped.get(topic).append(card);
    }
    const empty=element('p','No trials match this filter. Choose another status or clear your search.','muted');
    function applyFilter(){const q=search.value.toLowerCase(),v=filter.value;let any=false;for(const [topic,group] of grouped){for(const card of group.querySelectorAll('.case-tile'))card.hidden=!(topic+' '+card.textContent).toLowerCase().includes(q)||!(v==='all'||(v==='current'?['Active','Draft'].includes(card.dataset.status):card.dataset.status===v));group.hidden=!Array.from(group.querySelectorAll('.case-tile')).some(card=>!card.hidden);if(!group.hidden)any=true;}empty.hidden=any;}
    search.addEventListener('input',applyFilter);filter.addEventListener('change',applyFilter);if(!result.cases.some(c=>['Draft','Active'].includes(c.status)))filter.value='all';casePage.append(records,empty);applyFilter();
}

    async function renderHome(){
        homePage.replaceChildren(element('h3','Your court workspace'));
        const grid=element('div','','chief-home-grid');
        for(const [name,desc,mark] of [['Cases','Manage your cases and individual trials.','01'],['Characters','Open character files, credentials and student work.','02'],['Briefings','Prepare reusable scripts and testimony templates.','03'],['Court Files','Manage master PDFs and document templates.','04'],['Court Settings','Customize court information and branding.','05']]){
            const tile=button('',()=>navigate(name));tile.className='chief-home-tile';
            tile.append(element('span',mark,'chief-tile-number'),element('strong',pageLabels[name]),element('span',desc,'chief-tile-description'),element('span','Open →','chief-tile-link'));grid.append(tile);
        }
        homePage.append(grid);
    }
    async function navigate(name) {
        const isHome=name==='Home';
        rememberChiefView({page:name});
        admin.classList.toggle('chief-home-view',isHome);
        admin.classList.toggle('chief-section-view',!isHome);
        officeHeading.hidden=!isHome;compactHeader.hidden=isHome;homePage.hidden=!isHome;
        currentSection.textContent=pageLabels[name]||'';
        navigation.hidden=isHome;
        for (const [key, page] of Object.entries(pages)) {
            page.hidden = key !== name;
        }

        for (const item of navigation.querySelectorAll('button[data-page]')) {const selected=item.dataset.page===name;item.classList.toggle('active',selected);item.setAttribute('aria-current',selected?'page':'false');}

        
        if(isHome){await renderHome();return;}
        if(name==='Court Settings'){const data=await request('/api/court-settings'),county=element('input'),school=element('input');county.value=data.county;school.value=data.school;const seal=element('input');seal.type='file';seal.accept='image/png';courtSettings.replaceChildren(element('h2','Court Settings'),element('label','County'),county,element('label','School'),school,element('label','Replacement court seal (PNG, optional)'),seal,button('Save settings',async()=>{let image;if(seal.files[0]){if(seal.files[0].size>2000000)throw Error('PNG must be under 2 MB');image=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(seal.files[0]);});}await request('/api/court-settings','PUT',{county:county.value,school:school.value,seal:image});location.reload();}));}
        if (name === 'Cases') await renderCases();
        if (name === 'Characters') { creation.hidden = true; profile.hidden = true; roster.hidden = false; await renderRoster(); }
        if (name === 'Credentials') await renderCredentials();
        if (name === 'Court Files') await renderEvidence();
        if(name==='Briefings')await renderTemplateLibrary();
    }

    for (const name of Object.keys(pages)) {
        const item = button(pageLabels[name]||name, () => navigate(name));
        item.dataset.page = name;
        navigation.append(item);
    }

    const creation = element('section');
    creation.hidden = true;
    creation.append(button('← Back to characters', async () => navigate('Characters')), createPanel);

    // Retain the old document form for compatibility,
    // but remove it from the visible dashboard.
    oldDocuments.hidden = true;

    const roster = element('div', '', 'registry-roster');
    const profile = element('section', '', 'registry-profile');
    profile.hidden = true;

    characters.append(roster, creation, profile);

    const profileHeading = element('h2');
    const profileSummary = element('p', '', 'muted');
    const profileTabs = element('nav', '', 'registry-nav');
    const profileContent = element('div');
    const profileId=element('section'),profileCases=element('section');

    profile.append(
        button('← All characters', () => {
            profile.hidden = true;
            roster.hidden = false;
            renderRoster();
        }),
        profileHeading,
        profileSummary,
        profileId,
        profileCases,
        profileTabs,
        profileContent
    );

    const editForm = byId('adminForm');
    const management = byId('archiveCharacter').closest('.management');

    const profileSections = {};

    for (const name of [
        'Profile',
        'Documents',
        'Notebook',
        'Credentials',
        'Management'
    ]) {
        const section = element('section', '', 'detail');
        section.hidden = true;
        profileContent.append(section);
        profileSections[name] = section;

        profileTabs.append(button(name, async () => {
            if(selectedCharacter)rememberChiefView({page:'Characters',characterId:selectedCharacter.characterId,section:name});
            for (const [key, panel] of Object.entries(profileSections)) {
                panel.hidden = key !== name;
            }

            if (name === 'Documents') {
                await renderCharacterDocuments(name);
            }
        }));
    }

    profileSections.Profile.append(characterPanel);
    profileSections.Notebook.append(notebookPanel);
    profileSections.Management.append(management);

    function moveField(id, target) {
        const field = byId(id);
        const label = document.querySelector(
            'label[for="' + id + '"]'
        );

        if (label) target.append(label);
        target.append(field);

        // Keep the field connected to the existing save form.
        field.setAttribute('form', 'adminForm');
    }

    const profileDetails=element('section','','detail');
    profileSections.Profile.append(profileDetails);
    profileDetails.append(element('h3','Private information'));
    moveField('editPrivate',profileDetails);
    profileDetails.append(element('h3','Role instructions'));
    moveField('editObjectives',profileDetails);
    profileDetails.append(button('Save changes',()=>editForm.requestSubmit()));

    const oldEvidenceField = byId('editEvidence');
    const oldEvidenceLabel = document.querySelector(
        'label[for="editEvidence"]'
    );

    oldEvidenceField.hidden = true;
    if (oldEvidenceLabel) oldEvidenceLabel.hidden = true;

    byId('revealCredentials').hidden = true;

    const personalCredentials = element('div');
    profileSections.Credentials.append(personalCredentials);

    let selectedCharacter = null;

    async function renderRoster() {
        roster.replaceChildren(element('h2','Character files'),element('p','Open a character to see their trial-specific evidence, briefing and student work.','muted'),button('＋ Create character',()=>{roster.hidden=true;profile.hidden=true;creation.hidden=false;}));
        const search=element('input');search.placeholder='Search name or role';search.setAttribute('aria-label','Find character');const groups=element('div');roster.append(search,groups);
        const {characters:people}=await request('/api/admin/characters');
        const featured=['STU-002','STU-001','STU-004','STU-003','STU-005'];
        const buckets=[['Main students in this proceeding',c=>featured.includes(c.characterId)],['Lawyers & judges',c=>/lawyer|attorney|judge/i.test(c.role)],['Teachers & school administration',c=>/teacher|principal|school secretary|counselor|school admin/i.test(c.role)],['Jurors & courtroom staff',c=>/juror|typograph|illustrat|bailiff|reporter/i.test(c.role)],['Other characters',c=>true]];
        function display(){groups.replaceChildren();let remaining=people.filter(c=>!c.archived);for(const [label,match] of buckets){const selected=remaining.filter(match);remaining=remaining.filter(c=>!match(c));const visible=selected.filter(c=>(c.name+' '+c.role+' '+c.characterId).toLowerCase().includes(search.value.toLowerCase()));if(!visible.length)continue;if(label===buckets[0][0])visible.sort((a,b)=>featured.indexOf(a.characterId)-featured.indexOf(b.characterId));else visible.sort((a,b)=>a.name.localeCompare(b.name));const group=element('details','','character-group');group.open=!!search.value||label===buckets[0][0]||label===buckets[1][0]||label===buckets[2][0];group.append(element('summary',label+' ('+visible.length+')'));for(const c of visible){const row=button('',()=>openCharacter(c.characterId));row.className='registry-record character-file-row';row.append(element('strong',c.name),element('span',c.role),element('small',c.characterId));group.append(row);}groups.append(group);}if(!groups.children.length)groups.append(element('p','No matching active characters.','muted'));}
        search.addEventListener('input',display);display();
        const adminTools=element('details','','character-group');adminTools.append(element('summary','Credentials & archived characters'),credentials);roster.append(adminTools);let loaded=false;adminTools.addEventListener('toggle',async()=>{if(adminTools.open&&!loaded){loaded=true;try{await renderCredentials();}catch(e){loaded=false;credentials.replaceChildren(element('p',e.message));}}});
    }

    async function openCharacter(id, initialSection='Profile') {
        const character = await request(
            '/api/admin/characters/' + encodeURIComponent(id)
        );

        selectedCharacter = character;
        if(!Object.hasOwn(profileSections,initialSection))initialSection='Profile';
        rememberChiefView({page:'Characters',characterId:id,section:initialSection});

        const select = byId('characterSelect');
        if (!Array.from(select.options).some(option => option.value === id)) {
            const option = element('option', character.name || id);
            option.value = id;
            select.append(option);
        }
        const documentSelect = byId('documentCharacter');
        if (!Array.from(documentSelect.options).some(option => option.value === id)) {
            const option = element('option', character.name || id);
            option.value = id;
            documentSelect.append(option);
        }
        select.value = id;
        await adminCharacter();

        profileHeading.textContent = character.name || id;

        profileSummary.textContent = [
            character.characterId,
            character.role,
            character.age ? 'Age ' + character.age : '',
            character.archived ? 'Archived' : 'Active'
        ].filter(Boolean).join(' · ');

        personalCredentials.replaceChildren(
            element('h3', 'Permanent credentials'),
            element('p', 'Character ID: ' + id),
            element(
                'p',
                'Access code: ' +
                (character.accessCode || 'Legacy code — not recoverable')
            )
        );

        if (character.accessCode) {
            personalCredentials.append(
                button('Copy credentials', () =>
                    navigator.clipboard.writeText(
                        id + '\n' + character.accessCode
                    )
                )
            );
        }

        roster.hidden = true;
        profile.hidden = false;
        profileId.replaceChildren();profileCases.replaceChildren(element('h3','Case history'),element('p','Loading assigned trials…'));
        const badge=element('div','','virtual-id'),heading=element('div','','id-heading'),seal=element('img');seal.src='/court-seal.png';seal.alt='Court seal';heading.append(seal,element('div','PAPOI DISTRICT COURT · OFFICIAL CHARACTER IDENTIFICATION'));badge.append(heading,element('div',character.role,'id-role'));const grid=element('div','','id-grid'),photo=element('div','♙','id-photo'),details=element('div');if(character.photo){const img=element('img');img.src=character.photo;img.alt='Character photograph';photo.replaceChildren(img);}for(const [label,value] of [['FULL NAME',character.name],['CHARACTER ID',id],['AGE',character.age],['DATE OF BIRTH',character.dob],['RESIDENTIAL ADDRESS',character.address]])details.append(element('small',label,'id-label'),element('div',String(value??'Not assigned')));grid.append(photo,details);badge.append(grid);const idDetails=element('details','','character-group');idDetails.append(element('summary','Permanent character ID'),badge);profileId.append(idDetails);
        const global=await request('/api/registry/documents');if(selectedCharacter.characterId!==id)return;for(const d of global.documents.filter(d=>d.category==='ID Badge'&&d.characterIds.includes(id))){const row=element('div');row.append(element('span',d.title+' · '),documentLink(d));idDetails.append(row);}
        const {cases}=await request('/api/cases');
        const history=(await Promise.all(cases.map(async trial=>{const {records}=await request('/api/cases/'+trial.id+'/participants');return Object.hasOwn(records,id)?{trial,member:records[id]}:null;}))).filter(Boolean).sort((a,b)=>Number(b.trial.status==='Active')-Number(a.trial.status==='Active')||(a.trial.trialNumber||0)-(b.trial.trialNumber||0));
        if(selectedCharacter.characterId!==id)return;
        profileCases.replaceChildren(element('h3','Trial file'));
        if(!history.length)profileCases.append(element('p','No assigned trials yet.','muted'));
        else{
          const picker=element('select'),panel=element('section','','detail character-trial-file');picker.setAttribute('aria-label','Select character trial');
          for(const h of history){const o=element('option',h.trial.title+' · '+h.trial.status);o.value=h.trial.id;picker.append(o);}
          profileCases.append(element('label','Choose trial'),picker,panel);
          let turn=0;
          async function showTrialFile(){
            const token=++turn,h=history.find(x=>x.trial.id===picker.value),base='/api/dossier/'+h.trial.id;
            panel.replaceChildren(element('p','Loading trial file…','muted'));
            try{
              const [brief,docs,teams,work,assignments]=await Promise.all([request('/api/cases/'+h.trial.id+'/briefings'),request('/api/registry/documents?caseId='+h.trial.id),request('/api/cases/'+h.trial.id+'/teams'),request(base+'/character-work?characterId='+encodeURIComponent(id)),request(base+'/assignments')]);
              if(token!==turn||selectedCharacter.characterId!==id)return;
              const b=brief.records[id]||{},assigned=docs.documents.filter(d=>d.everyone||d.characterIds.includes(id)||(d.teamIds||[]).includes(h.member.teamId)||assignments.records.some(a=>(a.characterIds||[]).includes(id)&&(a.documentIds||[]).includes(d.id)));
              panel.replaceChildren(element('h3',window.papoiDesignation(b,character.role)),element('p','Team: '+(teams.records[h.member.teamId]?.name||'Unassigned'),'muted'));
              panel.append(element('h3','Student work'),element('p',work.purgedAt?'Submitted work expired on '+new Date(work.purgedAt).toLocaleDateString()+'. Separate notes and drafts remain.':work.expiresAt?'Submitted work expires '+new Date(work.expiresAt).toLocaleDateString()+'. Download anything you want to keep.':'Submitted work is kept for three months after the trial closes.','muted'));
              const exportLines=[character.name,h.trial.title,'Student work'];
              function recordBlock(label,value){const d=element('details','','student-work-item');d.append(element('summary',label),element('p',value||'No content','preserve'));panel.append(d);exportLines.push('\n'+label,value||'No content');}
              for(const w of work.uploads){const row=element('div','','registry-record');const a=element('a',w.title),download=element('a','Download PDF');a.href=download.href='/api/registry/work/'+encodeURIComponent(w.id)+'?caseId='+encodeURIComponent(h.trial.id);a.target='_blank';a.rel='noopener';download.download=w.title.replace(/\.[^.]+$/,'')+'.pdf';row.append(element('strong',w.role+' · '+w.title),element('small',new Date(w.createdAt).toLocaleString()),a,download);panel.append(row);exportLines.push('Uploaded file: '+w.title);}
              if(work.juror)recordBlock('Jury '+(work.juror.submittedAt?'verdict · submitted':'draft'),['Notes: '+work.juror.notes,'Verdict: '+(work.juror.verdict||'Not selected'),'Reasoning: '+work.juror.reasoning].join('\n\n'));
              for(const v of work.submissions)recordBlock(v.title+' · '+v.status,[v.summary||'',...(v.answers||[]).map((ans,i)=>(v.questions[i]||'Question '+(i+1))+'\n'+ans)].join('\n\n'));
              for(const v of work.drafts)recordBlock(v.title+' · script draft',v.content);
              for(const n of work.notes)recordBlock('Notebook · '+new Date(n.createdAt).toLocaleDateString(),n.content);
              if(!work.uploads.length&&!work.juror&&!work.submissions.length&&!work.drafts.length&&!work.notes.length)panel.append(element('p','No student work yet.','muted'));
              if(exportLines.length>3)panel.append(button('Download written work',()=>{const url=URL.createObjectURL(new Blob([exportLines.join('\n')],{type:'text/plain;charset=utf-8'}));const a=element('a');a.href=url;a.download=h.trial.id+'-'+id+'-work.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}));
              const instructions=element('details','','student-work-item');instructions.append(element('summary','Case briefing'));for(const [key,label] of window.papoiBriefingFields(window.papoiDesignation(b,character.role))){if(b[key])instructions.append(element('h4',label),element('p',Array.isArray(b[key])?b[key].join('\n'):String(b[key]),'preserve'));}panel.append(instructions);
              const documents=element('details','','student-work-item');documents.append(element('summary','Assigned evidence & documents ('+assigned.length+')'));for(const d of assigned)documents.append(element('p',d.title+' · '+(d.released?'Available':'Locked')),documentLink(d));panel.append(documents,button('Open trial',async()=>{await navigate('Cases');await openCase(h.trial.id,'Briefings');}));
            }catch(e){if(token===turn)panel.replaceChildren(element('p','Unable to open trial file: '+e.message),button('Retry',showTrialFile));}
          }
          picker.addEventListener('change',showTrialFile);await showTrialFile();
        }
        for (const [name, section] of Object.entries(profileSections)) {
            section.hidden = name !== initialSection;
        }
        if(initialSection==='Documents')await renderCharacterDocuments(initialSection);
    }

    async function renderCharacterDocuments(name) {
        const section = profileSections[name];

        section.replaceChildren(element('h3', name));

        if (!selectedCharacter) return;

        const result = await request('/api/registry/documents');

        const documents = result.documents.filter(doc => {
            const assigned =
                doc.everyone ||
                doc.characterIds.includes(
                    selectedCharacter.characterId
                );

            return assigned && (
                name === 'ID Badge'
                    ? doc.category === 'ID Badge'
                    : doc.category !== 'ID Badge'
            );
        });

        if (!documents.length) {
            section.append(
                element('p', 'No documents assigned yet.', 'muted')
            );
        }

        for (const doc of documents) {
            const row = element('div', '', 'registry-record');

            row.append(
                element('strong', doc.title),
                element('span', doc.category),
                element('small', doc.released ? 'Released' : 'Locked'),
                documentLink(doc)
            );

            section.append(row);
        }

        section.append(
            button('Manage document assignments', () =>
                navigate('Court Files')
            )
        );
    }

    function documentLink(doc) {
        const link = element('a', 'Open PDF');
        link.href = '/api/registry/documents/' + doc.id;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        return link;
    }

    async function renderCredentials() {
        credentials.replaceChildren(
            element('h2', 'Character Credentials Registry')
        );

        const loading=element('p','Loading credentials…','muted');
        credentials.append(loading);
        let records;
        try {
            const result=await request('/api/admin/credentials');
            if(!Array.isArray(result.characters))throw new Error('Invalid registry response');
            records=result.characters;
        } catch(error) {
            loading.textContent='Unable to load credentials: '+error.message;
            credentials.append(button('Retry',()=>renderCredentials()));
            return;
        }
        loading.remove();
        credentials.append(element('p', records.length + ' registered characters', 'muted'));

        const headers = [
            'Name',
            'Role',
            'Character ID',
            'Age',
            'DOB',
            'Address',
            'Access Code',
            'Status'
        ];

        const rows = records.map(character => [
            character.name,
            character.role,
            character.characterId,
            character.age ?? '',
            character.dob || '',
            character.address || '',
            character.accessCode || '',
            character.archived ? 'Archived' : 'Active'
        ]);

        const search = element('input');
        search.placeholder = 'Search credentials';

        const tableWrap = element('div', '', 'registry-table-wrap');
        const table = element('table', '', 'registry-table');

        const head = element('thead');
        const headerRow = element('tr');

        for (const header of headers) {
            headerRow.append(element('th', header));
        }

        head.append(headerRow);
        table.append(head);

        const tbody = element('tbody');
        table.append(tbody);

        function display() {
            tbody.replaceChildren();

            for (const row of rows) {
                if (!row.join(' ').toLowerCase().includes(
                    search.value.toLowerCase()
                )) continue;

                const tr = element('tr');

                row.forEach((value, index) => {
                    if(index===0){const td=element('td');td.append(button(value,()=>openCharacter(row[2])));tr.append(td);return;}
                    tr.append(element(
                        'td',
                        value || (index === 6 ? 'Not recoverable' : '')
                    ));
                });

                tbody.append(tr);
            }
        }

        search.addEventListener('input', display);

        function csvCell(value) {
            let text = String(value || '');

            if (/^[=+\-@\t\r]/.test(text)) {
                text = "'" + text;
            }

            return '"' + text.replace(/"/g, '""') + '"';
        }

        credentials.append(
            search,
            button('Export credentials CSV', () => {
                const csv = [headers, ...rows]
                    .map(row => row.map(csvCell).join(','))
                    .join('\r\n');

                const url = URL.createObjectURL(
                    new Blob(['\uFEFF', csv], {
                        type: 'text/csv;charset=utf-8'
                    })
                );

                const link = element('a');
                link.href = url;
                link.download = 'papoi-character-credentials.csv';
                link.click();

                setTimeout(() => URL.revokeObjectURL(url), 1000);
            }),
            tableWrap
        );

        tableWrap.append(table);
        display();
    }

    async function renderEvidence(target = evidence, caseId = '', section = '', newMasterId = '') {
        target.replaceChildren(
            element('h2', caseId ? section : 'Court Files · Template Library'),
            element(
                'p',
                caseId ? 'Upload a master PDF (up to 50 MB), select exhibit pages, and assign them to individual characters or teams. Available evidence stays private to recipients until an assigned lawyer presents it or you release it to all participants.' : 'Upload reusable court templates or ID badges as master PDFs (up to 50 MB). Templates stay private until imported into a trial.',
                'muted'
            )
        );

        const upload = element('input');
        upload.type = 'file';
        upload.accept = 'application/pdf';

        const title = element('input');
        title.placeholder = 'Master case file title';

        const uploadPanel=element('section','','evidence-upload');const uploadStatus=element('p','','muted');uploadStatus.setAttribute('role','status');
        upload.addEventListener('change',()=>{const f=upload.files[0];if(f){if(!title.value)title.value=f.name.replace(/\.pdf$/i,'');uploadStatus.textContent=f.name+' · '+(f.size/1048576).toFixed(1)+' MB';}});
        target.append(uploadPanel);uploadPanel.append(element('h3','1. Upload PDF'),element('label','Document name (optional)'),title,element('label','Choose PDF · maximum 50 MB'),upload,uploadStatus,
            button('Upload PDF', async () => {
                const file = upload.files[0];

                if (!file) throw new Error('Select a PDF first.');
                if (file.size > 50*1024*1024) throw new Error('PDF exceeds 50 MB. Split or compress it before uploading.');

                uploadStatus.textContent='Uploading PDF…';
                try {
                const response = await fetch(
                    '/api/registry/masters?title=' +
                    encodeURIComponent(title.value || file.name) + '&caseId=' + encodeURIComponent(caseId),
                    {
                        method: 'POST',
                        credentials: 'same-origin',
                        headers: {
                            'Content-Type': 'application/pdf'
                        },
                        body: file
                    }
                );

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result.error || 'Upload failed');
                }

                await renderEvidence(target,caseId,section,result.master.id);
                }catch(e){uploadStatus.textContent='Upload failed: '+e.message;throw e;}
            })
        );

        if(caseId==='PDC-2026-004'&&section==='Evidence'){
            const guided=element('section','','detail');guided.append(element('h3','Prepared Trial 1 evidence packet'),element('p','Choose the original six-page PDC Evidence Packets.pdf above, then import all six exhibits with their prepared private assignments. Other PDFs use the regular Upload PDF button.','muted'));
            guided.append(button('Import & assign Trial 1 packet',async()=>{
                const file=upload.files[0];if(!file)throw Error('Choose the original PDC Evidence Packets.pdf first.');
                if(!await ask('Import all six exhibits privately to Trial 1 attorneys, Casey, Elena Morales, school principal characters, and relevant student and teacher witnesses? Elena Morales will be added to this trial if not already assigned. No evidence will be made public.','Import packet'))return;
                uploadStatus.textContent='Importing and assigning exhibits…';
                const response=await fetch('/api/registry/masters?caseId='+encodeURIComponent(caseId)+'&packet=trial1',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/pdf'},body:file});
                const result=await response.json();if(!response.ok){uploadStatus.textContent=result.error||'Import failed';throw Error(uploadStatus.textContent);}
                alert(result.alreadyImported?'This packet has already been imported. No duplicates were created.':result.imported+' exhibits imported and assigned privately.');
                await renderEvidence(target,caseId,section);
            }));target.append(guided);
        }
        const masters = await request('/api/registry/masters?caseId='+encodeURIComponent(caseId));

        target.append(element('h3', '2. Select pages from uploaded PDFs'));
        if(!masters.masters.length)target.append(element('p','No PDFs uploaded yet. Choose a PDF above to get started.','muted'));
        let newlyUploaded=null;

        for (const master of masters.masters) {
            const panel = element('div', '', 'detail');

            const link = element('a', 'Preview master PDF');
            link.href = '/api/registry/masters/' + master.id;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';

            panel.append(
                element('h3', master.title),
                element('p', master.pageCount + ' pages'),
                link,
                
button('Assign pages', () =>
    assignmentForm(master, panel, target, caseId, section)
),

button('Delete master PDF', async () => {
    const confirmed = await ask(
        'Permanently delete "' + master.title + '"?\n\n' +
        'Previously extracted documents and student ' +
        'assignments will remain available.\n\n' +
        'This action cannot be undone.'
    );

    if (!confirmed) return;

    const result = await request(
        '/api/registry/masters/' + master.id,
        'DELETE',
        {
            confirm: master.id
        }
    );

    alert(
        'Master PDF deleted successfully.\n' +
        result.preservedDocuments +
        ' assigned document(s) preserved.'
    );

    await renderEvidence(target,caseId,section);
})
            );

            target.append(panel);if(master.id===newMasterId)newlyUploaded={master,panel};
        }

        target.append(element('h3', '3. Assigned documents'));

        const result = await request('/api/registry/documents?caseId='+encodeURIComponent(caseId));

        if(caseId){
 const {cases}=await request('/api/cases'); const source=element('select'); const docs=element('select');
 const global=element('option','Court Files · Template Library');global.value='';source.append(global);for(const c of cases.filter(c=>c.id!==caseId)){const o=element('option',c.title);o.value=c.id;source.append(o);}
 async function load(){docs.replaceChildren();const r=await request('/api/registry/documents?caseId='+encodeURIComponent(source.value));for(const d of r.documents.filter(d=>d.category!=='ID Badge')){const o=element('option',d.title);o.value=d.id;docs.append(o);}}
 source.addEventListener('change',()=>load().catch(e=>alert(e.message)));
 const importer=element('details','','detail');importer.append(element('summary','Import existing document (optional)'),source,docs,button('Import selected PDF',async()=>{if(!docs.value)return;await request('/api/registry/import?caseId='+encodeURIComponent(caseId),'POST',{id:docs.value});await renderEvidence(target,caseId,section);}));importer.addEventListener('toggle',()=>{if(importer.open&&!importer.dataset.loaded){importer.dataset.loaded='yes';load().catch(e=>{delete importer.dataset.loaded;alert(e.message);});}});target.append(importer);
 }
 const searchDocs=element('input');searchDocs.placeholder='Search assigned exhibits or documents';searchDocs.setAttribute('aria-label','Search assigned documents');target.append(searchDocs);const docList=element('div');target.append(docList);
 const visibleDocs=result.documents.filter(d=>!caseId || (section==='Evidence'?d.category==='Evidence':d.category!=='ID Badge'));if(!visibleDocs.length)docList.append(element('p','No documents assigned yet. Select pages from an uploaded PDF.','muted'));
 for (const doc of visibleDocs) {
            const panel = element('div', '', 'detail');

            panel.append(
                element('h3', doc.title),
                element('p', doc.category),
                ...(doc.category==='Evidence' && caseId ? [element('p',doc.presentedAt?'Presented by '+doc.presentedBy+' · '+new Date(doc.presentedAt).toLocaleString():doc.released?(doc.everyone?'Available to all participants':'Available to assigned recipients; not presented'):'Locked'),
                ...(doc.presentedAt?[button('Withdraw presentation',async()=>{if(!await ask('Withdraw this evidence from the court? Assigned recipients can still access it.'))return;await request('/api/registry/documents/'+doc.id,'PUT',{withdrawPresentation:true});await renderEvidence(target,caseId,section);})]:[])]:[]),
                element('p', 'Source pages: ' + doc.pages.join(', ')),
                element(
                    'p',
                    'Assigned to: ' +
                    (doc.everyone
                        ? 'Everyone'
                        : doc.characterIds.join(', ') || 'Nobody')
                ),
                documentLink(doc),
                ...(!caseId&&doc.category!=='ID Badge'?[]:[button('Edit recipients',()=>editRecipients(doc,panel,target,caseId,section)),
                button(
                    doc.released ? 'Lock document' : (doc.category==='Evidence'?'Make available to recipients':'Release document'),
                    async () => {
                        await request(
                            '/api/registry/documents/' + doc.id,
                            'PUT',
                            { released: !doc.released }
                        );

                        await renderEvidence(target,caseId,section);
                    }
                )]),
                button('Remove document', async () => {
                    if (!(await ask('Remove ' + doc.title + '?'))) return;

                    await request(
                        '/api/registry/documents/' + doc.id,
                        'DELETE',
                        { confirm: doc.id }
                    );

                    await renderEvidence(target,caseId,section);
                })
            );

            docList.append(panel);
        }
        searchDocs.addEventListener('input',()=>{for(const panel of docList.children)panel.hidden=!panel.textContent.toLowerCase().includes(searchDocs.value.toLowerCase());});
        if(newlyUploaded){newlyUploaded.panel.prepend(element('p','PDF uploaded successfully. Select pages and recipients below.','muted'));await assignmentForm(newlyUploaded.master,newlyUploaded.panel,target,caseId,section);}
    }

async function buildPageGallery(master, pagesInput, container) {
    const gallery = element('div', '', 'pdf-gallery');
    const toolbar = element('div', '', 'pdf-toolbar');
    const status = element('p', 'Loading PDF pages...');
    const preview = element('div', '', 'pdf-preview');

    preview.hidden = true;

    const selected = new Set();
    const thumbnails = new Map();

    function updateSelection() {
        const numbers = [...selected].sort((a, b) => a - b);

        pagesInput.value = numbers.join(', ');

        status.textContent =
            numbers.length + ' of ' +
            master.pageCount + ' pages selected';

        for (const [number, card] of thumbnails) {
            card.classList.toggle(
                'selected',
                selected.has(number)
            );

            card.setAttribute(
                'aria-pressed',
                String(selected.has(number))
            );
        }
    }

    toolbar.append(
        status,
        button('Select all', () => {
            for (let n = 1; n <= master.pageCount; n++) {
                selected.add(n);
            }

            updateSelection();
        }),
        button('Clear selection', () => {
            selected.clear();
            updateSelection();
        })
    );

    container.append(toolbar, preview, gallery);

    try {
        const pdfjs = await import('/pdfjs/pdf.mjs');

        pdfjs.GlobalWorkerOptions.workerSrc =
            '/pdfjs/pdf.worker.mjs';

        const pdf = await pdfjs.getDocument({
            url: '/api/registry/masters/' + master.id,
            isEvalSupported: false,
            useSystemFonts: true
        }).promise;

        async function renderPage(number, canvas, width) {
            const page = await pdf.getPage(number);

            const original = page.getViewport({
                scale: 1
            });

            const viewport = page.getViewport({
                scale: width / original.width
            });

            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);

            await page.render({
                canvasContext: canvas.getContext('2d'),
                canvas,
                viewport
            }).promise;
        }

        async function openPreview(number) {
            preview.replaceChildren();

            const canvas = element('canvas');

            preview.append(
                element('h3', 'Page ' + number),
                button('Close preview', () => {
                    preview.hidden = true;
                }),
                button(
                    selected.has(number)
                        ? 'Remove from selection'
                        : 'Add to selection',
                    () => {
                        if (selected.has(number)) {
                            selected.delete(number);
                        } else {
                            selected.add(number);
                        }

                        updateSelection();
                        openPreview(number);
                    }
                ),
                canvas
            );

            preview.hidden = false;

            await renderPage(number, canvas, 1100);

            preview.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }

        pagesInput.addEventListener('input', () => {
            const numbers = new Set();

            for (const item of pagesInput.value.split(',')) {
                const value = item.trim();

                if (/^\d+$/.test(value)) {
                    const n = Number(value);

                    if (n >= 1 && n <= pdf.numPages) {
                        numbers.add(n);
                    }
                } else if (/^\d+\s*-\s*\d+$/.test(value)) {
                    const [start, end] =
                        value.split('-').map(Number);

                    if (
                        start >= 1 &&
                        end <= pdf.numPages &&
                        end >= start
                    ) {
                        for (let n = start; n <= end; n++) {
                            numbers.add(n);
                        }
                    }
                }
            }

            selected.clear();

            for (const number of numbers) {
                selected.add(number);
            }

            for (const [number, card] of thumbnails) {
                card.classList.toggle(
                    'selected',
                    selected.has(number)
                );

                card.setAttribute(
                    'aria-pressed',
                    String(selected.has(number))
                );
            }

            status.textContent =
                selected.size + ' of ' +
                pdf.numPages + ' pages selected';
        });

        pagesInput.dispatchEvent(new Event('input'));
        for (let n = 1; n <= pdf.numPages; n++) {
            const wrapper = element(
                'div',
                '',
                'pdf-page-wrapper'
            );

            const card = button('', () => {
                if (selected.has(n)) {
                    selected.delete(n);
                } else {
                    selected.add(n);
                }

                updateSelection();
            });

            card.className = 'pdf-page-card';
            card.setAttribute('aria-pressed', String(selected.has(n)));card.classList.toggle('selected',selected.has(n));

            const canvas = element('canvas');

            card.append(
                canvas,
                element('span', 'Page ' + n)
            );

            wrapper.append(
                card,
                button('Enlarge page', () => openPreview(n))
            );

            thumbnails.set(n, card);
            gallery.append(wrapper);

            try {
                await renderPage(n, canvas, 240);
            } catch (error) {
                card.append(
                    element('p', 'Preview unavailable')
                );
            }
        }

        status.textContent =
            selected.size + ' of ' +
            pdf.numPages + ' pages selected';

    } catch (error) {
        status.textContent =
            'PDF preview unavailable: ' + error.message;

        gallery.append(
            element(
                'p',
                'You can still assign pages using the page-range field.'
            )
        );
    }
}
    async function editRecipients(doc,panel,target,caseId,section){
        const old=panel.querySelector('.assignment-form');if(old)old.remove();
        const form=element('div','','assignment-form');panel.append(form);
        const {characters}=await request('/api/admin/characters');
        const members=caseId?(await request('/api/cases/'+caseId+'/participants')).records:{};
        const teams=caseId?(await request('/api/cases/'+caseId+'/teams')).records:{};
        function check(label,checked){const row=element('label','','registry-check'),input=element('input');input.type='checkbox';input.checked=checked;row.append(input,document.createTextNode(label));form.append(row);return input;}
        const everyone=caseId?check('All case participants',doc.everyone):{checked:false};
        const people=characters.filter(c=>!c.archived&&(!caseId||members[c.characterId])).map(c=>({id:c.characterId,input:check(c.name,doc.characterIds.includes(c.characterId))}));
        const groups=Object.entries(teams).map(([id,t])=>({id,input:check('Team: '+t.name,(doc.teamIds||[]).includes(id))}));
        form.append(button('Save recipients',async()=>{await request('/api/registry/documents/'+doc.id,'PUT',{characterIds:people.filter(c=>c.input.checked).map(c=>c.id),teamIds:groups.filter(c=>c.input.checked).map(c=>c.id),everyone:everyone.checked});await renderEvidence(target,caseId,section);}));
    }
    async function assignmentForm(master, panel, target, caseId, section) {
        const previous = panel.querySelector('.assignment-form');
        if (previous) previous.remove();

        const form = element('div', '', 'assignment-form');

        const title = element('input');
        title.placeholder = 'e.g. C-01 · School policy';
        if(master.pageCount===1)title.value=master.title;

        const pages = element('input');
        pages.placeholder = 'Pages: e.g. 1, 5-8, 12';
        if(master.pageCount===1)pages.value='1';

        const category = element('select');

        for (const name of [
            'ID Badge',
            'Court File',
            'Claim',
            'Witness Statement',
            'Evidence',
            'Police Report',
            'Other'
        ]) {
            if (caseId && name === 'ID Badge') continue;
            const option = element('option', name);
            option.value = name;
            category.append(option);
        }

        form.append(
            element('label', 'Document title'),
            title,
            element('label', 'Page selection'),
            pages,
            element('label', 'Document category'),
            category,
            element('h3', 'Choose recipients')
        );

        const result = await request('/api/admin/characters');
        const choices = [];

        function checkbox(text) {
            const label = element('label', '', 'registry-check');
            const input = element('input');
            input.type = 'checkbox';
            label.append(input, document.createTextNode(text));
            form.append(label);
            return input;
        }

        const members = caseId ? (await request('/api/cases/'+caseId+'/participants')).records : {};
        const teams = caseId ? (await request('/api/cases/'+caseId+'/teams')).records : {};
        const teamChoices = Object.entries(teams).map(([id,t])=>({id,input:checkbox('Team: '+t.name)}));
        const everyone = caseId ? checkbox('All case participants') : {checked:false};

        const recipientSearch=element('input');recipientSearch.placeholder='Search characters by name or ID';recipientSearch.setAttribute('aria-label','Search recipients');form.append(recipientSearch);
        for (const character of result.characters) {
            if (character.archived || (caseId && !members[character.characterId])) continue;

            const input = checkbox(
                character.name + ' · ' + character.characterId
            );

            choices.push({
                id: character.characterId,
                input
            });
        }

        recipientSearch.addEventListener('input',()=>{for(const choice of choices)choice.input.closest('label').hidden=!choice.input.closest('label').textContent.toLowerCase().includes(recipientSearch.value.toLowerCase());});
        if(caseId)category.value=section==='Evidence'?'Evidence':'Court File';
        const released = checkbox('Make available to selected recipients immediately');
        if(caseId){released.checked=category.value==='Evidence';form.append(element('p','For private evidence, select individual characters or teams and leave All case participants unchecked. Only assigned lawyers can present evidence during the trial.'));}
        if(!caseId){const sync=()=>{const badge=category.value==='ID Badge';for(const choice of choices){choice.input.disabled=!badge;if(!badge)choice.input.checked=false;}released.disabled=!badge;released.checked=badge;};category.addEventListener('change',sync);sync();}

        form.append(
            button('Save assignment', async () => {
                if(!title.value.trim())throw Error('Enter a document title.');if(!pages.value.trim())throw Error('Select at least one PDF page.');
                await request('/api/registry/documents', 'POST', {
                    masterId: master.id,
                    title: title.value,
                    pages: pages.value,
                    category: category.value,
                    characterIds: choices
                        .filter(choice => choice.input.checked)
                        .map(choice => choice.id),
                    teamIds: teamChoices.filter(c=>c.input.checked).map(c=>c.id),
                    everyone: everyone.checked,
                    released: released.checked
                });

                await renderEvidence(target,caseId,section);
            }),button('Cancel',()=>form.remove())
        );

        panel.append(form);form.scrollIntoView({block:'start'});
        const visual=element('details','','page-preview-options');visual.append(element('summary','Visual page selector (optional)'));form.append(visual);visual.addEventListener('toggle',()=>{if(visual.open&&!visual.dataset.loaded){visual.dataset.loaded='yes';buildPageGallery(master,pages,visual).catch(e=>visual.append(element('p',e.message)));}});
    }

    window.openCourtCases = async () => {
        let saved={};try{saved=JSON.parse(sessionStorage.getItem('papoi.chief.view')||'{}')||{};}catch{}
        const page=Object.hasOwn(pages,saved.page)?saved.page:'Home';
        try{await navigate(page);if(page==='Cases'&&saved.caseId)await openCase(saved.caseId,['Overview','Briefings','Evidence','Court Records','Notebooks','Shared Information','Activities','Submissions','Settings','Final Resolution','Characters','Teams','Templates'].includes(saved.section)?saved.section:'Overview');if(page==='Characters'&&saved.characterId)await openCharacter(saved.characterId,saved.section);}catch{await navigate('Home');}
    };
    if (!byId('admin').hidden) window.openCourtCases().catch(error=>casePage.append(element('p',error.message)));
})();
