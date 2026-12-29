import {matchAnswer, type Prepared} from './matching.ts'

export function selectDailyQuestions(pack:readonly Prepared[], count=1, day=new Date()) {
  if (!Number.isSafeInteger(count) || count < 1 || count > pack.length)
    throw RangeError('Requested '+count+' questions, available '+pack.length)
  if (!Number.isFinite(day.getTime())) throw RangeError('Invalid date')
  const sorted = [...pack].sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  // Use Python's date ordinal for single-question compatibility.
  const ordinal = Math.floor(day.getTime()/86400000)+719163
  if (count === 1) return [sorted[((ordinal % pack.length)+pack.length)%pack.length]]
  // Seed a partial shuffle by UTC day, independent of input order.
  let seed=ordinal
  // Spread a full movie round across prompt types. Subsets still work on their own.
  const mixMovies = count === 7 && sorted.every(q => q.topic === 'movies' && q.kind)
  const selected: Prepared[] = []
  const used = new Map<string, number>()
  for(let i=0;i<(mixMovies ? sorted.length : count);i++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const j=i+Math.floor((seed/4294967296)*(sorted.length-i))
    const tmp=sorted[i]
    sorted[i]=sorted[j]
    sorted[j]=tmp
    if (mixMovies) {
      const q = sorted[i], kind = q.kind!
      const taken = used.get(kind) ?? 0
      if (taken >= (kind === 'studios' ? 1 : 2)) continue
      // Prefer filmographies with several widely linked titles in a mixed round.
      if (kind === 'actors' && q.answers.filter(a => (a.visibility ?? 0) >= 60).length < 5) continue
      selected.push(q)
      used.set(kind,taken+1)
      if (selected.length === count) return selected
    }
  }
  return sorted.slice(0,count)
}

export function supportsRarity(q:Prepared) {
  const values = new Set(q.answers.map(a=>a.rarity))
  return !values.has(null) && q.answers.every(a=>Number.isFinite(a.rarity)) && values.size > 1
}

export interface GameOptions {
  pack:readonly Prepared[]
  mode?: 'rare-answer'|'classic'
  questions?:number
  timeLimit?:number
  day?:Date
  typos?:boolean
  now?:()=>number
}

export function createDailyGame({pack,mode='rare-answer',questions=7,timeLimit=25,day=new Date(),
  typos=false,now=Date.now}:GameOptions) {
  if (!Number.isFinite(timeLimit) || timeLimit <= 0) throw RangeError('Invalid time limit')
  const rare = mode === 'rare-answer'
  const round = selectDailyQuestions(rare ? pack.filter(supportsRarity) : pack,questions,day)
  let index=0, total=0, deadline:number|null=null
  const remainingMs = () => deadline === null ? null : Math.max(0,deadline-now())
  function currentQuestion() {
    if (index >= round.length) return null
    deadline ??= now()+timeLimit*1000
    const {id,question}=round[index]
    return {id,question,number:index+1,remainingMs:remainingMs()}
  }
  function submit(id:string,input:string) {
    const q = round[index]
    if (!q || q.id !== id || deadline === null) throw Error('Question is not active')
    const hit = remainingMs() === 0 ? {status:'timeout',answer:null} as const : matchAnswer(q,input,typos)
    if (hit.status === 'ambiguous' || hit.status === 'suggestion')
      return {status:hit.status,suggestion:hit.answer?.name,points:0,total,finished:false}
    const answer = hit.answer
    const points = answer ? 10+(rare ? answer.rarity! : 0) : 0
    total += points
    index++
    deadline=null
    return {status:hit.status,answer:answer?.name,source:answer?.source,rarity:answer?.rarity,
      points,total,finished:index===round.length}
  }
  return {currentQuestion,remainingMs,submit}
}
