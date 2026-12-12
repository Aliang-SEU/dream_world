// Metres. The north-west corner is (0,0), +x east, +z south.
// Footprints include chairs and fittings. A quarter turn swaps w and d.
export const catalog = {
  sofa:    { name: '三人沙发', w: 2.4, d: .95, price: 110 },
  bed:     { name: '双人床', w: 1.8, d: 2.1, price: 125 },
  single:  { name: '单人床', w: 1.2, d: 2.1, price: 80 },
  table:   { name: '餐桌椅', w: 1.8, d: 1.5, price: 85 },
  desk:    { name: '书桌椅', w: 1.4, d: 1.1, price: 65 },
  cabinet: { name: '储物柜', w: 1.6, d: .5, price: 55 },
  coffee:  { name: '茶几', w: 1.1, d: .6, price: 35 },
  plant:   { name: '盆栽', w: .6, d: .6, price: 10 },
  lamp:    { name: '落地灯', w: .45, d: .45, price: 20 },
  rug:     { name: '地毯', w: 2.5, d: 1.7, price: 30 },
  kitchen: { name: '整体橱柜', w: 2.2, d: .65, price: 150 },
  sink:    { name: '洗手台', w: .8, d: .55, price: 45 },
  toilet:  { name: '坐便器', w: .54, d: .75, price: 40 },
  shower:  { name: '淋浴间', w: .9, d: .9, price: 75 },
}

const EPS = 1e-7
const WALL = .08
const ENTRY_DEPTH = .75
const round = n => Math.round(n * 10000) / 10000
const room = (id,name,x,z,w,d) => ({ id,name,x,z,w,d,doors:[] })

// Define each opening once in world coordinates. Mirrored room-local at
// values are generated together, including wider sliding doors.
function plan(id,name,width,depth,rooms,openings,frontDoor,furniture,start) {
  const byId = new Map(rooms.map(r => [r.id,r]))
  const door = (room,side,at,width) => {
    const origin = side === 'W' || side === 'E' ? room.z : room.x
    room.doors.push({ side, at:round(at-origin), width })
  }
  for (const [from,to,axis,at,w] of openings) {
    const east = axis === 'E'
    door(byId.get(from),east?'E':'S',at,w)
    door(byId.get(to),east?'W':'N',at,w)
  }
  door(byId.get('living'),'S',frontDoor,1.08)
  const items = furniture.map(([kind,x,z,r=0,finish=0],i) =>
    ({ id:'f'+(i+start),kind,x,z,r,finish }))
  return { id,name,width,depth,rooms,items }
}

export const layouts = [
  plan('studio','一居 · 晴窗',7.5,6,[
    room('kitchen','厨房',0,0,2.62,2.44),
    room('bath','卫生间',2.62,0,1.83,2.44),
    room('master','卧室',4.45,0,3.05,3.55),
    room('living','客厅',0,2.44,4.45,3.56),
    room('dining','餐厅',4.45,3.55,3.05,2.45),
  ],[
    ['kitchen','living','S',1.97,.88],
    ['bath','living','S',3.82,.8],
    ['living','master','E',2.99,.86],
    ['living','dining','E',4.8,1.62],
  ],3.36,[
    ['kitchen',1.31,.46,0,1],
    ['shower',3.19,.57], ['toilet',4.04,.52], ['sink',3.01,1.66,1,1],
    ['bed',6.22,1.18], ['cabinet',6.38,3.15,2], ['lamp',4.86,.47],
    ['rug',1.52,4.24,0,1], ['sofa',.62,4,1,1], ['coffee',1.97,4.23,1],
    ['plant',.54,5.57], ['table',6.28,4.77,0,1],
  ],1),

  plan('couple','两居 · 暖阳',9.6,7.8,[
    room('master','主卧',0,0,3.56,3.49),
    room('bath','卫生间',3.56,0,2.28,3.49),
    room('second','次卧',5.84,0,3.76,3.49),
    room('living','客厅',0,3.49,6.94,4.31),
    room('kitchen','餐厨区',6.94,3.49,2.66,4.31),
  ],[
    ['master','living','S',2.92,.9],
    ['bath','living','S',5.12,.9],
    ['second','living','S',6.39,.84],
    ['living','kitchen','E',4.86,.98],
  ],4.64,[
    ['bed',1.51,1.22,0,2], ['cabinet',1.25,3.09,2,2], ['lamp',.34,.43],
    ['single',8.73,1.24,0,1], ['desk',6.87,.75], ['cabinet',8.41,3.12,2],
    ['shower',4.17,.6], ['toilet',5.31,.54], ['sink',3.98,2.25,1],
    ['kitchen',8.27,3.93], ['sink',9.2,5.11,3], ['table',8.32,6.66,0,2],
    ['rug',2.23,5.97], ['sofa',2.25,7.18,2,2], ['coffee',2.19,5.72],
    ['cabinet',1.23,3.89], ['plant',.56,7.11], ['lamp',3.79,7.22],
  ],101),

  plan('family','三居 · 满庭',12.5,8.4,[
    room('master','主卧',0,0,4.3,3.7),
    room('second','次卧',4.3,0,4.25,3.7),
    room('third','小卧室',8.55,0,3.95,3.7),
    room('bath','卫生间',0,3.7,2.62,2.69),
    room('balcony','阳台',0,6.39,2.62,2.01),
    room('living','客餐厅',2.62,3.7,7.16,4.7),
    room('kitchen','厨房',9.78,3.7,2.72,4.7),
  ],[
    ['master','living','S',3.54,.92],
    ['second','living','S',6.22,.92],
    ['third','living','S',9.17,.88],
    ['bath','living','E',4.86,.92],
    ['balcony','living','E',7.39,1.46],
    ['living','kitchen','E',5.49,1.02],
  ],6.54,[
    ['bed',1.63,1.22,0,1], ['cabinet',1.67,3.27,2,1], ['lamp',.46,.56], ['plant',3.77,.51],
    ['single',5.24,1.26], ['desk',7.37,.82], ['cabinet',7.58,3.21,2],
    ['single',11.59,1.26,0,2], ['desk',9.67,.81,0,2], ['cabinet',11.24,3.27,2,2],
    ['shower',.61,4.36], ['toilet',1.49,4.26], ['sink',.54,5.77,1],
    ['kitchen',11.17,4.18,0,1], ['sink',12.11,5.29,3], ['cabinet',11.21,7.98,2,1],
    ['rug',4.66,6.43,0,2], ['sofa',4.69,7.68,2], ['coffee',4.77,6.33],
    ['cabinet',4.89,4.06], ['lamp',3.49,5.75,0,2], ['table',8.38,6.85,0,1],
    ['plant',.52,6.93], ['plant',.62,7.87,0,2],
  ],201),
]

