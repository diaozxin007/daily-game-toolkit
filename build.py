"""Build portable, English question packs from the bundled snapshots."""
import hashlib
import json
import re
import sys
from collections import defaultdict
from itertools import combinations
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT/'skills/daily-game-builder/scripts'))
from quiz import norm, build

DATA = ROOT/'datasets'
SPORTS = ('soccer','baseball','basketball','american-football')
PACKS = ('movies','movies-classic','books','books-classic','history',*SPORTS,'geography')

def read(path):
    return json.loads(path.read_text(encoding='utf8'))

def key(text):
    return hashlib.sha256(text.encode()).hexdigest()[:16]

def answer(row, name, ident=None, **facts):
    sources = row.get('sources', [row['source']])
    fix = row.get('correction')
    if fix and fix['field'] in facts:
        facts['basis'] = fix['note']
        sources = [fix['source'], *sources]
    return dict(id=ident or key(name), name=name, source=sources[0], sources=sources,
                facts=dict(record_id=row['id'], **facts), aliases=[])

def corrected(rows, corrections):
    for row in rows:
        fix = corrections.get(row['id'])
        if not fix:
            continue
        field = fix['field']
        target = row if field == 'year' else row['extra']
        if target[field] != fix['old']:
            raise ValueError(f"Recheck correction for {row['id']}")
        target[field] = fix['value']
        row['correction'] = fix
    return rows


def extend_credits(answers, credits, role):
    # Only expand a single-relation group, never a release year or runtime prompt.
    person = answers[0]['facts'].get(role)
    if not person or person not in credits:
        return
    seen = {norm(t) for a in answers for t in [a['name'], *a['aliases']]}
    ids = {a['id'] for a in answers}
    for item in credits[person]:
        name, rid = item['name'], item['id']
        if rid in ids or norm(name) in seen:
            continue
        facts = {role: person}
        if item.get('year'):
            facts['year'] = item['year']
        entry = answer(item, name, rid, **facts)
        if 'visibility' in item:
            entry['visibility'] = item['visibility']
        ids.add(rid)
        seen.add(norm(name))
        answers.append(entry)
    # Reserve all canonical titles before adding variant spellings.
    by_id = {a['id']:a for a in answers}
    for item in credits[person]:
        entry = by_id.get(item['id'])
        if entry:
            variants = list(item['aliases'])
            if role == 'author' and item['name'].count('"') == 2:
                variants.append(item['name'].replace('"', ''))
            for alias in variants:
                if norm(alias) and norm(alias) not in seen:
                    entry['aliases'].append(alias)
                    seen.add(norm(alias))


def team_names(a, rules):
    player = a['facts']['record_id']
    additions = [(r['alias'], r['source']) for r in rules.get(a['facts']['team_id'], [])
                 if r.get('player', player) == player]
    short = re.sub(r"( men's basketball| football| baseball| F[.]C[.])$", "", a['name'])
    if short and short != a['name'] and 'national' not in a['name']:
        additions.append((short, a['source']))
    for alias, source in additions:
        if norm(alias) not in {norm(t) for t in [a['name'], *a['aliases']]}:
            a['aliases'].append(alias)
            a.setdefault('alias_sources', []).append(source)


