from inspectgeo import *
import json,sqlite3,collections,os,hashlib,unicodedata
os.makedirs('geo',exist_ok=True)
def save(name,obj):
 with open('geo/'+name+'.json','w') as f:json.dump(obj,f,indent=1,ensure_ascii=False)
def norm(x):return ''.join(c for c in unicodedata.normalize('NFKD',x.casefold()) if c.isalnum())
def load(file):
 with open('source/'+file+'.json') as f:return json.load(f)
locales=load('names')
gn={r[0]:r for r in (line.split('\t') for line in open('source/countryInfo.txt')) if r[0] in codes}
all_codes={t.get('type'):t.get('alpha3') for t in xml.findall('.//territoryCodes') if t.get('alpha3')}
points={p['iso']:p for p in load('points') if p['iso']!='CY' or p['c']=='Q229'}
locked={p['iso'] for p in load('locked') if p['iso'] in codes}
# Editorial additions where the direct P31 claim is absent. Caspian shores have no ocean access.
landlocked_additions=set('UZ AD AZ RW AM PY LI'.split())
locked.update(landlocked_additions)
assert len(locked)==43
capital_labels={'KIR':'South Tarawa','KAZ':'Astana','PLW':'Ngerulmud','MMR':'Naypyidaw'}
game_labels={'CIV':'Ivory Coast','COD':'DR Congo','COG':'Republic of the Congo','MMR':'Myanmar','VCT':'Saint Vincent and the Grenadines'}
R={}
for a,(k,num) in codes.items():
 assert gn[a][1]==k and gn[a][2].zfill(3)==num
 point=points[a]
 lon,lat=map(float,point['coord'][6:-1].split())
 labels=locales['labels'][a]
 en=game_labels.get(k,labels['eng'].replace(' & ',' and ').replace('St. ','Saint '))
 R[k]=dict(cca2=a,qid=point['c'],latlng=[lat,lon],flag=''.join(chr(ord(c)+127397) for c in a),
           en=en,zh=labels['zho'],landlocked=a in locked,capital=[capital_labels.get(k,gn[a][5])],
           borders=[all_codes[n] for n in gn[a][17].split(',') if n in all_codes])
native=collections.defaultdict(set)
for row in load('native'):
 a=row['iso']
 if a not in codes or row['c']!=points[a]['c']:continue
 lang=locales['languages'].get(row['lang'],row['lang'])
 kind='official' if row['prop'].endswith('/P1448') else 'native_common'
 native[a].add((lang,kind,row['v']))
series={};source={}
for fn,field in [('SP.POP.TOTL','population'),('surf','surface_km2'),('AG.LND.TOTL.K2','land_km2')]:
 head,data=json.load(open('source/'+fn+'.json'))
 source[field]=[data[0]['indicator']['id'],head['lastupdated']]
 for d in data:
  k=d['countryiso3code']
  if k in R and d['value'] is not None:series.setdefault(k,{}).setdefault(field,{})[d['date']]=d['value']
