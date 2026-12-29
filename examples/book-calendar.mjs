import {review} from './book-review.mjs'
import {readFileSync} from 'node:fs'
import {normalize,build,indexBooks,planRounds,matchAnswer,createDailyGame} from '../dist/index.js'
import assert from 'node:assert/strict'
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const works=read('datasets/books/entities.json')
const graph=indexBooks(works,read('datasets/books/relations.json'))
const counts=read(new URL('./characters.json',import.meta.url))
const raw=read('bank/books.json')
const clues={
  number:/\b(\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion)\b/i,
  city:/\b(London|Paris|Berlin|New York|Oxford|Edinburgh|Moscow|Tokyo|Rome|Venice|Los Angeles|Boston|Chicago|Seattle|Dublin|Cairo|Istanbul|Vienna|Barcelona|Shanghai|Amsterdam|Prague|San Francisco|Baghdad|Bombay|Lisbon|Brussels|Jerusalem|Dallas|Orlando|Washington|New Orleans|Havana|Memphis|Munich|Athens|Kyoto|Sydney|Baltimore|Budapest|Birmingham|Beijing|Antwerp)\b/i,
  occupation:/\b(soldier|doctor|teacher|pilot|detective|nurse|baker|priest|sailor|spy|tailor|writer|poet|artist|painter|engineer|professor|lawyer|judge|physician|alchemist|librarian|gardener|cook|chef|merchant|farmer|butcher|carpenter|journalist|postman|magician|clerk|architect|musician|pianist|dancer|shepherd|barber|captain|officer|actor|actress|hunter|glassblower|tinker|cooper)s?\b/i,
  food:/\b(apples?|cake|chocolate|bread|eggs?|ham|cheese|milk|meat|rice|peach(?:es)?|pears?|oranges?|grapes?|soup|honey|butter|potatoes|salt|sugar|pie|jam|fish|banana|lemon|candy|chicken|beef|fruit|berries|tomato|mushrooms?|nuts?|beans?|polenta)\b/i,
  'time of day':/\b(dawn|dusk|morning|evening|afternoon|midnight|midday|noon|night|nights|twilight|sunrise|sunset|daybreak)\b/i,
  'celestial body':/\b(stars?|moons?|suns?|planets?|earth|mars|venus|jupiter|mercury|saturn|comets?|neptune|pluto|asteroids?)\b/i,
  plant:/\b(rose|tulip|tree|grass|oak|pine|maple|orchid|daisy|lily|willow|violet|poppy|flower|thorn|olive|ivy|apple|cedar|elm|birch|cherry|palm|bamboo|wheat|corn|fern|lotus|asphodel)s?\b/i,
  weather:/\b(rain|snow|wind|storm|storms|thunder|lightning|fog|mist|hurricane|blizzard|tempest|tornado|frost|clouds?|hail|sunshine|snowy|rainy|windy|stormy)\b/i
}
const wordGroups={
 'family relationship':'mother|father|brother|sister|son|daughter|wife|husband|uncle|aunt|cousin|grandmother|grandfather',
 'body part':'eye|hand|face|arm|heart|head|foot|leg|mouth|ear|finger|bone|nose|neck|tooth|teeth|feet',
 'direction':'north|south|east|west|northern|southern|eastern|western',
 'body of water':'sea|ocean|lake|river|pond|bay|stream|creek',
 'landform':'mountain|island|valley|hill|desert|cliff|peak|cave|rock',
 'building':'house|castle|tower|palace|hotel|church|school|cathedral|temple|prison|factory|cottage',
 'room':'room|kitchen|bedroom|bathroom|attic|cellar|hall|library|chamber',
 'royal title':'king|queen|prince|princess|emperor|empress',
 'metal':'gold|silver|iron|steel|copper|bronze|tin|lead|brass|platinum',
 'vehicle':'car|train|ship|boat|bus|bicycle|plane|airplane|rocket|submarine|truck|carriage',
 'weapon':'gun|sword|knife|knives|dagger|rifle|pistol|bomb|arrow|spear|axe|blade',
 'unit of time':'second|minute|hour|day|week|month|year|century|decade',
 'month name':'january|february|march|april|may|june|july|august|september|october|november|december',
 'word for a child':'baby|babies|child|children|boy|girl|kid',
 'word for a text':'book|diary|journal|letter|story|stories|tale|poem|song|novel',
 'word for a journey':'journey|trip|voyage|travels|adventure|quest|tour|expedition',
 'word for a place to live':'home|house|apartment|cottage|manor|hut|farm|mansion',
 'word for a group of people':'family|club|society|army|team|company|league|gang|band|crowd'
}
for(const [key,words] of Object.entries(wordGroups))
 clues[key]=new RegExp('\\b(?:'+words+')'+(['month name','direction','metal'].includes(key)?'':'s?')+'\\b','i')
