export const feeds = {
 pib:"https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3",
 nta:"https://nta.ac.in/NoticeBoardArchive"
};
const matches={
 incometax:/income[ -]?tax.{0,40}(portal|filing|return)|e[ -]?filing.{0,20}(portal|income tax)|आयकर.{0,50}(पोर्टल|रिटर्न|फाइल|फ़ाइल)/i,
 gst:/\b(?:GSTN|GSTR[- ]?\d+)|\bGST\b.{0,45}(portal|return|filing|service disruption)|जीएसटी.{0,45}(पोर्टल|रिटर्न|फाइल|फ़ाइल|नेटवर्क)/i,
 jeemain:/\bJEE[\s(–-]*Main|joint entrance examination.{0,12}main|जेईई.{0,10}मेन/i,
 neet:/\bNEET[\s(–-]*(UG|undergraduate)|eligibility.cum.entrance test.{0,25}UG|नीट.{0,10}यूजी/i,
 mca:/\bMCA[ -]?(21|V3|portal)|एमसीए.{0,10}(21|पोर्टल|वी3)/i,
 myaadhaar:/my[ -]?aadhaar|आधार.{0,25}(पोर्टल|अपडेट|ऑनलाइन|प्रमाणीकरण)|मायआधार|aadhaar.{0,35}(portal|online|update|authentication)/i
};
const clean=t=>t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1").replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/&amp;/g,"&").replace(/\s+/g," ").trim();
export function parse(source,body){
 const items=[];
 let recognized=0;
 const add=(title,url,published=null)=>{
   recognized++;
   for(const [portal,re] of Object.entries(matches)){
     if(source==="nta"&&!["jeemain","neet"].includes(portal))continue;
     if(re.test(title))items.push({portal,source,url,title:title.slice(0,260),published});
   }
 };
 if(source==="pib"){
   for(const [,item] of body.matchAll(/<item>([\s\S]*?)<\/item>/gi)){
     const title=clean(item.match(/<title>([\s\S]*?)<\/title>/i)?.[1]||"");
     const id=item.match(/<link>https:\/\/(?:www\.)?pib\.gov\.in\/PressRelease(?:Iframe)?Page\.aspx\?PRID=(\d{5,10})/i)?.[1];
     if(id&&title)add(title,"https://www.pib.gov.in/PressReleasePage.aspx?PRID="+id);
   }
 }else if(source==="nta"){
   for(const row of body.split(/<\/tr>/i)){
     const title=clean(row.match(/<content[^>]*>([\s\S]*?)<\/content>/i)?.[1]||"");
     const path=row.match(/href=["'](\/Download\/Notice\/Notice_(\d{4})(\d{2})(\d{2})\d+\.pdf)["']/i);
     if(path&&title)add(title,"https://nta.ac.in"+path[1],path.slice(2,5).join("-"));
   }
 }
 if(!recognized)throw Error("Unrecognized feed");
 return items;
}

