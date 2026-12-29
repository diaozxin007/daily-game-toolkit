"""Rebuild book relationships from local, ID-bearing sources."""
import gzip
import json
from pathlib import Path

DIR = Path(__file__).resolve().parent/'datasets/books'
FIELDS = {'character': ('P674','characters'), 'location': ('P840','settings'),
          'series': ('P179','series_names')}


def relations():
    works = json.loads((DIR/'entities.json').read_text())
    raw = json.loads(gzip.decompress((DIR/'wikidata.json.gz').read_bytes()))
    patch = json.loads((DIR/'relations-source.json').read_text())
    nodes = {kind:{} for kind in [*FIELDS,'object']}
    links = {}

    def connect(work,kind,ident,name,source,aliases=(),volume=None):
        if work not in works or not ident or not name.strip():
            raise ValueError((work,kind,ident,name))
        node = nodes[kind].setdefault(ident,dict(name=name,aliases=[]))
        for alias in [name,*patch['aliases'].get(ident,[]),*patch['short_forms'].get(ident,[]),*aliases]:
            if alias != node['name'] and alias not in node['aliases']:
                node['aliases'].append(alias)
        edge = links.setdefault(work,{}).setdefault(kind,{}).setdefault(ident,{'source':source})
        if volume:
            edge['volume'] = volume

    for row in [*raw['books'], *[dict(qid=k,**v) for k,v in patch['extra'].items()]]:
        work = row['qid']
        if work not in works:
            continue
        for kind,(prop,_) in FIELDS.items():
            for ident,name in row.get(prop,{}).items():
                if kind == 'character':
                    ident = patch['character_fixes'].get(work,{}).get(ident,ident)
                numbers = row.get('P1545',{}).get(ident,[]) if kind=='series' else []
                volume = int(numbers[0]) if len(numbers)==1 and numbers[0].isdigit() else None
                connect(work,kind,ident,name,works[work]['source']+'#'+prop,volume=volume)

    # Death in The Book Thief must not inherit the Discworld character ID.
    for work,kind,ident,name in [('Q819101','character','book-thief-death','Death'),
                                ('Q1331757','location','Q1978','Prince Edward Island'),
                                ('Q734757','location','Q1978','Prince Edward Island')]:
        connect(work,kind,ident,name,works[work]['review_source'])
    for ident,obj in patch['objects'].items():
        connect(obj['work'],'object',ident,obj['name'],obj['source'],obj['aliases'])
    for work,e in works.items():
        for kind,(_,field) in FIELDS.items():
            names = {label for ident in links.get(work,{}).get(kind,{})
                     for label in [nodes[kind][ident]['name'],*nodes[kind][ident]['aliases']]}
            missing = set(e['tags'].get(field,[]))-names
            if missing:
                raise ValueError((work,kind,missing))
    return dict(nodes=nodes,links=links)


if __name__ == '__main__':
    graph = relations()
    (DIR/'relations.json').write_text(json.dumps(graph,sort_keys=True,ensure_ascii=False,indent=2)+'\n')
    for kind,items in graph['nodes'].items():
        print(kind,len(items),sum(len(x['aliases']) for x in items.values()),
              sum(len(v.get(kind,{})) for v in graph['links'].values()))
