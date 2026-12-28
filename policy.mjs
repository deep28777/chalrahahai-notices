import fs from 'node:fs'
const topics={
  solar:/surya ghar|सूर्य घर/i,
  water:/jal jeevan mission|जल जीवन मिशन/i,
  housing:/PMAY[- ]?G\b|awaas yojana.*gramin|आवास योजना.*ग्रामीण/i,
  roads:/PMGSY|gram sadak|ग्राम सड़क/i,
  health:/ayushman bharat|vay vandana|आयुष्मान भारत|वय वंदना/i,
  bank:/jan dhan|जन धन|जनधन/i,
  power:/non.fossil|गैर.जीवाश्म/i,
  sanitation:/swachh bharat|स्वच्छ भारत/i,
  cities:/smart cities|स्मार्ट सिटी/i,
  polio:/pulse polio|पल्स पोलियो/i,
  state:/subhadra|सुभद्रा|ladli behna|लाड़ली बहना|gruha (lakshmi|jyothi)|kanyashree|कन्याश्री/i
}
export function collectNews(xml,now){
  const file='policy-news.json'
  const prior=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{items:[]}
  const entries=new Map(prior.items.map(item=>[item.id,item]))
  for(const [,item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)){
    const title=item.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()
    const id=item.match(/<link>https:\/\/(?:www\.)?pib\.gov\.in\/PressRelease(?:Iframe)?Page\.aspx\?PRID=(\d{5,10})/i)?.[1]
    if(!id||!title)continue
    const topic=Object.keys(topics).find(key=>topics[key].test(title))
    if(topic)entries.set(id,{id,topic,title:title.slice(0,250),seen:entries.get(id)?.seen??now})
  }
  const items=[...entries.values()].filter(item=>now-item.seen<90*86400000).sort((a,b)=>b.seen-a.seen).slice(0,100)
  fs.writeFileSync(file,JSON.stringify({checked:now,items},null,2)+'\n')
}
