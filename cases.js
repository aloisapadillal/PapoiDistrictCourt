
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PRIVATE = path.join(__dirname, 'private');
const CASES_FILE = path.join(PRIVATE, 'cases.json');
const CASES_DIR = path.join(PRIVATE, 'cases');

const STATUSES = [
    'Draft',
    'Active',
    'Closed',
    'Archived'
];

function readJSON(file, fallback = {}) {
    if (!fs.existsSync(file)) return fallback;

    return JSON.parse(
        fs.readFileSync(file, 'utf8')
    );
}

function writeJSON(file, data) {
    fs.mkdirSync(path.dirname(file), {
        recursive: true,
        mode: 0o700
    });

    const temp = file + '.' +
        crypto.randomBytes(6).toString('hex') +
        '.tmp';

    fs.writeFileSync(
        temp,
        JSON.stringify(data, null, 2),
        { mode: 0o600 }
    );

    fs.renameSync(temp, file);
}

function readCases() {
    return readJSON(CASES_FILE, {});
}

function saveCases(cases) {
    writeJSON(CASES_FILE, cases);
}

function validCaseId(id) {
    return /^PDC-\d{4}-\d{3,}$/.test(id);
}

function nextCaseId(cases) {
    const year = new Date().getFullYear();
    const file = path.join(PRIVATE, 'case-counters.json');
    const counters = readJSON(file, {});
    let highest = Math.max(Number(counters[year] || 0), year === 2026 ? 2 : 0);
    for (const id of [...Object.keys(cases), ...(fs.existsSync(CASES_DIR) ? fs.readdirSync(CASES_DIR) : [])]) {
        const match = id.match(/^PDC-(\d{4})-(\d+)$/);
        if (match && Number(match[1]) === year) highest = Math.max(highest, Number(match[2]));
    }
    counters[year] = highest + 1;
    writeJSON(file, counters);
    return 'PDC-' + year + '-' + String(highest + 1).padStart(3, '0');
}

function caseFolder(id) {
    if (!validCaseId(id)) {
        throw new Error('Invalid case ID');
    }

    return path.join(CASES_DIR, id);
}

function createCase(data = {}) {
    const cases = readCases();

    const title = String(
        data.title || ''
    ).trim().slice(0, 150);

    if (!title) {
        throw new Error('Case title is required');
    }

    const id = nextCaseId(cases);
    const now = new Date().toISOString();

    const record = {
        id,
        title,
        description: String(
            data.description || ''
        ).slice(0, 10000),
        classroom: String(
            data.classroom || ''
        ).slice(0, 100),
        libraryTopic: String(data.libraryTopic || '').trim().slice(0,150),
        trialNumber: Math.max(0,Math.min(999,Math.floor(Number(data.trialNumber)||0))),
        trialDate: /^\d{4}-\d{2}-\d{2}$/.test(String(data.trialDate||'')) ? String(data.trialDate) : '',
        status: 'Draft',
        county: readJSON(path.join(PRIVATE,'court-settings.json'),{county:'LEAP STEAM COUNTY'}).county,
        createdAt: now,
        updatedAt: now
    };

    const folder = caseFolder(id);

    if (fs.existsSync(folder)) {
        throw new Error('Case folder already exists');
    }

    fs.mkdirSync(folder, {
        recursive: true,
        mode: 0o700
    });

    for (const filename of [
        'participants.json',
        'teams.json',
        'briefings.json',
        'documents.json',
        'notes.json'
    ]) {
        writeJSON(
            path.join(folder, filename),
            {}
        );
    }

    cases[id] = record;
    saveCases(cases);

    return record;
}

function getCase(id) {
    if (!validCaseId(id)) return null;

    return readCases()[id] || null;
}

