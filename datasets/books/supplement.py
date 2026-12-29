"""Refresh supplementary author-to-title credits from Wikidata (CC0)."""
from collections import Counter, defaultdict
import gzip, json, pathlib, re, subprocess, sys
BASE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(BASE.parent/'imports'))
from books_import import source_records, records, key

def fetch(ids):
    query = """SELECT ?a ?b ?title ?description (MIN(YEAR(?date)) AS ?year) WHERE {
    VALUES ?a { """ + ' '.join('wd:'+x for x in ids) + """ }
    ?b wdt:P50 ?a ; wdt:P577 ?date ; rdfs:label ?title ; schema:description ?description .
    FILTER(LANG(?title) = "en" && LANG(?description) = "en")
    FILTER NOT EXISTS { ?b wdt:P629 ?edition }
    } GROUP BY ?a ?b ?title ?description"""
    result = subprocess.check_output(['curl','-fsSG','--max-time','60','--compressed','-A','BookCreditsResearch/1.0 (bibliographic verification)', 'https://query.wikidata.org/sparql','--data-urlencode','query='+query,'--data-urlencode','format=json'])
    return [{k:v['value'].split('/')[-1] if k in ('a','b') else v['value'] for k,v in row.items()} for row in json.loads(result)['results']['bindings']]

snapshot = list(records())
counts = Counter(a for b in snapshot for a in b['people'])
authors = {q:a for b in source_records() for q,a in b['P50'].items() if counts[a]>=3}
ids = sorted(authors)

def visibility(ids):
    query = 'SELECT DISTINCT ?b ?n WHERE { VALUES ?a { '+ ' '.join('wd:'+x for x in ids) + ' } ?b wdt:P50 ?a ; wikibase:sitelinks ?n . }'
    result = subprocess.check_output(['curl','-fsSG','--max-time','70','--compressed','-A','BookCreditsResearch/1.0 (bibliographic verification)', 'https://query.wikidata.org/sparql','--data-urlencode','query='+query,'--data-urlencode','format=json'])
    return {x['b']['value'].split('/')[-1]:int(x['n']['value']) for x in json.loads(result)['results']['bindings']}

cache = BASE/'credits-source.json.gz'

def save(rows,links):
    source = dict(rows=rows,visibility={x['b']:links[x['b']] for x in rows if x['b'] in links})
    cache.write_bytes(gzip.compress(json.dumps(source,sort_keys=True).encode(),mtime=0))

def build():
    data = json.loads(gzip.decompress(cache.read_bytes()))
    rows,links = data['rows'],data['visibility']
    selected = json.loads((BASE/'records.json').read_text())['records']
    assert [r['id'] for r in snapshot[:len(selected)]] == [r['id'] for r in selected]
    used = defaultdict(set)
    out = defaultdict(list)
    def add(author,entry):
        if key(entry['name']) in used[author]:
            return
        used[author].update(map(key,[entry['name'],*entry['aliases']]))
        out[author].append(entry)
    for b in selected:
        for a in b['people']:
            used[a].update(map(key,[b['name'],*b['aliases']]))
    for b in snapshot[len(selected):]:
        for a in b['people']:
            add(a,{k:b[k] for k in ('id','source','name','year','aliases')} | {'visibility':b['extra']['sitelinks']})
    known={r['id'] for r in snapshot}
    assert len(set(authors.values())) == len(authors)
    assert {x['a'] for x in rows}==set(ids)
    # Reviewed author/work pairs and sources are documented in credits.md.
    excluded = {('Q210059','Q30325326'), ('Q210059','Q7047769'), ('Q39829','Q7339374')}
    tolkien = {'Q15228':['Lord of the Rings','LOTR','TLotR'],
               'Q79762':['Silmarillion'], 'Q74287':['Hobbit']}
    for x in sorted(rows,key=lambda x:(-links.get(x['b'],0),x['b'])):
        q,t,d,y=x['b'],x['title'],x['description'].lower(),int(x.get('year',0))
        if q in known or not 1600<=y<=2026 or not re.search('[a-zA-Z]',t) or not t.isprintable():
            continue
        if (x['a'],q) in excluded:
            continue
        aliases = tolkien.get(q,[]) if x['a']=='Q892' else []
        if not aliases:
            if not re.search(r'\b(novel|novella|book|memoir|autobiography|biography|short story collection|collection of short stories|essay collection)\b',d):
                continue
            if re.search(r'\b(film|series|edition|adaptation|play|comic|trilogy|unfinished|song|chapter|volume of|excerpt|translation|audiobook)\b',d):
                continue
        entry=dict(name=t,source='https://www.wikidata.org/wiki/'+q,id=q,year=y,aliases=aliases)
        if q in links:
            entry['visibility']=links[q]
        add(authors[x['a']],entry)
    (BASE/'credits.json').write_text(json.dumps(out,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
    print(len(out),sum(map(len,out.values())),len({b['id'] for items in out.values() for b in items}),len(links))

if __name__=='__main__':
    if '--refresh' in sys.argv:
        rows = [x for i in range(0,len(ids),30) for x in fetch(ids[i:i+30])]
        save(rows, visibility(ids))
    build()
