"""Rebuild four independent sports packs offline from CC0 Wikidata statements."""
from collections import defaultdict
import gzip
import hashlib
import json
from pathlib import Path
import re
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
SNAPSHOT = ROOT / 'imports' / 'sports_wikidata.json.gz'
SOURCE = 'https://www.wikidata.org/wiki/'
# Occupation, team sport, final series, position allowlist for multi-sport people.
SPORTS = {
    'soccer': ('Q937857', 'Q2736', "FIFA Men's World Cup",
        'Q280658 Q193592 Q8025128 Q268258 Q90173132 Q201330 Q336286 Q11681748 Q90326494 Q18691898 Q9731197 Q1489923 Q6008848 Q6037916 Q114358150 Q114358158'),
    'basketball': ('Q3665646', 'Q5372', 'NBA Finals',
        'Q212413 Q222052 Q308879 Q273199 Q462471 Q2302133 Q17094372 Q1607137'),
    'baseball': ('Q10871364', 'Q5369', 'MLB World Series',
        'Q1048902 Q1326154 Q1142885 Q1149868 Q1149560 Q5059480 Q727270 Q1050571 Q1368170 Q1368195 Q772148 Q1143358 Q997419 Q1147776 Q1198553'),
    'american-football': ('Q19204627', 'Q41323', 'NFL Super Bowl',
        'Q622747 Q918224 Q912985 Q528145 Q903354 Q2550304 Q24994 Q869161 Q589410 Q1153176 Q25113 Q25075 Q1085383 Q24976 Q5375780 Q17413056 Q526960 Q674953 Q1060160 Q525495 Q7317272 Q1638113')
}

def snapshot():
    data = SNAPSHOT.read_bytes()
    if hashlib.sha256(data).hexdigest() != SNAPSHOT.with_suffix('.sha256').read_text().split()[0]:
        raise ValueError('Sports snapshot checksum mismatch')
    return json.loads(gzip.decompress(data))['sports']

def display(s):
    return re.sub(r'\s+', ' ', s).strip()

def year(value):
    if value and re.match(r'^\d{4}-', value):
        return int(value[:4])

def labels(rows, prop):
    return sorted({r['label'] for r in rows if r['p']==prop and r.get('label')})

def players(pack, data):
    occupation, sport, _, position_ids = SPORTS[pack]
    assert occupation == data['occupation']
    profiles, affiliations = defaultdict(list), defaultdict(list)
    for r in data['profile']:
        profiles[r['m']].append(r)
    for r in data['teams']:
        if r.get('sport') == sport:
            affiliations[r['m']].append(r)
    identifiers = {'soccer': {'P2446'}, 'basketball': {'P2685'}, 'baseball': {'P3541','P1825'},
                   'american-football': {'P3561','P3539','P9338'}}[pack]
    indexed = {key for key, prop in data['player_properties'] if prop in identifiers}
    seen = set()
    for candidate in data['pool']:
        qid = candidate['m']
        if qid not in indexed:
            continue
        rows = profiles[qid]
        names = sorted((r['vl']!='en',display(r['v'])) for r in rows if r['p']=='label')
        if not names:
            continue
        name = names[0][1]
        key = ''.join(c for c in unicodedata.normalize('NFKD',name.casefold()) if c.isalnum())
        if not key or key in seen:
            continue
        births = {year(r['v']) for r in rows if r['p']=='P569'}
        birth = next(iter(births)) if len(births)==1 else None
        by_team = {}
        for r in affiliations[qid]:
            start, end = year(r.get('start')), year(r.get('end'))
            if start and end and start > end:
                continue
            if birth and ((start and start <= birth) or (end and end <= birth)):
                continue
            if r["label"] == "English Schools' Football Association":
                continue
            k = (r['team'],start,end)
            by_team[k] = dict(name=display(r['label']), id=r['team'], start=start, end=end)
        teams = sorted(by_team.values(),key=lambda t:(t['start'] or 9999,t['end'] or 9999,t['name'],t['id']))
        if not teams:
            continue
        seen.add(key)
        positions = labels([r for r in rows if r['v'] in position_ids.split()], 'P413')
        yield dict(id=qid,name=name,team=teams[0]['name'],season=None,source=SOURCE+qid,
                   extra=dict(sitelinks=int(candidate['n']),birth_year=birth,countries=labels(rows,'P27'),
                              positions=positions,teams=teams))

def results(pack,data):
    for event in data['finals']:
        participants = event['participants']
        champion = event['winner']
        assert len(participants)==2 and champion in participants
        runner = next(t for t in participants if t!=champion)
        def label(team):
            name = participants[team]
            if pack=='soccer':
                name = re.sub(r" (men's )?national (association )?football team$", '', name)
            return name
        sources = [SOURCE+event['qid']]
        if 'season_qid' in event:
            sources.append(SOURCE+event['season_qid'])
        yield dict(id=event['qid'], name=SPORTS[pack][2], category=pack, source=sources[0],sources=sources,
                   year=event['year'],winner=label(champion),runner_up=label(runner),
                   winner_id=champion,runner_up_id=runner)

def write(path,data):
    path.parent.mkdir(exist_ok=True)
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

def build():
    sources = snapshot()
    ids = set()
    for pack,data in sources.items():
        rows = list(players(pack,data))
        finals = list(results(pack,data))
        assert len(rows)==len({r['id'] for r in rows})>=250
        assert len(finals)==(18 if pack=='soccer' else 15)
        ids.update(r['id'] for r in rows)
        write(ROOT/pack/'players.json',rows)
        write(ROOT/pack/'records.json',dict(dataset=pack,version='0.4',
              scope=SPORTS[pack][2]+' results and selected Wikidata player affiliations across competitions. No season statistics.',
              records=finals))
        print(pack,len(rows),'players',len(finals),'finals')
    assert len(ids)>=1000
    print('Distinct people',len(ids))

if __name__=='__main__':
    build()
