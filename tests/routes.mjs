import {strict as assert} from 'node:assert'
import {createTraffic,streetRoute,advanceTrip,travelMode} from '../src/traffic.js'
import {dist} from '../src/world.js'
import {district} from './district.mjs'

const world=district(2026)
const modes={walk:['步行',6.8],bike:['单车',12.5],ebike:['电瓶车',17.5],bus:['公交',20]}
let total=0
for(const dt of [.0333,.04,.083,.12]){
  for(const mode of Object.keys(modes)){
    const bus=mode==='bus',stops=bus?world.stops:Object.keys(world.places)
    for(const from of stops)for(const to of stops){
      if(from===to)continue
      const label=from+' → '+to+' '+mode+' 每帧 '+dt+' 秒'
      const start=world.places[from].curb,end=world.places[to]
      const raw=world.route(start,end.point,bus),flow=createTraffic(world,start)
      const trip={mode,point:start,path:streetRoute(world,raw,mode,start,end)}
      for(let t=0;trip.path.length&&t<35;t+=dt){
        advanceTrip(trip,flow.move,dt,modes)
        flow.update(dt,trip.point,travelMode(trip))
        assert.ok(world.project(trip.point).d<2.5,label+' 离开道路')
        for(const a of flow.agents)assert.ok(dist(a.p,trip.point)>.53,label+' 距离过近 '+a.k+' '+a.id)
      }
      assert.deepEqual(trip.point,end.curb,label+' 未能到站')
      total++
    }
  }
  console.log('通过帧间隔',dt,'累计完成',total,'趟')
}
