import type {Prepared} from './matching.ts'
import {supportsRarity} from './daily.ts'

export type Candidate = Prepared & {
  pattern:string
  answerType:string
  focus?:string
  mechanic?:string
  warmup?:boolean
  level:'open'|'regular'|'challenge'
}

// Draft editorial calendars. Fail closed when a slot has no candidate.
export function planRounds(pool:readonly Candidate[], slots:readonly (readonly string[])[], days=30, cooldown=3) {
  if(slots.length!==7 || !Number.isSafeInteger(days) || days<1 ||
    !Number.isSafeInteger(cooldown) || cooldown<0) throw RangeError('Invalid calendar')
  const challenges=new Map<string,number>()
  const last=new Map<string,number>()
  const eligible=pool.filter(q=>supportsRarity(q) && q.answers.length>=5)
  const head=new Map(eligible.map(q=>[q,new Set([...q.answers].sort((a,b)=>
    b.visibility!-a.visibility! || (a.id<b.id?-1:1)).slice(0,3).map(a=>a.id))]))
  const rounds:Candidate[][]=[]
  for(let day=0;day<days;day++){
    const round:Candidate[]=[]
    const used=new Map<string,number>()
    function fill():boolean {
      const i=round.length
      if(i===7) return new Set(round.map(q=>q.pattern)).size>=4 &&
        new Set(round.map(q=>q.answerType)).size>=2
      const options=eligible.filter(q=>slots[i].includes(q.pattern) &&
        day-(last.get(q.id)??-Infinity)>cooldown &&
        (i>1 && i<6 || q.level==='open') && (q.level!=='challenge'||i===5) &&
        ((i!==0 && i!==6) || q.warmup!==false) &&
        q.pattern!==round[i-1]?.pattern &&
        !round.some(p=>q.id===p.id || (q.mechanic && q.mechanic===p.mechanic) || (q.focus && p.focus===q.focus) ||
          [...head.get(p)!].some(id=>head.get(q)!.has(id))) &&
        round.filter(p=>p.pattern===q.pattern).length<(q.pattern==='title'?2:1) &&
        q.answers.every(a=>(used.get(a.id)??0)<2))
      const preferred=slots[i][(day+i)%slots[i].length]
      const count=(q:Candidate)=>q.level==='challenge'?(challenges.get(q.pattern)??0):0
      const rank=(q:Candidate)=>(q.pattern===preferred?0:100000)+(last.get(q.id)??-1)*1000+
        q.answers.filter(a=>used.get(a.id)).length
      options.sort((a,b)=>count(a)-count(b) || rank(a)-rank(b) || (a.id<b.id?-1:1))
      for(const q of options){
        round.push(q)
        for(const a of q.answers) used.set(a.id,(used.get(a.id)??0)+1)
        if(fill()) return true
        round.pop()
        for(const a of q.answers) used.set(a.id,used.get(a.id)!-1)
      }
      return false
    }
    if(!fill()) throw Error('No valid seven-question round on day '+(day+1))
    for(const q of round){
      last.set(q.id,day)
      if(q.level==='challenge') challenges.set(q.pattern,(challenges.get(q.pattern)??0)+1)
    }
    rounds.push(round)
  }
  return rounds
}
