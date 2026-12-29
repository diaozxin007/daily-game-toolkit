import {readFileSync} from 'node:fs'
import {build,indexBooks,planRounds,matchAnswer,createDailyGame} from '../dist/index.js'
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
  'celestial body':/\b(stars?|moons?|sun|planets?|earth|mars|venus|jupiter|mercury|saturn|comets?|neptune|pluto|asteroids?)\b/i,
  plant:/\b(rose|tree|grass|oak|pine|maple|orchid|daisy|lily|willow|violet|poppy|flower|thorn|olive|ivy|apple|cedar|elm|birch|cherry|palm|bamboo|wheat|corn|fern|lotus|asphodel)s?\b/i,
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
 add({id:'adapted-'+(decade??'any'),question:'Name a literary work that inspired a film'+(decade?' released in the '+decade+'s':'')+'.',answers},decade?'film decade':'adaptation',decade?'challenge':'open')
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
export const candidates=build(pool)
export const slots=[['title'],['adaptation','genre'],['author','reverse','setting'],['reverse','setting','author'],['setting','author','reverse'],['film decade','character clue','genre era','place challenge'],['title']]
export const rounds=planRounds(candidates,slots,30,4)
for(const [day,pack] of rounds.entries()){
 assert.deepEqual(pack.map(q=>q.pattern).sort(),[pack[1].pattern,'author',pack[5].pattern,'reverse','setting','title','title'].sort())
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
