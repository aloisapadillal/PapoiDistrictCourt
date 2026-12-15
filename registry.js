const {getCase,caseFolder,readJSON,writeJSON} = require('./cases');

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { PDFDocument } = require('pdf-lib');

const ROOT = path.join(__dirname, 'private', 'registry');
const MASTERS = path.join(ROOT, 'masters');
const DOCUMENTS = path.join(ROOT, 'documents');
const DATABASE = path.join(ROOT, 'registry.json');

for (const folder of [ROOT, MASTERS, DOCUMENTS]) {
    fs.mkdirSync(folder, {
        recursive: true,
        mode: 0o700
    });
}

const CATEGORIES = [
    'ID Badge',
    'Court File',
    'Claim',
    'Witness Statement',
    'Evidence',
    'Police Report',
    'Other'
];

function readRegistry() {
    if (!fs.existsSync(DATABASE)) {
        return {
            masters: {},
            documents: {}
        };
    }

    return JSON.parse(
        fs.readFileSync(DATABASE, 'utf8')
    );
}

function saveRegistry(data) {
    const temporary = DATABASE + '.tmp';

    fs.writeFileSync(
        temporary,
        JSON.stringify(data, null, 2),
        { mode: 0o600 }
    );

    fs.renameSync(temporary, DATABASE);
}

function parsePages(selection, totalPages) {
    const pages = [];

    for (const item of String(selection).split(',')) {
        const value = item.trim();

        if (/^\d+$/.test(value)) {
            pages.push(Number(value));
        } else if (/^\d+\s*-\s*\d+$/.test(value)) {
            const [start, end] = value
                .split('-')
                .map(Number);

            if (
                start < 1 ||
                end > totalPages ||
                end < start
            ) {
                throw new Error('Invalid page range');
            }

            for (let n = start; n <= end; n++) {
                pages.push(n);
            }
        } else {
            throw new Error('Invalid page selection');
        }
    }

    if (
        !pages.length ||
        pages.some(n => n < 1 || n > totalPages)
    ) {
        throw new Error('Page outside document range');
    }

    return [...new Set(pages)];
}

async function readUpload(req, limit = 50 * 1024 * 1024) {
    const chunks = [];
    let size = 0;
    if (Number(req.headers['content-length'] || 0) > limit) {
        throw Object.assign(new Error('File exceeds '+(limit/1048576)+' MB. Split or compress the file before uploading.'), { status: 413 });
    }

    for await (const chunk of req) {
        size += chunk.length;

        if (size > limit) {
            throw Object.assign(new Error('File exceeds '+(limit/1048576)+' MB. Split or compress the file before uploading.'), { status: 413 });
        }

        chunks.push(chunk);
    }

    return Buffer.concat(chunks);
}

function sendPDF(res, bytes, filename) {
    res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition':
            `inline; filename="${filename}"`,
        'Content-Length': bytes.length,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff'
    });

    res.end(bytes);
}

