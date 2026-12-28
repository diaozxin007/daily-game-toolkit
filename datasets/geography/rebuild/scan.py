import json,xml.etree.ElementTree as E,collections,zipfile
D=json.load(open('geo/countries.json'))
xml=E.parse('source/supplementalData.xml')
def lang(a):return [(x.get('type'),x.get('officialStatus')) for x in xml.findall(f'.//territoryInfo/territory[@type="{a}"]/languagePopulation') if x.get('officialStatus')]
def curr(a):return [x.get('iso4217') for x in xml.findall(f'.//currencyData/region[@iso3166="{a}"]/currency') if x.get('tender')!='false' and x.get('from','')<='2026-12-28'<=x.get('to','9999')]
