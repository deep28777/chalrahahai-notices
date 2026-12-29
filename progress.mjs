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
  ['housing','https://dashboard.dord.gov.in/dashboardnew/pmayg.aspx',text=>{
    const m=text.match(/Physical Progress as on (\d\d\/\d\d\/\d{4}).{0,140}Financial Year : All Year State Name : All State.{0,180}?1 Target ([\d,]+) .{0,200}?4 House Sanctioned ([\d,]+) .{0,65}?5 House Completed ([\d,]+) /i)
    const [target,sanctioned,done]=values(m.slice(1))
    if(done>sanctioned||sanctioned>target||target>49500000||done<32683722||!Number.isInteger(done))throw Error('Order')
    return {asOf:date(m[1]),metrics:[done,sanctioned,target]}
  }],
  ['mudra','https://www.mudra.org.in/',text=>{
    const match=text.match(/Financial Year\s*:\s*(\d{4}-\d{4}).{0,100}?No. of PMMY Loans Sanctioned\s*-\s*([\d,]+).{0,120}?Amount Sanctioned[^0-9]+([\d,.]+) Crore.{0,100}?Amount Disbursed[^0-9]+([\d,.]+) Crore.{0,160}?Last Updated on:\s*(\d\d\/\d\d\/\d{4})/i)
    const metrics=values(match.slice(1,5))
    if(metrics[2]>metrics[1])throw Error('Order')
    return {year:match[1],asOf:date(match[5]),metrics}
  }]
]
for(const [id,url,parse] of sources){
  const windows = process.platform==='win32'
  if(process.platform==='darwin' && !['mudra','housing'].includes(id))continue
  if(id==='kisan'?!windows:windows && !['mudra','housing'].includes(id))continue
  const old=saved[id]
  
  if(old && now-old.attempt<(old.ok?12:4)*3600000 && (old.ok||!['mudra','housing'].includes(id)||old.runner===process.platform))continue
  try{
    const html=execFileSync('curl',['-fsSL','--max-time','18','--max-redirs','3','--proto','=https','--max-filesize','8000000',url],{encoding:'utf8',maxBuffer:8500000})
    const text=html.replace(/<!--[\s\S]*?-->|<(script|style)[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/\s+/g,' ')
    const data=parse(text)
    if(data.asOf && (Date.parse(data.asOf)>now+86400000 || data.asOf<old?.asOf))throw Error('Date')
    saved[id]={...data,ok:true,attempt:now,checked:now}
    console.log(id,'validated',data)
  }catch(error){
    saved[id]={...old,runner:process.platform,attempt:now,ok:false}
    console.warn('::warning::'+id+' unavailable or changed. Preserving last verified report.')
  }
}
fs.writeFileSync(file,JSON.stringify(saved,null,2)+'\n')
