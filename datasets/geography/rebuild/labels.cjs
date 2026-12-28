const {execFileSync}=require('child_process')
let codes=JSON.parse(execFileSync('python3',['-c',`from scan import *
print(json.dumps(dict(language=sorted({c for v in D.values() for c,_ in lang(v['iso2'])}|{'sfs'}),currency=sorted({c for v in D.values() for c in curr(v['iso2'])}))))`]))
for(let [type,keys] of Object.entries(codes)){
 let dl=['en','zh'].map(l=>new Intl.DisplayNames(l,{type}))
 codes[type]=Object.fromEntries(keys.map(k=>[k,dl.map(d=>d.of(k.replaceAll('_','-')))]))
}
Object.assign(codes.language,{sfs:['South African Sign Language','南非手语']})
const xml=require('fs').readFileSync('source/supplementalData.xml','utf8')
for(let line of xml.split('\n')){
 const m=line.match(/languagePopulation type="([^"]+)".*?<!--(.*?)-->/)
 if(m&&codes.language[m[1]])codes.language[m[1]]=codes.language[m[1]].map(v=>v===m[1]?m[2].trim():v)
}
require('fs').writeFileSync('source/labels.json',JSON.stringify(codes))
