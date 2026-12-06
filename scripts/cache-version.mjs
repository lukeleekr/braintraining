// Give the page, worker and online update check the same fingerprint for this release.
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const read=file=>readFile(new URL(file,root),'utf8');
const oldWorker=await read('sw.js'),oldPage=await read('index.html');
const stamp=/const name=prefix\+'[^']+';/;
const pageStamp=/<meta name="app-build" content="[^"]+">/;
if(!stamp.test(oldWorker)||!pageStamp.test(oldPage))throw Error('Missing build marker');
const worker=oldWorker.replace(stamp,"const name=prefix+'BUILD';");
const page=oldPage.replace(pageStamp,'<meta name="app-build" content="BUILD">');
const assets=worker.match(/const urls=\[([^\]]+)\]/)[1].match(/'[^']+'/g)
 .map(s=>s.slice(1,-1)).filter(path=>path!=='./');
const hash=createHash('sha256').update(worker);
for(const asset of assets) {
 const data=asset==='./index.html'?page:await readFile(new URL(asset,root));
 hash.update(asset).update(data);
}
const build=hash.digest('hex').slice(0,16);
const outputs={
 'sw.js':worker.replace(stamp,"const name=prefix+'"+build+"';"),
 'index.html':page.replace(pageStamp,'<meta name="app-build" content="'+build+'">'),
 'version.json':JSON.stringify({build})+'\n'
};
for(const [file,content] of Object.entries(outputs)){
 let existing;
 try {existing=await read(file);}catch(err){if(err.code!=='ENOENT')throw err;}
 if(existing===content)continue;
 if(process.argv.includes('--check'))throw Error('Refresh the build marker in '+file+' before deploying.');
 await writeFile(new URL(file,root),content);
}
