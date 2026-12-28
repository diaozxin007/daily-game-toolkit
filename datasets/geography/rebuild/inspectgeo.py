"""Build the country roster and geographic hierarchy from the local CLDR release."""
import json,re,xml.etree.ElementTree as ET
xml=ET.parse('source/supplementalData.xml')
ids=xml.find('.//group[@type="UN"]').get('contains').split()
codes={t.get('type'):(t.get('alpha3'),t.get('numeric')) for t in xml.findall('.//territoryCodes') if t.get('type') in ids}
assert len(codes)==len(ids)==193
groups={g.get('type'):g.get('contains').split() for g in xml.findall('.//territoryContainment/group') if not g.get('status') and not g.get('grouping')}
labels={'002':'Africa','019':'Americas','142':'Asia','150':'Europe','009':'Oceania',
 '011':'Western Africa','014':'Eastern Africa','015':'Northern Africa','017':'Middle Africa','018':'Southern Africa',
 '013':'Central America','021':'Northern America','029':'Caribbean','005':'South America',
 '030':'Eastern Asia','035':'South-eastern Asia','034':'Southern Asia','143':'Central Asia','145':'Western Asia',
 '039':'Southern Europe','151':'Eastern Europe','154':'Northern Europe','155':'Western Europe',
 '053':'Australia and New Zealand','054':'Melanesia','057':'Micronesia','061':'Polynesia'}
areas={}
for top in groups['001']:
 for part in groups[top]:
  for a in groups[part]:
   if a not in codes:continue
   sub=labels[part]
   if part in ('011','014','017','018'):sub='Sub-Saharan Africa'
   if part in ('013','029','005'):sub='Latin America and the Caribbean'
   assert a not in areas
   areas[a]=(labels[top],sub,labels[part] if sub!=labels[part] else None)
assert areas.keys()==codes.keys()
