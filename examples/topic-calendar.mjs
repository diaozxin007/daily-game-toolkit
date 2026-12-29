import {personForms,personPack} from './person-packs.mjs'
import {readFileSync} from 'node:fs'
import {build,planRounds,normalize} from '../dist/index.js'

const read=path=>JSON.parse(readFileSync(path,'utf8'))
const links=read(new URL('./topic-links.json',import.meta.url))
const wiki=id=>'https://www.wikidata.org/wiki/'+id
const unique=answers=>[...new Map(answers.map(a=>[a.id,a])).values()]

function grouped(pattern,answers,key,prompt){
 return Object.entries(Object.groupBy(answers,key)).map(([value,items])=>({
   id:pattern+'-'+value,kind:pattern,question:prompt(value),answers:unique(items)
 }))
}
function initials(items,pattern,subject){
 return grouped(pattern,items.filter(a=>/^[a-z]/.test(normalize(a.name))),a=>normalize(a.name)[0],
   letter=>'Name '+subject+' whose full name starts with '+letter.toUpperCase()+'.')
}
function schedule(pool,patterns,types,days=30){
 const middle=patterns.slice(2,6)
 const slots=[[patterns[0]],[patterns[1]],middle,middle,middle,middle,[patterns[6]]]
 const selected=pool.filter(q=>patterns.includes(q.kind)&&q.answers.length>=5)
 return planRounds(build(selected.map(q=>({...q,pattern:q.kind,answerType:types[q.kind]??types.default,
   level:middle.includes(q.kind)?'regular':'open'}))),slots,days,days===1?0:2)
}

function movies(){
 const pool=read('bank/movies.json').filter(q=>q.kind!=='actors'||q.answers.filter(a=>a.visibility>=50).length>=4)
 const franchises=new Set()
 for(const q of personPack('movies')){
  const {name}=q.answers[0].facts
  const series=name.match(/Harry Potter|The Lord of the Rings|Star Wars|Pirates of the Caribbean|Avengers|Terminator|The Godfather/)?.[0]
  if(series&&franchises.has(series))continue
  if(series)franchises.add(series)
  pool.push(q)
 }
 return schedule(pool,['title_words','decade','actors','genre','director','studios','cast'],{default:'film',cast:'person'})
}

function geography(){
 const pool=read('bank/geography.json')
 const countries=read('datasets/geography/countries.json')
 const cities=[]
 for(const [iso,entries] of Object.entries(links.capitals)){
  const country=countries[iso]
  for(const [id,[name,visibility,geo]] of Object.entries(entries)){
   const city=country.capital_records.find(c=>geo?String(c.geoname_id)===geo:c.city===name)
   cities.push({id,name,visibility,aliases:[...new Set([city.city,city.source_name].filter(a=>a&&a!==name))],
     source:wiki(country.qid)+'#P36',facts:{iso,region:country.region,city:city.city}})
  }
 }
 pool.push(...grouped('capital',cities,a=>a.facts.region,r=>'Name a national capital in '+r+'.'))
 return schedule(pool,['initial','capital','border','subregion','land-area','population-region','ending'],
   {default:'country',capital:'city'})
}

// Initial questions ask for a displayed team name, not a specific franchise era.
function teamNames(teams){
 const groups=Object.groupBy(teams,a=>normalize(a.name))
 return Object.values(groups).map(items=>{
  const a=items.reduce((best,item)=>item.visibility>best.visibility?item:best)
  const aliases=[...new Set(items.flatMap(item=>item.aliases??[]))].filter(s=>!Object.hasOwn(groups,normalize(s)))
  if(items.length===1)return {...a,aliases}
  return {...a,aliases,sources:[...new Set(items.flatMap(item=>item.sources??[item.source]))],
   facts:{...a.facts,teams:items.map(({id,source,visibility})=>({id,source,visibility}))}}
 })
}

function sport(topic){
 const pool=personPack(topic)
 const players=read('datasets/'+topic+'/players.json').map(({id,name,source,extra})=>personForms(topic,{
   id,name,source,visibility:extra.sitelinks,facts:{year:extra.birth_year,sport:topic}
 }))
 const teams=unique(pool.filter(q=>q.kind==='team').flatMap(q=>q.answers))
 const label=topic==='american-football'?'American football':topic
 const player=(topic==='american-football'?'an ':'a ')+label+' player in this collection'
 pool.push(...initials(players,'player-initial',player),
   ...initials(teamNames(teams),'team-initial','a team in this '+label+' collection'),
   ...grouped('decade',players.filter(a=>Number.isInteger(a.facts.year)),a=>Math.floor(a.facts.year/10)*10,
    d=>'Name '+player+' born in the '+d+'s.'))
 for(const q of pool)if(!q.topic)q.id=topic+'-'+q.id
 return schedule(pool,['position','team','player-by-team','position-decade','team-initial','decade','player-initial'],
   {default:'player',team:'team','team-initial':'team'})
}

function history(){
 const records=read('datasets/history/records.json').records
 const aliases=new Map(read('bank/history.json').flatMap(q=>q.answers).filter(a=>a.aliases?.length).map(a=>[a.id,a.aliases]))
 const pool=[]
 function add(kind,prompt,filter,people=false){
  const answers=records.filter(filter).flatMap(r=>(people?r.relations:[r]).map(a=>({
   id:a.id,name:a.name.replace(/^first publication of /,'').replace(' (natural philosophy)',''),
   aliases:aliases.get(a.id)??[],visibility:links.history[a.id],source:'https://www.wikidata.org/w/index.php?title='+r.id+'&oldid='+r.revision,facts:{record:r.id,year:r.year,property:a.property,revision:r.revision}
  })))
  pool.push({id:'history-'+kind,kind,question:prompt+' Use the 1683–1896 collection.',answers:unique(answers)})
 }
 add('battle','Name a battle.',r=>r.category==='battle')
 add('writers','Name an author of a work published after 1800.',r=>r.category==='publication'&&r.year>1800,true)
 add('event','Name an event other than a battle or book publication.',r=>!['battle','publication'].includes(r.category))
 add('early','Name a work first published before 1800.',r=>r.category==='publication'&&r.year<1800)
 add('earlier writers','Name an author of a work published before 1800.',r=>r.category==='publication'&&r.year<1800,true)
 add('participants','Name a participant in a battle or revolution.',r=>['battle','revolution'].includes(r.category),true)
 add('later','Name a work first published after 1800.',r=>r.category==='publication'&&r.year>1800)
 return schedule(pool,pool.map(q=>q.kind),{default:'event',early:'work',later:'work',writers:'person','earlier writers':'person',participants:'person'},1)
}

export const calendars={movies,geography,history}
for(const topic of ['soccer','basketball','baseball','american-football']) calendars[topic]=()=>sport(topic)
if(process.argv[1]?.endsWith('topic-calendar.mjs')){
 for(const [topic,make] of Object.entries(calendars)){
  if(process.argv[2]&&topic!==process.argv[2])continue
  for(const [d,round] of make().entries())for(const [i,q] of round.entries())
   console.log([topic,d+1,i+1,q.pattern,q.answerType,q.answers.length,q.question,q.id].join('\t'))
 }
}
