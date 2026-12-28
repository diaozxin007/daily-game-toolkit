"""Refresh country inputs from GeoNames and Wikidata. Review new snapshots before promoting them."""
import json, subprocess, time
from pathlib import Path
import xml.etree.ElementTree as ET
source=Path('source')
countries=ET.parse(source/'supplementalData.xml').find('.//group[@type="UN"]').get('contains').split()
assert len(countries)==193
def get(url,*args):
 return subprocess.check_output(['curl','-fsSL','--compressed','--max-time','90','-A','DailyListQuestionBank/1.0 (https://dailylist.games/)',url,*args])
def wd(q):
 data=get('https://query.wikidata.org/sparql','-G','--data-urlencode','query='+q,'--data-urlencode','format=json')
 return [{k:v['value'].replace('http://www.wikidata.org/entity/','') for k,v in row.items()} for row in json.loads(data)['results']['bindings']]
if __name__=='__main__':
 f=source/'countryInfo.txt'
 if not f.exists():f.write_text(get('https://download.geonames.org/export/dump/countryInfo.txt').decode().replace('\r\n','\n'))
 ids=' '.join('"'+x+'"' for x in countries)
 for name,q in [
 ('points','SELECT ?iso ?c ?coord WHERE { VALUES ?iso { '+ids+' } ?c wdt:P297 ?iso ; wdt:P625 ?coord . }'),
 ('locked','SELECT ?iso ?c WHERE { ?c wdt:P31 wd:Q123480 ; wdt:P297 ?iso }'),
 ('native','SELECT ?iso ?c ?prop ?v (lang(?v) AS ?lang) WHERE { hint:Query hint:optimizer "None" . VALUES ?iso { '+ids+' } ?c wdt:P297 ?iso . VALUES ?prop { wdt:P1448 wdt:P1705 } ?c ?prop ?v . }')]:
  f=source/(name+'.json')
  if f.exists(): continue
  try:
   data=wd(q); print(name,len(data),data[:1],flush=True)
   if data:f.write_text(json.dumps(data,ensure_ascii=False,sort_keys=True))
  except Exception as e:raise RuntimeError('Could not refresh '+name) from e
  time.sleep(1)
