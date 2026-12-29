"""Offline checks for generated packs and their evidence."""
import sys
import hashlib
import json
from urllib.parse import urlsplit
from build import ROOT, DATA, SPORTS, PACKS, generate, read, build, norm
from quiz import lookup
from book_relations import relations

def check():
    assert read(DATA/'books/relations.json') == relations(), 'Rebuild book_relations.py'
    reviewed = read(DATA/'reviewed.json')
    citations = {a['source'] for item in reviewed['supplements'].values()
                 for a in item['answers']}
    citations.update(item['source'] for item in reviewed['corrections'].values())
    citations.update(item['source'] for item in reviewed['aliases'])
    for pack in ('movies','books'):
        for person, titles in read(DATA/pack/'credits.json').items():
            assert person.strip() and titles
            assert len({t['id'] for t in titles})==len(titles), person
            for t in titles:
                assert t['source'].split('#')[0]=='https://www.wikidata.org/wiki/'+t['id']
                assert type(t['visibility']) is int and t['visibility']>=0
    for file in [DATA/'team-aliases.json', *DATA.glob('*/affiliations.json')]:
        records = read(file)
        groups = records.values() if file.name=='team-aliases.json' else [records]
        citations.update(a['source'] for group in groups for entries in group.values() for a in entries)
    geo = DATA/'geography'
    for name, expected in read(geo/'sources.json')['sha256'].items():
        assert hashlib.sha256((geo/'rebuild/source'/name).read_bytes()).hexdigest()==expected,name
    assert len(read(geo/'countries.json'))==193
    for r in read(DATA/'history/records.json')['records']:
        assert str(r['year'])==r['start'][:4] and r['revision']
        assert all(p['property'] in {'P50','P1891','P710','P607'} for p in r['relations'])
    seen = set()
    prompts = set()
    report = {}
    for pack in PACKS:
        path = ROOT/'bank'/(pack+'.json')
        data = read(path)
        assert data == list(generate(pack)), ('stale pack',pack)
        bank = build(data)
        assert not seen.intersection(bank)
        seen.update(bank)
        total = scored = aliases = 0
        hosts = set()
        for q in bank.values():
            assert norm(q['question']) not in prompts, q['question']
            prompts.add(norm(q['question']))
            scored += any(a['rarity'] is not None for a in q['answers'])
            index = {}
            for a in q['answers']:
                total += 1
                assert a['facts'] and a['sources'][0] == a['source']
                for src in a['sources'] + (a.get('alias_sources', []) if pack != 'geography' else []):
                    u = urlsplit(src)
                    assert u.scheme=='https' and u.hostname and not u.username,src
                    if pack!='geography':
                        assert u.hostname=='www.wikidata.org' or src in citations,src
                    hosts.add(u.hostname)
                aliases += len(a['aliases'])
                for term in [a['name'],*a['aliases']]:
                    assert index.setdefault(norm(term),a['id'])==a['id'],(q['id'],term)
                    if pack!='geography' or term==a['name'] or term==a['aliases'][0]:
                        status,hit = lookup(q,term)
                        assert status=='matched' and hit['id']==a['id'], (q['id'],term,status)
        report[pack]=dict(questions=len(bank),answer_links=total,aliases=aliases,scored=scored,
                          hosts=sorted(hosts),sha256=hashlib.sha256(path.read_bytes()).hexdigest())
        print(pack,len(bank),total,scored,aliases,sorted(hosts))
    athletes = {a['id'] for pack in SPORTS for a in read(DATA/pack/'players.json')}
    assert len(athletes)>=1000
    for pack in ('books','movies'):
        assert len({r['id'] for r in read(DATA/pack/'records.json')['records']})>=1000
    sums = {k:sum(r[k] for r in report.values()) for k in ('questions','answer_links','aliases','scored')}
    print('Total',sums,'Unique players',len(athletes))
    fingerprints = {p.relative_to(ROOT).as_posix():hashlib.sha256(p.read_bytes()).hexdigest()
                    for p in sorted(DATA.rglob('*')) if p.is_file() and p.suffix in {'.gz','.json'}
                    and 'rebuild' not in p.parts}
    result = dict(totals=sums,unique_players=len(athletes),packs=report,inputs=fingerprints)
    manifest = ROOT/'manifest.json'
    if sys.argv[1:]==['--record']:
        manifest.write_text(json.dumps(result,indent=2)+'\n',encoding='utf8')
    else:
        assert result == read(manifest), 'Unexpected manifest change'

if __name__=='__main__':
    if not __debug__:
        raise RuntimeError('Run without -O')
    check()