const pool=[]
const sample=[]
function add(q,pattern,level,focus){
  pool.push({...q,pattern,level,focus,answerType:pattern==='reverse'?'character':'book'})
}
for(const q of raw){
 const f=q.answers[0].facts
 if(f.title_words) add(q,'title','open')
 if(f.author && /^(George Orwell|Stephen King|Charles Dickens|Agatha Christie|Jane Austen|J. K. Rowling|J. R. R. Tolkien|Ernest Hemingway|Mark Twain|C. S. Lewis|John Steinbeck|F. Scott Fitzgerald|George R. R. Martin|John Green|Neil Gaiman|Haruki Murakami|Jules Verne|H. G. Wells|Arthur Conan Doyle|Isaac Asimov|Dan Brown|Roald Dahl|Leo Tolstoy|Virginia Woolf|Ray Bradbury|Terry Pratchett|Douglas Adams|Victor Hugo|William Shakespeare|Jack London|Ursula K. Le Guin|Michael Crichton|Philip Pullman|Kurt Vonnegut|Arthur C. Clarke|Stephenie Meyer|Franz Kafka|Philip K. Dick)$/.test(f.author) && q.answers.length>=8 && q.answers.filter(a=>a.visibility>=25).length>=2)
   add(q,'author','regular',f.author)
 if(f.settings && /Devon|Yorkshire|Chicago|Los Angeles|Rome|Florida|Hogwarts Castle|Vienna|Massachusetts|Boston|Saint Petersburg|Scotland|San Francisco|Russian Empire/.test(q.question))
   add({...q,question:q.question.replace('in Russian','in the Russian')},'place challenge','challenge')
 else if(f.settings && q.answers.length>=8 && q.answers.some(a=>a.visibility>=40))
   add({...q,question:q.question.replace('in United','in the United')},'setting','regular')
 if(f.genre && f.year) add(q,'genre era','challenge')
 if(f.genre && !f.year){
   const genre=q.question.replace(/^Name a book tagged as |\.$/g,'').replace('adventure fiction','adventure')
   add({...q,question:'Name '+(genre==='adventure'?'an ':'a ')+genre+' book.'},'genre','open')
 }
 // One representative per series. Avoid ambiguous names like M or Death.
 if(f.characters && /character (Harry Potter|Hari Seldon|Roland Deschain|Jack Ryan|Arthur Dent|Aslan|Hercule Poirot|James Bond|Percy Jackson|Sherlock Holmes|Anne Shirley|Robert Langdon|Geralt of Rivia|Rincewind)\.$/.test(q.question))
   add(q,'character clue','challenge',works[q.answers[0].id]?.tags.author?.[0] ?? q.question)
}
for(const word of ['color word','animal name']) sample.push(pool.find(q=>q.question.includes(word+' in its')))
for(const [key,re] of Object.entries(clues)){
 const answers=Object.values(works).filter(w=>re.test(w.name)).map(w=>({
   id:w.id,name:w.name,source:w.source,aliases:w.aliases,visibility:w.extra.sitelinks,
   facts:{word:w.name.match(re)[0],title:w.name}
 }))
 const article=/^[aeio]/.test(key)&&key!=='unit of time'?'an':'a'
 const descriptor=key==='weather'?'a weather word':key==='city'?'a city name':article+' '+key
 const q={id:'title-'+key.replaceAll(' ','-'),question:'Name a book with '+descriptor+' in its English title.',answers}
 add(q,'title','open')
 if(!wordGroups[key]) sample.push(q)
}
for(const id of 'Q523076 Q170583 Q190192 Q41542 Q43361 Q191838 Q140527 Q185118 Q220331 Q130295 Q217352 Q165318 Q463108 Q191380 Q480 Q161531'.split(' ')){
 const answers=graph.forWork(id,'character').map(a=>({...a,visibility:counts[a.id]}))
 const q={id:'cast-'+id,question:'Name a character from '+works[id].name+'.',answers}
 add(q,'reverse','regular',works[id].tags.author?.[0] ?? id)
 if(sample.length<14) sample.push(q)
}
for(const name of ['George Orwell','Stephen King','Charles Dickens','Agatha Christie'])
 sample.push(raw.find(q=>q.question.endsWith('by '+name+'.')))
