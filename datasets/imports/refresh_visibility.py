"""Refresh the reviewed QID set only. Run from the export root, then rebuild all packs."""
import json
from pathlib import Path
import subprocess
import time
from datetime import datetime, timezone

def refresh():
    path = Path(__file__).resolve().parents[1] / 'visibility.json'
    snapshot = json.loads(path.read_text(encoding='utf8'))
    ids = sorted(snapshot['sitelinks'])
    counts = {}
    for start in range(0, len(ids), 105):
        block = ids[start:start+105]
        values = ' '.join('wd:'+qid for qid in block)
        query = 'SELECT ?id ?n WHERE { VALUES ?id { '+values+' } ?id wikibase:sitelinks ?n }'
        raw = subprocess.check_output(['curl', '-fsSL', '--retry', '1', '-m', '40',
            '-A', 'DailyGameToolkit/1.0 (https://dailylist.games)', '-G',
            'https://query.wikidata.org/sparql', '--data-urlencode', 'format=json',
            '--data-urlencode', 'query='+query])
        for row in json.loads(raw)['results']['bindings']:
            counts[row['id']['value'].split('/')[-1]] = int(row['n']['value'])
        if set(block)-counts.keys():
            raise ValueError(f"Review missing entities: {set(block)-counts.keys()}")
        time.sleep(.5)
    if set(ids) != set(counts) or min(counts.values()) < 0:
        raise ValueError('Unexpected result set')
    snapshot.update(sitelinks=counts, retrieved_utc=datetime.now(timezone.utc).date().isoformat())
    path.write_text(json.dumps(snapshot,ensure_ascii=False,indent=2,sort_keys=True)+'\n',encoding='utf8')

if __name__ == '__main__':
    refresh()
