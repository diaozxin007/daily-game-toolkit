import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build,matchAnswer,createDailyGame} from '../dist/index.js'
import {personPack} from '../examples/person-packs.mjs'

const forms=JSON.parse(readFileSync('examples/person-aliases.json','utf8'))
const targets={
 soccer:{Messi:'Lionel Messi',CR7:'Cristiano Ronaldo',Mbappe:'Kylian Mbappé',Beckham:'David Beckham',Zidane:'Zinedine Zidane'},
 basketball:{Kobe:'Kobe Bryant',LeBron:'LeBron James',Shaq:"Shaquille O'Neal",'Steph Curry':'Stephen Curry'},
 baseball:{Ohtani:'Shohei Ohtani',Ichiro:'Ichiro Suzuki',DiMaggio:'Joe DiMaggio'},
 'american-football':{Brady:'Tom Brady',Manning:'Peyton Manning'},
 movies:{RDJ:'Robert Downey Jr.',DiCaprio:'Leonardo DiCaprio',Radcliffe:'Daniel Radcliffe',Winslet:'Kate Winslet'}
}
for(const [topic,examples] of Object.entries(targets))test(topic+' reviewed person forms and same-surname retries',()=>{
 const pack=build(personPack(topic))
 const covered=new Set()
 for(const q of pack)for(const a of q.answers){
  if(!forms[topic][a.id])continue
  covered.add(a.id)
  for(const term of forms[topic][a.id]){
   const claimants=q.answers.filter(b=>forms[topic][b.id]?.includes(term))
   const hit=matchAnswer(q,term,true)
   if(claimants.length===1){
    assert.equal(hit.status,'matched')
    assert.equal(hit.answer.id,a.id)
    continue
   }
   assert.ok(['Jordan','Manning','Hanks','Freeman'].includes(term))
   let clock=0
   const game=createDailyGame({pack:[q],ordered:true,questions:1,timeLimit:25,now:()=>clock})
   game.currentQuestion()
   clock=3000
   assert.equal(game.submit(q.id,term).status,'ambiguous')
   assert.equal(game.currentQuestion().remainingMs,22000)
   assert.equal(game.submit(q.id,a.name).points,10+a.rarity)
  }
 }
 assert.deepEqual(covered,new Set(Object.keys(forms[topic])))
 for(const [input,name] of Object.entries(examples)){
  const q=pack.find(q=>matchAnswer(q,input).answer?.name===name&&q.answers.some(a=>a.rarity!=null))
  assert.ok(q,input)
  const game=createDailyGame({pack:[q],ordered:true,questions:1})
  game.currentQuestion()
  const result=game.submit(q.id,input)
  assert.equal(result.answer,name)
  assert.equal(result.points,10+q.answers.find(a=>a.name===name).rarity)
 }
 if(topic==='american-football'){
  const both=pack.filter(q=>['Peyton Manning','Eli Manning'].every(n=>q.answers.some(a=>a.name===n)))
  assert.ok(both.length)
  for(const q of both){
   assert.equal(matchAnswer(q,'Manning').status,'ambiguous')
   assert.equal(matchAnswer(q,'P. Manning').answer.name,'Peyton Manning')
   assert.equal(matchAnswer(q,'E Manning').answer.name,'Eli Manning')
  }
 }
})

test('generated soccer forms protect compound surnames and registered mononyms',()=>{
 const answers=personPack('soccer').flatMap(q=>q.answers)
 const formsOf=name=>answers.find(a=>a.name===name).aliases
 assert.ok(formsOf('Gianluigi Buffon').includes('G. Buffon'))
 assert.ok(formsOf('Edwin van der Sar').includes('van der Sar'))
 assert.ok(!formsOf('Edwin van der Sar').includes('Sar'))
 assert.ok(!formsOf('Cristiano Ronaldo').includes('Ronaldo'))
})
