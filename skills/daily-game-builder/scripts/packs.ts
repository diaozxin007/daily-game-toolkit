import {build, type Prepared} from './matching.ts'
export const topics = ['movies','books','history','soccer','basketball','baseball','american-football','geography'] as const
export type Topic = typeof topics[number]
export const repository = 'https://raw.githubusercontent.com/diaozxin007/daily-game-toolkit/main'

async function read(url:string) {
  const response = await fetch(url,{signal:AbortSignal.timeout(45000)})
  if (!response.ok) throw Error('HTTP '+response.status+' for '+url)
  return response
}

export async function downloadPack(topic:Topic, base=repository, existing?:ArrayBuffer) {
  if (!topics.includes(topic)) throw Error('Unknown pack: '+topic)
  const manifest = await (await read(base+'/manifest.json')).json() as {
    packs:Record<Topic,{sha256:string,questions:number}>
  }
  const info = manifest.packs[topic]
  const bytes = existing ?? await (await read(base+'/bank/'+topic+'.json')).arrayBuffer()
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  if (Array.from(digest,x => x.toString(16).padStart(2,'0')).join('') !== info.sha256)
    throw Error('SHA-256 mismatch: '+topic)
  const data = JSON.parse(new TextDecoder().decode(bytes))
  if (!Array.isArray(data) || !data.length || data.length !== info.questions)
    throw Error('Invalid question count: '+topic)
  return {bytes,pack:build(data)}
}

export async function loadPack(topic:Topic, base=repository):Promise<Prepared[]> {
  return (await downloadPack(topic,base)).pack
}
