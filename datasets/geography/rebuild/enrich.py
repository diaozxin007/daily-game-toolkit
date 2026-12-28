from extend import *
from scan import lang,curr
import tarfile,math
P=pathlib.Path
label=json.load(open('source/labels.json'))
pal=json.load(open('source/palette.json'))
cities2=json.load(open('source/cities.json'))
islands=set('ATG BHR BHS BRB BRN COM CPV CUB CYP DMA DOM FJI FSM GBR GRD HTI IDN IRL ISL JAM JPN KIR KNA LCA LKA MDG MDV MHL MLT MUS NRU NZL PHL PLW PNG SGP SLB STP SYC TLS TON TTO TUV VCT VUT WSM'.split())
zones=collections.defaultdict(list)
for line in open('source/zone.tab'):
 if line.strip() and not line.startswith('#'):
  parts=line.split();zones[parts[0]].append(parts[2])
db.executescript("""
CREATE TABLE geography(iso3 TEXT PRIMARY KEY REFERENCES countries,lat REAL,lon REAL,island INTEGER,flag_file TEXT,flag_review INTEGER);
CREATE TABLE city_points(iso3 TEXT REFERENCES countries,city TEXT,lat REAL,lon REAL,geoname_id INTEGER,source_name TEXT,PRIMARY KEY(iso3,city));
CREATE TABLE languages(iso3 TEXT REFERENCES countries,code TEXT,en TEXT,zh TEXT,status TEXT,cldr_status TEXT,PRIMARY KEY(iso3,code));
CREATE TABLE currencies(iso3 TEXT REFERENCES countries,code TEXT,en TEXT,zh TEXT,PRIMARY KEY(iso3,code));
CREATE TABLE zones(iso3 TEXT REFERENCES countries,zone TEXT,PRIMARY KEY(iso3,zone));
CREATE TABLE flag_colors(iso3 TEXT REFERENCES countries,hue TEXT,pct REAL,PRIMARY KEY(iso3,hue));
CREATE INDEX by_language ON languages(code,status);
CREATE INDEX by_currency ON currencies(code);
CREATE INDEX by_color ON flag_colors(hue);
CREATE VIEW official_languages AS SELECT * FROM languages WHERE status='official';
CREATE VIEW country_facts AS SELECT c.*,g.lat,g.lon,g.island,g.flag_file,g.flag_review FROM comparisons c JOIN geography g USING(iso3);
""")
def coord(pair):
 lat,lon=pair
 assert -90<=lat<=90 and -180<=lon<=180 and (lat or lon)
 return dict(lat=lat,lon=lon)
P('geo/flags').mkdir(exist_ok=True)
t=tarfile.open('source/flag-icons-7.5.0.tgz')
P('geo/flags/LICENSE').write_bytes(t.extractfile('package/LICENSE').read())
for k,v in records.items():
 a=v['iso2'];lat,lon=R[k]['latlng']
 v['reference_point']=coord([lat,lon])
 v['island_country']=k in islands
 v['timezones']=zones[a]
 assert zones[a],k
 v['flag']=dict(file='flags/'+a.lower()+'.svg',emoji=R[k]['flag'],review=k in ('AFG','SYR'),**pal[k])
 (P('geo')/v['flag']['file']).write_bytes(t.extractfile('package/flags/4x3/'+a.lower()+'.svg').read())
 db.execute('INSERT INTO geography VALUES(?,?,?,?,?,?)',(k,lat,lon,int(k in islands),v['flag']['file'],int(v['flag']['review'])))
 insert('zones',[(k,z) for z in zones[a]])
 insert('flag_colors',[(k,h,pct) for h,pct in pal[k]['hues']])
 for item in v['capital_records']:
  city=item['city'];y,x,gid,gn,feature=cities2[k+'|'+city]
  item.update(**coord([y,x]),geoname_id=int(gid),source_name=gn)
  db.execute('INSERT INTO city_points VALUES(?,?,?,?,?,?)',(k,city,y,x,int(gid),gn))
 v['languages']=[]
 for code,orig in lang(a)+([('sfs',None)] if k=='ZAF' else []):
  state='official' if k=='ZAF' or (k,code)==('USA','en') else orig
  en,zh=label['language'][code]
  v['languages'].append(dict(code=code,en=en,zh=zh,status=state,cldr_status=orig))
  db.execute('INSERT INTO languages VALUES(?,?,?,?,?,?)',(k,code,en,zh,state,orig))
 v['currencies']=[]
 for code in curr(a):
  en,zh=label['currency'][code]
  v['currencies'].append(dict(code=code,en=en,zh=zh))
  db.execute('INSERT INTO currencies VALUES(?,?,?,?)',(k,code,en,zh))
 assert v['currencies'] and v['languages']
assert len(islands)==46 and islands<=records.keys()
assert not db.execute('pragma foreign_key_check').fetchall()
assert db.execute('select count(*) from city_points').fetchone()==(202,)
assert db.execute('select count(*) from country_facts').fetchone()==(193,)
assert db.execute('select count(*) from official_languages where iso3="ZAF"').fetchone()==(12,)
assert db.execute('select code from currencies where iso3="BGR"').fetchone()==('EUR',)
for table in ['geography','city_points','languages','currencies','zones','flag_colors','official_languages']:
 print(table,db.execute('select count(*),count(distinct iso3) from '+table).fetchone())
db.commit()
with sqlite3.connect('geo/world.sqlite') as d:db.backup(d)
save('countries',records)
s=json.load(open('geo/sources.json'))
s.update(version='0.3',currency_as_of='2026-12-28',geoNames='https://download.geonames.org/export/dump/cities15000.zip',unicode='https://github.com/unicode-org/cldr/blob/main/common/supplemental/supplementalData.xml',flags='https://registry.npmjs.org/flag-icons/-/flag-icons-7.5.0.tgz',zone='https://github.com/eggert/tz/blob/main/zone.tab',USA='https://www.whitehouse.gov/presidential-actions/2025/03/designating-english-as-the-official-language-of-the-united-states/',ZAF='https://www.gov.za/sites/default/files/gcis_document/202307/49041-27-7-consteighteenthamendac32023.pdf')
s['sha256']={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in P('source').iterdir() if p.is_file()}
save('sources',s)
open('geo/index.html','w').write(open('page2.html').read().replace('PAYLOAD',json.dumps(records,ensure_ascii=False)))
