'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=__dirname,source=path.join(root,'private'),base=path.join(root,'..','papoi-private-backups');
const [action,name,confirm]=process.argv.slice(2);fs.mkdirSync(base,{recursive:true,mode:0o700});
function snapshot(){const dest=path.join(base,new Date().toISOString().replace(/[:.]/g,'-'));fs.cpSync(source,dest,{recursive:true,errorOnExist:true,force:false});console.log('Backup:',dest);return dest;}
if(action==='save')snapshot();else if(action==='list')console.log(fs.readdirSync(base).join('\n'));else if(action==='restore'&&confirm==='RESTORE'&&/^\d{4}-\d\d-\d\dT[\d-]+Z$/.test(name||'')){const src=path.join(base,name);if(!fs.statSync(src).isDirectory())throw Error('Invalid backup');snapshot();const stage=source+'.restore-'+process.pid;fs.cpSync(src,stage,{recursive:true});fs.renameSync(source,source+'.previous-'+process.pid);fs.renameSync(stage,source);console.log('Restored. Previous private directory retained.');}else{console.log('Stop server first. Usage: node backup.js save | list | restore BACKUP_NAME RESTORE');process.exitCode=1;}
