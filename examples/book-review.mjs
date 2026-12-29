// Editorial overrides for the playable calendar only. Keep benchmark samples intact.
import {readFileSync} from 'node:fs'
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'))
const reviewed=read('./book-reviewed.json')
const texts=read('./book-mentions.json')
const wiki=id=>'https://www.wikidata.org/wiki/'+id
const excluded={
 'historical fiction':['Q1541914'],
 'detective fiction':['Q127149'],
 'science fiction':['Q182502','Q271764','Q374098'],
 'horror fiction':['Q182502'],
 Germany:['Q212898'],France:['Q183565'],India:['Q183565']
}
const anthologies=new Set(['Q19902626','Q7972873','Q3828731','Q12355096','Q1147015'])
const mentioned=new Set(['Q11293118','Q1250338','Q3174865','Q3430858','Q713701','Q774644','Q7881262','Q842178'])
const display={Q2504499:'The Magic Finger',Q338034:'The Belly of Paris',Q2699195:'Cousin Pons'}
const aliases={
 Q65073040:['The 7½ Deaths of Evelyn Hardcastle','The 7 1/2 Deaths of Evelyn Hardcastle'],
 Q1756253:['The Fall of Berlin 1945'],Q128917:['The Three Bears'],
 Q2059424:['Boy'],Q1164830:['Danny, the Champion of the World'],Q1258661:['Professor Quirrell'],
 Q2344630:['Norberta'],Q128906158:['Dunya','Dounia','Avdotya Raskolnikova']
}
const names={
 'cast-Q170583':{'Catherine Bennet':['Kitty Bennet','Kitty'],'Mrs. Hurst':['Louisa Hurst'],'Miss de Bourgh':['Anne de Bourgh']},
 'cast-Q74287':{Thranduil:['The Elvenking','Elvenking']},
 'cast-Q130295':{'King of the Winged Monkeys':['Monkey King','King of the Monkeys'],'Queen of the Field Mice':['The Queen of the Field Mice']},
 'cast-Q182961':{'Mrs. Fairfax':['Mrs Fairfax','Alice Fairfax']},
 'cast-Q62879':{'Mrs. Cratchit':['Mrs Cratchit']}
}
const noTitle=new Set(['Q27516197','Q27516261','Q102115276','Q665830','Q5981005','Q102132052','Q2718131','Q124089279'])
const term=(s,w)=>new RegExp('(?<![\\p{L}\\p{M}\\p{N}_])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{M}\\p{N}_])','iu').test(s)
function title(q,a){
 if(noTitle.has(a.id))return false
 const s=a.name.replace(/\s*\(\d{4}(?:[-–]\d{4})?\)$/,'')
 const words=a.facts.title_words??[a.facts.word]
 if(!words.some(w=>term(s,w)))return false
 if(q.id==='title-unit-of-time'&&/^second$/i.test(a.facts.word))return false
 if(q.id==='title-word-for-a-group-of-people'&&/^(leagues|bands)$/i.test(a.facts.word))return false
 if(q.id==='title-city'&&s.startsWith('Jack London')&&term(s,'San Francisco'))a.facts={...a.facts,word:'San Francisco'}
 return true
}
export function review(q,clues){
 const work=q.id.slice(5)
 const author=q.pattern==='author'?q.answers[0].facts.author:null
 const hp=q.id==='cast-Q43361'
 const key=q.id.startsWith('title-')?q.id.slice(6).replaceAll('-',' '):null
 const text=texts[q.id]
 if(hp)q.rule='Include named creatures and characters appearing in the first book. A mention alone does not count.'
 if(q.pattern==='title'){
  q.rule+=' Match whole words only.'
  if(q.question.includes('animal name'))q.rule+=' Mythical animals count.'
  if(['city','food','body part','vehicle','month name'].includes(key))q.rule+=' Identical spellings count even as proper names or in another sense.'
  if(key==='unit of time')q.rule+=' Second as an ordinal does not count.'
  if(key==='word for a group of people')q.rule+=' Exclude units of distance and objects.'
  if(key==='body part')q.rule+=' Body, skull and skin count.'
  if(key==='building')q.rule+=' Libraries, restaurants and lighthouses count.'
 }
 if(['setting','place challenge'].includes(q.pattern))q.rule='At least one scene must take place there. A passing reference alone does not count.'
 if(author)q.rule='Joint authorship counts. Editing or contributing one story to an anthology does not.'
 q.answers=q.answers.filter(a=>{
  if(a.name.endsWith('...')&&a.name!=='And Another Thing...')return false
  if(hp&&mentioned.has(a.id))return false
  if(author&&(anthologies.has(a.id)||['Q123940701','Q123940828','Q124089279'].includes(a.id)))return false
  if(excluded[a.facts.genre??a.facts.settings]?.includes(a.id))return false
  return true
 }).map(a=>({...a,facts:{...a.facts}}))
 const extras=hp?reviewed.cast:author?reviewed.authors[author]:key?reviewed.titles:null
 for(const [id,[visibility,label]] of Object.entries(extras??{})){
  const name=display[id]??label
  if(q.answers.some(a=>a.id===id||a.name===name))continue
  let facts
  if(hp)facts={work,kind:'character'}
  else if(author)facts={record_id:id,author}
  else{
   const word=name.match(clues[key])?.[0]??(key==='building'?name.match(/\b(library|lighthouse|restaurant)\b/i)?.[0]:key==='body part'?name.match(/\b(body|skull|skin)\b/i)?.[0]:null)
   if(!word)continue
   facts={title:name,word}
  }
  q.answers.push({id,name,visibility,source:wiki(id),facts})
 }
 if(text){
  // Use the same observable for the entire cast, including characters without a QID.
  for(const [name,[pattern,count]] of Object.entries(text.mentions)){
   let a=q.answers.find(x=>x.name===name)
   if(!a){
    a={id:work+'-'+name.toLowerCase().replace(/[^a-z]+/g,'-'),name,source:text.source,facts:{work,kind:'character'}}
    q.answers.push(a)
   }
   a.sources=[...new Set([a.source,...a.sources??[],text.source])]
   a.visibility=count
   a.facts.mentions={pattern,count,source:text.source}
  }
  if(q.answers.some(a=>!a.facts.mentions))throw Error('Missing cast mention counts '+q.id)
 }
 for(const a of q.answers){
  if(a.id==='Q128906158'){
   a.aliases=[...a.aliases??[],a.name]
   a.name='Avdotya Romanovna Raskolnikova'
  }
  if(a.id==='Q2504499'){
   a.name=display[a.id]
   if(key)a.facts={title:a.name,word:'Finger'}
   a.sources=[a.source,'https://www.roalddahl.com/stage/the-magic-finger']
  }else if(q.pattern==='title'&&display[a.id]){
   a.aliases=[...a.aliases??[],a.name]
   a.name=a.facts.title=display[a.id]
  }
  const more=[...aliases[a.id]??[],...names[q.id]?.[a.name]??[]]
  if(more.length)a.aliases=[...new Set([...a.aliases??[],...more])]
 }
 if(q.pattern==='title')q.answers=q.answers.filter(a=>title(q,a))
}
