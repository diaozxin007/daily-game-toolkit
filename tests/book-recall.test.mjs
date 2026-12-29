import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {candidates,slots} from '../examples/book-calendar.mjs'
import {matchAnswer,planRounds,createDailyGame} from '../dist/index.js'

const pool=new Map(candidates.map(q=>[q.id,q]))
function submit(id,input){
 const q=pool.get(id)
 const game=createDailyGame({pack:[q],questions:1,ordered:true,timeLimit:25})
 game.currentQuestion()
 return game.submit(id,input)
}
test('natural cast forms score only in the right work',()=>{
 for(const [work,pairs] of Object.entries({
  Q41542:{Dracula:'Count Dracula','Van Helsing':'Abraham Van Helsing'},
  Q185118:{'Dr Livesey':'Dr. Livesey','Captain Smollett':'Alexander Smollett'},
  Q523076:{Marmee:'Marmee March'},
  Q130295:{Dorothy:'Dorothy Gale','Cowardly Lion':'The Cowardly Lion','Tin Woodman':'The Tin Man'},
  Q62879:{Fezziwig:'Mr. Fezziwig'},
  Q140527:{Richelieu:'Cardinal Richelieu','Louis XIII':'Louis XIII of France'}
 }))for(const [input,expected] of Object.entries(pairs)){
  const result=submit('cast-'+work,input)
  assert.equal(result.answer,expected)
  assert.ok(result.points>=10)
 }
 for(const q of candidates.filter(q=>q.pattern==='reverse')){
  for(const word of ['King','Doctor','The','Mr','Count','Cardinal'])
   assert.notEqual(matchAnswer(q,word).status,'matched',q.id+' '+word)
 }
 for(const [work,wrong] of Object.entries({
  Q74287:['Harry Potter','Hermione'],Q11678:['Snape','Gandalf','Peeta March'],
  Q41542:['Frodo','Katniss','Bingley','Sherlock Holmes']
 }))for(const word of wrong)assert.equal(submit('cast-'+work,word).status,'unknown')
 assert.equal(submit('cast-Q170583','Bingley').status,'ambiguous')
})

test('reviewed omissions, independent word boundaries and additional title probes',()=>{
 const sample=JSON.parse(readFileSync(new URL('./title-holdout.json',import.meta.url)))
 const reviewed={
  building:['The House on Mango Street'],
  'body-part':['The Hand of Fatima','The Tell-Tale Heart'],
  'family-relationship':['The Daughter of Time','The Sisters Brothers','The Good Daughter'],
  'month-name':['The Enchanted April','The Guns of August','The Ides of March'],
  'body-of-water':['The River Between','Wide Sargasso Sea','The Lake House'],
  direction:['North and South','West with the Night'],landform:['Watership Down']
 }
 for(const group of [reviewed,sample])for(const [key,titles] of Object.entries(group))
  for(const title of titles)assert.equal(submit('title-'+key,title).status,title==='Little Women'?'unknown':'matched',title)
 assert.equal(submit('title-direction','The Westing Game').status,'unknown')
 assert.equal(submit('title-body-part',"The Bonesetter's Daughter").status,'unknown')
})

test('90 days keep accessible closing slots and separate recall tasks',()=>{
 const days=planRounds(candidates,slots,90,4)
 assert.equal(days.length,90)
 assert.ok(days.filter(day=>day[1].pattern==='adaptation').length>=30)
 for(const [i,day] of days.entries()){
  for(const q of [day[0],day[6]])assert.ok(q.answers.filter(a=>a.visibility>=30).length>=3)
  const mechanics=day.map(q=>q.mechanic).filter(Boolean)
  assert.equal(mechanics.length,new Set(mechanics).size)
  for(const q of day)assert.ok(!days.slice(Math.max(0,i-4),i).flat().some(p=>p.id===q.id))
 }
 for(const a of pool.get('screen-multiple').answers)assert.ok(new Set(a.facts.films.map(f=>f.id)).size>=2)
 for(const a of pool.get('screen-early').answers)assert.ok(a.facts.films.length&&a.facts.films.every(f=>f.year<1990))
})

test('round four: character variants resolve to the intended work and ID',()=>{
 for(const [work,inputs] of Object.entries({
  Q165318:{Raskolnikov:'Q934089',Sonya:'Q4428873',Dunya:'Q128906158',Razumikhin:'Q129023901',Svidrigailov:'Q16390133',Luzhin:'Q16690119'},
  Q480:{'Don Quixote':'Q944201','Alonso Quixano':'Q944201','Samson Carrasco':'Q6120178'},
  Q182961:{'St John Rivers':'Q63884391'}
 }))for(const [term,id] of Object.entries(inputs)){
  const q=pool.get('cast-'+work)
  assert.equal(matchAnswer(q,term).answer?.id,id,term)
  assert.equal(submit(q.id,term).points,10+q.answers.find(a=>a.id===id).rarity)
 }
 for(const [work,term] of [['Q161531','Bolkonskaya'],['Q165318','Petrovich'],['Q190192','Harkonnen'],['Q170583','Catherine'],['Q191838','Danglars'],['Q191838','Villefort']])
  assert.equal(submit('cast-'+work,term).status,'ambiguous',term)
 assert.equal(submit('cast-Q170583','Darcy').answer,'Mr. Darcy')
 for(const q of candidates.filter(q=>q.pattern==='reverse'))
  for(const a of q.answers)assert.equal(matchAnswer(q,a.name).answer?.id,a.id,a.name)
})

test('round four: verified literary titles and word boundaries',()=>{
 for(const [key,titles] of Object.entries({
  weather:['The Snow Queen'],room:["The Kitchen God's Wife"],
  plant:['A Tree Grows in Brooklyn','The Black Tulip','The Cherry Orchard'],
  'unit-of-time':['A Year in Provence'],'word-for-a-child':['The Children of Men'],
  metal:['The Silver Sword','The Iron King'],'celestial-body':['A Thousand Splendid Suns']
 }))for(const title of titles)assert.equal(submit('title-'+key,title).status,'matched',title)
 assert.equal(submit('title-metal','The Golden Compass').status,'unknown')
 assert.equal(submit('title-room','The Secret Diary of Adrian Mole').status,'unknown')
})

test('Gemini replay: local settings roll up only to reviewed regions',()=>{
 const byPlace=place=>candidates.find(q=>q.answers[0].facts.settings===place)
 for(const [place,title,local] of [['France','The Three Musketeers','Béthune'],['England','Oliver Twist','London'],['California','The Maltese Falcon','San Francisco']]){
  const answer=matchAnswer(byPlace(place),title).answer
  assert.equal(answer.facts.location,local)
  assert.equal(answer.facts.settings,place)
 }
 assert.equal(matchAnswer(byPlace('France'),'The Maltese Falcon').status,'unknown')
 for(const q of candidates)for(const a of q.answers)assert.equal(matchAnswer(q,a.name).answer?.id,a.id,q.id+' '+a.name)
})

test('Gemini replay: accept scoped literary forms and reject off-topic guesses',()=>{
 for(const [id,input] of [['cast-Q130295','Glinda'],['cast-Q170583','Mrs. Bennet'],['cast-Q217352','Gabriel John Utterson'],['title-weather','Snow Falling on Cedars'],['title-vehicle','A Streetcar Named Desire']])
  assert.equal(submit(id,input).status,'matched',input)
 assert.equal(submit('title-city','A Tale of Two Cities').status,'unknown')
 assert.equal(submit('title-celestial-body','Starship Troopers').status,'unknown')
})
