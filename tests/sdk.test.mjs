import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build,matchAnswer,supportsRarity,calculateRarity,createDailyGame,normalize,downloadPack,loadPack,selectDailyQuestions} from '../dist/index.js'
const read=file=>JSON.parse(readFileSync(file))
const sample=read('skills/daily-game-builder/scripts/example.json')
const pack=build(read('bank/soccer.json'))
const geo=build(sample).find(q=>q.id==='geography-01')
test('exact, folded, typo, unknown, collision',()=>{
  assert.equal(normalize('  ＬＵＩＳ Suárez '),'luis suarez')
  assert.equal(matchAnswer(geo,' ＢＲＡＳＩＬ ').answer.name,'Brazil')
  assert.equal(matchAnswer(geo,'Perù').answer.name,'Peru')
  for(const s of ['Brazli','Brazl','Brazzil','Brazul']) {
    assert.equal(matchAnswer(geo,s).status,'unknown')
    assert.equal(matchAnswer(geo,s,true).status,'suggestion')
  }
  const q={answers:[{name:'José'},{name:'Jose'}]}
  assert.equal(matchAnswer(q,'José').answer.name,'José')
  assert.equal(matchAnswer(q,'Jóse').status,'ambiguous')
  assert.equal(matchAnswer({answers:[{name:'Rocky II'}]},'Rocky III',true).status,'unknown')
})
test('ties, half-even rounding, missing visibility, bad records',()=>{
  assert.deepEqual(calculateRarity([100,40,40]),[0,75,75])
  assert.deepEqual(calculateRarity([9,8,7,6,5,4,3,2,1]),[0,12,25,38,50,62,75,88,100])
  assert.deepEqual(calculateRarity([1,null]),[null,null])
  assert.throws(()=>build([...sample,...sample]))
  assert.throws(()=>createDailyGame({pack:[geo],questions:1}))
})
test('seven stable questions, timeout, no duplicate score',()=>{
  const day=new Date('2027-01-01')
  const list=selectDailyQuestions(pack,7,day)
  assert.equal(new Set(list.map(q=>q.id)).size,7)
  assert.deepEqual(selectDailyQuestions([...pack].reverse(),7,day),list)
  assert.notEqual(selectDailyQuestions(pack,1,day)[0].id,selectDailyQuestions(pack,1,new Date('2027-01-02'))[0].id)
  let clock=0
  const game=createDailyGame({pack,day,now:()=>clock})
  for(let i=0;i<7;i++){
    const q=game.currentQuestion()
    assert.equal(q.answers,undefined)
    const answer=pack.find(item=>item.id===q.id).answers[0]
    clock+=i===0 ? 25000 : 1000
    const hit=game.submit(q.id,answer.name)
    assert.equal(hit.status,i===0?'timeout':'matched')
    assert.equal(hit.finished,i===6)
    assert.throws(()=>game.submit(q.id,answer.name))
  }
  assert.equal(game.currentQuestion(),null)
})
test('same prompt, different bonuses',()=>{
  const q=pack.find(q=>q.question.endsWith('born in 1987.'))
  for(const [name,expected] of [['Lionel Messi',10],['Edinson Cavani',30]]) {
    const game=createDailyGame({pack:[q],questions:1})
    game.currentQuestion()
    assert.equal(game.submit(q.id,name).points,expected)
  }
})
test('confirm spelling within original deadline',()=>{
  let t=0
  const game=createDailyGame({pack:[geo],questions:1,mode:'classic',typos:true,now:()=>t})
  const {id}=game.currentQuestion()
  assert.equal(game.submit(id,'Brazli').status,'suggestion')
  t=5000
  assert.equal(game.currentQuestion().remainingMs,20000)
  assert.equal(game.submit(id,'Brazil').points,10)
})
test('download only selected pack, reject bad hash/count and missing files',async t=>{
  const raw=readFileSync('bank/history.json')
  const {default:lock}=await import('../dist/packs.lock.json',{with:{type:'json'}})
  assert.match(lock.commit,/^[0-9a-f]{40}$/)
  const report=read('manifest.json')
  for(const [topic,{questions,sha256}] of Object.entries(report.packs))
    assert.deepEqual(lock.packs[topic],{questions,sha256})
  const calls=[]
  t.mock.method(globalThis,'fetch',async url=>{
    calls.push(url)
    return url.endsWith('history.json') ? new Response(raw) : new Response(null,{status:404})
  })
  assert.equal((await loadPack('history')).length,report.packs.history.questions)
  assert.deepEqual(calls,[`https://raw.githubusercontent.com/diaozxin007/daily-game-toolkit/${lock.commit}/bank/history.json`])
  const cache=Uint8Array.from(raw).buffer
  await downloadPack('history',undefined,cache)
  new Uint8Array(cache)[0]^=1
  await assert.rejects(downloadPack('history',undefined,cache),/SHA/)
  assert.equal(calls.length,1)
  await assert.rejects(loadPack('books'),/404/)
  const info=lock.packs.history
  const original={...info}
  t.after(()=>Object.assign(info,original))
  info.questions++
  await assert.rejects(loadPack('history'),/count/)
  info.sha256='bad'
  await assert.rejects(loadPack('history'),/SHA/)
})

