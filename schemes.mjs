import fs from 'node:fs'
import {execFileSync} from 'node:child_process'

const file = 'schemes.json'
const previous = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file,'utf8')) : {}
const now = Date.now()
const normalize = html => html.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/\s+/g,' ').trim()
const count = value => Number(value.replaceAll(',',''))

function bank(html) {
  const text = normalize(html)
  const [,day,month,year] = text.match(/account opening Report as on (\d\d)\/(\d\d)\/(\d{4})/i) || []
  const date = [year,month,day].join('-')
  if (new Date(date).toISOString().slice(0,10)!==date || Date.parse(date)>now+86400000) throw Error('date')
  if (previous.bank?.date > date) throw Error('older report')
  const rows = []
  for (const [markup] of html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)) {
    const match = normalize(markup).match(/^(\d+) ([A-Za-z &.-]+) ([\d,]+) ([\d,]+) ([\d,]+) ([\d,.]+) ([\d,]+)$/)
    if (!match) continue
    const [,index,name,...values] = match
    const [rural,urban,total,balance,cards] = values.map(count)
    if (Number(index)!==rows.length+1 || rural+urban!==total || ![rural,urban,total,cards].every(Number.isSafeInteger) || !Number.isFinite(balance)) throw Error('invalid row')
    if (name==='Total') {
      if (rows.length!==36 || new Set(rows.map(r=>r.name)).size!==36 || rows.reduce((sum,r)=>sum+r.total,0)!==total) throw Error('total mismatch')
      return {date,rows,total}
    }
    rows.push({name,rural,urban,total,balance,cards})
  }
  throw Error('no totals')
}

function mp(html) {
  const match = normalize(html).match(/कुल प्राप्‍?त आवेदन ([\d,]+) कुल प्राप्त आपत्तियां ([\d,]+) कुल पात्र आवेदक ([\d,]+)/)
  if (!match) throw Error('labels')
  const [applications,objections,eligible] = match.slice(1).map(count)
  if (![applications,objections,eligible].every(Number.isSafeInteger) || eligible>applications || eligible<1) throw Error('range')
  return {applications,objections,eligible}
}

const feeds = [
  ['bank','https://pmjdy.gov.in/statewise-statistics',bank],
  ['mp','https://cmladlibahna.mp.gov.in/',mp]
]
for (const [id,url,parse] of feeds) {
  const last = previous[id]
  if (last && now-last.attempt < (last.ok?12:3)*3600000) continue
  try {
    const html = execFileSync('curl',['--proto','=https','--proto-redir','=https','-fsSL','--max-redirs','3','--max-time','30','--max-filesize','9000000',url],{encoding:'utf8',maxBuffer:9500000})
    previous[id] = {...parse(html),checked:now,attempt:now,ok:true}
    console.log(id,'verified')
  } catch {
    previous[id] = {...last,attempt:now,ok:false}
    console.log('::warning::'+id+' unavailable or invalid. Retaining previous data.')
  }
}
fs.writeFileSync(file,JSON.stringify(previous,null,2)+'\n')
