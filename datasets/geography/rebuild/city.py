from scan import *
import unicodedata
def norm(x):return ''.join(i for i in unicodedata.normalize('NFKD',x.lower())if i.isalnum())
data={}
with zipfile.ZipFile('source/cities15000.zip') as z:
 for row in z.open('cities15000.txt'):
  v=row.decode().rstrip('\n').split('\t')
  if v[6]!='P':continue
  data.setdefault(v[8],[]).append(v)
out={}
for k,v in D.items():
 a=v['iso2']
 for c in v['capital_records']:
  n=c['city']
  candidates=[x for x in data.get(a,[]) if any(norm(i)==norm(n) for i in x[1:3]+x[3].split(','))]
  if candidates:
   x=max(candidates,key=lambda x:(x[7]=='PPLC',int(x[14])))
   out[k+'|'+n]=[float(x[4]),float(x[5]),x[0],x[1],x[7]]
   if norm(x[1])!=norm(n) or x[7]!='PPLC':print(k,n,x[1],x[7])
  else:print('miss',k,n,[x[1] for x in data.get(a,[]) if x[7]=='PPLC'])
print(len(out))
json.dump(out,open('source/cities.json','w'))
