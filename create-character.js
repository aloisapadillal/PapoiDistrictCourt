const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');
const file=path.join(__dirname,'private','characters.json');const id=(process.argv[2]||'STU-001').toUpperCase();
if(!/^[A-Z]{3}-\d{3}$/.test(id))throw Error('Use an ID such as STU-001');
const db=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};
if(db[id])throw Error('Character already exists. Do not overwrite without revoking existing access.');
const code=crypto.randomBytes(12).toString('base64url');const salt=crypto.randomBytes(16).toString('hex');
db[id]={salt,codeHash:crypto.scryptSync(code,salt,64).toString('hex'),role:'Student / Witness',background:'DEMO: You witnessed an argument near the classroom.',objectives:['Describe what you observed accurately.'],privateInstructions:'DEMO: You saw a message that others may not know about.',evidence:[{id:'EX-001',title:'Public screenshot (demo)',description:'A sample exhibit description.'}]};
fs.writeFileSync(file,JSON.stringify(db,null,2),{mode:0o600});
console.log(`Character: ${id}\nONE-TIME PRIVATE ACCESS CODE: ${code}\nStore this code securely. It is not saved in plaintext.`);
