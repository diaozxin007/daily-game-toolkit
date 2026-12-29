export interface Answer {
  id: string
  name: string
  source: string
  sources?: string[]
  aliases?: string[]
  visibility?: number | null
  facts?: Record<string, unknown>
}
export interface Question {
  id: string
  question: string
  topic?: string
  kind?: string
  answers: Answer[]
}
export type ScoredAnswer = Answer & { rarity: number | null }
export type Prepared = Omit<Question, 'answers'> & { answers: ScoredAnswer[] }

function exact(text: string): string {
  return text.normalize('NFKC').toLowerCase().replaceAll('ß','ss').replaceAll('ς','σ')
    .replaceAll('’', "'").replace(/[\s\u001c-\u001f\u0085]+/gu,' ').trim()
}

function fold(text: string): string {
  return text.normalize('NFD').replace(/(\p{Script=Latin})\p{M}+/gu,'$1').normalize('NFC')
}

export function normalize(text: string): string { return fold(exact(text)) }

// Keep numeric and standalone Roman sequel identifiers intact.
function numbers(text: string) {
  return text.match(/\p{Nd}+|(?<![\p{L}\p{N}_])(?=[mdclxvi])m{0,3}(?:cm|cd|d?c{0,3})(?:xc|xl|l?x{0,3})(?:ix|iv|v?i{0,3})(?![\p{L}\p{N}_])/gu)?.join('|')
}
function oneEdit(a: string, b: string): boolean {
  let x = [...a], y = [...b]
  if (x.length > y.length) [x,y] = [y,x]
  if (x.length < 5 || y.length-x.length > 1 || numbers(a) !== numbers(b)) return false
  let i = 0
  while (i < x.length && x[i] === y[i]) i++
  if (x.length !== y.length)
    return /^[\p{L} ]$/u.test(y[i]) && x.slice(i).join('') === y.slice(i+1).join('')
  if (i === x.length || !/^\p{L}$/u.test(x[i]) || !/^\p{L}$/u.test(y[i])) return false
  return x.slice(i+1).join('') === y.slice(i+1).join('') ||
    (x[i] === y[i+1] && x[i+1] === y[i] && x.slice(i+2).join('') === y.slice(i+2).join(''))
}

export type Match<T> =
  | {status:'matched' | 'suggestion', answer:T}
  | {status:'unknown' | 'ambiguous', answer:null}

export function matchAnswer<T extends Answer>(question: {answers: readonly T[]}, input: string, typos=false): Match<T> {
  const key = exact(input)
  const forms = question.answers.map(a => [a.name,...(a.aliases ?? [])].map(exact))
  let hits = question.answers.filter((_,i) => forms[i].includes(key))
  if (!hits.length) {
    const plain = fold(key)
    hits = question.answers.filter((_,i) => forms[i].some(s => fold(s) === plain))
    if (!hits.length && typos && plain.length >= 5) {
      hits = question.answers.filter((_,i) => forms[i].some(s => oneEdit(plain,fold(s))))
      if (hits.length === 1) return {status:'suggestion',answer:hits[0]}
    }
  }
  return hits.length === 1 ? {status:'matched',answer:hits[0]} :
    {status:hits.length ? 'ambiguous':'unknown',answer:null}
}

export function calculateRarity(values: readonly (number|null|undefined)[]): (number|null)[] {
  if (values.length < 2 || values.some(v => v == null)) return values.map(() => null)
  const counts = new Map<number,number>()
  for (const v of values) {
    if (v == null || !Number.isFinite(v) || v < 0) throw Error('Invalid visibility')
    counts.set(v,(counts.get(v) ?? 0)+1)
  }
  let higher = 0
  const scores = new Map<number,number>()
  for (const v of [...counts.keys()].sort((a,b) => b-a)) {
    const n = counts.get(v)!
    const score = 100*(higher+(n-1)/2)/(values.length-1)
    // Python round() resolves exact halves to the nearest even integer.
    const floor = Math.floor(score)
    scores.set(v,score-floor === 0.5 ? floor+floor%2 : Math.round(score))
    higher += n
  }
  return values.map(v => scores.get(v!)!)
}

export function build(data: readonly Question[]): Prepared[] {
  if (!Array.isArray(data) || !data.length) throw Error('Expected a nonempty pack')
  const ids = new Set<string>()
  return data.map((q:Question) => {
    if (!q.id.trim() || ids.has(q.id) || !q.question.trim() || !Array.isArray(q.answers) || !q.answers.length)
      throw Error('Invalid or duplicate question: '+q.id)
    ids.add(q.id)
    const seen = new Set<string>()
    const scores = calculateRarity(q.answers.map(a => a.visibility))
    const answers = q.answers.map((a,i) => {
      if (!a.id.trim() || seen.has(a.id) || !a.source.startsWith('https://') ||
          !Array.isArray(a.aliases ?? []) || ![a.name,...(a.aliases ?? [])].every(s => exact(s)))
        throw Error('Invalid answer in '+q.id)
      seen.add(a.id)
      return {...a,rarity:scores[i]}
    })
    return {...q,answers}
  })
}