test('geography and sports have evidence-backed rare rounds',()=>{
  const snapshot=read('datasets/visibility.json')
  for(const topic of ['geography','soccer','basketball','baseball','american-football']){
    const rows=build(read('bank/'+topic+'.json'))
    for(const q of rows){
      if(topic==='geography') assert.ok(new Set(q.answers.map(a=>a.rarity)).size>1)
      if(q.id.includes('-positions-') || q.answers.length<2) continue
      for(const a of q.answers){
        assert.ok(Number.isInteger(a.visibility),q.id)
        if(a.visibility_qid) assert.equal(a.visibility,snapshot.sitelinks[a.visibility_qid])
      }
    }
    const game=createDailyGame({pack:rows})
    for(let i=1;i<=7;i++){
      const {id}=game.currentQuestion()
      const a=rows.find(q=>q.id===id).answers[0]
      assert.equal(game.submit(id,a.name).points,10+a.rarity)
    }
  }
})

test('Bookillion author prompts accept title variants and reject contributor credits', () => {
  const books = build(read('bank/books.json'))
  function check(author, input, expected, name) {
    const q = books.find(q => q.answers[0].facts?.author === author && q.id.startsWith('books-group-'))
    const result = matchAnswer(q, input, true)
    assert.equal(result.status, expected, input)
    if (name) {
      assert.equal(result.answer.name, name)
      assert.ok(Number.isFinite(result.answer.rarity))
    }
  }
  const tolkien = 'J. R. R. Tolkien'
  for (const name of ['The Lord of the Rings', 'The Silmarillion', 'The Fellowship of the Ring',
    'The Two Towers', 'The Return of the King', 'Quenta Silmarillion'])
    check(tolkien, name, 'matched', name)
  check(tolkien, 'LOTR', 'matched', 'The Lord of the Rings')
  check(tolkien, 'THE HOBBIT', 'matched', 'The Hobbit')
  check(tolkien, 'Hobbitt', 'suggestion', 'The Hobbit')
  check('J. K. Rowling', "Harry Potter and the Sorcerer’s Stone", 'matched', "Harry Potter and the Philosopher's Stone")
  check('Jules Verne', 'Around the World in 80 Days', 'matched', 'Around the World in Eighty Days')
  check('Agatha Christie', 'Murder in the Calais Coach', 'matched', 'Murder on the Orient Express')
  assert.ok(books.every(q=>supportsRarity(q) && !/in this collection|a adventure/.test(q.question)))
  for(const name of ['Chamber of Secrets','Goblet of Fire','Deathly Hallows'])
    check('J. K. Rowling',name,'matched','Harry Potter and the '+name)
  check('Stephen King','Shining','matched','The Shining')
  check('Stephen King', 'cArrIE', 'matched', 'Carrie')
  check('Neil Gaiman', "Information Doesn't Want to Be Free", 'unknown')
  check('Neil Gaiman', 'Noisy Outlaws', 'unknown')
  check('Stephen King', 'Road Rage', 'unknown')
  check('Stephen King', 'Throttle', 'matched', 'Throttle')
})

