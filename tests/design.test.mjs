import {test} from 'node:test'
import assert from 'node:assert/strict'
import {planRounds,createDailyGame} from '../dist/index.js'
import {rounds,slots,probes} from '../examples/book-calendar.mjs'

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
 assert.equal(filmBooks.size,242)
 assert.equal([...filmBooks.values()].flat().length,246)
 assert.equal(new Set([...filmBooks.values()].flat()).size,221)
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
  const q=all.find(q=>q.id===id)
  for(const name of names)assert.equal(matchAnswer(q,name).status,'matched',name)
 }
 assert.equal(matchAnswer(all.find(q=>q.id==='adapted-1990'),'Coraline').status,'unknown')
})

test('topic calendars play through with sourced answers and changing challenges',async()=>{
 const {calendars}=await import('../examples/topic-calendar.mjs')
 const {matchAnswer}=await import('../dist/index.js')
 for(const [name,make] of Object.entries(calendars)){
  const days=make()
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
