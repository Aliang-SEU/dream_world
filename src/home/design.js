import {layouts,catalog,canPlace} from './plans.js'

export const MAX_ITEMS=80
export const planFor=design=>layouts.find(l=>l.id===design?.layout)
export const homeNames={home:'采荷的家',plot:'我的新居'}
export const finishes={
  floor:['浅橡木','深胡桃木','浅灰大理石','暖灰水泥','青灰小砖'],
  wall:['米白','杏仁','鼠尾草','烟蓝','陶土','松墨'],
  furniture:['奶油原木','深灰胡桃','黛绿橡木']
}
export const layoutFees={studio:60,couple:120,family:180}
export function template(id='studio'){
  const l=layouts.find(p=>p.id===id)
  if(!l)throw Error('找不到这个户型')
  return {layout:l.id,finishes:Object.fromEntries(l.rooms.map(r=>[r.id,{
    floor:({kitchen:2,bath:4,balcony:3})[r.id]??0,
    wall:({master:2,second:1,third:3,bath:3})[r.id]??0
  }])),items:l.items.map(i=>({...i}))}
}
export function designFor(s,where){
  if(where!=='home'&&!(where==='plot'&&s.house))throw Error('请先在新居地块买房或造房')
  return s.homes?.[where]??template(where==='plot'?(s.house==='villa'?'family':'couple'):'studio')
}

const keys=(obj,allowed)=>!!obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).every(k=>allowed.includes(k))
const index=(v,n)=>Number.isInteger(v)&&v>=0&&v<n
export function validDesign(d){
  const l=planFor(d)
  if(!l||!keys(d,['layout','finishes','items'])||!keys(d.finishes,l.rooms.map(r=>r.id)))return false
  for(const r of l.rooms){
    const f=d.finishes[r.id]
    if(!keys(f,['floor','wall'])||!index(f.floor,5)||!index(f.wall,6))return false
  }
  if(!Array.isArray(d.items)||d.items.length>MAX_ITEMS)return false
  const seen=new Set()
  for(const i of d.items){
    if(!keys(i,['id','kind','r','x','z','finish'])||typeof i.id!=='string'||!/^f[1-9]\d{0,7}$/.test(i.id)||
        seen.has(i.id)||typeof i.kind!=='string'||!Object.hasOwn(catalog,i.kind)||!index(i.r,4)||!index(i.finish,3)||
        !Number.isFinite(i.x)||!Number.isFinite(i.z))return false
    seen.add(i.id)
  }
  return d.items.every(i=>canPlace(l,d.items,i))
}
export const validHomes=s=>s.homes===undefined||
  (keys(s.homes,s.house?['home','plot']:['home'])&&Object.values(s.homes).every(validDesign))

// A first selection includes the sample furnishings. Later changes of plan
// are priced against the new sample. Removals do not create store credit.
export function quote(saved,draft){
  const change=saved?.layout!==draft.layout
  const base=change?template(draft.layout):saved
  const lines={layout:change&&saved?layoutFees[draft.layout]:0,floor:0,wall:0,items:0}
  for(const [key,f] of Object.entries(draft.finishes)){
    if(f.floor!==base.finishes[key].floor)lines.floor+=24
    if(f.wall!==base.finishes[key].wall)lines.wall+=12
  }
  for(const i of draft.items){
    if(!base.items.some(b=>b.id===i.id&&b.kind===i.kind))lines.items+=catalog[i.kind].price
  }
  return {...lines,total:Object.values(lines).reduce((a,b)=>a+b,0)}
}
export function applyDesign(s,where,draft){
  designFor(s,where)
  if(!validDesign(draft))throw Error('布置无效，请检查家具和门口')
  const total=quote(s.homes?.[where],draft).total
  if(total>s.money)throw Error('余额不足，请调整方案')
  s.homes={...s.homes,[where]:JSON.parse(JSON.stringify(draft))}
  s.money-=total
  return total
}