export function roomAt(layout,x,z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return undefined
  return layout.rooms.find(a => x>=a.x && x<round(a.x+a.w) && z>=a.z && z<round(a.z+a.d))
}

function dimensions(kind,r) {
  if (typeof kind!=='string' || !Object.hasOwn(catalog,kind) ||
      !Number.isInteger(r) || r<0 || r>3) return null
  const { w,d } = catalog[kind]
  return r%2 ? { w:d,d:w } : { w,d }
}

export function footprint(item) {
  if (!item || !Number.isFinite(item.x) || !Number.isFinite(item.z)) return null
  const size = dimensions(item.kind,item.r)
  return size && { x:item.x-size.w/2,z:item.z-size.d/2,...size }
}

function overlaps(a,b) {
  return a.x < b.x+b.w-EPS && b.x < a.x+a.w-EPS &&
    a.z < b.z+b.d-EPS && b.z < a.z+a.d-EPS
}

function entrance(room,{side,at,width}) {
  const {x,z,w,d} = room
  if (side==='N' || side==='S') {
    return { x:x+at-width/2,z:side==='N'?z:z+d-ENTRY_DEPTH,w:width,d:ENTRY_DEPTH }
  }
  return { x:side==='W'?x:x+w-ENTRY_DEPTH,z:z+at-width/2,w:ENTRY_DEPTH,d:width }
}

function sameLayer(kind,otherKind) {
  return (kind==='rug') === (otherKind==='rug')
}

export function canPlace(layout,items,item) {
  const rect = footprint(item)
  if (!rect) return false
  const area = roomAt(layout,item.x,item.z)
  if (!area || rect.x < area.x+WALL-EPS || rect.z < area.z+WALL-EPS ||
      rect.x+rect.w > area.x+area.w-WALL+EPS || rect.z+rect.d > area.z+area.d-WALL+EPS) return false
  if (area.doors.some(door => overlaps(rect,entrance(area,door)))) return false
  return items.every(other => {
    if (item.id != null && item.id===other.id) return true
    if (!sameLayer(item.kind,other.kind)) return true
    const existing = footprint(other)
    return existing && !overlaps(rect,existing)
  })
}

// For axis-aligned footprints any free spot can be slid to a wall or a
// blocker on both axes. Checking these edges also finds sub-grid gaps.
export function firstFit(layout,items,kind,roomId) {
  const area = layout.rooms.find(a => a.id===roomId)
  if (!area || !dimensions(kind,0)) return null
  const blockers=area.doors.map(door=>entrance(area,door))
  for (const item of items) {
    if (!sameLayer(kind,item.kind)) continue
    const rect=footprint(item)
    if (rect && overlaps(rect,area)) blockers.push(rect)
  }
  const span = (axis,size,half) => {
    const a=area[axis]+WALL+half,b=area[axis]+area[size]-WALL-half
    if(b<a-EPS) return []
    const points=new Set([round(a),round(b)])
    for(const rect of blockers) {
      for(const p of [rect[axis]-half,rect[axis]+rect[size]+half]) {
        if(p>a+EPS && p<b-EPS) points.add(Math.round(p*1e9)/1e9)
      }
    }
    return [...points].sort((x,y)=>x-y)
  }
  const wallFits = [0,2,1,3].map(r => {
    const {w,d}=dimensions(kind,r)
    return {r,xs:span('x','w',w/2),zs:span('z','d',d/2)}
  }).filter(v=>v.xs.length && v.zs.length)
  const valid = (x,z,r) => canPlace(layout,items,{kind,x,z,r})
  // Prefer a free wall with the front facing into the room.
  for(const {r,xs,zs} of wallFits) {
    if(r%2) {
      const x=xs[r===1?0:xs.length-1]
      for(const z of zs) if(valid(x,z,r)) return {x,z,r}
    } else {
      const z=zs[r===0?0:zs.length-1]
      for(const x of xs) if(valid(x,z,r)) return {x,z,r}
    }
  }
  for(const {r,xs,zs} of wallFits) {
    if(r>=2) continue
    for(const z of zs) for(const x of xs) if(valid(x,z,r)) return {x,z,r}
  }
  return null
}

// Move a rotated footprint just far enough from its current wall to fit.
// Never jump to a different room or disturb another item.
export function quarterTurn(layout,item) {
  const area=roomAt(layout,item.x,item.z)
  const r=(item.r+1)%4
  const {w,d}=dimensions(item.kind,r)
  const bound=(v,lo,len,half)=>Math.min(round(lo+len-WALL-half),Math.max(round(lo+WALL+half),v))
  return {...item,r,x:bound(item.x,area.x,area.w,w/2),z:bound(item.z,area.z,area.d,d/2)}
}