// Reproduce the old singular-peach omission only in the historical probe.
const historical=sample.map(q=>q.id==='title-food'?{...q,answers:q.answers.filter(a=>!(/\bpeach\b/i.test(a.name)))}:q)
export const baseline=build(historical)
for(const q of pool) if(q.pattern==='reverse'){
  const extra={'Mr. Darcy':['Fitzwilliam Darcy','Darcy'],'Mr William Collins':['Mr. Collins','Mr Collins'],'Vladimir Harkonnen':['Baron Vladimir Harkonnen','Baron Harkonnen']}
  for(const a of q.answers) if(Object.hasOwn(extra,a.name))
    a.aliases=[...new Set([...a.aliases,...extra[a.name]])]
}
const {cast,films,titles}=read(new URL('./book-links.json',import.meta.url))
const wiki=id=>'https://www.wikidata.org/wiki/'+id
const short={
 'Bilbo Baggins':['Bilbo'],'Thorin Oakenshield':['Thorin'],'Bard the Bowman':['Bard'],
 'Jean Valjean':['Valjean'],'Marius Pontmercy':['Marius'],'Bishop Myriel':['Myriel'],
 'Willy Wonka':['Wonka'],'Charlie Bucket':['Charlie'],'Veruca Salt':['Veruca'],
 'Ebenezer Scrooge':['Scrooge'],'Jacob Marley':['Marley'],'Bob Cratchit':['Cratchit'],
 'Mr. Rochester':['Rochester','Edward Rochester'],'Artful Dodger':['The Artful Dodger','Jack Dawkins'],
 'Katniss Everdeen':['Katniss'],'Peeta Mellark':['Peeta'],'Haymitch Abernathy':['Haymitch'],
 'Jones':['Mr. Jones','Mr Jones'],'Nelly Dean':['Ellen Dean']
}
for(const [work,people] of Object.entries(cast)){
 const answers=Object.entries(people).map(([id,[name,visibility]])=>({
  id,name,visibility,aliases:short[name]??[],source:wiki(id),sources:[wiki(id),wiki(work)],facts:{work,kind:'character'}
 }))
 add({id:'cast-'+work,question:'Name a character from '+works[work].name+'.',answers},'reverse','regular',works[work].tags.author?.[0]??work)
}
const movies=new Map([...read('datasets/movies/records.json').records,...read('datasets/movies/expanded.json')].map(m=>[m.id,m]))
// Reviewed P144 edges outside the original local join. Keep the raw packs unchanged.
const additions=read(new URL('./adaptations.json',import.meta.url))
for(const [work,name,n,id,title,year,reference] of additions){
 works[work]??={id:work,name,source:wiki(work),aliases:[],extra:{sitelinks:n}}
 movies.set(id,{id,name:title,year,reference})
 films[work]??=[]
 if(!films[work].includes(id))films[work].push(id)
}
const editionNames={Q43361:["Harry Potter and the Sorcerer's Stone"],Q150827:['Frankenstein'],Q174596:['Moby Dick']}
// Require a direct screen adaptation. A franchise sequel alone is insufficient.
const indirect={
 Q1262456:['Q21534241'],Q130295:['Q24797403'],Q2052363:['Q206124'],
 Q2418926:['Q11220194','Q19938437','Q243983'],Q243556:['Q202326'],
 Q2738156:['Q20762680','Q60501923'],Q482085:['Q200572']
}
for(const [work,ids] of Object.entries(indirect))
 films[work]=films[work].filter(id=>!ids.includes(id))
