"""Build and play a small daily quiz with Python 3.10+."""
import argparse
from datetime import datetime, timezone, date
import json
from pathlib import Path
import re
import unicodedata

def norm(s):
    return ' '.join(unicodedata.normalize('NFKC',s).casefold().replace('’',"'").split())

def fold_latin(key):
    """Drop combining accents on Latin letters only, for fallback lookup."""
    if key.isascii():
        return key
    result = []
    latin = False
    for char in unicodedata.normalize('NFD', key):
        if unicodedata.combining(char):
            if latin:
                continue
        else:
            latin = unicodedata.name(char, '').startswith('LATIN ')
        result.append(char)
    return unicodedata.normalize('NFC', ''.join(result))

# Preserve number groups and standalone Roman numerals even for unseen titles.
NUMBERS = re.compile(
    r"\d+|\b(?=[mdclxvi])m{0,3}(?:cm|cd|d?c{0,3})(?:xc|xl|l?x{0,3})(?:ix|iv|v?i{0,3})\b",
    re.IGNORECASE,
)

def one_edit(a, b):
    """One insertion, deletion, substitution or adjacent swap."""
    if len(a) > len(b):
        a, b = b, a
    if len(a) < 5 or len(b) - len(a) > 1:
        return False
    if NUMBERS.findall(a) != NUMBERS.findall(b):
        return False
    i = next((i for i, c in enumerate(a) if c != b[i]), len(a))
    if len(a) != len(b):
        return (b[i].isalpha() or b[i] == ' ') and a[i:] == b[i+1:]
    if i == len(a) or not (a[i].isalpha() and b[i].isalpha()):
        return False
    return (a[i+1:] == b[i+1:] or
            (a[i:i+2] == b[i:i+2][::-1] and a[i+2:] == b[i+2:]))

def build(data):
    if not isinstance(data, list) or not data:
        raise ValueError('Expected a nonempty list of questions')
    bank = {}
    for q in data:
        qid = q['id']
        if not qid.strip() or qid in bank or not q['question'].strip() or not q['answers']:
            raise ValueError(f'Invalid or duplicate question {qid}')
        records = {}
        for a in q['answers']:
            if not a['id'].strip() or a['id'] in records or not a['source'].startswith('https://'):
                raise ValueError(f'Check ID and evidence for {qid}')
            if not all(norm(s) for s in [a['name'], *a.get('aliases', [])]):
                raise ValueError(f'Blank name or alias in {qid}')
            records[a['id']] = dict(a)
        # Only score comparable observations of the same signal.
        values = [a.get('visibility') for a in records.values()]
        for a in records.values():
            a['rarity'] = None
            if len(values) > 1 and None not in values:
                if any(type(v) not in (int, float) or not 0 <= v < float('inf') for v in values):
                    raise ValueError('Check visibility values')
                x = a['visibility']
                rank = sum(v > x for v in values) + (values.count(x)-1)/2
                a['rarity'] = round(100*rank/(len(values)-1))
        bank[qid] = dict(q, answers=list(records.values()))
    return bank


def lookup(q, value, typos=False):
    pairs = [(a, norm(s)) for a in q['answers'] for s in [a['name'], *a.get('aliases', [])]]
    key = norm(value)
    hits = {a['id']:a for a,s in pairs if s == key}
    if not hits:
        key = fold_latin(key)
        hits = {a['id']:a for a,s in pairs if fold_latin(s) == key}
    if not hits and typos and len(key) >= 5:
        hits = {a['id']:a for a,s in pairs if one_edit(key, fold_latin(s))}
        if len(hits) == 1:
            return 'suggestion', next(iter(hits.values()))
    if len(hits) == 1:
        return 'matched', next(iter(hits.values()))
    return ('ambiguous' if hits else 'unknown'), None


def daily(bank, day):
    keys = sorted(bank)
    return bank[keys[day.toordinal() % len(keys)]]


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--input', type=Path, default=Path(__file__).with_name('example.json'))
    parser.add_argument('--out', type=Path, help='Write a new server-side answer bank')
    parser.add_argument('--day', type=date.fromisoformat, default=datetime.now(timezone.utc).date())
    parser.add_argument('--question')
    parser.add_argument('--typos', action='store_true')
    args = parser.parse_args()
    bank = build(json.loads(args.input.read_text(encoding='utf8')))
    if args.out:
        with args.out.open('x', encoding='utf8') as f:
            json.dump(list(bank.values()), f, ensure_ascii=False, indent=2)
        print(len(bank), 'questions built')
    else:
        q = bank[args.question] if args.question else daily(bank, args.day)
        print(q['question'])
        status, result = lookup(q, input('Answer > '), args.typos)
        print(status)
        if result:
            print(result['name'])
            if status == 'matched':
                for source in result.get('sources', [result['source']]):
                    print(source)
                if result['rarity'] is not None:
                    print('Rarity', result['rarity'])
