import {build} from './matching.js'
import {createDailyGame} from './daily.js'
import fixture from './fixture.js'
const pack=build([fixture])
const $=id=>document.getElementById(id)
for(const a of pack[0].answers){
 const row=document.querySelector('tbody').insertRow()
 const link=document.createElement('a')
 link.href=a.source
 link.textContent=a.name
 row.insertCell().append(link)
 row.insertCell().textContent=10+a.rarity
}
const form=document.querySelector('form')
form.onsubmit=e=>{
 e.preventDefault()
 const game=createDailyGame({pack,ordered:true,questions:1,typos:true})
 const r=game.submit(game.currentQuestion().id,$('guess').value.trim())
 $('result').textContent=r.status==='matched'?r.answer+' · 10 base + '+r.rarity+' rarity = '+r.points+' points':r.suggestion?'Did you mean '+r.suggestion+'? Press Check to confirm.':r.status==='ambiguous'?'Please give a fuller name.':'No match in this sample. Try another character.'
 if(r.suggestion)$('guess').value=r.suggestion
}
document.querySelectorAll('.sample').forEach(b=>b.onclick=()=>{$('guess').value=b.textContent;form.requestSubmit()})
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(document.querySelector('code').textContent);$('copy').textContent='Copied'}
 catch{window.getSelection().selectAllChildren(document.querySelector('code'));$('copy').textContent='Selected'}
}