movies.set('Q59534',{id:'Q59534',name:'Planet of the Apes',year:1968,reference:'https://www.20thcenturystudios.com/movies/planet-of-the-apes-1968'})
if(!films.Q2418926.includes('Q59534'))films.Q2418926.push('Q59534')
export const filmBooks=new Map()
for(const [work,ids] of Object.entries(films)){
 for(const id of ids){
  if(!movies.has(id)||!works[work]) throw Error('Missing adaptation endpoint '+id)
  if(!filmBooks.has(id)) filmBooks.set(id,[])
  filmBooks.get(id).push(work)
 }
}
for(const decade of [null,1990,2000,2010]){
 const answers=[]
 for(const [id,ids] of Object.entries(films)){
  const matches=ids.map(key=>movies.get(key)).filter(m=>!decade||Math.floor(m.year/10)*10===decade)
  if(!matches.length)continue
  const w=works[id]
  answers.push({id,name:w.name,aliases:[...new Set([...w.aliases,...editionNames[id]??[]])],visibility:w.extra.sitelinks,
   source:matches[0].reference??wiki(matches[0].id)+'#P144',sources:[w.source,...matches.map(m=>m.reference??wiki(m.id)+'#P144')],
   facts:{films:matches.map(({id,name,year})=>({id,name,year}))}})
 }
 add({id:'adapted-'+(decade??'any'),question:'Name a literary work adapted into a film'+(decade?' released in the '+decade+'s':'')+'.',answers},decade?'film decade':'adaptation',decade?'challenge':'open')
}
// Preserve the original probe snapshot. Apply reviewed additions only to the pilot.
for(const q of pool.filter(q=>q.id.startsWith('title-'))){
 const re=clues[q.id.slice(6).replaceAll('-',' ')]
 for(const [id,[name,visibility]] of Object.entries(titles)){
  const word=name.match(re)?.[0]
  if(word&&!q.answers.some(a=>a.id===id)) q.answers.push({id,name,visibility,source:wiki(id),facts:{title:name,word}})
 }
}
export const titleRules={
 ...Object.fromEntries(Object.entries(wordGroups).map(([key,words])=>[key,'Match an explicit title word, including figurative uses. Examples include '+words.split('|').slice(0,3).join(', ')+'.'])),
 'color word':'Use a listed color word, including metaphorical uses.',
 'animal name':'Name a specific animal in the title. The word animal alone and character names do not count.',
 'day of the week':'Use a weekday name, not a date.',
 'season':'Use the name of a season.',
 number:'Digits or a spelled-out cardinal number count.',
 city:'Use the full name of a city. Cities and demonyms alone do not count.',
 occupation:'Use a job name, including possessives. Family roles do not count.',
 food:'Use a food or ingredient, including metaphorical uses. Utensils do not count.',
 'time of day':'Use a time word such as dawn or midnight. Meals do not count.',
 'celestial body':'Use the name of a celestial body or a noun such as moon. Starless does not count.',
 plant:'Use a plant name such as rose or grass. Garden alone does not count.',
 weather:'Use an explicit weather word such as snow or storm.'
}
for(const q of pool.filter(q=>q.pattern==='title')){
 const key=q.id.startsWith('title-')?q.id.slice(6).replaceAll('-',' '):Object.keys(titleRules).find(k=>q.question.includes(k+' in its'))
 q.rule=titleRules[key]
 if(!q.rule)throw Error(q.question)
 if(key==='food')q.question='Name a book with a food word in its English title.'
 if(key==='animal name')q.question='Name a book with a specific animal name in its English title.'
}

