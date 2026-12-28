import json
import sys
import unittest
from datetime import date
from pathlib import Path

scripts = Path(__file__).parent/'skills/daily-game-builder/scripts'
sys.path.insert(0, str(scripts))
from quiz import build, daily, lookup


class TestQuiz(unittest.TestCase):
    def setUp(self):
        self.data = json.loads((scripts/'example.json').read_text())
        self.bank = build(self.data)
        self.geo = self.bank['geography-01']

    def test_every_answer(self):
        for q in self.bank.values():
            for a in q['answers']:
                for form in [a['name'], *a['aliases']]:
                    self.assertEqual(lookup(q, form), ('matched', a))

    def test_input(self):
        self.assertEqual(lookup(self.geo, '  ＢＲＡＳＩＬ ')[1]['name'], 'Brazil')
        self.assertEqual(lookup(self.geo, 'Perù')[1]['name'], 'Peru')
        self.assertEqual(lookup(self.geo, 'Brazli')[0], 'unknown')
        self.assertEqual(lookup(self.geo, 'Brazli', True)[0], 'suggestion')
        self.assertEqual(lookup(self.geo, 'Chile')[0], 'unknown')

    def test_conflict(self):
        self.geo['answers'][1]['aliases'].append('Brasil')
        self.assertEqual(lookup(self.geo, 'Brasil')[0], 'ambiguous')

    def test_rotation(self):
        a, b = date(2026,12,31), date(2027,1,1)
        self.assertEqual(daily(self.bank,a),daily(build(self.data[::-1]),a))
        self.assertNotEqual(daily(self.bank,a),daily(self.bank,b))

    def test_scores(self):
        self.assertIsNone(self.geo['answers'][0]['rarity'])
        for a,v in zip(self.data[0]['answers'],[100,40,40]):
            a['visibility']=v
        self.assertEqual([a['rarity'] for a in build(self.data)['geography-01']['answers']],[0,75,75])
        del self.data[0]['answers'][0]['visibility']
        self.assertTrue(all(a['rarity'] is None for a in build(self.data)['geography-01']['answers']))

    def test_invalid(self):
        with self.assertRaises(ValueError):
            build(self.data*2)
        self.data[0]['answers'][0]['source']=''
        with self.assertRaises(ValueError):
            build(self.data)
