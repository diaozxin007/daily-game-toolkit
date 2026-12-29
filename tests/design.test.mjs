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
 assert.equal(Object.keys(titleRules).length,12)
 assert.equal(filmBooks.size,225)
 assert.equal([...filmBooks.values()].flat().length,229)
 assert.equal(new Set([...filmBooks.values()].flat()).size,205)
 const all=rounds.flat()
 assert.equal(new Set(all.filter(q=>q.pattern==='reverse').map(q=>q.id)).size,26)
 for(const q of all.filter(q=>q.pattern==='title'))assert.ok(q.rule)
 for(const q of all.filter(q=>q.pattern==='adaptation')){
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