def generate(pack, *, export_entities=False):
    credits = read(DATA/pack/'credits.json') if pack in ('movies','books') else {}
    if pack == 'movies':
        # The Forbidden Journey is an attraction, not a feature film.
        credits = {person:[t for t in titles if t['id'] != 'Q16641324']
                   for person,titles in credits.items()}
    teams = read(DATA/'team-aliases.json').get(pack, {})
    reviewed = read(DATA/'reviewed.json')
    visibility = read(DATA/'visibility.json') if pack in (*SPORTS, 'geography') else None
    country_ids = read(DATA/'geography/countries.json') if pack=='geography' else {}
    if pack == 'books':
        patch = read(DATA/'books/book-review.json')
        for author,items in credits.items():
            credits[author] = [dict(r,name=patch['rename'].get(r['id'],r['name']))
                               for r in items if r['id'] not in patch['hold']]
        works = book_entities(credits, reviewed, patch)
        if export_entities:
            (DATA/'books/entities.json').write_text(json.dumps(works,ensure_ascii=False,indent=2)+'\n')
        else:
            assert works == read(DATA/'books/entities.json'), 'Rebuild books to refresh entity tags'
    else:
        works = {}
    extras = {qid: item for qid, item in reviewed['supplements'].items()
              if qid.startswith(pack+'-')}
    aliases = defaultdict(list)
    for item in reviewed['aliases']:
        aliases[item['name']].append(item)
    for q in base_questions(pack, reviewed['corrections'], credits, works):
        qid = q['id']
        extra = extras.pop(qid, None)
        if extra:
            if extra['prompt'] != q['question']:
                raise ValueError(f'Recheck evidence for {qid}')
            for entry in extra['answers']:
                facts = entry['facts']
                ident = (facts['record_id'] if '-group-' in qid else
                         facts.get('team_id') or facts.get('person') or key(entry['name']))
                # Preserve published local IDs when a reviewed fact gains a Wikidata ID.
                match = next((a for a in q['answers'] if norm(a['name'])==norm(entry['name'])), None)
                if match:
                    assert ident.startswith('extra-')
                    if pack == 'books':
                        assert match['id'] == patch['visibility'][entry['name']][0]
                    else:
                        assert pack == 'soccer'
                    match['sources'].append(entry['source'])
                    match['id'] = ident
                else:
                    q['answers'].append(dict(entry, id=ident, sources=[entry['source']]))
        if credits and '-group-' in qid:
            extend_credits(q['answers'], credits, 'actors' if pack=='movies' else 'author')
            if len(q['answers']) < 3:
                continue
        if pack == 'books':
            for a in q['answers']:
                if a['id'].startswith('extra-'):
                    entity,count = patch['visibility'][a['name']]
                    a.update(visibility=count,visibility_qid=entity)
                    if works[entity]['source'] not in a['sources']:
                        a['sources'].append(works[entity]['source'])
                for alias in patch['aliases'].get(a['id'],[]):
                    if alias not in a['aliases']:
                        a['aliases'].append(alias)
            q['scope'] = 'Literary works in the Daily Game Toolkit collection, including plays, poems and short stories.'
            if 'animal name' in q['question']:
                q['scope'] += ' Includes fictional creatures.'
            q['question'] = q['question'].replace(' in this collection','').replace('a adventure','an adventure')
        if pack == 'movies':
            movie_aliases(q['answers'])
        for a in q['answers']:
            for rule in aliases[a['name']]:
                if rule['scope'] in (qid, qid.rsplit('-', 1)[0]):
                    a['aliases'].append(rule['alias'])
                    a.setdefault('alias_sources', []).append(rule['source'])
            if '-team-' in qid:
                team_names(a, teams)
            if visibility is not None:
                # Keep answer IDs stable even when several spellings refer to one entity.
                if pack=='geography':
                    entity = country_ids[a['id']]['qid']
                elif '-countries-' in qid:
                    entity = visibility['countries'][a['name']]
                elif '-team-' in qid or ('-group-' in qid and 'visibility' not in a):
                    entity = visibility['local_ids'].get(a['id'],a['id'])
                else:
                    continue
                a['visibility'] = visibility['sitelinks'][entity]
                a['visibility_qid'] = entity
        if pack in SPORTS or pack == 'history':
            q.setdefault('kind',qid[len(pack)+1:].split('-')[0])
        if pack == 'american-football':
            q['question'] = q['question'].replace('a american football','an American football').replace('american football','American football')
        yield q
    if extras:
        raise ValueError(f'Orphan supplements: {list(extras)}')


TITLE_WORDS = {
    'an animal name': set('bear bears bird birds cat cats cow cows crow crows deer dog dogs duck ducks eagle eagles elephant elephants fish fox foxes frog frogs goose hare hawk horse horses lamb lambs lion lions mice monkey monkeys mouse owl owls pig pigs rabbit rabbits rat rats raven ravens shark sharks snake snakes spider spiders tiger tigers whale whales wolf wolves'.split()),
    'a color word': set('black white red blue green yellow orange purple pink brown grey gray violet scarlet crimson gold silver'.split()),
    'a season': {'spring','summer','autumn','winter'},
    'a day of the week': set('monday tuesday wednesday thursday friday saturday sunday'.split()),
}

MOVIE_ALIASES = {
    'Q102438': ["Harry Potter and the Sorcerer's Stone"],
    'Q288173': ['Mission Impossible 3', 'Mission: Impossible 3'],
    'Q170564': ['Terminator 2'],
    'Q163872': ['TDK'],
    'Q127367': ['The Fellowship of the Ring', 'Fellowship of the Ring'],
    'Q164963': ['The Two Towers'],
    'Q131074': ['The Return of the King'],
    'Q104905': ['WALL E', 'WALLE'],
}

