import {execFileSync} from 'node:child_process'
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join, resolve} from 'node:path'
import assert from 'node:assert/strict'

const cwd=mkdtempSync(join(tmpdir(),'daily-game-package-'))
const npm=process.platform==='win32'?'npm.cmd':'npm'
try {
  const [pkg]=JSON.parse(execFileSync(npm,['pack','--json','--pack-destination',cwd],{encoding:'utf8'}))
  for(const {path} of pkg.files)assert.match(path,/^(dist\/(?!cli\.)[\w.-]+|docs\/[\w.-]+\.svg|package\.json|LICENSE|[\w.-]+\.md)$/)
  writeFileSync(join(cwd,'package.json'),'{"private":true,"type":"module"}')
  execFileSync(npm,['install','--offline','--ignore-scripts','--no-audit','--no-fund','./'+pkg.filename],{cwd})
  const meta=JSON.parse(readFileSync(join(cwd,'node_modules/daily-game-toolkit/package.json')))
  assert.equal(Object.keys(meta.dependencies??{}).length,0)
  const code=`
    import {createDailyGame,matchAnswer} from 'daily-game-toolkit'
    import {downloadPack} from 'daily-game-toolkit/packs'
    import assert from 'node:assert/strict'
    import {readFileSync} from 'node:fs'
    const bytes=readFileSync(process.argv[2])
    const {pack}=await downloadPack('soccer',undefined,bytes)
    const day=new Date('2026-12-29T00:00:00Z')
    const first=()=>createDailyGame({pack,day}).currentQuestion().id
    assert.equal(first(),first())
    const q=pack.find(x=>x.id==='soccer-group-5101aa10c1492b51')
    assert.equal(matchAnswer(q,'Luis Suarez').answer.name,'Luis Suárez')
    const game=createDailyGame({pack:[q],ordered:true,questions:1})
    game.currentQuestion()
    assert.equal(game.submit(q.id,'Edinson Cavani').points,30)
    bytes[0]^=1
    await assert.rejects(downloadPack('soccer',undefined,bytes),/SHA-256/)
  `
  writeFileSync(join(cwd,'smoke.mjs'),code)
  execFileSync(process.execPath,['smoke.mjs',resolve('bank/soccer.json')],{cwd})
  execFileSync(process.execPath,['-e',"require('node:assert/strict').equal(typeof require('daily-game-toolkit').matchAnswer,'function')"],{cwd})
  writeFileSync(join(cwd,'types.mts'),"import {createDailyGame} from 'daily-game-toolkit'; import {loadPack} from 'daily-game-toolkit/packs'; createDailyGame({pack:await loadPack('books')})")
  execFileSync(process.execPath,[resolve('node_modules/typescript/bin/tsc'),'--noEmit','--strict','--module','nodenext','--target','es2022','types.mts'],{cwd,stdio:'inherit'})
  console.log(pkg.filename,pkg.files.length,'files',pkg.size,'bytes')
} finally {
  rmSync(cwd,{recursive:true,force:true})
}
