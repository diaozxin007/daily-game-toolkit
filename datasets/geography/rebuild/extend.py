from geo import *
import pathlib,shutil
db=sqlite3.connect(':memory:')
db.executescript("""
CREATE TABLE countries(iso3 TEXT PRIMARY KEY,iso2 TEXT UNIQUE,m49 TEXT UNIQUE,en TEXT,zh TEXT,region TEXT,subregion TEXT,intermediate_region TEXT,landlocked INTEGER,capital_review INTEGER);
CREATE TABLE names(iso3 TEXT REFERENCES countries,lang TEXT,kind TEXT,original TEXT,search_key TEXT,review INTEGER);
CREATE TABLE capitals(iso3 TEXT REFERENCES countries,city TEXT,role TEXT,review INTEGER);
CREATE TABLE borders(a TEXT REFERENCES countries,b TEXT REFERENCES countries,via TEXT,PRIMARY KEY(a,b),CHECK(a<b));
CREATE TABLE observations(iso3 TEXT REFERENCES countries,metric TEXT,year INTEGER,value NUMERIC,review INTEGER,PRIMARY KEY(iso3,metric,year));
CREATE VIEW neighbors AS SELECT a AS iso3,b AS neighbor,via FROM borders UNION ALL SELECT b,a,via FROM borders;
CREATE VIEW comparisons AS SELECT iso3, en,zh,region,subregion,
(SELECT value FROM observations o WHERE o.iso3=c.iso3 AND metric='population' AND year=2025 AND review=0) population_2025,
(SELECT value FROM observations o WHERE o.iso3=c.iso3 AND metric='surface_km2' AND year=2023 AND review=0) surface_km2_2023,
(SELECT value FROM observations o WHERE o.iso3=c.iso3 AND metric='land_km2' AND year=2023 AND review=0) land_km2_2023,
(SELECT count(*) FROM neighbors n WHERE n.iso3=c.iso3) neighbors_count FROM countries c;
CREATE VIEW name_candidates AS SELECT DISTINCT search_key,iso3 FROM names WHERE review=0;
CREATE VIEW single_capitals AS SELECT iso3,city FROM capitals WHERE review=0 AND role='capital';
CREATE INDEX lookup ON names(search_key);
""")
def insert(table,values):
 db.executemany('INSERT INTO '+table+' VALUES ('+','.join(['?']*len(values[0]))+')',values)
insert('countries',[tuple(v[f] for f in 'iso3 iso2 m49 en zh region subregion intermediate_region landlocked review_capital'.split()) for v in records.values()])
insert('capitals',cities)
insert('borders',links)
insert('observations',[(k,m,y,val,int((k,m,y)==('YEM','land_km2',2023)))for k,m,y,val in metrics])
insert('names',[(k,l,t,v,n,int(flag(n))) for k,l,t,v,n in names])
for k,v in records.items():
 v['border_notes']={b if a==k else a:note for a,b,note in links if note and k in (a,b)}
 v['review_metrics']=[]
 if k=='YEM':v['land_km2_2023']=None;v['review_metrics']=['land_km2:2023']
assert db.execute('PRAGMA foreign_key_check').fetchall()==[]
assert db.execute('select count(*) from comparisons').fetchone()==(193,)
assert db.execute('select count(*) from neighbors').fetchone()==(len(links)*2,)
assert not db.execute('select search_key from name_candidates group by search_key having count(*)>1').fetchall()
for n,k in [('congo',None),('usa','USA'),('刚果金','COD'),('tanzania','TZA'),('英国','GBR')]:
 assert db.execute('select iso3 from name_candidates where search_key=?',(n,)).fetchall()==([(k,)] if k else [])
assert all(len({n['lang'] for n in v['names'] if n['kind']=='common'})==25 for v in records.values())
print('review',db.execute('select count(*) from names where review').fetchone(),db.execute('select count(*) from single_capitals').fetchone())
db.commit()
with sqlite3.connect('geo/world.sqlite') as d:db.backup(d)
save('countries',records)
save('sources',dict(date='2026-12-28',worldbank=source,
 geonames_countries='https://download.geonames.org/export/dump/countryInfo.txt',
 wikidata='https://query.wikidata.org/',cldr_labels=locales['cldr'],icu=locales['icu'],
 landlocked_additions=sorted(landlocked_additions),
 hans_island='https://www.canada.ca/en/global-affairs/news/2022/06/boundary-dispute.html',
 cyprus='https://treaties.fcdo.gov.uk/data/Library2/pdf/1961-TS0004.pdf'))
assert not any('<' in v for k,l,t,v,n in names)
open('geo/index.html','w').write(open('page.html').read().replace('PAYLOAD',json.dumps(records,ensure_ascii=False)))
