import raw from '../../data/hangzhou/shangcheng/district.json'
import {makeDistrict} from '../world.js'
import lots from '../../data/hangzhou/shangcheng/lots.json'
import {extendDistrict} from '../sites.js'
import umbrella from '../../examples/umbrella.json'
import authored from 'district:contributions'
const {data,replacements}=extendDistrict(raw,lots,authored.overlays)
export const years=data.years
export const ids=new Set(data.places.map(p=>p.id))
export const stories=[umbrella,...authored.stories]
const maps=new Map()
export function district(year){
  if(!maps.has(year))maps.set(year,makeDistrict(data,year,replacements))
  return maps.get(year)
}