function updateCase(id, data) {
    const cases = readCases();
    const record = cases[id];

    if (!record) {
        throw new Error('Case not found');
    }

    if (data.title !== undefined) {
        const title = String(
            data.title
        ).trim().slice(0, 150);

        if (!title) {
            throw new Error('Case title is required');
        }

        record.title = title;
    }

    if (data.description !== undefined) {
        record.description = String(
            data.description
        ).slice(0, 10000);
    }

    if (data.classroom !== undefined) {
        record.classroom = String(
            data.classroom
        ).slice(0, 100);
    }

    if (data.status !== undefined) {
        if (!STATUSES.includes(data.status)) {
            throw new Error('Invalid case status');
        }

        if(['Closed','Archived'].includes(data.status)){
            if(!record.workRetentionStartedAt||!['Closed','Archived'].includes(record.status))record.workRetentionStartedAt=new Date().toISOString();
        }else {delete record.workRetentionStartedAt;delete record.studentWorkPurgedAt;}
        record.status = data.status;
    }

    if (data.libraryTopic !== undefined) record.libraryTopic = String(data.libraryTopic).trim().slice(0,150);
    if (data.trialNumber !== undefined) record.trialNumber = Math.max(0,Math.min(999,Math.floor(Number(data.trialNumber)||0)));
    if (data.trialDate !== undefined) { const date=String(data.trialDate); if(date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Invalid trial date'); record.trialDate=date; }
    record.updatedAt = new Date().toISOString();

    saveCases(cases);

    return record;
}

async function handleCases(req, res, url, helpers) {
    const prefix = '/api/cases';

    if (
        url.pathname !== prefix &&
        !url.pathname.startsWith(prefix + '/')
    ) {
        return false;
    }

    const { auth, send, body } = helpers;
    const session = auth(req);

    if (!session) {
        send(res, 401, {
            error: 'Authentication required'
        });
        return true;
    }

    if (session.role !== 'judge' && !(session.role === 'faculty' && req.method === 'GET')) {
        send(res, 403, {
            error: 'Restricted access'
        });
        return true;
    }

    const route = url.pathname
        .slice(prefix.length)
        .replace(/^\//, '');

    const method = req.method;

    try {
        // LIST ALL CASES

        if (method === 'GET' && route === '') {
            send(res, 200, {
                cases: Object.values(readCases()).filter(c=>session.role==='judge'||['Active','Closed'].includes(c.status))
            });
            return true;
        }

        // CREATE NEW CASE

        if (method === 'POST' && route === '') {
            const data = await body(req);
            const record = createCase(data);

            send(res, 201, {
                case: record
            });
            return true;
        }

        // OPEN INDIVIDUAL CASE

        if (method === 'GET' && validCaseId(route)) {
            const record = getCase(route);

            if (!record || (session.role==='faculty'&&!['Active','Closed'].includes(record.status))) {
                send(res, 404, {
                    error: 'Case not found'
                });
                return true;
            }

            send(res, 200, {
                case: record
            });
            return true;
        }

        const sub = route.match(/^(PDC-\d{4}-\d{3,})\/(duplicate|participants|briefings|teams|notes)$/);
        if (sub) {
            const [_, id, section] = sub;
            const source = getCase(id);
            if (!source || (session.role==='faculty'&&!['Active','Closed'].includes(source.status))) { send(res, 404, {error:'Case not found'}); return true; }
            if (section === 'duplicate' && method === 'POST') {
                const data = await body(req);
                const copy = createCase({title:data.title, classroom:data.classroom, description:source.description});
                for (const name of ['participants','teams','briefings']) {
                    writeJSON(path.join(caseFolder(copy.id),name+'.json'),readJSON(path.join(caseFolder(id),name+'.json'),{}));
                }
                try {
                    const records=readJSON(path.join(caseFolder(id),'interactive.json'),{}), cloned={};
                    for(const r of Object.values(records)){const key=crypto.randomUUID();cloned[key]={...r,id:key,released:false};}
                    writeJSON(path.join(caseFolder(copy.id),'interactive.json'),cloned);
                    require('./registry').duplicateCaseDocuments(id,copy.id);
                } catch(e){fs.rmSync(caseFolder(copy.id),{recursive:true,force:true});const all=readCases();delete all[copy.id];saveCases(all);throw e;}
                send(res,201,{case:copy}); return true;
            }
            if (section !== 'duplicate') {
                const file = path.join(caseFolder(id),section+'.json');
                if (method === 'GET') { let records=readJSON(file,{});if(section==='notes'&&session.role==='faculty')records=Object.fromEntries(Object.entries(records).map(([id,notes])=>[id,notes.map(({studentAuthors,...safe})=>safe)]));send(res,200,{records}); return true; }
                if (method === 'PUT') {
                    const data = await body(req);
                    if (!data.records || typeof data.records !== 'object' || Array.isArray(data.records)) throw new Error('Invalid records');
                    if (!getCase(id)) throw new Error('Case not found');
                    writeJSON(file,data.records); send(res,200,{records:data.records}); return true;
                }
            }
        }

        // DELETE CASE
        if (method === 'DELETE' && validCaseId(route)) {
            const cases = readCases();
            const record = cases[route];

            if (!record) {
                send(res, 404, {
                    error: 'Case not found'
                });
                return true;
            }

            const data = await body(req);

            if (data.confirm !== route) {
                send(res, 400, {
                    error: 'Deletion confirmation required'
                });
                return true;
            }

            fs.rmSync(caseFolder(route), {
                recursive: true,
                force: true
            });

            delete cases[route];
            saveCases(cases);

            send(res, 200, {
                success: true
            });

            return true;
        }

        // UPDATE CASE INFORMATION

        if (method === 'PUT' && validCaseId(route)) {
            const data = await body(req);
            const record = updateCase(route, data);

            send(res, 200, {
                case: record
            });
            return true;
        }

        send(res, 404, {
            error: 'Case route not found'
        });

        return true;

    } catch (error) {
        send(res, 400, {
            error: error.message
        });

        return true;
    }
}


module.exports = {
    readJSON,
    writeJSON,
    readCases,
    saveCases,
    createCase,
    getCase,
    updateCase,
    caseFolder,
    validCaseId,
    STATUSES,
    handleCases
};
