// From a full checkout, run npm run build, then node examples/bookillion.mjs.
import { readFileSync } from 'node:fs'
import { build, supportsRarity, createDailyGame } from '../dist/index.js'

const books = build(JSON.parse(readFileSync(new URL('../bank/books.json', import.meta.url), 'utf8')))
const pack = books.filter(q => q.answers.length >= 15 &&
  q.answers.every(a => a.facts?.author) && supportsRarity(q))
const game = createDailyGame({ pack, questions: 7, timeLimit: 25, typos: true })
console.log(pack.length, 'eligible author prompts')
const first = game.currentQuestion()
console.log(first)
if (process.argv[2]) console.log(game.submit(first.id, process.argv[2]))
