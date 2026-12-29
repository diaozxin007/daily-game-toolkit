import {test} from 'node:test'
import assert from 'node:assert/strict'
import {planRounds,createDailyGame,matchAnswer} from '../dist/index.js'
import {rounds,slots,probes,candidates} from '../examples/book-calendar.mjs'

test('book calendar respects order, cooldown, overlap and replay',()=>{
  assert.equal(rounds.flat().length,210)
  for(const round of rounds){
    const heads=round.flatMap(q=>[...q.answers].sort((a,b)=>b.visibility-a.visibility || (a.id<b.id?-1:1)).slice(0,3).map(a=>a.id))
    assert.equal(new Set(heads).size,21)
    const focus=round.map(q=>q.focus).filter(Boolean)
    assert.equal(new Set(focus).size,focus.length)
    assert.deepEqual(planRounds([...round].reverse(),slots,1)[0].map(q=>q.id),
      planRounds(round,slots,1)[0].map(q=>q.id))
  }
  assert.equal(probes.length,18)
})
test('impossible rounds fail without an unbalanced fallback',()=>{
  assert.throws(()=>planRounds(rounds[0],slots,2),/No valid/)
  assert.throws(()=>createDailyGame({pack:rounds[0].slice(1),ordered:true}),/Invalid ordered/)
  assert.throws(()=>createDailyGame({pack:Array(7).fill(rounds[0][0]),ordered:true}),/Invalid ordered/)
})

test('book pilots retain source IDs, reject non-characters and keep the old baseline',async()=>{
 const {filmBooks,baseline,titleRules}=await import('../examples/book-calendar.mjs')
 const {matchAnswer}=await import('../dist/index.js')
 assert.equal(Object.keys(titleRules).length,30)
 assert.equal(filmBooks.size,235)
 assert.equal([...filmBooks.values()].flat().length,237)
 assert.equal(new Set([...filmBooks.values()].flat()).size,219)
 const all=rounds.flat()
 assert.equal(new Set(all.filter(q=>q.pattern==='reverse').map(q=>q.id)).size,26)
 for(const q of all.filter(q=>q.pattern==='title'))assert.ok(q.rule)
 for(const q of all.filter(q=>q.id.startsWith('adapted-'))){
  for(const a of q.answers) for(const f of a.facts.films){
   assert.ok(filmBooks.get(f.id).includes(a.id))
   if(q.id!=='adapted-any')assert.equal(Math.floor(f.year/10)*10,Number(q.id.slice(8)))
  }
 }
 const hobbit=all.find(q=>q.id==='cast-Q74287')
 assert.equal(matchAnswer(hobbit,'Bilbo').status,'matched')
 assert.equal(matchAnswer(hobbit,'One Ring').status,'unknown')
 assert.equal(matchAnswer(probes[1],'Animal Farm').status,'unknown')
 assert.equal(matchAnswer(probes[3],'A Tale of Two Cities').status,'unknown')
 assert.equal(matchAnswer(baseline[8],'The Orchid Thief').status,'unknown')
 assert.equal(matchAnswer(probes[8],'The Orchid Thief').status,'matched')
})

test('book challenges rotate and reviewed titles match only in scope',async()=>{
 const {matchAnswer}=await import('../dist/index.js')
 const all=rounds.flat()
 assert.equal(new Set(rounds.map(r=>r[5].pattern)).size,4)
 assert.ok(new Set(all.map(q=>q.id)).size>=125)
 assert.ok(!all.some(q=>/tagged as|character M\./.test(q.question)))
 assert.ok(all.filter(q=>q.question.includes('Rincewind')).length<=1)
 for(const [id,names] of Object.entries({
  'adapted-1990':['Jurassic Park','The Silence of the Lambs','The Green Mile','Forrest Gump','Fight Club'],
  'adapted-2000':['The Da Vinci Code','Twilight','The Notebook','Atonement','Coraline','The Road','A Beautiful Mind'],
  'title-food':['Green Eggs and Ham','James and the Giant Peach'],
  'title-city':['The Cairo Trilogy']
 })){
  const q=candidates.find(q=>q.id===id)
  for(const name of names)assert.equal(matchAnswer(q,name).status,'matched',name)
 }
 assert.equal(matchAnswer(all.find(q=>q.id==='adapted-1990'),'Coraline').status,'unknown')
})