test('books separates author recall from title choices and uses years only as context', () => {
  const books = build(read('bank/books.json'))
  const classic = build(read('bank/books-classic.json'))
  const source = read('datasets/books/records.json').records
  assert.equal(classic.length, source.length)
  const {corrections} = read('datasets/reviewed.json')
  const years = new Map(source.map(r => {
    const fix = corrections[r.id]
    return [r.id, fix?.field === 'year' ? fix.value : r.year]
  }))
  for (const q of classic) {
    assert.match(q.id, /^books-author-/)
    assert.ok(q.answers.every(a => a.facts.year === years.get(a.facts.record_id)))
  }
  assert.ok(books.every(q => q.answers.length >= 3 && !/publication year|what year/i.test(q.question)))
  const scifi = books.find(q => q.question.includes('science fiction book') && q.question.includes('20th century'))
  assert.ok(scifi.answers.every(a => a.facts.genre === 'science fiction' && a.facts.year >= 1901 && a.facts.year <= 2000))
  const animals = books.find(q => q.question.includes('animal name'))
  assert.equal(matchAnswer(animals,'Of Mice and Men').status,'matched')
  assert.ok(animals.answers.every(a => a.facts.title_words.some(w => a.name.toLowerCase().split(/[^a-z]+/).includes(w))))
  assert.ok(createDailyGame({pack:classic,mode:'classic'}).currentQuestion())
  assert.ok(createDailyGame({pack:books}).currentQuestion())
})

test('film credits, voice performances, local aliases and sequel identity', () => {
  const movies = build(read('bank/movies.json'))
  const classic = build(read('bank/movies-classic.json'))
  assert.ok(movies.every(q => q.answers.length >= 3 && q.kind && !q.question.endsWith('..')))
  assert.ok(classic.every(q => q.id.startsWith('movies-director-')))
  assert.ok(createDailyGame({pack:classic,mode:'classic'}).currentQuestion())
  assert.ok(!movies.some(q => q.answers.some(a => a.id === 'Q16641324')))
  function hit(person, input, role='actors') {
    const q=movies.find(q=>q.kind===role && q.answers[0].facts[role]===person && !q.answers[0].facts.minutes)
    return matchAnswer(q,input,true)
  }
  for (const actor of ['Cillian Murphy','Robert Downey Jr.'])
    assert.equal(hit(actor,'Oppenheimer').answer.id,'Q108839994')
  assert.equal(hit('Christopher Nolan','Oppenheimer','director').answer.id,'Q108839994')
  assert.equal(hit('Hayao Miyazaki','Spirited Away','director').answer.id,'Q155653')
  assert.equal(hit('Tom Hanks','Toy Story 2').answer.facts.credit,'voice')
  assert.equal(hit('Tom Hanks','Toy Story 3').answer.id,'Q187278')
  assert.equal(hit('Tom Hanks','Toy Story 9').status,'unknown')
  assert.equal(hit('Robert Downey Jr.','Avengers Endgame').answer.name,'Avengers: Endgame')
  assert.equal(hit('Keanu Reeves','Matrix').answer.name,'The Matrix')
  assert.equal(hit('Emma Watson',"Harry Potter and the Sorcerer's Stone").answer.id,'Q102438')
  assert.equal(hit('Elijah Wood','LOTR').status,'unknown')
  assert.equal(hit('Elijah Wood','Fellowship of the Ring').answer.id,'Q127367')
  assert.equal(hit('Tom Cruise','Mission Impossible 3').answer.id,'Q288173')
  assert.ok(movies.some(q=>q.question.includes('animal name')))
  assert.ok(movies.some(q=>q.question.includes('animated film from the 1990s')))
  const days=new Set()
  for(let d=1;d<=30;d++) {
    const day=new Date(Date.UTC(2026,11,d))
    const round=selectDailyQuestions(movies,7,day)
    assert.deepEqual(round.map(q=>q.id),selectDailyQuestions([...movies].reverse(),7,day).map(q=>q.id))
    assert.equal(new Set(round.map(q=>q.id)).size,7)
    assert.ok(new Set(round.map(q=>q.kind)).size>=4)
    assert.ok(round.filter(q=>q.kind==='actors').length<=2)
    days.add(round[0].id)
  }
  assert.ok(days.size>1)
})