export const probes=build(sample)
// Keep previous probes frozen even when a rule changes.
{
 const id='Q1154340',key='day of the week',word='Tuesdays'
 const w=works[id]
 const q=pool.find(q=>q.pattern==='title' && q.question.includes(key))
 if(!q.answers.some(a=>a.id===id))q.answers.push({id,name:w.name,source:w.source,aliases:w.aliases,visibility:w.extra.sitelinks,facts:{word,title:w.name}})
}
pool.find(q=>q.id==='title-city').answers.push({id:'Q5017794',name:'The Cairo Trilogy',aliases:['Cairo Trilogy'],source:wiki('Q5017794'),visibility:9,facts:{word:'Cairo',title:'The Cairo Trilogy'}})
// Apply only to the new calendar, after taking the historical evaluation snapshots.
const hungerSource='https://kids.scholastic.com/content/dam/scholastic/kids/pdf/Book%20Excerpts/HungerGames_excerpt.pdf'
const hunger=pool.find(q=>q.id==='cast-Q11678')
for(const [id,name,visibility] of [['Q627215','Gale Hawthorne',11],['Q3921928','Primrose Everdeen',2]])
 hunger.answers.push({id,name,visibility,source:hungerSource,sources:[hungerSource,wiki(id)],facts:{work:'Q11678',kind:'character'}})

// Keep new title evidence out of the historical probe snapshots.
// Extend the live title vocabulary after the historical benchmark is built.
const extraWords={plant:/\b(?:dandelions?|beeches|beech)\b/i,vehicle:/\bstreetcars?\b/i,
 occupation:/\b(?:merchants?|beekeepers?)\b/i,food:/\btomato(?:es)?\b/i}
const supplements=read(new URL('./title-supplements.json',import.meta.url))
for(const q of pool.filter(q=>q.id.startsWith('title-'))){
 const clue=q.id.slice(6).replaceAll('-',' ')
 const re=clues[clue]
 for(const [id,[name,visibility,author]] of Object.entries(supplements)){
  const word=name.match(re)?.[0]??extraWords[clue]?.exec(name)?.[0]
  if(word&&!q.answers.some(a=>a.id===id))
   q.answers.push({id,name,visibility,source:wiki(id),facts:{title:name,word,author}})
 }
 q.question=q.question.replace('Name a book','Name a literary work')
 if(q.id==='title-landform')q.rule+=' Down counts only for a named hill.'
 if(q.id==='title-month-name')q.rule+=' A month used as a name also counts.'
}
const hill=works.Q936801
pool.find(q=>q.id==='title-landform').answers.push({
 id:hill.id,name:hill.name,visibility:hill.extra.sitelinks,source:hill.source,
 sources:[hill.source,wiki('Q478538')],facts:{title:hill.name,word:'Down',landform:'Q478538'}
})
const adapted=pool.find(q=>q.id==='adapted-any')
add({id:'screen-multiple',question:'Name a literary work adapted into at least two distinct films.',
 answers:adapted.answers.filter(a=>new Set(a.facts.films.map(f=>f.id)).size>=2)},'adaptation','open')
add({id:'screen-early',question:'Name a literary work adapted into a film released before 1990.',
 answers:adapted.answers.flatMap(a=>{
  const films=a.facts.films.filter(f=>Number.isInteger(f.year)&&f.year<1990)
  return films.length?[{...a,source:movies.get(films[0].id).reference??wiki(films[0].id)+'#P144',facts:{films}}]:[]
 })},'adaptation','open')
