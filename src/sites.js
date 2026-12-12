// Cities publish stable parcel IDs. Contributed data can unlock a door, but
// cannot inject code, move roads, or rename a place already in a save.
const models=new Set('flat villa shop office lane tea silk umbrella hutang gate station sun moon chenghuang in77 mixc pier market plot house'.split(' '))
const rooms=new Set('home hefang hutang theatre in77 mixc hubin damanong wushan station market fengshan sun'.split(' '))
const fields=new Set('name zone kind hint room visit note job pay'.split(' '))
export function extendDistrict(base,lots,patches){
  const data={...base,places:[...base.places],lots:[...lots]}
  const slots=new Map(lots.map(l=>[l.slot,l]))
  const used=new Set(),replacements=[]
  if(slots.size!==lots.length)throw Error('楼房编号重复')
  for(const p of patches){
    if(p.district!==data.id||p.years?.length!==1||p.years[0]!==2026)throw Error('请指定本区和当前年份')
    if(used.has(p.slot))throw Error('重复覆盖 '+p.slot)
    used.add(p.slot)
    const c=p.changes
    if(!c||Object.keys(c).some(k=>!fields.has(k)))throw Error('覆盖字段不受支持')
    if(('kind' in c&&!models.has(c.kind))||('room' in c&&!rooms.has(c.room)))throw Error('请先注册外观或室内')
    for(const [key,value] of Object.entries(c)){
      if(key==='pay'?( !Number.isInteger(value)||value<1||value>500 ):typeof value!=='string'||!value.trim()||value.length>300||/[<>]/.test(value))throw Error('无效的建筑资料 '+key)
    }
    if(!slots.has(p.slot)){
      if(!data.places.some(x=>x.id===p.slot))throw Error('找不到目标建筑 '+p.slot)
      replacements.push(p);continue
    }
    const {x,z,kind}=slots.get(p.slot)
    if(!/^[a-z][a-z_0-9-]{1,40}$/.test(p.id)||data.places.some(o=>o.id===p.id))throw Error('请提供全区唯一的地点编号')
    if(!['name','zone','hint','visit','note'].every(k=>!!c[k])||!!c.pay!==!!c.job)throw Error('请补齐互动信息或工作报酬')
    data.places.push({id:p.id,at:[x,z],kind,priority:50,door:true,...c})
    data.lots=data.lots.filter(l=>l.slot!==p.slot)
  }
  return {data,replacements}
}
