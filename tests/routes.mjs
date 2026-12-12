import {strict as assert} from 'node:assert'
import {createTraffic,streetRoute,advanceTrip,travelMode} from '../src/traffic.js'
import {dist,lengthOf} from '../src/world.js'
import {district} from './district.mjs'

const world=district(2026)
const modes={walk:['步行',6.8],bike:['单车',12.5],ebike:['电瓶车',17.5],bus:['公交',20]}
function run(flow,from,to,mode,dt){
  const label=from+' → '+to+' '+mode+' 每帧 '+dt+' 秒'
  const start=world.places[from].curb,end=world.places[to]
  const raw=world.route(start,end.point,mode==='bus')
  const trip={mode,point:start,path:streetRoute(world,raw,mode,start,end)}
  const speed=modes[mode][1],limit=Math.max(35,lengthOf([start,...trip.path])/speed+20)
  for(let t=0;trip.path.length&&t<limit;t+=dt){
    const before=trip.point
    advanceTrip(trip,flow.move,dt,modes)
    flow.update(dt,trip.point,travelMode(trip))
    assert.ok(dist(before,trip.point)<=speed*dt+.02,label+' 超速位移')
    assert.ok(world.project(trip.point).d<2.5,label+' 离开道路')
    for(const a of flow.agents)assert.ok(dist(a.p,trip.point)>.53,label+' 距离过近 '+a.k+' '+a.id)
  }
  if(trip.path.length){
    const nearby=flow.agents.filter(a=>dist(a.p,trip.point)<6).map(a=>a.k+' #'+a.id+' '+a.reason)
    assert.fail(label+' 停在 '+trip.point+'，目标 '+trip.path[0]+'，周围 '+nearby.join('、'))
  }
  assert.deepEqual(trip.point,end.curb,label+' 未能到站')
}

let total=0
for(const dt of [.0333,.04,.083,.12]){
  for(const mode of Object.keys(modes)){
    const stops=mode==='bus'?world.stops:Object.keys(world.places)
    for(const from of stops)for(const to of stops){
      if(from===to)continue
      run(createTraffic(world,world.places[from].curb),from,to,mode,dt)
      total++
    }
  }
  // Keep the same traffic throughout a reproducible sequence. A fresh
  // flow at every stop cannot expose vehicles already occupying the curb.
  const places=Object.keys(world.places),kinds=Object.keys(modes)
  const land=kinds.filter(k=>k!=='bus')
  let seed=123456,from='home'
  const pick=items=>items[(seed=seed*48271%2147483647)%items.length]
  const flow=createTraffic(world,world.places[from].curb)
  for(let i=0;i<180;i++){
    const mode=pick(world.stops.includes(from)?kinds:land)
    const destinations=mode==='bus'?world.stops:places
    const to=pick(destinations.filter(id=>id!==from))
    run(flow,from,to,mode,dt)
    from=to
    total++
  }
  console.log('通过帧间隔',dt,'累计完成',total,'趟')
}