test('seven-question rounds vary clues across sports, geography and history',()=>{
  for (const topic of ['soccer','baseball','basketball','american-football','geography','history']){
    const rows=build(read('bank/'+topic+'.json'))
    assert.ok(rows.every(q=>q.kind && !/^(In what year|In which year|Name a american)/.test(q.question)))
    const pool=topic==='history'?rows:rows.filter(q=>new Set(q.answers.map(a=>a.rarity)).size>1)
    for(let i=0;i<30;i++){
      const day=new Date(Date.UTC(2027,0,1+i))
      const round=selectDailyQuestions(pool,7,day)
      assert.equal(new Set(round.map(q=>q.id)).size,7)
      assert.ok(new Set(round.map(q=>q.kind)).size>=4,topic)
      assert.ok(!round.some(q=>q.kind==='birth_year'))
      assert.ok(round.filter(q=>q.kind==='teams').length<=1)
      assert.ok(round.filter(q=>['initial','ending','suffix','length','compound'].includes(q.kind)).length<=2)
    }
  }
})

test('book relations round-trip by typed ID and preserve evidence',async()=>{
  const {indexBooks}=await import('../dist/index.js')
  const graph=read('datasets/books/relations.json')
  const works=read('datasets/books/entities.json')
  const index=indexBooks(works,graph)
  for(const [work,links] of Object.entries(graph.links)){
    for(const kind of Object.keys(links)){
      for(const a of index.forWork(work,kind)){
        assert.equal(index.worksFor(kind,a.id).find(x=>x.id===work).source,a.source)
      }
    }
  }
  const match=(answers,input)=>matchAnswer({answers},input)
  const little=index.forWork('Q523076','character')
  assert.equal(match(little,'Jo').answer.id,'Q27902552')
  assert.equal(match(little,'Hermione').status,'unknown')
  assert.equal(match(index.forSeries('Q213167','character',1),'Annabeth').answer.id,'Q2075740')
  assert.equal(match(index.forSeries('Q8337','character'),'Hermione').answer.id,'Q174009')
  assert.equal(match(index.forWork('Q43361','location'),'Hogwarts').answer.id,'Q27924622')
  assert.equal(match(index.forWork('Q43361','series'),'Harry Potter series').answer.id,'Q8337')
  const items=index.forSeries('Q8337','object')
  assert.equal(items.length,10)
  assert.equal(match(items,'Marauder’s Map').answer.id,'hp-the-marauders-map')
  assert.equal(match(index.forSeries('Q8337','object',1),'Time Turner').status,'unknown')
  assert.equal(match(index.forWork('Q819101','character'),'Death').answer.id,'book-thief-death')
  assert.ok(!index.worksFor('character','Q1984009').some(a=>a.id==='Q819101'))
  assert.ok(index.worksFor('character','Q10367000').some(a=>a.id==='Q901384'))
  assert.throws(()=>index.worksFor('character','Q16730114'))
  const devon=index.forWork(Object.keys(works).find(k=>works[k].name==='And Then There Were None'),'location')
  assert.equal(match(devon,'Devon').status,'ambiguous')
  assert.equal(index.worksFor('series','Q8337').length,7)
  assert.throws(()=>index.forWork('missing','character'))
})
