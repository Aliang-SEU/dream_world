// Match the production loader, including doors on community-contributed lots.
import {readFile,readdir} from 'node:fs/promises'
import {makeDistrict} from '../src/world.js'
import {extendDistrict} from '../src/sites.js'

const dir=new URL('../data/hangzhou/shangcheng/',import.meta.url)
export const json=async path=>JSON.parse(await readFile(new URL(path,dir),'utf8'))
export async function files(folder){
  const names=(await readdir(new URL(folder+'/',dir))).filter(n=>n.endsWith('.json')).sort()
  return (await Promise.all(names.map(n=>json(folder+'/'+n)))).flat()
}
export const base=await json('district.json')
export const overlays=await files('overlays')
export const lots=await json('lots.json')
export const {data,replacements}=extendDistrict(base,lots,overlays)
export const ids=new Set(data.places.map(p=>p.id))
export const district=year=>makeDistrict(data,year,replacements)