const shortNames={
 'cast-Q523076':{'Friedrich Bhaer':['Professor Bhaer']},
 'cast-Q190192':{'Leto I Atreides':['Duke Leto Atreides','Duke Leto','Leto Atreides'],'Wellington Yueh':['Dr. Wellington Yueh','Dr Yueh','Dr. Yueh']},
 'cast-Q220331':{'White Queen':['The White Queen'],'White King':['The White King'],'Red King':['The Red King'],'Red Queen':['The Red Queen'],'White Knight':['The White Knight'],'Tweedledum and Tweedledee':['Tweedledum','Tweedledee']},
 'cast-Q217352':{
  'Dr Jekyll':['Dr. Henry Jekyll','Henry Jekyll','Dr Henry Jekyll'],'Mr Hyde':['Mr. Edward Hyde','Edward Hyde','Mr Edward Hyde'],
  'Mr. Utterson':['Gabriel John Utterson','Gabriel Utterson'],'Mr. Enfield':['Richard Enfield'],
  'Dr. Lanyon':['Dr. Hastie Lanyon','Hastie Lanyon','Dr Hastie Lanyon']
 },
 'cast-Q191380':{'Captain Phoebus':['Phoebus de Chateaupers'],'Louis XI of France':['King Louis XI','Louis XI']},
 'cast-Q161531':{'Marya Bolkonskaya':['Maria Bolkonskaya'],'Hélène Kuragin':['Helene Kuragina'],'Vasili Kuragin':['Prince Vasili Kuragin']},
 'cast-Q180736':{'Javert':['Inspector Javert']},
 'cast-Q41542':{'Count Dracula':['Dracula']},
 'cast-Q182961':{'St. John Rivers':['St John Rivers','St John','St. John']},
 'cast-Q480':{'Dulcinea':['Dulcinea del Toboso'],'Maese Nicolás':['Master Nicolás'],'Alonso Quijano':['Don Quixote','Don Quijote','Alonso Quixano','Quixote'],'Sansón Carrasco':['Samson Carrasco']},
 'cast-Q165318':{
  'Dmitry Prokofyich Razumíkhin':['Dmitri Razumikhin'],'Semjon Marmeladov':['Semyon Marmeladov'],
  'Katerina Ivanovna Marmeladova':['Katerina Ivanovna'],
  'Sofya Semyonovna Marmeladova':['Sonya','Sonia','Sofya Marmeladova','Sonya Marmeladova'],
  'Авдотья Романовна Раскольникова':['Dunya','Dounia','Avdotya Romanovna','Avdotya Raskolnikova','Avdotya Romanovna Raskolnikova']
 },
 'cast-Q185118':{'Alexander Smollett':['Captain Smollett']},
 'cast-Q130295':{'Wizard of Oz':['The Wizard of Oz'],'Scarecrow':['The Scarecrow'],'Wicked Witch of the West':['The Wicked Witch of the West'],'Glinda the Good Witch':['Glinda'],'The Tin Man':['Tin Woodman','The Tin Woodman']},
 'cast-Q140527':{'Louis XIII of France':['Louis XIII'],'Anne of Austria':['Queen Anne'],'Comte de Rochefort':['Rochefort'],'Jean-Armand du Peyrer':['M. de Tréville','Monsieur de Tréville']},
 'cast-Q11678':{'Gale Hawthorne':['Gale'],'Primrose Everdeen':['Prim','Primrose'],'Effie Trinket':['Effie']},
 'cast-Q43361':{'Severus Snape':['Snape'],'Rubeus Hagrid':['Hagrid'],'Lord Voldemort':['Voldemort'],'Albus Dumbledore':['Dumbledore']},
 'cast-Q170583':{'George Wickham':['Wickham','Mr Wickham','Mr. Wickham'],'Charles Bingley':['Bingley','Mr. Bingley','Mr Bingley'],'Caroline Bingley':['Bingley','Miss Bingley']}
}
// Only derive forms in the current cast. Never take an existing name or curated alias.
const honorific=/^(?:Mr|Mrs|Ms|Dr|Miss|Count|Cardinal|Lord|Lady|Sir|Captain|Colonel|Professor|Baron|Bishop|Princess|Squire|Madame|Monsieur)\.? /u
const generic=/^(?:king|queen|doctor|the|mr|mrs|ms|dr|sir|captain|cardinal|count|lord|lady|princess|prince|professor|baron|bishop|aunt|uncle|sister|brother|master|miss|colonel|inspector|don|dame|grandpa|abbe|maese|squire|marquis|comte|milady|khan)$/i
const descriptions=new Set(['Black Dog','Blind Pew','White Queen','White King','Red King','Red Queen','March Hare','White Knight','Little Girl','Old Major','Artful Dodger','Tiny Tim','Great Goblin','Humpty Dumpty'])
function characterForms(answers){
 const reserved=new Set(answers.flatMap(a=>[a.name,...a.aliases??[]]).map(normalize))
 const tokens=new Map()
 // Even a middle name or a hyphenated character can block another shortcut.
 for(const a of answers)for(const name of [a.name,...a.aliases??[]]){
  for(const word of name.match(/[\p{L}\p{M}’-]+/gu)??[]){
   const key=normalize(word)
   if(!tokens.has(key))tokens.set(key,new Set())
   tokens.get(key).add(a)
  }
 }
 const forms=new Map()
 for(const a of answers){
  const propose=value=>{
   const key=normalize(value)
   if(key.length<3||generic.test(key)||reserved.has(key))return
   if(!forms.has(key))forms.set(key,{value,owners:new Set()})
   forms.get(key).owners.add(a)
  }
  const n=a.name
  if(/^(Mr|Mrs|Dr) /.test(n))propose(n.replace(' ','. '))
  if(/^The /.test(n))propose(n.slice(4))
  else if(honorific.test(n)){
   propose(n.replace(/\.(?= )/g,''))
   propose(n.replace(honorific,''))
  }else if(!descriptions.has(n)){
   const triple=n.match(/^(\p{Lu}\p{Ll}+) \p{Lu}\p{Ll}+ (\p{Lu}[\p{L}’-]+)$/u)
   if(triple){propose(triple[1]);propose(triple[2]);propose(triple[1]+' '+triple[2])}
   const parts=n.match(/^(\p{Lu}\p{Ll}+) ((?:(?:Van|Von|de|del|van|von) )?\p{Lu}[\p{L}’-]+)$/u)
   if(parts){propose(parts[1]);propose(parts[2])}
  }
 }
 // A shared surname may occur only in compound forms (e.g. de Villefort).
 for(const a of answers){
  const last=a.name.split(' ').at(-1)
  const key=normalize(last)
  if(tokens.get(key)?.size>1&&!reserved.has(key)&&!generic.test(key)&&key.length>=3&&!forms.has(key))
   forms.set(key,{value:last,owners:new Set()})
 }
 for(const [key,{value,owners}] of forms){
  for(const a of tokens.get(key)??[])owners.add(a)
  for(const a of owners)a.aliases=[...a.aliases??[],value]
 }
}
function mergeTitles(answers){
 const groups=Object.groupBy(answers,a=>a.name.normalize('NFKC').trim().toLowerCase())
 return Object.values(groups).map(group=>{
  if(group.length===1)return group[0]
  // A shared title should never earn a bonus for an obscure namesake.
  group.sort((a,b)=>b.visibility-a.visibility||a.id.localeCompare(b.id))
  const first=group[0]
  return {...first,aliases:[...new Set(group.flatMap(a=>a.aliases??[]))],
   sources:[...new Set(group.flatMap(a=>[a.source,...a.sources??[]]))],
   facts:{...first.facts,works:group.map(({id,source,visibility})=>({id,source,visibility}))}}
 })
}
// Only use explicit setting edges. Do not infer a country from authorship or language.
const regions={
 England:['London','Kent','Yorkshire','Devon','Hertfordshire','Southern England','Dartmoor','Whitby','Sussex','Essex','Berkshire'],
 France:['Paris','Marseille','Calais','La Rochelle','Béthune','Yonville'],
 Germany:['Berlin','Munich'],Scotland:['Edinburgh','Glasgow'],Japan:['Tokyo','Kyoto'],
 California:['Los Angeles','San Francisco','Salinas Valley'],Massachusetts:['Boston'],
 'United States':['New York City','Los Angeles','San Francisco','Chicago','Boston','California','Massachusetts','Southern United States','Florida','Alabama','Missouri','Oklahoma','Arkansas','New Orleans','Maine','Alaska','Salinas Valley']
}
const additionsByPrompt=[
 ['author','J. K. Rowling','Q95612695','The Ickabog',12],
 ['author','J. R. R. Tolkien','Q340515','The Fall of Gondolin',20],
 ['characters','Percy Jackson','Q1991641','The Battle of the Labyrinth',25],
 ['characters','Percy Jackson','Q17985964','The Blood of Olympus',13]
]
for(const [field,value,id,name,visibility] of additionsByPrompt){
 const q=pool.find(q=>q.answers[0].facts[field]===value)
 if(!q.answers.some(a=>a.id===id))q.answers.push({id,name,source:wiki(id),visibility,facts:{record_id:id,[field]:value}})
}
const weekday=pool.find(q=>q.pattern==='title'&&q.question.includes('day of the week'))
if(!weekday.answers.some(a=>a.id==='Q16956174'))weekday.answers.push({
 id:'Q16956174',name:'The Wednesday Wars',visibility:3,source:wiki('Q16956174'),facts:{title:'The Wednesday Wars',title_words:['wednesday']}})