special={'BRA FRA':'French Guiana','FRA SUR':'French Guiana','FRA NLD':'Saint Martin / Sint Maarten','CAN DNK':'Tartupaluk / Hans Island (Greenland)','CYP GBR':'Akrotiri and Dhekelia','ESP GBR':'Gibraltar'}
edges={tuple(sorted((k,b))) for k,v in R.items() for b in v['borders'] if b in R}
# Exclude transit via Kosovo and the Guantanamo base. Include the Kazungula river boundary.
edges.difference_update({('ALB','SRB'),('CUB','USA')})
edges.add(('BWA','ZMB'))
for s in special:edges.add(tuple(s.split()))
caps={'ZAF':[('Pretoria','executive'),('Cape Town','legislative'),('Bloemfontein','judicial_traditional')],'BOL':[('Sucre','constitutional'),('La Paz','government_seat')],'LKA':[('Sri Jayawardenepura Kotte','legislative'),('Colombo','executive_commercial')],'SWZ':[('Mbabane','administrative'),('Lobamba','royal_legislative')],'NLD':[('Amsterdam','capital'),('The Hague','government_seat')],'MYS':[('Kuala Lumpur','capital'),('Putrajaya','administrative')],'BEN':[('Porto-Novo','capital'),('Cotonou','government_seat')],'CIV':[('Yamoussoukro','capital'),('Abidjan','economic_center')],'NRU':[('Yaren','de_facto_seat')],'CHE':[('Bern','federal_city')],'MNG':[('Ulaanbaatar','capital')],'USA':[('Washington, D.C.','capital')]}
review=set(caps)-{'MNG','USA'}|set('GNQ IDN EGY ISR YEM SDN SYR PHL TZA'.split())
alias={'USA':['US','USA','U.S.','U.S.A.','美国'],'GBR':['UK','U.K.','英国'],'ARE':['UAE'],'COD':['DRC','DR Congo','Congo-Kinshasa','刚果金','刚果（金）'],'COG':['Republic of the Congo','Congo-Brazzaville','刚果布','刚果（布）'],'CHN':['PRC','中国'],'TUR':['Turkey','Türkiye'],'KOR':['韩国','South Korea'],'PRK':['朝鲜','North Korea','DPRK'],'CIV':['Ivory Coast',"Côte d’Ivoire"],'CZE':['Czech Republic'],'TLS':['East Timor'],'CPV':['Cape Verde'],'RUS':['俄罗斯'],'VNM':['Vietnam'],'LAO':['Laos'],'IRN':['Iran'],'FSM':['Federated States of Micronesia']}
records={};names=[];links=[];metrics=[];cities=[]
for k,x in sorted(R.items()):
 a=x['cca2'];s=series[k]
 def num(f,y):return s[f][str(y)]
 assert num('population',2025)>0 and num('surface_km2',2023)>0 and num('land_km2',2023)>0
 for field,values in s.items():
  for y,v in values.items():metrics.append((k,field,int(y),v))
 for lang,v in locales['labels'][a].items():names.append((k,lang,'common',v,norm(v)))
 if x['en']!=locales['labels'][a]['eng']:names.append((k,'eng','display',x['en'],norm(x['en'])))
 for lang,kind,v in sorted(native[a]):names.append((k,lang,kind,v,norm(v)))
 for v in alias.get(k,[]):names.append((k,'zho' if re.search('[一-鿿]',v) else 'eng','alias',v,norm(v)))
 near=sorted(b if a1==k else a1 for a1,b in edges if k in (a1,b))
 cc=caps.get(k,[(n,'capital') for n in x['capital']])
 for n,role in cc:cities.append((k,n,role,int(k in review)))
 records[k]=dict(iso3=k,iso2=a,m49=codes[a][1],qid=x['qid'],en=x['en'],zh=x['zh'],region=areas[a][0],subregion=areas[a][1],intermediate_region=areas[a][2],landlocked=x['landlocked'],capital_records=[dict(city=n,role=t) for n,t in cc],review_capital=k in review,population_2025=num('population',2025),surface_km2_2023=num('surface_km2',2023),land_km2_2023=num('land_km2',2023),neighbors=near,source_out_of_scope=[j for j in x['borders'] if j not in R],series=s,names=[])
for a,b in sorted(edges):links.append((a,b,special.get(a+' '+b,'')))
index=collections.defaultdict(set)
for k,lang,style,v,n in names:index[n].add(k)
def flag(n):return len(index[n])!=1 or n in ['congo','korea','刚果','朝鮮','micronesia'] or not n
for k,l,t,v,n in names:records[k]['names'].append(dict(lang=l,kind=t,value=v,review=flag(n)))
save('countries',records)
print(len(names),len(links),len(cities),len(metrics),source)
print('collisions',[(n,list(v))for n,v in index.items() if len(v)>1][:10])
print('invalid',[(k,v['surface_km2_2023'],v['land_km2_2023'])for k,v in records.items() if v['surface_km2_2023']<v['land_km2_2023']])
print('sample',[(k,v['zh'],v['en'],v['neighbors']) for k,v in records.items() if k in ['CHN','FRA','DNK','GBR','COG','NRU']])
