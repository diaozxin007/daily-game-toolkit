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
  food:/\b(apples?|cake|chocolate|bread|eggs?|ham|cheese|milk|meat|rice|peaches?|pears?|oranges?|grapes?|soup|honey|butter|potatoes|salt|sugar|pie|jam|fish|banana|lemon|candy|chicken|beef|fruit|berries|tomato|mushrooms?|nuts?|beans?|polenta)\b/i,
  'time of day':/\b(dawn|dusk|morning|evening|afternoon|midnight|midday|noon|night|nights|twilight|sunrise|sunset|daybreak)\b/i,
  'celestial body':/\b(stars?|moons?|sun|planets?|earth|mars|venus|jupiter|mercury|saturn|comets?|neptune|pluto|asteroids?)\b/i,
  plant:/\b(rose|tree|grass|oak|pine|maple|orchid|daisy|lily|willow|violet|poppy|flower|thorn|olive|ivy|apple|cedar|elm|birch|cherry|palm|bamboo|wheat|corn|fern|lotus|asphodel)s?\b/i,
  weather:/\b(rain|snow|wind|storm|storms|thunder|lightning|fog|mist|hurricane|blizzard|tempest|tornado|frost|clouds?|hail|sunshine|snowy|rainy|windy|stormy)\b/i
}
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
 if(f.settings && q.answers.length>=8 && q.answers.some(a=>a.visibility>=40))
   add(q,'setting','regular')
 if(f.genre && !f.year) add(q,'genre','open')
 if(f.characters && !q.question.includes('character Librarian.') && q.answers.length>=5) add(q,'character clue','challenge',works[q.answers[0].id]?.tags.author?.[0] ?? q.question)
}
for(const word of ['color word','animal name']) sample.push(pool.find(q=>q.question.includes(word+' in its')))
for(const [key,re] of Object.entries(clues)){
 const answers=Object.values(works).filter(w=>re.test(w.name)).map(w=>({
   id:w.id,name:w.name,source:w.source,aliases:w.aliases,visibility:w.extra.sitelinks,
   facts:{word:w.name.match(re)[0],title:w.name}
 }))
 const article=key==='occupation'?'an':'a'
 const descriptor=key==='weather'?'a weather word':key==='city'?'a city name':article+' '+key
 const q={id:'title-'+key.replaceAll(' ','-'),question:'Name a book with '+descriptor+' in its English title.',answers}
 add(q,'title','open')
 sample.push(q)
}
for(const id of 'Q523076 Q170583 Q190192 Q41542 Q43361 Q191838 Q140527 Q185118 Q220331 Q130295 Q217352 Q165318 Q463108 Q191380 Q480 Q161531'.split(' ')){
 const answers=graph.forWork(id,'character').map(a=>({...a,visibility:counts[a.id]}))
 const q={id:'cast-'+id,question:'Name a character from '+works[id].name+'.',answers}
 add(q,'reverse','regular',works[id].tags.author?.[0] ?? id)
 if(sample.length<14) sample.push(q)
}
for(const name of ['George Orwell','Stephen King','Charles Dickens','Agatha Christie'])
 sample.push(raw.find(q=>q.question.endsWith('by '+name+'.')))
export const baseline=build(sample)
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
  answers.push({id,name:w.name,aliases:w.aliases,visibility:w.extra.sitelinks,
   source:wiki(matches[0].id)+'#P144',sources:[w.source,...matches.map(m=>wiki(m.id)+'#P144')],
   facts:{films:matches.map(({id,name,year})=>({id,name,year}))}})
 }
 add({id:'adapted-'+(decade??'any'),question:'Name a literary work that inspired a film'+(decade?' released in the '+decade+'s':'')+'.',answers},'adaptation','open')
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
export const slots=[['title'],['adaptation','genre'],['author','reverse','setting'],['reverse','setting','author'],['setting','author','reverse'],['character clue'],['title']]
export const rounds=planRounds(build(pool),slots,30,4)
for(const [day,pack] of rounds.entries()){
 assert.deepEqual(pack.map(q=>q.pattern).sort(),[pack[1].pattern,'author','character clue','reverse','setting','title','title'].sort())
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
