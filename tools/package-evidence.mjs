import {copyFile, mkdir, writeFile} from 'node:fs/promises';
import {legacyPrompts} from '../lib/legacy-prompts.js';
import {prompts} from '../lib/extraction.js';
const output=new URL('../public/evidence/',import.meta.url);
await mkdir(output,{recursive:true});
for(const source of ['../README.md','../docs/ROADMAP.md','./import_workbook.py']){
 const path=new URL(source,import.meta.url);
 await copyFile(path,new URL(path.pathname.split('/').pop(),output));
}
for(const [file,set] of [['assessment-prompts',legacyPrompts],['live-prompts',prompts]]){
 await writeFile(new URL(file+'.txt',output),Object.entries(set).map(([name,prompt])=>name+'\n\n'+prompt).join('\n\n'));
}
