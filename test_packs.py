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
