import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {build,matchAnswer,topics,selectDailyQuestions} from '../dist/index.js'
const python = `
import json,sys
from datetime import date
sys.path.insert(0,'skills/daily-game-builder/scripts')
from quiz import build, daily, lookup
bank=build(json.load(open(sys.argv[1])))
print(daily(bank,date(2027,1,1))['id'])
for q in bank.values():
 for a in q['answers']:
  for term in [a['name'],*a.get('aliases',[])]:
   status,hit=lookup(q,term)
   print(json.dumps([status,hit['id'] if hit else None,a['rarity']]))
`
let checked=0, questions=0
for(const name of topics) {
  const file='bank/'+name+'.json'
  const bank=build(JSON.parse(readFileSync(file)))
  const result=spawnSync('python3',['-B','-c',python,file],{encoding:'utf8',maxBuffer:32*1024*1024})
  assert.equal(result.status,0,result.stderr)
  const lines=result.stdout.trim().split('\n')
  assert.equal(lines[0],selectDailyQuestions(bank,1,new Date('2027-01-01'))[0].id)
  let i=1
  for(const q of bank) for(const a of q.answers) for(const term of [a.name,...a.aliases??[]]) {
    const hit=matchAnswer(q,term)
    assert.deepEqual([hit.status,hit.answer?.id??null,a.rarity],JSON.parse(lines[i++]),q.id+' '+term)
  }
  assert.equal(i,lines.length)
  checked+=i-1
  questions+=bank.length
  console.log(name,bank.length,i-1)
}
console.log({questions,checked})