function evidenceAssignment(document, session, members) {
    if (document.category !== 'Evidence' || !document.caseId || !Object.hasOwn(members,session.id)) return false;
    const direct = document.released === true && ((document.characterIds||[]).includes(session.id) || (document.teamIds||[]).includes(members[session.id].teamId));
    const briefing = Object.values(readJSON(path.join(caseFolder(document.caseId),'assignments.json'))).some(a => (a.documentIds||[]).includes(document.id) && (a.characterIds||[]).includes(session.id) && (a.released===true || (a.releaseAt && Date.parse(a.releaseAt)<=Date.now())));
    return direct || briefing;
}
function isTrialLawyer(document,session,characters) {
    const b=readJSON(path.join(caseFolder(document.caseId),'briefings.json'))[session.id]||{};
    const designation=b.designation;
    if(['Witness','Lawyer','Judge','Juror','Police officer','Reporter','Visitor','Typographer','Court illustrator'].includes(designation))return designation==='Lawyer';
    const role=String(b.trialRole||characters[session.id]?.role||'');
    return !/defendant|accused|witness/i.test(role)&&/attorney|lawyer|counsel|prosecut/i.test(role);
}
function canPresent(document,session,characters) {
    if(session.role!=='character'||!characters[session.id]||characters[session.id].archived||document.category!=='Evidence'||document.everyone||document.presentedAt||!document.caseId||getCase(document.caseId)?.status!=='Active') return false;
    const members=readJSON(path.join(caseFolder(document.caseId),'participants.json'));
    return isTrialLawyer(document,session,characters)&&evidenceAssignment(document,session,members);
}
function canAccess(document, session, characters) {
    if (session.role === 'judge') return true;
    if (session.role === 'faculty') return (!document.caseId && document.category==='ID Badge') || ['Active','Closed'].includes(getCase(document.caseId)?.status);

    if (session.role !== 'character') return false;

    const character = characters[session.id];

    if (!character || character.archived) {
        return false;
    }

    if (document.caseId) {
        const record = getCase(document.caseId);
        if (!record || !['Active','Closed'].includes(record.status)) return false;
        const members = readJSON(path.join(caseFolder(record.id),'participants.json'));
        if (!Object.hasOwn(members,session.id)) return false;
        if(document.category==='Evidence' && document.presentedAt) return true;
        if(document.category!=='ID Badge' && Object.values(readJSON(path.join(caseFolder(record.id),'assignments.json'))).some(a=>(a.documentIds||[]).includes(document.id)&&((record.status==='Closed'&&document.category!=='Evidence')||((a.released===true||(a.releaseAt&&Date.parse(a.releaseAt)<=Date.now()))&&(a.characterIds||[]).includes(session.id))))) return true;
        if (document.released && (document.teamIds || []).includes(members[session.id].teamId)) return true;
    } else if (document.category !== 'ID Badge' || document.everyone || document.characterIds.length!==1) return false;
    return (
        document.released === true &&
        (
            document.everyone === true ||
            document.characterIds.includes(session.id)
        )
    );
}

function validId(id) {
    return /^[0-9a-f-]{36}$/.test(id);
}

