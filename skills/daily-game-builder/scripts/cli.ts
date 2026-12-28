import {readFile,writeFile,mkdir,link,mkdtemp,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {createInterface} from 'node:readline/promises'
import {build,downloadPack,topics,selectDailyQuestions,matchAnswer,type Topic} from './index.ts'

async function save(topic:Topic, dir:string) {
  const file=join(dir,topic+'.json')
  const existing=await readFile(file).catch(e=>{if(e.code!=='ENOENT') throw e;return undefined})
  const {bytes,pack}=await downloadPack(topic,undefined,existing && Uint8Array.from(existing).buffer)
  if(!existing) {
    await mkdir(dir,{recursive:true})
    const temp=await mkdtemp(join(dir,'.pack-'))
    try {
      const path=join(temp,'data')
      await writeFile(path,new Uint8Array(bytes))
      await link(path,file)
    } finally { await rm(temp,{recursive:true}) }
  }
  console.log(existing?'Reused':'Saved',file,pack.length,'questions')
}

async function main([cmd,...args]:string[]) {
  if(cmd==='download') {
    if(!args.length || args.some(arg=>!topics.includes(arg as Topic))) throw Error('Choose: '+topics.join(', '))
    for(const name of new Set(args)) await save(name as Topic,'bank')
    return
  }
  if(cmd!=='play') throw Error('Use download TOPIC... or play [FILE] [QUESTION_ID]')
  const path=args[0] ?? new URL('./example.json',import.meta.url)
  const pack=build(JSON.parse(await readFile(path,'utf8')))
  const q=args[1] ? pack.find(item=>item.id===args[1]) : selectDailyQuestions(pack)[0]
  if(!q) throw Error('Unknown question')
  const rl=createInterface({input:process.stdin,output:process.stdout})
  try {
    const hit=matchAnswer(q,await rl.question(q.question+'\nAnswer > '),true)
    console.log(hit.status,hit.answer?.name ?? '')
    if(hit.status==='matched') console.log(hit.answer.source,'Rarity:',hit.answer.rarity ?? 'unscored')
  } finally {rl.close()}
}
main(process.argv.slice(2)).catch(err=>{console.error(err.message);process.exitCode=1})
