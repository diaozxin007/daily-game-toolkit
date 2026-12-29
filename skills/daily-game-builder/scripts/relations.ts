import type {Answer} from './matching.ts'

type Kind = 'character' | 'series' | 'location' | 'object'
type Edge = {source:string, volume?:number}
type Label = {name:string, aliases:string[]}
export interface BookRelations {
  nodes:Record<Kind,Record<string,Label>>
  links:Record<string,Partial<Record<Kind,Record<string,Edge>>>>
}

// One evidence record per edge. Build the reverse lookup once at load time.
export function indexBooks(works:Record<string,Label>, graph:BookRelations) {
  const reverse = new Map<string,Map<string,Edge>>()
  for (const [work,links] of Object.entries(graph.links)) {
    if (!Object.hasOwn(works,work)) throw Error('Unknown work '+work)
    for (const kind of Object.keys(links) as Kind[]) {
      for (const [id,edge] of Object.entries(links[kind]!)) {
        if (!Object.hasOwn(graph.nodes,kind) || !Object.hasOwn(graph.nodes[kind],id) ||
            !edge.source.startsWith('https://')) throw Error('Invalid relation '+id)
        const key = kind+'/'+id
        if (!reverse.has(key)) reverse.set(key,new Map())
        reverse.get(key)!.set(work,edge)
      }
    }
  }
  function forWork(work:string,kind:Kind):Answer[] {
    if (!Object.hasOwn(works,work)) throw Error('Unknown work '+work)
    return Object.entries(graph.links[work]?.[kind] ?? {}).map(([id,edge])=>({
      id,...graph.nodes[kind][id],source:edge.source,facts:{work,kind,volume:edge.volume}
    }))
  }
  function worksFor(kind:Kind,id:string):Answer[] {
    const matches=reverse.get(kind+'/'+id)
    if (!matches) throw Error('Unknown '+kind+' '+id)
    return Array.from(matches,([work,edge])=>({
      id:work,name:works[work].name,aliases:works[work].aliases,
      source:edge.source,facts:{kind,entity:id,volume:edge.volume}
    }))
  }
  function forSeries(series:string,kind:Exclude<Kind,'series'>,volume?:number):Answer[] {
    const found=new Map<string,Answer>()
    for (const work of worksFor('series',series)) {
      if (volume !== undefined && work.facts?.volume !== volume) continue
      for (const answer of forWork(work.id,kind)) {
        const previous=found.get(answer.id)
        const sources=[...new Set([...(previous?.sources ?? []),answer.source,work.source])]
        found.set(answer.id,{...answer,source:sources[0],sources,facts:{series,kind,volume}})
      }
    }
    return [...found.values()]
  }
  return {forWork,worksFor,forSeries}
}
