// From the repository root: npm run build && node examples/book-relations.mjs
import {readFileSync} from 'node:fs'
import {indexBooks,matchAnswer} from '../dist/index.js'

const read = file => JSON.parse(readFileSync(new URL('../datasets/books/'+file+'.json',import.meta.url),'utf8'))
const books = indexBooks(read('entities'),read('relations'))
const cases = [
  ['Name a character from Little Women.', books.forWork('Q523076','character'),'Jo'],
  ['Name a magical object in Harry Potter.',books.forSeries('Q8337','object'),'Time Turner'],
  ['Name a character in the first Percy Jackson book.',books.forSeries('Q213167','character',1),'Annabeth'],
  ['Name a book set in Paris.',books.worksFor('location','Q90'),'Nana']
]
for(const [question,answers,input] of cases) {
  const result=matchAnswer({answers},input)
  console.log(question,answers.length,'candidates',input,result.status,result.answer?.name,result.answer?.source)
  if(result.status!=='matched') process.exitCode=1
}
