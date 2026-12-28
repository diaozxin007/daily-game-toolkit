"""Refresh optional cast answers from Wikidata (CC0). Review the diff before adoption."""
import collections, gzip, json, re, subprocess, sys, unicodedata
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
films = json.load(gzip.open(HERE/'wikidata.json.gz'))['films']
base = {f['id']:f for f in json.loads((HERE/'records.json').read_text())['records']}
owners = collections.defaultdict(set)
titles = collections.defaultdict(set)


def key(name):
    return ''.join(c for c in unicodedata.normalize('NFKD',name.casefold()) if c.isalnum())


for f in films:
    if f['qid'] in base:
        for aid, actor in f['P161'].items():
            owners[actor].add(aid)
            titles[actor].add(key(f['name']))
actors = {next(iter(ids)):a for a,ids in owners.items() if len(ids)==1 and len(titles[a])>=3}
credits = collections.defaultdict(dict)


def credit(aid, mid, name, year, visibility):
    if aid not in actors or mid in base or not 1900<=year<=2026 or not key(name):
        return
    actor = actors[aid]
    if key(name) in titles[actor] or name.startswith('Q') and name[1:].isdigit():
        return
    assert re.fullmatch('Q[1-9][0-9]*',mid)
    credits[actor][mid]=dict(id=mid,name=name,year=year,visibility=visibility,aliases=[],source='https://www.wikidata.org/wiki/'+mid+'#P161')


for f in films:
    for aid in f['P161']:
        credit(aid, f['qid'], f['name'], min(f['years']),f['sitelinks'])


def selected():
    out={}
    for a,rows in sorted(credits.items()):
        unique={}
        for row in sorted(rows.values(),key=lambda r:(-r['visibility'],r['year'],r['id'])):
            unique.setdefault(key(row['name']),row)
        out[a]=list(unique.values())[:100]
    return out


def fetch(ids):
    query='''SELECT ?a ?m ?name ?n (MIN(YEAR(?d)) AS ?year) WHERE {
    VALUES ?a { '''+' '.join('wd:'+aid for aid in ids)+''' }
    ?m wdt:P161 ?a; wdt:P31 wd:Q11424; wikibase:sitelinks ?n; wdt:P577 ?d; rdfs:label ?name .
    FILTER(lang(?name)="en")
    } GROUP BY ?a ?m ?name ?n'''
    raw = subprocess.check_output([
        'curl', '-fsSL', '--compressed', '--max-time', '50', '--retry', '1',
        '-A', 'DailyListQuestionBank/1.0 (https://dailylist.games/)',
        'https://query.wikidata.org/sparql', '-G',
        '--data-urlencode', 'query='+query, '--data-urlencode', 'format=json'
    ])
    rows=json.loads(raw)['results']['bindings']
    result = []
    for item in rows:
        aid, mid = [item[k]['value'].split('/')[-1] for k in ('a', 'm')]
        assert aid in ids
        if 'year' not in item:  # WDQS may return unbound aggregates for unknown dates.
            continue
        result.append((aid,mid,item['name']['value'],int(item['year']['value']),int(item['n']['value'])))
    return result

def check(out):
    assert out and set(out) <= set(actors.values())
    for actor, rows in out.items():
        assert 0 < len(rows) <= 100
        assert rows == sorted(rows, key=lambda r:(-r['visibility'],r['year'],r['id']))
        assert len({key(row['name']) for row in rows}) == len(rows)
        assert len({row['id'] for row in rows}) == len(rows)
        for row in rows:
            assert re.fullmatch('Q[1-9][0-9]*',row['id']) and row['id'] not in base
            assert row['source'] == 'https://www.wikidata.org/wiki/'+row['id']+'#P161'
            assert key(row['name']) and key(row['name']) not in titles[actor]
            assert 1900 <= row['year'] <= 2026 and row['visibility'] >= 0
    print(len(out),sum(map(len,out.values())))

if __name__=='__main__':
    path = HERE/'credits.json'
    if sys.argv[1:] == ['--check']:
        check(json.loads(path.read_text(encoding='utf8')))
    elif not sys.argv[1:]:
        ids = sorted(actors, key=lambda a:(len(titles[actors[a]]),a))
        path = HERE/'credits.next.json'
        with ThreadPoolExecutor(max_workers=2) as pool:
            batches=[ids[i:i+150] for i in range(0,len(ids),150)]
            for idx, rows in enumerate(pool.map(fetch,batches),1):
                for row in rows:
                    credit(*row)
                print(idx,len(rows),flush=True)
        out = selected()
        check(out)
        path.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
    else:
        raise SystemExit('usage: fetch_credits.py [--check]')
