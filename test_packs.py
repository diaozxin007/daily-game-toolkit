import unittest
from build import ROOT, read
from quiz import lookup

def pack(name):
    return read(ROOT/'bank'/(name+'.json'))

class PackTests(unittest.TestCase):
    def test_brazil(self):
        q = next(q for q in pack('geography') if any(a['id']=='BRA' for a in q['answers']))
        for text in ('Brasil','巴西','Ｂｒａｚｉｌ'):
            self.assertEqual(lookup(q,text)[1]['id'],'BRA')

    def test_multiple_authors(self):
        q = next(q for q in pack('history') if 'P50' in q['id'] and 'Communist Manifesto' in q['question'])
        self.assertEqual({a['name'] for a in q['answers']},{'Karl Marx','Friedrich Engels'})

    def test_two_sources(self):
        q = next(q for q in pack('basketball') if 'won the 2016 NBA Finals' in q['question'])
        self.assertEqual(q['answers'][0]['name'],'Cleveland Cavaliers')
        self.assertGreaterEqual(len(q['answers'][0]['sources']),2)

    def test_long_films(self):
        questions = [q for q in pack('movies') if 'at least 120 minutes' in q['question']]
        self.assertTrue(questions)
        self.assertTrue(all(a['facts']['minutes']>=120 for q in questions for a in q['answers']))

    def test_book_alias(self):
        q,a = next((q,a) for q in pack('books') for a in q['answers'] if a['aliases'])
        self.assertEqual(lookup(q,a['aliases'][0])[1]['id'],a['id'])

    def test_historical_teams_in_both_directions(self):
        questions = pack('soccer')
        def find(fragment):
            return next(q for q in questions if fragment in q['question'])
        player = find('team listed for soccer player Edin Džeko ')
        self.assertEqual(lookup(player,'Manchester City')[1]['id'],'Q50602')
        rome = [a for a in player['answers'] if a['id']=='Q2739']
        self.assertEqual(len(rome),1)
        self.assertEqual(rome[0]['facts']['periods'],[[2015,2016],[2016,2021]])
        club = find('affiliated with Manchester City F.C.')
        for name in ['Edin Džeko','Gabriel Jesus']:
            self.assertEqual(lookup(club,name)[0],'matched')
        self.assertEqual(lookup(find('team listed for soccer player Jordan Henderson '),'Liverpool')[0],'matched')

    def test_franchise_alias_is_scoped_to_player(self):
        questions = pack('baseball')
        def team(name):
            return next(q for q in questions if 'team listed for baseball player '+name+' ' in q['question'])
        self.assertEqual(lookup(team('King Kelly'),'Chicago White Stockings')[1]['id'],'Q246782')
        self.assertEqual(lookup(team('King Kelly'),'Chicago White Sox')[0],'unknown')
        self.assertEqual(lookup(team('Chuck Connors'),'Chicago White Stockings')[0],'unknown')

    def test_credit_expansion(self):
        for topic, fragment, name in [
            ('movies','featuring Jake McLaughlin.', 'In the Valley of Elah'),
            ('books','written by Yasunari Kawabata.', 'The Sound of the Mountain'),
            ('books','written by Michel Verne.', 'The Survivors of the Jonathan'),
        ]:
            q = next(q for q in pack(topic) if fragment in q['question'])
            status, answer = lookup(q,name)
            self.assertEqual(status,'matched')
            self.assertIn(answer['id'],answer['source'])
            self.assertIsInstance(answer['visibility'],int)

class PlayableClues(unittest.TestCase):
    def test_team_intersection(self):
        q = next(q for q in pack('soccer') if 'both AC Milan and AFC Ajax' in q['question'])
        self.assertEqual(lookup(q,'Zlatan Ibrahimovic')[0],'matched')
        self.assertEqual(lookup(q,'Lionel Messi')[0],'unknown')
        self.assertTrue(all(len(set(a['facts']['team_ids']))==2 for a in q['answers']))

    def test_period_aliases(self):
        rows = pack('history')
        work = next(q for q in rows if 'first published in the 19th century' in q['question'])
        self.assertEqual(lookup(work,'Les Miserables')[0],'matched')
        battle = next(q for q in rows if 'after 1815' in q['question'])
        self.assertEqual(lookup(battle,'Gettysburg')[0],'matched')
        self.assertEqual(lookup(battle,'Waterloo')[0],'unknown')

    def test_thresholds(self):
        countries = read(ROOT/'datasets/geography/countries.json')
        for q in pack('geography'):
            if q['kind'] not in ('land-area','large-population'):
                continue
            field = 'land_km2_2023' if q['kind']=='land-area' else 'population_2025'
            rule = q['rule']
            expected = {code for code,c in countries.items() if c[field] is not None
                        and c[field]>rule[field+'_above'] and rule.get('region',c['region'])==c['region']}
            self.assertEqual(expected,{a['id'] for a in q['answers']})

class BookEntityTests(unittest.TestCase):
    def test_title_review(self):
        import csv
        questions = {q['id']:q for q in pack('books')}
        with (ROOT/'datasets/books/title-audit.csv').open() as f:
            audit = list(csv.DictReader(f))
        self.assertEqual(len(audit),193)
        for row in audit:
            q = questions[row['question_id']]
            status,hit = lookup(q,row['input'])
            if row['decision']=='accepted':
                self.assertEqual(status,'matched',row)
                self.assertEqual(hit['id'],row['work_id'])
            else:
                self.assertIn(row['decision'],('excluded','pending'))
                self.assertNotEqual(status,'matched',row)

    def test_tag_scope(self):
        works = read(ROOT/'datasets/books/entities.json')
        tags = works['Q104881034']['tags']
        self.assertEqual(tags['subjects'],['crime'])
        self.assertEqual(tags['title_words']['a day of the week']['words'],['thursday'])
        self.assertNotIn('title_words',next(w for w in works.values() if w['name']=='Madeleine Férat')['tags'])
        self.assertFalse({'Q108848797','Q125363185'} & works.keys())
        self.assertIn('Occasional',works['Q124080746']['name'])

    def test_content_tags(self):
        works = read(ROOT/'datasets/books/entities.json')
        snapshot = read(ROOT/'datasets/books/subjects.json')
        self.assertTrue(snapshot['works'].keys() <= works.keys())
        for e in works.values():
            tags = e['tags']
            self.assertFalse({'publisher','publishers','P123'} & tags.keys())
            evidence = e.get('content_evidence',{})
            self.assertEqual(sorted(evidence),tags.get('content',[]))
            for tag,refs in evidence.items():
                self.assertTrue(refs)
                for ref in refs:
                    if ref['property']=='P921':
                        self.assertIn(ref['id'],snapshot['works'][e['id']])
                        self.assertEqual(tag,snapshot['subject_tags'][ref['id']])
                    else:
                        self.assertEqual(ref['property'],'P136')
                        self.assertIn(ref['genre'],tags['genres'])
                        self.assertEqual(tag,snapshot['genre_tags'][ref['genre']])
        novel = next(e for e in works.values() if e['name']=='The Time Machine')
        self.assertIn('time travel',novel['tags']['content'])
        self.assertNotIn('romance',novel['tags']['content'])
        self.assertEqual(works['Q104881034']['tags']['content'],['crime'])