const workForms={Q16956174:['Wednesday Wars'],Q1141764:['Black Tulip'],Q6911:['Diary of Anne Frank'],Q183565:['Twenty Thousand Leagues Under the Seas'],Q2294155:['Sirens of Titan'],Q2507552:['The History of Mr. Polly']}
for(const q of pool){
 if(['setting','place challenge'].includes(q.pattern)){
  const target=q.answers[0].facts.settings
  for(const w of Object.values(works)){
   const location=w.tags?.settings?.find(x=>x===target||regions[target]?.includes(x))
   if(!location||w.extra.sitelinks==null||q.answers.some(a=>a.id===w.id||normalize(a.name)===normalize(w.name)))continue
   q.answers.push({id:w.id,name:w.name,aliases:w.aliases,visibility:w.extra.sitelinks,source:w.source,
    facts:{record_id:w.id,settings:target,location}})
  }
 }
 review(q,clues)
 for(const a of q.answers){
  const extra=workForms[a.id]
  if(extra)a.aliases=[...new Set([...a.aliases??[],...extra])]
 }
 if(shortNames[q.id])for(const a of q.answers){
  const extra=shortNames[q.id][a.name]
  if(extra)a.aliases=[...new Set([...a.aliases??[],...extra])]
 }
 if(q.pattern==='reverse')characterForms(q.answers)
 if(['genre','genre era'].includes(q.pattern))q.mechanic='genre'
 if(q.pattern==='title'){
  q.answers=mergeTitles(q.answers)
  q.warmup=q.answers.filter(a=>a.visibility>=30).length>=3
 }
 if(['setting','place challenge'].includes(q.pattern))q.mechanic='location'
 if(['adaptation','film decade'].includes(q.pattern))q.mechanic='screen'
}
export const candidates=build(pool)
// Three-day Q5 preference avoids synchronizing with the two-day Q2 cycle.
export const slots=[['title'],['adaptation','genre'],['author','reverse'],['reverse','author'],['setting','setting','genre'],['film decade','character clue','genre era','place challenge'],['title']]
export const rounds=planRounds(candidates,slots,30,4)
for(const [day,pack] of rounds.entries()){
 assert.deepEqual(pack.slice(2,4).map(q=>q.pattern).sort(),['author','reverse'])
 assert.ok(['genre','adaptation'].includes(pack[1].pattern))
 assert.equal(pack[0].level,'open')
 assert.equal(pack[6].level,'open')
 assert.equal(pack[5].level,'challenge')
 assert.equal(new Set(pack.map(q=>q.id)).size,7)
 const ids=pack.flatMap(q=>q.answers.map(a=>a.id))
 assert.ok(ids.every(id=>ids.filter(x=>x===id).length<=2))
 for(const q of pack) assert.ok(!rounds.slice(Math.max(0,day-4),day).flat().some(p=>q.id===p.id))
 const game=createDailyGame({pack,ordered:true,timeLimit:25})
 for(const q of pack){
  assert.equal(game.currentQuestion().id,q.id)
  const a=q.answers.find(a=>matchAnswer(q,a.name).answer?.id===a.id)
  assert.equal(game.submit(q.id,a.name).points,10+a.rarity)
  if(process.argv[1]?.endsWith('book-calendar.mjs')) console.log([day+1,pack.indexOf(q)+1,q.pattern,q.answerType,q.answers.length,q.question,q.id,q.rule??''].join('\t'))
 }
 assert.equal(game.currentQuestion(),null)
}
