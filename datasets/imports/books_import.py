"""Build the selected English-title literary works and the extended judging pool offline."""
from collections import defaultdict
import gzip
import hashlib
import json
from pathlib import Path
import re
import unicodedata

BASE = Path(__file__).resolve().parents[1] / 'books'
SOURCE = BASE / 'wikidata.json.gz'
LIMIT = 1520


def source_records():
    payload = SOURCE.read_bytes()
    digest = (BASE / 'wikidata.sha256').read_text().split()[0]
    if hashlib.sha256(payload).hexdigest() != digest:
        raise ValueError('Unexpected Wikidata literary works snapshot')
    data = json.loads(gzip.decompress(payload))
    if data['license'] != 'CC0-1.0':
        raise ValueError('Check snapshot provenance')
    return data['books']


def key(name):
    return ''.join(c for c in unicodedata.normalize('NFKD', name.casefold()) if c.isalnum())


def records():
    books = source_records()
    owners = defaultdict(set)
    for b in books:
        for title in [b['name'], *b['aliases']]:
            owners[key(title)].add(b['qid'])
    seen = set()
    for b in books:
        title = key(b['name'])
        if not title or title in seen:
            continue
        seen.add(title)

        def names(prop):
            return sorted(set(b[prop].values()))

        genres = names('P136')
        series = next(iter(b['P179'])) if len(b['P179']) == 1 else None
        numbers = b['P1545'].get(series, [])
        volume = int(numbers[0]) if len(numbers) == 1 and re.fullmatch('[1-9][0-9]{0,3}', numbers[0]) else None
        aliases = [a for a in b['aliases'] if key(a) and key(a) != title and len(owners[key(a)]) == 1]
        extra = dict(sitelinks=b['sitelinks'], genres=genres, characters=names('P674'),
                     settings=names('P840'), awards=names('P166'), languages=names('P407'),
                     series=b['P179'].get(series), volume=volume, series_names=names('P179'))
        yield dict(id=b['qid'], name=b['name'], year=min(b['years']), people=names('P50'),
                   category=genres[0] if genres else b['form'], aliases=aliases,
                   source='https://www.wikidata.org/wiki/'+b['qid'], extra=extra)


def build():
    selected = list(records())[:LIMIT]
    assert len({b['id'] for b in selected}) == len(selected) == LIMIT
    assert all(re.fullmatch('Q[1-9][0-9]*', b['id']) and b['people'] and 1600 <= b['year'] <= 2026
               and b['extra']['sitelinks'] >= 12 for b in selected)
    data = dict(dataset='books', version='0.4',
                scope='Selected literary works with English titles. Earliest listed publication year in Wikidata.',
                records=selected)
    (BASE / 'records.json').write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n', encoding='utf8')


if __name__ == '__main__':
    build()
