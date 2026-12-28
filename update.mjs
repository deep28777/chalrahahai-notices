import {collectNews} from './policy.mjs';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {feeds,parse} from './parse.mjs';
const now=Date.now();
const old=fs.existsSync('notices.json')?JSON.parse(fs.readFileSync('notices.json','utf8')):{checks:[],items:[]};
const checks=[],items=new Map(old.items.map(i=>[i.portal+' '+i.url,i]));
const age=90*86400000;
for(const [source,url] of Object.entries(feeds)){
 const previous=old.checks.find(c=>c.source===source);
 if(source==='nta'&&previous?.success&&now-previous.success<5.5*3600000&&(process.env.GITHUB_EVENT_NAME==='schedule'||process.env.BACKUP==='true')){
  checks.push(previous);
  continue;
 }
 const check={source,attempted:now,success:previous?.success||null,state:'failed'};
 try{
  const data=execFileSync('curl',['--silent','--location','--max-redirs','4','--proto-redir','=https','--show-error','--fail','--max-time','35','--max-filesize','6000000','--proto','=https',url],{encoding:'utf8',maxBuffer:6500000});
  const parsed=parse(source,data);
  if(source==='pib'){
    try{collectNews(data,now)}catch{console.warn('::warning::Scheme news refresh failed')}
  }
  let count=0;
  for(const entry of parsed){
    if(entry.published && (!Number.isFinite(Date.parse(entry.published))||Date.parse(entry.published)<now-age||Date.parse(entry.published)>now+86400000))continue;
    const key=entry.portal+' '+entry.url;
    items.set(key,{...entry,first_seen:items.get(key)?.first_seen??now});
    count++;
  }
  check.success=now;
  check.state='ok';
  console.log(source,'feed parsed, matching entries:',count);
 }catch(error){
  console.log('::warning::'+source+' unavailable. Keeping previously verified links. '+(error.status?'curl code '+error.status:'Unexpected format'));
 }
 checks.push(check);
}
const result=[...items.values()].filter(x=>(x.published?Date.parse(x.published):x.first_seen)>=now-age)
 .sort((a,b)=>b.first_seen-a.first_seen||(b.published||'').localeCompare(a.published||'')).slice(0,150);
fs.writeFileSync('notices.json',JSON.stringify({checks,items:result},null,2)+'\n');