async function importTrial1Packet(bytes,sourceMaster=null){
 const scope='PDC-2026-004';
            const hash=crypto.createHash('sha256').update(bytes).digest('hex');
            if(hash!=='f4a725415c6765c07717b976fd2476960fa2a26b88e5b1e058adf14e890d4631')throw Error('This is not the reviewed Trial 1 evidence packet. Use standard PDF upload for other files.');
            const pdf=await PDFDocument.load(bytes);
            if(pdf.getPageCount()!==6)throw Error('Expected the original six-page evidence packet.');
            const db=readRegistry();
            const existing=Object.values(db.masters).find(m=>m.caseId===scope&&m.importHash===hash);
            if(existing)return {master:existing,imported:0,alreadyImported:true};
            const chars=readJSON(path.join(__dirname,'private','characters.json')),memberFile=path.join(caseFolder(scope),'participants.json'),members=readJSON(memberFile);
            const eligible=id=>Object.hasOwn(chars,id)&&!chars[id].archived;
            // Morales caregiver is an existing character; the Chief Justice confirms adding
            // this recipient in the upload dialog. No new identity or credential is created.
            const parent='PAR-001';
            const addedParent=eligible(parent)&&!Object.hasOwn(members,parent);
            if(addedParent)members[parent]={characterId:parent,teamId:null,joinedAt:new Date().toISOString()};
            const briefings=readJSON(path.join(caseFolder(scope),'briefings.json'));
            const lawyers=Object.keys(members).filter(id=>eligible(id)&&(/lawyer|attorney|counsel/i.test(chars[id].role||'')||briefings[id]?.designation==='Lawyer'));
            if(!lawyers.length)throw Error('No eligible Trial 1 attorneys found.');
            const school=Object.keys(members).filter(id=>eligible(id)&&/school principal|school admin|principal/i.test(chars[id].role||''));
            const parties=['STU-001',parent,...school],core=[...lawyers,...parties];
            const exhibits=[
                ['T1-01 · Bullying discipline policy', [...core,'STU-002','STU-003','STU-004','STU-005','TCH-001']],
                ['T1-02 · Policy notification emails', [...core,'STU-002','STU-003','STU-004','STU-005','TCH-001']],
                ['T1-03 · Classroom concern and Rivera family correspondence', [...core,'STU-002','TCH-001']],
                ['T1-04 · Suspension notice and Morales family correspondence', core],
                ['T1-05 · Detention notification (recipient withheld)', core],
                ['T1-06 · IT department data log review', core]
            ];
            const masterId=sourceMaster?.id||crypto.randomUUID(),createdAt=new Date().toISOString(),master={...sourceMaster,id:masterId,title:sourceMaster?.title||'PDC Evidence Packets — Trial 1',caseId:scope,pageCount:6,createdAt:sourceMaster?.createdAt||createdAt,importHash:hash};
            const prepared=[];
            for(const [index,[title,ids]] of exhibits.entries()){
                const characterIds=[...new Set(ids)].filter(id=>eligible(id)&&Object.hasOwn(members,id));
                const output=await PDFDocument.create();const [page]=await output.copyPages(pdf,[index]);output.addPage(page);
                const id=crypto.randomUUID(),data=await output.save();
                prepared.push({data,document:{id,title,category:'Evidence',caseId:scope,teamIds:[],masterId,pages:[index+1],characterIds,everyone:false,released:true,createdAt}});
            }
            // Write all generated files before registering them. Existing records are preserved.
            fs.mkdirSync(MASTERS,{recursive:true,mode:0o700});fs.mkdirSync(DOCUMENTS,{recursive:true,mode:0o700});
            const written=[];
            try{
                if(!sourceMaster){const masterFile=path.join(MASTERS,masterId+'.pdf');fs.writeFileSync(masterFile,bytes,{mode:0o600});written.push(masterFile);}
                for(const item of prepared){const file=path.join(DOCUMENTS,item.document.id+'.pdf');fs.writeFileSync(file,item.data,{mode:0o600});written.push(file);db.documents[item.document.id]=item.document;}
                db.masters[masterId]=master;saveRegistry(db);
                if(addedParent)writeJSON(memberFile,members);
            }catch(e){for(const file of written)fs.rmSync(file,{force:true});throw e;}

 return {master,imported:prepared.length,addedParent,documents:prepared.map(x=>x.document)};
}
// One-time repair of the already uploaded, hash-verified Trial 1 master.
// Never re-import an intentionally removed exhibit after the master is marked.
async function repairTrial1Packet(){
 const db=readRegistry(),source=db.masters['5061830c-c410-452a-ac34-e41b49c65363'];
 if(!source||source.caseId!=='PDC-2026-004'||source.importHash||Object.values(db.masters).some(m=>m.caseId===source.caseId&&m.importHash))return false;
 if(Object.values(db.documents).some(d=>d.masterId===source.id))return false;
 const bytes=fs.readFileSync(path.join(MASTERS,source.id+'.pdf'));
 if(crypto.createHash('sha256').update(bytes).digest('hex')!=='f4a725415c6765c07717b976fd2476960fa2a26b88e5b1e058adf14e890d4631')return false;
 const result=await importTrial1Packet(bytes,source);return result.imported>0;
}

