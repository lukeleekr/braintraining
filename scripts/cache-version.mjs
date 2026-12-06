// Run before publishing a new static build so installed copies download the whole release.
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const sw=new URL('sw.js',root);
const old=await readFile(sw,'utf8');
const stamp=/const name=prefix\+'[^']+';/;
const canonical=old.replace(stamp,"const name=prefix+'BUILD';");
const assets=canonical.match(/const urls=\[([^\]]+)\]/)[1].match(/'[^']+'/g)
 .map(s=>s.slice(1,-1)).filter(path=>path!=='./');
const hash=createHash('sha256').update(canonical);
for(const asset of assets)hash.update(asset).update(await readFile(new URL(asset,root)));
const id=hash.digest('hex').slice(0,16);
const output=canonical.replace(stamp,"const name=prefix+'"+id+"';");
if(process.argv.includes('--check')){if(output!==old)throw Error('Refresh the offline cache version before deploying.');}
else if(output!==old)await writeFile(sw,output);
