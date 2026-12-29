import fs from 'node:fs'
import {execFileSync} from 'node:child_process'

const file = 'progress.json'
const saved = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file,'utf8')) : {}
const now = Date.now()
function values(match) {
  if (!match) throw Error('Missing labels')
  const numbers = match.slice(1).map(x=>Number(x.replaceAll(',','')))
  if (!numbers.every(x=>Number.isFinite(x)&&x>0&&x<1e10)) throw Error('Invalid count')
  return numbers
}
function date(text) {
  const [d,m,y]=text.split('/')
  return new Date(y+'-'+m+'-'+d).toISOString().slice(0,10)
}
const sources = [
  ['kisan','https://www.pmkisan.gov.in/',text=>{
    const m=text.match(/Period Wise Number of Farmers Benefited ([\d,]+) ((?:AUG-NOV|APR-JUL|DEC-MAR) \d{4}-\d{2}) ([\d,]+) ((?:AUG-NOV|APR-JUL|DEC-MAR) \d{4}-\d{2})/i)
    return {year:m[2],prior:m[4],metrics:values([null,m[1],m[3]])}
  }],
  ['clean','https://sbm.gov.in/sbmgdashboard/',text=>{
    const [all,covered,plus,model]=values(text.match(/Total Villages ([\d,]+).{0,180}?SBM Villages ([\d,]+) ODF Plus Villages (?:\+ \d+ )?\*? ?([\d,]+) ODF Plus Model (?:\+ \d+ )?([\d,]+) ODF Plus Model/i))
    if(all<covered || covered<plus || plus<model)throw Error('Order')
    return {metrics:[plus,model,covered]}
  }],
  ['urban','https://pmay-urban.gov.in/',text=>{
    const [sanctioned,started,completed]=values(text.match(/PMAY\(U\)\s*-\s*Progress ([\d.]+) Lakhs Houses Sanctioned ([\d.]+) Lakhs Houses Grounded ([\d.]+) Lakhs Houses Completed/i))
    if(completed>started||started>sanctioned)throw Error('Order')
    return {metrics:[completed,started,sanctioned]}
  }],
  ['ujjwala','https://www.pmuy.gov.in/',text=>{
    const match=text.match(/Total Connections Released under Pradhan Mantri Ujjwala Yojana \*as on (\d{1,2} [A-Za-z]+ \d{4}) ([\d,]+) /i)
    return {asOf:new Date(match[1]+' UTC').toISOString().slice(0,10),metrics:values(match.slice(1))}
  }],

]
for(const [id,url,parse] of sources){
  const windows = process.platform==='win32'
  if(windows!==(id==='kisan'))continue
  const old=saved[id]
  
  if(old && now-old.attempt<(old.ok?12:4)*3600000)continue
  try{
    const html=execFileSync('curl',['-fsSL','--max-time','18','--max-redirs','3','--proto','=https','--max-filesize','8000000',url],{encoding:'utf8',maxBuffer:8500000})
    const text=html.replace(/<!--[\s\S]*?-->|<(script|style)[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/\s+/g,' ')
    const data=parse(text)
    if(data.asOf && (Date.parse(data.asOf)>now+86400000 || data.asOf<old?.asOf))throw Error('Date')
    saved[id]={...data,ok:true,attempt:now,checked:now}
    console.log(id,'validated',data)
  }catch(error){
    saved[id]={...old,attempt:now,ok:false}
    console.warn('::warning::'+id+' unavailable or changed. Preserving last verified report.')
  }
}
// The public Worker reads only two ministry dashboards and returns normalized counts.
if(process.platform==='linux'){
  const due=['mudra','housing'].filter(id=>!saved[id]?.checked||now-saved[id].attempt>=(saved[id].ok?12:4)*3600000||saved[id].runner)
  let reports
  if(due.length){
    try{
      const response=await fetch('https://chalrahahai-dashboards.deepanshujaiswal48.workers.dev/figures',{signal:AbortSignal.timeout(25000)})
      if(response.ok)reports=await response.json()
    }catch{console.warn('Dashboard service unreachable')}
  }
  for(const id of due){
    const old=saved[id]
    try{
      const {metrics,year,asOf,checked}=reports[id]
      if(!Number.isSafeInteger(checked)||checked<now-4*3600000||checked>now+60000||checked<old?.checked||
        !/^\d{4}-\d\d-\d\d$/.test(asOf)||new Date(asOf).toISOString().slice(0,10)!==asOf||
        Date.parse(asOf)>now+86400000||asOf<old?.asOf)throw Error('Date')
      if(!Array.isArray(metrics)||metrics.length!==3||!metrics.every(n=>Number.isFinite(n)&&n>0&&n<1e10))throw Error('Numbers')
      const [a,b,c]=metrics
      const fy=Number(asOf.slice(0,4))-(Number(asOf.slice(5,7))<4?1:0)
      if(id==='housing'?(!metrics.every(Number.isSafeInteger)||a>b||b>c||c>49500000||a<32683722)
        :(!Number.isSafeInteger(a)||c>b||year!==fy+'-'+(fy+1)))throw Error('Scope')
      saved[id]={year,asOf,metrics,checked,ok:true,attempt:now}
      console.log(id,'validated',asOf,metrics)
    }catch{
      if(old?.checked)saved[id]={...old,attempt:now,ok:false}
      else delete saved[id]
      console.warn('::warning::'+id+' unavailable or changed. Preserving last verified report.')
    }
  }
}
fs.writeFileSync(file,JSON.stringify(saved,null,2)+'\n')
