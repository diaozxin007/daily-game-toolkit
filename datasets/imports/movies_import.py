"""Rebuild movie data offline from the pinned Wikidata statements."""
import gzip
import hashlib
import json
import re
import unicodedata
from itertools import islice
from pathlib import Path

BASE = Path(__file__).resolve().parents[1] / 'movies'
SOURCE = BASE / 'wikidata.json.gz'

def source_records():
    raw = SOURCE.read_bytes()
    if hashlib.sha256(raw).hexdigest() != (BASE / 'wikidata.sha256').read_text().split()[0]:
        raise ValueError('Unexpected Wikidata snapshot')
    data = json.loads(gzip.decompress(raw))
    assert data['license'] == 'CC0-1.0'
    return data['films']

def records():
    seen = set()
    for film in source_records():
        def names(prop):
            return sorted(set(film[prop].values()))
        name = film['name']
        key = ''.join(c for c in unicodedata.normalize('NFKD', name.casefold()) if c.isalnum())
        if not key or key in seen:
            continue
        seen.add(key)
        genres = names('P136')
        yield dict(id=film['qid'], name=name, year=min(film['years']), people=names('P57'),
                   category=genres[0], source='https://www.wikidata.org/wiki/'+film['qid'],
                   extra=dict(runtime_minutes=min(film['minutes']), genres=genres, actors=names('P161'),
                              studios=names('P272'), sitelinks=film['sitelinks']))

def build():
    rows = list(islice(records(), 1522))
    assert len(rows) == len({r['id'] for r in rows}) == 1522
    assert all(re.fullmatch('Q[1-9][0-9]*',r['id']) and r['people'] and r['extra']['runtime_minutes']>=60 for r in rows)
    data = dict(dataset='movies',version='0.4',scope='English-language films selected by Wikidata sitelinks. Earliest listed release year and shortest reported duration in minutes.',records=rows)
    (BASE/'records.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')

if __name__ == '__main__':
    build()
