"""Rebuild the soccer supplement from live Wikidata (CC0). Results may change."""
import json
import pathlib
import subprocess
import time

root = pathlib.Path(__file__).resolve().parent
players = json.loads((root / 'players.json').read_text())
priorities = ['Q153786', 'Q19708656', 'Q273715']
ids = list(dict.fromkeys(priorities + [p['id'] for p in players]))
names = {t['id']:t['name'] for p in players for t in p['extra']['teams']}
existing = {p['id']:{t['id'] for t in p['extra']['teams']} for p in players}
births = {p['id']:p['extra']['birth_year'] for p in players}
data = {}
for offset in range(0,len(ids),45):
    qids = ' '.join('wd:' + q for q in ids[offset:offset+45])
    query = '''SELECT ?p ?t ?s ?e ?name WHERE { VALUES ?p { '''+qids+''' }
      ?p p:P54 ?st . ?st ps:P54 ?t ; wikibase:rank ?r .
      FILTER(?r != wikibase:DeprecatedRank)
      ?t wdt:P641 wd:Q2736 ; rdfs:label ?name . FILTER(lang(?name)="en")
      OPTIONAL { ?st pq:P580 ?s } OPTIONAL { ?st pq:P582 ?e } }'''
    result = subprocess.check_output(['curl','-fsSL','--retry','1','-m','30','-G',
        'https://query.wikidata.org/sparql','--data-urlencode','format=json','--data-urlencode','query='+query])
    rows = json.loads(result)['results']['bindings']
    for row in rows:
        p,t = (row[k]['value'].split('/')[-1] for k in ('p','t'))
        name = names.get(t,row['name']['value'])
        if t in existing[p] or "English Schools" in name:
            continue
        start,end = (int(row[k]['value'][:4]) if k in row and row[k]['value'][:4].isdigit() else None for k in ('s','e'))
        if births[p] and any(y is not None and y <= births[p] for y in (start,end)):
            continue
        if start and end and start > end:
            continue
        obj = dict(id=t,name=name,source='https://www.wikidata.org/wiki/'+p+'#P54',start=start,end=end)
        if obj not in data.setdefault(p,[]):
            data[p].append(obj)
    print(offset,len(rows),len(data),sum(map(len,data.values())),flush=True)
    time.sleep(.3)
for teams in data.values():
    teams.sort(key=lambda x:(x['start'] or 9999,x['end'] or 9999,x['id']))
(root / 'affiliations.json').write_text(json.dumps(data,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