BOOK_WORDS = {k:set(v) for k,v in TITLE_WORDS.items()}
BOOK_WORDS['a color word'].update('amber golden bluest'.split())
BOOK_WORDS['a day of the week'].update(w+'s' for w in TITLE_WORDS['a day of the week'])
BOOK_WORDS['an animal name'].update(('mockingbird caterpillar hound falcon ass pony stallion giraffe crocodile goldfish bunnies scorpion dragon butterfly tortoise cricket sheep flies beaver squirrel goldfinch nightingale mockingjay swans duckling pelican seagull swan magpie cuckoo phoenix pigeon dove geese trout hen kestrel sparrow donkey piglet ape ant otter snail bee bees kitten kittens puppy seal seals parrot penguin penguins dove hawks owls pigeon wasp camel rhinoceros spiders mole eagle elephant').split())


def book_entities(credits, reviewed, patch):
    rows = corrected(read(DATA/'books/records.json')['records'],reviewed['corrections'])
    works = {}
    def register(r, visibility):
        ident = r['id']
        entry = works.setdefault(ident,dict(id=ident,name=r['name'],source=r['source'],
            aliases=[],tags={},extra=dict(sitelinks=visibility)))
        for label in [*r.get('aliases',[]),*patch['aliases'].get(ident,[])]:
            if label not in entry['aliases'] and label != entry['name']:
                entry['aliases'].append(label)
        return entry
    for r in rows:
        e = register(r,r['extra']['sitelinks'])
        e['tags'] = dict(author=r['people'],year=r['year'],category=r['category'])
        if 'correction' in r:
            e['correction'] = r['correction']
        for field in ('genres','characters','settings','languages','series_names','awards','volume'):
            if r['extra'].get(field):
                e['tags'][field] = r['extra'][field]
    for author,items in credits.items():
        for r in items:
            e = register(r,r['visibility'])
            people = e['tags'].setdefault('author',[])
            if author not in people:
                people.append(author)
            if r.get('year'):
                e['tags'].setdefault('year',r['year'])
    for qid,(title,count) in patch['titles'].items():
        e = register(dict(id=qid,name=title,source='https://www.wikidata.org/wiki/'+qid),count)
        for field,values in patch['tags'].get(qid,{}).items():
            e['tags'].setdefault(field,values)
    for key,item in reviewed['supplements'].items():
        if key.startswith('books-group-'):
            for a in item['answers']:
                qid,count = patch['visibility'][a['name']]
                e = register(dict(a,id=qid),count)
                e['review_source'] = a['source']
                for field,value in a['facts'].items():
                    if field != 'record_id':
                        values = e['tags'].setdefault(field,[])
                        if value not in values:
                            values.append(value)
    subjects = read(DATA/'books/subjects.json')
    for e in works.values():
        tags = e['tags']
        evidence = defaultdict(list)
        for qid in subjects['works'].get(e['id'],[]):
            subject = subjects['labels'][qid]
            if subject not in tags.setdefault('subjects',[]):
                tags['subjects'].append(subject)
            tag = subjects['subject_tags'].get(qid)
            if tag:
                evidence[tag].append({'property':'P921','id':qid})
        for genre in tags.get('genres',[]):
            tag = subjects['genre_tags'].get(genre)
            if tag:
                evidence[tag].append({'property':'P136','genre':genre})
        if evidence:
            tags['content'] = sorted(evidence)
            e['content_evidence'] = dict(evidence)
        for title in [e['name'],*patch['regional_titles'].get(e['id'],[])]:
            words = set(re.findall(r"[^\W\d_]+",title.casefold()))
            for theme,lexicon in BOOK_WORDS.items():
                hits = sorted(words & lexicon)
                if hits:
                    e['tags'].setdefault('title_words',{}).setdefault(theme,dict(title=title,words=hits))
    return works