async function handleRegistry(req, res, url, helpers) {
    if (!url.pathname.startsWith('/api/registry/')) {
        return false;
    }

    const {
        auth,
        send,
        body,
        getCharacters
    } = helpers;

    const session = auth(req);

    if (!session) {
        send(res, 401, {
            error: 'Not authenticated'
        });
        return true;
    }

    const isJudge = session.role === 'judge';
    const isStaff = isJudge || session.role === 'faculty';

    const route = url.pathname.slice(
        '/api/registry/'.length
    );

    const method = req.method;
    const scope = url.searchParams.get('caseId') || '';
    const scoped = item => (item.caseId || '') === scope;

    try {
        // Private upload-only courtroom staff work. Never publish as evidence automatically.
        if (route==='work' || /^work\/[0-9a-f-]{36}$/.test(route)) {
            const db=readRegistry(), work=db.work||{}, chars=getCharacters(), record=getCase(scope);
            const members=record?readJSON(path.join(caseFolder(scope),'participants.json')):{};
            const brief=record?readJSON(path.join(caseFolder(scope),'briefings.json'))[session.id]||{}:{};
            const explicit=brief.designation, fallback=String(brief.trialRole||chars[session.id]?.role||'');
            const inferred=/typograph|stenograph|court\s+(?:typist|transcriber)/i.test(fallback)?'Typographer':/illustrat|court\s+(?:artist|sketch)/i.test(fallback)?'Court illustrator':null;
            const role=['Typographer','Court illustrator'].includes(explicit)?explicit:(!explicit||explicit==='Visitor'?inferred:null);
            const own= session.role==='character' && chars[session.id] && !chars[session.id].archived && Object.hasOwn(members,session.id) && !!role && ['Active','Closed'].includes(record?.status);
            if(!record || (!isJudge&&!own)){send(res,403,{error:'Court staff submission access required'});return true;}
            if(method==='GET'&&route==='work'){
                send(res,200,{records:Object.values(work).filter(w=>w.caseId===scope&&(isJudge||w.characterId===session.id))});return true;
            }
            if(method==='GET'&&route.startsWith('work/')){
                const w=work[route.split('/')[1]];
                if(!w||w.caseId!==scope||(!isJudge&&w.characterId!==session.id)){send(res,404,{error:'Submission unavailable'});return true;}
                sendPDF(res,fs.readFileSync(path.join(DOCUMENTS,w.id+'.pdf')),'submitted-work.pdf');return true;
            }
            if(method!=='POST'||route!=='work'||!own||record.status!=='Active'){send(res,403,{error:'Uploads are available only to assigned courtroom staff in active trials'});return true;}
            const type=String(req.headers['content-type']||'').split(';')[0].trim();
            if(!['application/pdf','image/png','image/jpeg'].includes(type))throw Error('Choose a PDF, PNG or JPEG file.');
            if(Object.values(work).filter(w=>w.caseId===scope&&w.characterId===session.id).length>=50)throw Error('Submission limit reached for this trial.');
            const bytes=await readUpload(req,type==='application/pdf'?50*1024*1024:10*1024*1024);
            let output=bytes;
            if(type==='application/pdf'){const parsed=await PDFDocument.load(bytes);if(!parsed.getPageCount())throw Error('PDF is empty');}
            else {
                const pdf=await PDFDocument.create();
                const image=type==='image/png'?await pdf.embedPng(bytes):await pdf.embedJpg(bytes);
                const scale=Math.min(1,792/image.width,792/image.height),width=image.width*scale,height=image.height*scale;
                if(!width||!height)throw Error('Invalid image');
                const page=pdf.addPage([width,height]);page.drawImage(image,{x:0,y:0,width,height});output=await pdf.save();
            }
            if(output.length>50*1024*1024)throw Error('Converted PDF exceeds 50 MB.');
            const id=crypto.randomUUID(),title=String(url.searchParams.get('title')||'Courtroom work').trim().slice(0,150)||'Courtroom work';
            const submission={id,caseId:scope,characterId:session.id,characterName:chars[session.id].name,role,title,createdAt:new Date().toISOString()};
            fs.mkdirSync(DOCUMENTS,{recursive:true,mode:0o700});fs.writeFileSync(path.join(DOCUMENTS,id+'.pdf'),output,{mode:0o600});
            db.work={...work,[id]:submission};saveRegistry(db);send(res,201,{submission});return true;
        }
        // Present only an assigned evidence PDF to participants in the same active case.
        if (method === 'POST' && /^documents\/[0-9a-f-]{36}\/present$/.test(route) && session.role==='character') {
            const id=route.split('/')[1],db=readRegistry(),document=db.documents[id];
            if (!document || !canPresent(document,session,getCharacters())) {
                send(res,403,{error:'Only assigned lawyers may present their available evidence in an active case.'});return true;
            }
            document.presentedAt=new Date().toISOString();
            document.presentedBy=session.id;
            saveRegistry(db);
            send(res,200,{ok:true});return true;
        }
        if (method !== 'GET' && !isJudge) {
            send(res, 403, {
                error: 'Chief Justice access required'
            });
            return true;
        }

        if (scope && session.role==='faculty' && !['Active','Closed'].includes(getCase(scope)?.status)) throw new Error('Case unavailable');
        if (scope && !getCase(scope)) throw new Error('Case not found');
        // Import the verified six-page Trial 1 packet using an explicit Chief Justice action.
        // No evidence bytes or personal credentials are embedded in source control.
        if(method==='POST' && route==='masters' && url.searchParams.get('packet')==='trial1'){
            if(!isJudge||scope!=='PDC-2026-004')throw Error('Trial 1 Chief Justice import only.');
            const bytes=await readUpload(req);
            const result=await importTrial1Packet(bytes);send(res,result.alreadyImported?200:201,result);return true;
        }

        // UPLOAD MASTER PDF

        if (method === 'POST' && route === 'masters') {
            const bytes = await readUpload(req);

            const pdf = await PDFDocument.load(bytes);

            const id = crypto.randomUUID();

            const title = String(
                url.searchParams.get('title') ||
                'Master Case File'
            ).trim().slice(0, 150);

            fs.writeFileSync(
                path.join(MASTERS, id + '.pdf'),
                bytes,
                { mode: 0o600 }
            );

            const master = {
                id,
                title,
                caseId: scope || null,
                pageCount: pdf.getPageCount(),
                createdAt: new Date().toISOString()
            };

            const db = readRegistry();
            db.masters[id] = master;
            saveRegistry(db);

            send(res, 201, { master });
            return true;
        }

        // LIST MASTER FILES

        if (method === 'GET' && route === 'masters') {
            if (!isStaff) {
                send(res, 403, {
                    error: 'Restricted access'
                });
                return true;
            }

            send(res, 200, {
                masters: Object.values(
                    readRegistry().masters
                ).filter(scoped)
            });

            return true;
        }

        // PREVIEW MASTER PDF

        if (
            method === 'GET' &&
            route.startsWith('masters/')
        ) {
            if (!isStaff) {
                send(res, 403, {
                    error: 'Restricted access'
                });
                return true;
            }

            const id = route.split('/')[1];

            if (
                !validId(id) ||
                !readRegistry().masters[id] || (session.role==='faculty' && readRegistry().masters[id].caseId && !['Active','Closed'].includes(getCase(readRegistry().masters[id].caseId)?.status))
            ) {
                send(res, 404, {
                    error: 'Master file not found'
                });
                return true;
            }

            const bytes = fs.readFileSync(
                path.join(MASTERS, id + '.pdf')
            );

            sendPDF(res, bytes, 'master.pdf');
            return true;
        }

// DELETE MASTER PDF

if (
    method === 'DELETE' &&
    route.startsWith('masters/')
) {
    if (!isJudge) {
        send(res, 403, {
            error: 'Restricted access'
        });
        return true;
    }

    const id = route.split('/')[1];
    const data = await body(req);
    const db = readRegistry();

    if (!validId(id) || !db.masters[id]) {
        send(res, 404, {
            error: 'Master file not found'
        });
        return true;
    }

    if (data.confirm !== id) {
        send(res, 400, {
            error: 'Deletion confirmation required'
        });
        return true;
    }

    const preservedDocuments = Object.values(
        db.documents
    ).filter(doc => doc.masterId === id).length;

    const filePath = path.join(
        MASTERS,
        id + '.pdf'
    );

    delete db.masters[id];
    saveRegistry(db);

    if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
    }

    send(res, 200, {
        success: true,
        preservedDocuments
    });

    return true;
}

        // CREATE DOCUMENT FROM SELECTED PAGES

        if (
            method === 'POST' &&
            route === 'documents'
        ) {
            const data = await body(req);
            const db = readRegistry();

            const master = db.masters[data.masterId];

            if (!master) {
                throw new Error('Master file not found');
            }

            if (master.caseId && data.category === 'ID Badge') throw new Error('Use global badge library');
            if (!master.caseId && data.category !== 'ID Badge' && (data.everyone || (data.characterIds||[]).length || (data.teamIds||[]).length || data.released)) throw new Error('Global templates must remain private');
            const title = String(
                data.title || ''
            ).trim().slice(0, 150);

            if (!title) {
                throw new Error('Enter a document title');
            }

            if (!CATEGORIES.includes(data.category)) {
                throw new Error('Invalid category');
            }

            const pages = parsePages(
                data.pages,
                master.pageCount
            );

            const characters = getCharacters();

            const characterIds = Array.isArray(
                data.characterIds
            )
                ? [...new Set(data.characterIds)]
                : [];

            if (
                characterIds.some(id => !characters[id])
            ) {
                throw new Error('Unknown character');
            }

            const members = master.caseId ? readJSON(path.join(caseFolder(master.caseId),'participants.json')) : {};
            const teams = master.caseId ? readJSON(path.join(caseFolder(master.caseId),'teams.json')) : {};
            const teamIds = Array.isArray(data.teamIds) ? [...new Set(data.teamIds)] : [];
            if (teamIds.some(id=>!Object.hasOwn(teams,id)) || (master.caseId && characterIds.some(id=>!Object.hasOwn(members,id)))) throw new Error('Invalid case assignment');
            if (!master.caseId && data.category==='ID Badge' && (characterIds.length !== 1 || data.everyone)) throw new Error('Select exactly one badge recipient');
            const source = await PDFDocument.load(
                fs.readFileSync(
                    path.join(
                        MASTERS,
                        master.id + '.pdf'
                    )
                )
            );

            const output = await PDFDocument.create();

            const selected = await output.copyPages(
                source,
                pages.map(n => n - 1)
            );

            for (const page of selected) {
                output.addPage(page);
            }

            const id = crypto.randomUUID();

            const bytes = await output.save();

            fs.writeFileSync(
                path.join(DOCUMENTS, id + '.pdf'),
                bytes,
                { mode: 0o600 }
            );

            const document = {
                id,
                title,
                category: data.category,
                caseId: master.caseId || null,
                teamIds,
                masterId: master.id,
                pages,
                characterIds,
                everyone: data.everyone === true,
                released: data.released === true,
                createdAt: new Date().toISOString()
            };

            const latest = readRegistry();
            latest.documents[id] = document;
            saveRegistry(latest);

            send(res, 201, { document });
            return true;
        }

        // LIST AUTHORIZED DOCUMENTS

        if (
            method === 'GET' &&
            route === 'documents'
        ) {
            const characters = getCharacters();

            const documents = Object.values(
                readRegistry().documents
            ).filter(document =>
                scoped(document) && canAccess(
                    document,
                    session,
                    characters
                )
            );

            const result = isStaff
                ? documents
                : documents.map(document => ({
                    id: document.id,
                    title: document.title,
                    category: document.category,
                    pageCount: document.pages.length, caseId: document.caseId || null,
                    presented: document.category==='Evidence' && !!document.presentedAt,
                    privateAssigned: document.category==='Evidence' && !document.everyone && !!document.caseId && evidenceAssignment(document,session,readJSON(path.join(caseFolder(document.caseId),'participants.json'))),
                    canPresent: canPresent(document,session,characters)
                }));

            send(res, 200, { documents: result });
            return true;
        }

        // OPEN AUTHORIZED DOCUMENT

        if (
            method === 'GET' &&
            route.startsWith('documents/')
        ) {
            const id = route.split('/')[1];

            const document = validId(id)
                ? readRegistry().documents[id]
                : null;

            if (
                !document ||
                !canAccess(
                    document,
                    session,
                    getCharacters()
                )
            ) {
                send(res, 404, {
                    error: 'Document unavailable'
                });
                return true;
            }

            const bytes = fs.readFileSync(
                path.join(DOCUMENTS, id + '.pdf')
            );

            sendPDF(res, bytes, 'court-document.pdf');
            return true;
        }

        if (method === 'POST' && route === 'import') {
            const data = await body(req);
            if (!scope) throw new Error('Select destination case');
            const db = readRegistry();
            const source = db.documents[data.id];
            if (!source || source.category==='ID Badge' || source.caseId === scope || (source.caseId && !getCase(source.caseId))) throw new Error('Invalid source');
            const id = crypto.randomUUID();
            fs.copyFileSync(path.join(DOCUMENTS,source.id+'.pdf'),path.join(DOCUMENTS,id+'.pdf'));
            const document = {...source,id,caseId:scope,masterId:null,characterIds:[],teamIds:[],everyone:false,released:false,presentedAt:null,presentedBy:null,createdAt:new Date().toISOString()};
            db.documents[id]=document; saveRegistry(db); send(res,201,{document}); return true;
        }
        // EDIT DOCUMENT ASSIGNMENTS

        if (
            method === 'PUT' &&
            route.startsWith('documents/')
        ) {
            const id = route.split('/')[1];
            const data = await body(req);
            const db = readRegistry();
            const document = db.documents[id];

            if (!validId(id) || !document) {
                throw new Error('Document not found');
            }

            if (typeof data.title === 'string') {
                const title = data.title.trim().slice(0, 150);
                if (!title) {
                    throw new Error('Title required');
                }
                document.title = title;
            }

            if (data.category !== undefined && data.category !== document.category) throw new Error('Category cannot be changed');
            if (data.category !== undefined) {
                if (!CATEGORIES.includes(data.category)) {
                    throw new Error('Invalid category');
                }

                document.category = data.category;
            }

            if (Array.isArray(data.characterIds)) {
                const characters = getCharacters();

                if (
                    data.characterIds.some(
                        id => !characters[id]
                    )
                ) {
                    throw new Error('Unknown character');
                }

                document.characterIds = [
                    ...new Set(data.characterIds)
                ];
            }

            if (document.caseId) {
                if (!getCase(document.caseId)) throw new Error('Case not found');
                const members=readJSON(path.join(caseFolder(document.caseId),'participants.json'));
                const teams=readJSON(path.join(caseFolder(document.caseId),'teams.json'));
                if (Array.isArray(data.teamIds)) { if(data.teamIds.some(id=>!Object.hasOwn(teams,id))) throw new Error('Invalid team'); document.teamIds=[...new Set(data.teamIds)]; }
                if (Array.isArray(data.characterIds) && document.characterIds.some(id=>!Object.hasOwn(members,id))) throw new Error('Invalid participant');
            } else if (document.category === 'ID Badge' && (document.characterIds.length!==1 || data.everyone===true)) throw new Error('Select one badge recipient');
            if (typeof data.everyone === 'boolean') {
                document.everyone = data.everyone;
            }

            if (!document.caseId && document.category!=='ID Badge' && (document.characterIds.length || data.everyone===true || data.released===true || (data.teamIds||[]).length)) throw new Error('Global templates must remain private');
            if (typeof data.released === 'boolean') {
                document.released = data.released;
                if (!data.released) {delete document.presentedAt;delete document.presentedBy;}
            }
            if(data.withdrawPresentation===true){delete document.presentedAt;delete document.presentedBy;}

            document.updatedAt = new Date().toISOString();

            saveRegistry(db);

            send(res, 200, { document });
            return true;
        }

        // REMOVE DOCUMENT

        if (
            method === 'DELETE' &&
            route.startsWith('documents/')
        ) {
            const id = route.split('/')[1];
            const db = readRegistry();

            if (!validId(id) || !db.documents[id]) {
                throw new Error('Document not found');
            }

            const data = await body(req);

            if (data.confirm !== id) {
                throw new Error('Deletion not confirmed');
            }

            delete db.documents[id];
            saveRegistry(db);

            const file = path.join(
                DOCUMENTS,
                id + '.pdf'
            );

            if (fs.existsSync(file)) {
                fs.unlinkSync(file);
            }

            send(res, 200, { ok: true });
            return true;
        }

        send(res, 404, {
            error: 'Registry route not found'
        });

        return true;

    } catch (error) {
        send(res, error.status === 413 ? 413 : 400, {
            error: error.message || 'Registry error'
        });

        return true;
    }
}

