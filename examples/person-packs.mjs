import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

const read=path=>JSON.parse(readFileSync(path,'utf8'))
const forms=read(new URL('./person-aliases.json',import.meta.url))

// Build once per sport. Never assign a surname over a registered mononym.
const rosters=new Map()
function roster(topic){
 if(rosters.has(topic))return rosters.get(topic)
 const players=read('datasets/'+topic+'/players.json')
 const key=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
 const reserved=new Set(players.map(p=>key(p.name)))
 const byId=new Map()
 for(const {id,name} of players){
  const base=name.replace(/,? (?:Jr\.?|Sr\.?|II|III|IV)$/u,'')
  const words=base.split(' ')
  if(words.length<2)continue
  let i=words.length-1
  while(i>1&&/^(?:de|del|der|di|van|von|ter|la|da|dos|du)$/i.test(words[i-1]))i--
  const surname=words.slice(i).join(' ')
  const initial=words[0][0]
  const variants=[surname,initial+'. '+surname,initial+' '+surname]
  if(base!==name)variants.push(base,name.replaceAll('.',''))
  if(name.includes("'"))variants.push(name.replaceAll("'",""),surname.replaceAll("'",""))
  byId.set(id,variants.filter(v=>!reserved.has(key(v))))
 }
 rosters.set(topic,byId)
 return byId
}

// Attach every reviewed claimant. The SDK resolves collisions within the current question.
export function personForms(topic,a){
 const generated=topic==='movies'?[]:roster(topic).get(a.id)??[]
 const extra=[...forms[topic]?.[a.id]??[],...generated]
 return extra.length?{...a,aliases:[...new Set([...a.aliases??[],...extra])]}:a
}

export function personPack(topic){
 if(!Object.hasOwn(forms,topic))throw Error('Expected one of '+Object.keys(forms).join(', '))
 if(topic==='movies'){
  const {cast}=read(new URL('./topic-links.json',import.meta.url))
  const films=read('datasets/movies/records.json').records
  return films.filter(m=>cast[m.id]).map(({id,name,year})=>({
   id:'cast-'+id,topic,kind:'cast',question:'Name a cast member of '+name+' ('+year+').',
   answers:Object.entries(cast[id]).map(([person,[actor,visibility]])=>personForms(topic,{
    id:person,name:actor,visibility,source:'https://www.wikidata.org/wiki/'+id+'#P161',facts:{film:id,name,year}
   }))
  }))
 }
 const pool=read('bank/'+topic+'.json')
 for(const q of pool)q.answers=q.answers.map(a=>personForms(topic,a))
 return pool
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(personPack(process.argv[2])))