def movie_aliases(answers):
    # Never choose a winner between competing titles or lose sequel numbers.
    taken = {norm(v) for a in answers for v in [a['name'], *a['aliases']]}
    owners = defaultdict(set)
    for a in answers:
        title = a['name']
        variants = list(MOVIE_ALIASES.get(a['id'], []))
        plain = re.sub(r"[:.,!?‘’'“”]", "", title)
        for sep in (' ', ''):
            v = ' '.join(re.sub('[–—-]', sep, plain).split())
            if len(v) >= 4:
                variants.append(v)
        if title.startswith('The ') and len(title[4:]) >= 4:
            variants.append(title[4:])
        for v in variants:
            if norm(v) not in taken:
                owners[norm(v)].add((a['id'],v))
    by_id = {a['id']:a for a in answers}
    for options in owners.values():
        if len(options)==1:
            rid, alias = next(iter(options))
            by_id[rid]['aliases'].append(alias)

def movie_groups(add, r):
    extra, year = r['extra'], r['year']
    decade = year//10*10
    add(f'Name a movie in this collection from the {decade}s.',r,year=year,decade=decade)
    for genre in extra['genres']:
        if genre not in ('action film','science fiction film','horror film','comedy film',
                         'fantasy film','animated film','adventure film','crime film','thriller film'):
            continue
        label = genre.replace('comedy film','comedy').replace('thriller film','thriller')
        article = 'an' if label[0] in 'aeiou' else 'a'
        add(f'Name {article} {label} in this collection.',r,genre=genre)
        add(f'Name {article} {label} from the {decade}s in this collection.',r,genre=genre,year=year)
        if extra['runtime_minutes']<100:
            add(f'Name {article} {label} under 100 minutes in this collection.',r,genre=genre,minutes=extra['runtime_minutes'])
    tokens = set(re.findall('[a-z]+|[0-9]+',r['name'].lower()))
    for theme,words in TITLE_WORDS.items():
        if tokens & words:
            add(f'Name a movie in this collection with {theme} in its English title.',r,title_words=sorted(tokens & words))
    numbers = sorted(t for t in tokens if t.isdigit() or t in 'one two three four five six seven eight nine ten eleven twelve thirteen'.split())
    if numbers:
        add('Name a movie in this collection with a number in its English title.',r,title_words=numbers)