function duplicateCaseDocuments(source,destination){
 const db=readRegistry(),created=[];
 try{for(const d of Object.values(db.documents).filter(d=>d.caseId===source)){const id=crypto.randomUUID(),file=path.join(DOCUMENTS,id+'.pdf');fs.copyFileSync(path.join(DOCUMENTS,d.id+'.pdf'),file);created.push(file);db.documents[id]={...d,id,caseId:destination,masterId:null,released:false,presentedAt:null,presentedBy:null,createdAt:new Date().toISOString()};}saveRegistry(db);}catch(e){for(const f of created)fs.rmSync(f,{force:true});throw e;}
}

async function repairTrial2Packet(){
 const db=readRegistry(), scope='PDC-2026-005', source=db.masters['f38066f4-b51e-4f67-9182-346909565550'];
 if(!source||source.importHash||source.pageCount!==8||Object.values(db.documents).some(d=>d.masterId===source.id))return false;
 const bytes=fs.readFileSync(path.join(MASTERS,source.id+'.pdf'));
 const hash=crypto.createHash('sha256').update(bytes).digest('hex');
 if(hash!=='35598322cbf4e101b616d48d4274b2953946e47b39e6abd82900deb71b5c1c3b')return false;
 const pdf=await PDFDocument.load(bytes);if(pdf.getPageCount()!==8)return false;
 const members=readJSON(path.join(caseFolder(scope),'participants.json')), chars=readJSON(path.join(__dirname,'private','characters.json'));
 const eligible=id=>Object.hasOwn(members,id)&&chars[id]&&!chars[id].archived;
 const core=['DEF-001','DEF-002','LAW-001','PRO-001','PRO-002','PRO-003','POL-001','POL-002','POL-003'];
 const specs=[
 ['T2-07 · Isabelle Bennet — police statement',[1],['PAR-005']],
 ['T2-08 · Taylor Soto — police statement',[2],['STU-004']],
 ['T2-09 · Alex Rivera — police statement (source header mislabeled)',[3],['STU-002']],
 ['T2-10 · Andi Ortega — police statement',[4],['TCH-001']],
 ['T2-11 · Hudson James — police statement',[5],['TCH-002']],
 ['T2-12 · Fran Ames — police statement',[6],['TCH-003']],
 ['T2-13 · Fernandez and Gray — joint police interview',[7,8],['PRI-001','PRI-002']]
 ];
 const created=[],now=new Date().toISOString();
 try{
 for(const [title,pages,ids] of specs){
 const out=await PDFDocument.create();for(const page of await out.copyPages(pdf,pages.map(n=>n-1)))out.addPage(page);
 const id=crypto.randomUUID(),file=path.join(DOCUMENTS,id+'.pdf');fs.writeFileSync(file,await out.save(),{mode:0o600});created.push(file);
 db.documents[id]={id,title,pages,category:'Evidence',caseId:scope,masterId:source.id,teamIds:[],characterIds:[...new Set([...core,...ids])].filter(eligible),everyone:false,released:true,createdAt:now};
 }
 if(!Object.values(db.documents).some(d=>d.caseId===scope&&/^T1-/.test(d.title))){
 for(const d of Object.values(db.documents).filter(d=>d.caseId==='PDC-2026-004'&&/^T1-/.test(d.title))){
 const id=crypto.randomUUID(),file=path.join(DOCUMENTS,id+'.pdf');fs.copyFileSync(path.join(DOCUMENTS,d.id+'.pdf'),file);created.push(file);
 const {presentedAt,presentedBy,...rest}=d;
 db.documents[id]={...rest,id,caseId:scope,masterId:null,characterIds:[...new Set([...d.characterIds,...core,'EXP-001','EXP-002','EXP-003'])].filter(eligible),everyone:false,released:true,createdAt:now};
 }}
 db.masters[source.id]={...source,caseId:scope,importHash:hash};saveRegistry(db);
 }catch(e){for(const f of created)fs.rmSync(f,{force:true});throw e;}
 return true;
}

module.exports = {handleRegistry,duplicateCaseDocuments,repairTrial1Packet:async()=>{const a=await repairTrial1Packet();const b=await repairTrial2Packet();return a||b;}};
