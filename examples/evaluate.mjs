import {baseline,probes} from './book-calendar.mjs'
import {matchAnswer} from '../dist/index.js'
import {readFileSync} from 'node:fs'
const rows=readFileSync(process.argv[2],'utf8').trim().split(/\r?\n/)
if(rows.length!==probes.length) throw Error('Expected '+probes.length+' lines')
const totals=[0,0,0],points=[0,0]
let pairs=0,gain=0
for(const [i,row] of rows.entries()){
 const q=(process.argv.includes("--baseline")?baseline:probes)[i]
 const inputs=row.split('|')
 if(inputs.length!==8 || inputs.some(s=>!s.trim())) throw Error('Expected 8 responses on line '+(i+1))
 const values=inputs.map((s,j)=>{
  const hit=matchAnswer(q,s.trim())
  if(hit.status!=='matched')return null
  totals[Math.min(j,2)]++
  if(j<2)points[j]+=hit.answer.rarity
  return hit.answer.rarity
 })
 if(values[0]!=null && values[1]!=null){pairs++;gain+=values[1]-values[0]}
 console.log(q.question,q.answers.length,values.map(n=>n??'-').join(' '))
}
console.log({totals,points,pairs,pairedGain:pairs?gain/pairs:null})
