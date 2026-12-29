// Run from repository root after npm run build. Produces a standalone local preview.
import {readFileSync} from 'node:fs'
import {calendars} from './topic-calendar.mjs'

const rounds={}
for(const [topic,day] of Object.entries({soccer:27,basketball:26,baseball:20,'american-football':8})){
 rounds[topic]=calendars[topic]()[day-1]
}
const sdk=['matching','daily'].map(name=>readFileSync('dist/'+name+'.js','utf8').replace(/^import .*$/gm,'')).join('\n')
const html=readFileSync(new URL('./sports-demo.html',import.meta.url),'utf8')
console.log(html.replace('/*SDK*/',()=>sdk).replace('/*ROUNDS*/',()=>JSON.stringify(rounds).replaceAll('<','\\u003c')))