test('topic calendars play through with sourced answers and changing challenges',async()=>{
 const {calendars}=await import('../examples/topic-calendar.mjs')
 const {matchAnswer}=await import('../dist/index.js')
 for(const [name,make] of Object.entries(calendars)){
  const days=make()
  const checks={
   movies:{RDJ:'Robert Downey Jr.',Hanks:'ambiguous'},
   soccer:{CR7:'Cristiano Ronaldo',Messi:'Lionel Messi',Mbappe:'Kylian Mbappé'},
   basketball:{Kobe:'Kobe Bryant',Shaq:"Shaquille O'Neal"},
   baseball:{Ohtani:'Shohei Ohtani'},'american-football':{Manning:'ambiguous',Brady:'Tom Brady'}
  }
  for(const [input,expected] of Object.entries(checks[name]??{}))
   assert.ok(days.flat().some(q=>{
    const result=matchAnswer(q,input)
    return (result.answer?.name??result.status)===expected
   }),input)
  assert.equal(days.length,name==='history'?1:30)
  if(days.length>1)assert.equal(new Set(days.map(r=>r[5].pattern)).size,4)
  for(const [i,pack] of days.entries()){
   const game=createDailyGame({pack,ordered:true,timeLimit:25})
   for(const q of pack){
    assert.ok(!days.slice(Math.max(0,i-2),i).flat().some(p=>p.id===q.id))
    assert.ok(q.answers.every(a=>a.source&&a.facts&&Number.isFinite(a.rarity)))
    assert.equal(game.currentQuestion().id,q.id)
    const answer=q.answers.find(a=>matchAnswer(q,a.name).answer?.id===a.id)
    assert.equal(game.submit(q.id,answer.name).points,10+answer.rarity)
   }
   assert.equal(game.currentQuestion(),null)
  }
 }
})

test('calendar accepts scoped character names and keeps shared surnames ambiguous',async()=>{
 const {matchAnswer}=await import('../dist/index.js')
 const cast=id=>rounds.flat().find(q=>q.id==='cast-'+id)
 for(const [work,forms] of Object.entries({
  Q43361:{Snape:'Severus Snape',Hagrid:'Rubeus Hagrid',Voldemort:'Lord Voldemort'},
  Q11678:{Gale:'Gale Hawthorne',Prim:'Primrose Everdeen',Effie:'Effie Trinket'},
  Q170583:{Wickham:'George Wickham','Mr. Bingley':'Charles Bingley','Miss Bingley':'Caroline Bingley'}
 })){
  for(const [input,name] of Object.entries(forms)){
   const q=cast(work)
   const a=matchAnswer(q,input).answer
   assert.equal(a.name,name)
   const game=createDailyGame({pack:[q],questions:1,ordered:true})
   game.currentQuestion()
   assert.equal(game.submit(q.id,input).points,10+a.rarity)
  }
 }
 assert.equal(matchAnswer(cast('Q43361'),'Prim').status,'unknown')
 assert.equal(matchAnswer(cast('Q170583'),'Bingley',true).status,'ambiguous')
})

test('warmups, distinct mechanics and canonical title replay',async()=>{
 const {matchAnswer}=await import('../dist/index.js')
 for(const day of rounds){
  assert.ok(day[0].answers.filter(a=>a.visibility>=30).length>=3)
  const mechanics=day.map(q=>q.mechanic).filter(Boolean)
  assert.equal(mechanics.length,new Set(mechanics).size)
 }
 const qs=new Map(rounds.flat().map(q=>[q.id,q]))
 const merged=new Set()
 for(const q of qs.values())for(const a of q.answers){
  assert.equal(matchAnswer(q,a.name).answer?.id,a.id,a.name)
  if(!a.facts.works)continue
  assert.equal(q.pattern,'title')
  assert.equal(a.visibility,Math.max(...a.facts.works.map(w=>w.visibility)))
  assert.ok(a.facts.works.every(w=>a.sources.includes(w.source)))
  merged.add(a.name)
 }
 assert.deepEqual(merged,new Set(['Midnight Sun','Night Watch','The Years','The Spy','Tales of the Unexpected']))
})

test('reviewed book calendar preserves work and adaptation boundaries',()=>{
 const accepts=(id,input)=>matchAnswer(candidates.find(q=>q.id===id),input).status==='matched'
 for(const [id,words] of Object.entries({
  'title-weapon':['Shōgun','Shogun'],
  'title-number':['The Chimes (1905)','The Chimes (1913)'],
  'title-unit-of-time':['Second Foundation'],
  'title-word-for-a-group-of-people':['Twenty Thousand Leagues Under the Sea'],
  'cast-Q43361':['Sirius Black','Charlie Weasley','Arthur Weasley','Narcissa Malfoy'],
  'adapted-2000':['The Caves of Steel'],'adapted-1990':['The Godfather'],
  'screen-multiple':['Jumanji','The Wonderful Wizard of Oz']
 }))for(const input of words)assert.equal(accepts(id,input),false,input)
 for(const [id,words] of Object.entries({
  'cast-Q43361':['Quirinus Quirrell','Oliver Wood','Norbert','Fang','Fluffy','Dean Thomas','Seamus Finnigan','Lee Jordan','Firenze'],
  'cast-Q182961':['Helen Burns','Mrs Fairfax'],
  'cast-Q170583':['Kitty Bennet','Anne de Bourgh','Louisa Hurst'],
  'cast-Q74287':['The Elvenking'],'adapted-2000':['I, Robot'],
  'screen-multiple':['Planet of the Apes','The Godfather']
 }))for(const input of words)assert.equal(accepts(id,input),true,input)
 for(const q of candidates){
  if(q.answers.some(a=>a.facts.mentions))assert.ok(q.answers.every(a=>a.facts.mentions?.count===a.visibility&&a.visibility>0))
  assert.ok(q.answers.every(a=>!a.name.endsWith('...')||a.name==='And Another Thing...'))
 }
})