def base_questions(pack, corrections, credits, works):
    if pack == 'geography':
        countries = read(DATA/'geography/countries.json')
        owners = defaultdict(set)
        for code,country in countries.items():
            for item in country['names']:
                owners[norm(item['value'])].add(code)
            owners[norm(country['en'])].add(code)
        for q in read(ROOT/'questions/geography/answers.json')['questions']:
            answers = []
            for a in q['answers']:
                e = a['evidence']
                code = a['iso3']
                aliases = {norm(item['value']):item['value'] for item in countries[code]['names']
                           if not item['review'] and len(owners[norm(item['value'])])==1}
                aliases.pop(norm(a['name']),None)
                aliases.pop('',None)
                answers.append(dict(id=a['iso3'],name=a['name'],source=e['sources'][0],
                                    sources=e['sources'],facts=dict(e['facts'],record_id=code),basis=e['basis'],aliases=sorted(aliases.values()),alias_sources=['https://www.wikidata.org/wiki/'+countries[code]['qid'],
                                                  'https://cldr.unicode.org/', 'datasets/geography/sources.json']))
            yield dict(id=q['id'],topic=pack,question=q['question'],answers=answers,rule=q['rule'],scope=q['scope'],kind=q['topic'])
        return
    dataset = pack.removesuffix('-classic')
    rows = corrected(read(DATA/dataset/'records.json')['records'], corrections)
    if dataset == 'movies':
        merged = {r['id']:r for r in rows}
        for r in read(DATA/'movies/expanded.json'):
            if r['id'] in merged:
                prev = merged[r['id']]['extra']
                for field in ('actors','genres','studios'):
                    r['extra'][field] = sorted(set(prev[field]+r['extra'][field]))
            merged[r['id']] = r
        rows = list(merged.values())
    groups = defaultdict(dict)
    def question(kind, token, text, answers):
        return dict(id=dataset+'-'+kind+'-'+key(str(token)),topic=pack,question=text,answers=answers)
    def add(text, row, **facts):
        a = answer(row,row['name'],row['id'],**facts)
        if 'sitelinks' in row['extra']:
            a['visibility'] = row['extra']['sitelinks']
        a['aliases'] = list(row.get('aliases',[]))
        groups[text][row['id']] = a
    for r in rows:
        name, year, rid = r['name'], r['year'], r['id']
        if pack in SPORTS:
            for role, prompt in [('winner','won'),('runner_up','finished second in')]:
                yield question(role,rid,f"Which team {prompt} the {year} {name}?",
                               [answer(r,r[role],r[role+'_id'],year=year,competition=name,role=role,team=r[role])])
            continue
        if pack == 'history':
            r['sources'] = [f"https://www.wikidata.org/w/index.php?title={rid}&oldid={r['revision']}"]
            category = r['category']
            if category == 'battle':
                short = name.removeprefix('Battle of ')
                r['aliases'] = [short] if short != name else []
                for cutoff, phrase in [(1815, 'before Waterloo (1815)'), (1850, 'before 1850')]:
                    if year < cutoff:
                        add(f'Name a battle in this collection fought {phrase}.',r,start=r['start'],category=category)
                if year > 1815:
                    add('Name a battle in this collection fought after 1815.',r,start=r['start'],category=category)
            if category == 'publication':
                title = name.removeprefix('first publication of ')
                r['aliases'] = [title, title.removeprefix('The '), title.split(' (')[0]]
                century = (year-1)//100+1
                add(f'Name a work in this collection first published in the {century}th century.',
                    r,start=r['start'],category=category,title=title)
            if category == 'revolution' and 1701 <= year <= 1800:
                add('Name a revolution or war of independence in this collection that began in the 18th century.',
                    r,start=r['start'],category=category)
            add(f"Name an event in the history pack that began or took place in the {year//10*10}s.",r,start=r['start'])
            for prop,role in [('P607','a participant in'),('P710','a participant in'),('P50','an author of'),('P1891','a signatory to')]:
                people = []
                for p in r['relations']:
                    if p['property'] != prop:
                        continue
                    subject = p['id'] if prop=='P607' else rid
                    src = 'https://www.wikidata.org/wiki/'+subject+'#'+prop
                    people.append(answer(dict(r,sources=[src,*r['sources']]),p['name'],p['id'],event=name,person=p['id'],property=prop))
                if people:
                    title = name.removeprefix('first publication of ').removeprefix('adoption of ')
                    yield question(prop,rid,f'Who is listed in the history pack as {role} {title}?',people)
            continue
        movie = dataset == 'movies'
        noun,role,verb = ('film','director','directed') if movie else ('book','author','written')
        extra = r['extra']
        if pack.endswith('-classic'):
            yield question(role,rid,f'Name a credited {role} of the {noun} “{name}” ({year}).',
                           [answer(r,p,title=name,year=year,**{role:p}) for p in r['people']])
            continue
        if movie:
            movie_groups(add,r)
        if pack == 'books':
            for genre in works[rid]['tags'].get('genres',[]):
                if genre in ('science fiction','fantasy','detective fiction','horror fiction',
                             'historical fiction','crime fiction','dystopian fiction','adventure fiction'):
                    add(f'Name a book in this collection tagged as {genre}.',r,genre=genre)
                    if 1901 <= year <= 2000:
                        add(f'Name a {genre} book in this collection first published in the 20th century.',r,genre=genre,year=year)
        for person in r['people']:
            add(f'Name a {noun} in this collection {verb} by {person}.',r,**{role:person})
            if movie and extra['runtime_minutes']>=120:
                add(f'Name a film directed by {person} with a listed runtime of at least 120 minutes in this collection.',
                    r,director=person,minutes=extra['runtime_minutes'])
        fields = {'actors':'featuring','studios':'with production company'} if movie else {'characters':'featuring the character','settings':'set in'}
        for field, phrase in fields.items():
            for value in (extra if movie else works[rid]['tags']).get(field,[]):
                facts = {field:value}
                if field=='actors' and value in extra.get('voices',[]):
                    facts['credit'] = 'voice'
                add(f'Name a {noun} in this collection {phrase} {value}.',r,**facts)
    if pack in SPORTS:
        sport = pack.replace('-',' ')
        affiliations = read(DATA/pack/'affiliations.json')
        for r in corrected(read(DATA/pack/'players.json'), corrections):
            extra = r['extra']
            name, rid = r['name'], r['id']
            year = extra['birth_year']
            if year:
                add(f'Name a {sport} player in this collection born in {year}.',r,birth_year=year)
            for position in extra['positions']:
                add(f'Name a {sport} player in this collection listed at {position}.',r,position=position)
                if year:
                    decade = year // 10 * 10
                    add(f'Name a {sport} player born in the {decade}s and listed at {position} in this collection.',
                        r,position=position,birth_year=year)
            for country in extra['countries']:
                article = 'the ' if country.startswith(('Kingdom of','United ','Dominican Republic','Socialist Federal')) else ''
                add(f'Name a {sport} player in this collection with listed citizenship in {article}{country}.',r,citizenship=country)
            teams = {t['name']:t for t in extra['teams']}
            periods = defaultdict(list)
            for team in affiliations.pop(rid, []):
                if team.get('start') or team.get('end'):
                    periods[team['id']].append([team.get('start'),team.get('end')])
                if team['name'] in teams:
                    assert teams[team['name']]['id']==team['id']
                elif not any(t['id']==team['id'] for t in teams.values()):
                    teams[team['name']] = team
            choices = []
            for t, team in teams.items():
                i = team['id']
                evidence = dict(r, sources=[team['source'], r['source']]) if 'source' in team else r
                relation = dict(team=t,team_id=i)
                if i in periods:
                    relation['periods'] = periods[i]
                choices.append(answer(evidence,t,i,player=name,**relation))
                add(f'Name a {sport} player in this collection affiliated with {t}.',evidence,**relation)
            for left,right in combinations(sorted(choices,key=lambda a:a['id']),2):
                sources = list(dict.fromkeys(left['sources']+right['sources']))
                add(f"Name a {sport} player in this collection affiliated with both {left['name']} and {right['name']}.",
                    dict(r,sources=sources),teams=[left['facts']['team'],right['facts']['team']],
                    team_ids=[left['id'],right['id']])
            yield question('team',rid,f'Name one team listed for {sport} player {name} in this collection.', choices)
            for field, phrase in [('positions','position'),('countries','country of citizenship')]:
                values = extra[field]
                if values:
                    yield question(field,rid,f'Name a listed {phrase} for {sport} player {name}.',
                                   [answer(r,v,player=name,**{field:v}) for v in values])
        if affiliations:
            raise ValueError(f'Unknown player: {list(affiliations)}')
    if pack == 'books':
        for r in works.values():
            for theme,hit in r['tags'].get('title_words',{}).items():
                text = f'Name a book in this collection with {theme} in its English title.'
                title = hit['title']
                chosen = r if title == r['name'] else dict(r,name=title,aliases=[])
                add(text,chosen,title_words=hit['words'],title=title)
    for text, members in sorted(groups.items()):
        answers = list(members.values())
        if len(answers)<3 and answers[0]['facts'].get('author') not in credits:
            continue
        if pack == 'movies':
            counts = defaultdict(int)
            for a in answers:
                counts[norm(a['name'])] += 1
            for a in answers:
                if counts[norm(a['name'])]>1:
                    a['name'] += f" ({merged[a['id']]['year']})"
        names = {norm(a['name']) for a in answers}
        if len(names)!=len(answers):
            if pack != 'books' or 'title_words' not in answers[0]['facts']:
                continue
            # The player submits a title. Keep the first record for identical spellings.
            unique = {}
            for a in answers:
                unique.setdefault(norm(a['name']),a)
            answers = list(unique.values())
        seen = set(names)
        for a in answers:
            aliases = []
            for alias in a['aliases']:
                if norm(alias) and norm(alias) not in seen:
                    aliases.append(alias)
                    seen.add(norm(alias))
            a['aliases'] = aliases
        q = question('group',text,text,answers)
        if pack in SPORTS:
            facts = answers[0]['facts']
            q['kind'] = next(k for k in ('teams','team','position','citizenship','birth_year') if k in facts)
            if q['kind'] == 'team':
                q['kind'] = 'player-by-team'
            if 'position' in facts and 'birth_year' in facts:
                q['kind'] = 'position-decade'
            if q['kind'] in ('teams','position','position-decade','citizenship') and len(answers)<5:
                continue
        if pack == 'history':
            q['kind'] = answers[0]['facts'].get('category','decade')
        if pack == 'movies':
            q['question'] = text.removesuffix('..')+'.' if text.endswith('..') else text
            facts = answers[0]['facts']
            q['kind'] = next(k for k in ('actors','director','studios','genre','title_words','decade') if k in facts)
        yield q

if __name__ == '__main__':
    (ROOT/'bank').mkdir(exist_ok=True)
    for pack in sys.argv[1:] or PACKS:
        assert pack in PACKS
        questions = list(generate(pack,export_entities=True))
        build(questions)
        (ROOT/'bank'/(pack+'.json')).write_text(json.dumps(questions,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
        print(pack,len(questions),sum(len(q['answers']) for q in questions))
