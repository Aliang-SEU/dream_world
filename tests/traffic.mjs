import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { advanceTrip, createTraffic, streetRoute, travelLane, travelMode } from '../src/traffic.js'
import { dist, makeDistrict, mix } from '../src/world.js'
import { createLife, validLife } from '../src/life.js'

const data=JSON.parse(await readFile(new URL('../data/hangzhou/shangcheng/district.json',import.meta.url),'utf8'))
const world=makeDistrict(data,2026)
const away=[500,500]
const modes={walk:['步行',6.8],bike:['单车',12.5],ebike:['电瓶车',17.5],bus:['公交',20]}
const near=(v,n,eps=1e-6)=>assert.ok(Math.abs(v-n)<eps,v+' ≠ '+n)

// A rotated test block isolates braking and crossing from district edits.
// The south-east-bound bus turns right at B, the opposite car turns left.
const at=(p,along,side=0)=>[p[0]+.8*along-.6*side,p[1]+.6*along+.8*side]
const progress=(p,q)=>.8*(q[0]-p[0])+.6*(q[1]-p[1])
const block=makeDistrict({
  years:[2026],places:[],bus:[],paths:[],
  nodes:{A:[0,0],B:[48,36],C:[12,84],D:[-36,48]},
  roads:[['A','B','C','D','A']],circuits:['A B C D','C B A D']
},2026)
function placeBefore(a,id,d,road=a.road){
  const s=road.stops.find(j=>j.id===id).at-d
  const [x,z]=road.at(s),[u,v]=road.at(s+.01)
  Object.assign(a,{road,s,p:[x,z],v:a.speed,angle:Math.atan2(u-x,v-z)})
}
function straight(...kinds){
  const flow=createTraffic(block,away)
  const lane=flow.agents.find(a=>a.k==='bus').road
  const end=lane.stops.find(s=>s.id==='B').at
  const selected=kinds.map(k=>flow.agents.splice(flow.agents.findIndex(a=>a.k===k),1)[0])
  assert.deepEqual(selected.map(a=>a.k),kinds)
  flow.agents.splice(0,flow.agents.length,...selected)
  const put=(a,d,road=lane)=>placeBefore(a,'B',d+20,road)
  return {flow,put,agents:selected,obstacle:lane.at(end-23)}
}

test('环线检查包括末段回接，机动车不能借用步道',()=>{
  assert.throws(()=>createTraffic({...block,circuits:['A B C']},away),/车道未连接 C → A/)
  const links={...block.links,D:[['A',60,true]]}
  assert.throws(()=>createTraffic({...block,links},away),/车道未连接 D → A/)
})

test('初始车辆和行人避开玩家，所有闭环都沿可通车的街道通行',()=>{
  const origin=world.places.home.curb
  const {agents}=createTraffic(world,origin)
  assert.deepEqual(new Set(agents.map(a=>a.k)),new Set(['car','bus','walk','bike']))
  for(const [i,a] of agents.entries()){
    assert.ok(dist(origin,a.p)>4)
    assert.ok(agents.slice(0,i).every(b=>dist(a.p,b.p)>3.5))
    const road=a.road
    assert.ok(road.length>0)
    near(dist(road.at(0),road.at(road.length)),0)
    near(dist(road.at(-.1),road.at(road.length-.1)),0)
    for(const [j,stop] of road.stops.entries()){
      const next=road.stops[(j+1)%road.stops.length]
      assert.ok(world.links[stop.id].some(([id,,path])=>id===next.id&&!path))
    }
    for(let s=0;s<road.length;s+=.25){
      const p=road.at(s)
      assert.ok(p.every(Number.isFinite))
      assert.ok(world.project(p,true).d<2.5,a.id+' 越出路网 '+p)
    }
  }
})

test('闭环接缝与转弯处连续，不瞬移、不在路口突然转向',()=>{
  const {agents}=createTraffic(world,away)
  for(const {road} of agents){
    assert.ok(road.stops.some(stop=>stop.turn))
    const delta=.035
    for(let s=0;s<road.length;s+=delta){
      const [a,b,c]=[s-delta,s,s+delta].map(road.at)
      const ab=dist(a,b),bc=dist(b,c)
      assert.ok(ab>delta*.96&&ab<=delta+1e-8)
      const cosine=((b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]))/(ab*bc)
      assert.ok(cosine>Math.cos(Math.PI/7),'急转弯 '+b)
    }
  }
})

for(const k of ['car','bus','bike'])test(k+' 会减速、刹停、保持车距并在玩家走开后恢复',()=>{
  const {flow,put,agents:[a],obstacle}=straight(k)
  put(a,10)
  let braking=false
  for(let i=0;i<60;i++){
    flow.update(.1,obstacle)
    if(a.brake&&a.v>.1&&a.v<a.speed-.1)braking=true
    assert.ok(progress(a.p,obstacle)>a.half+.32,k+' 侵犯玩家位置')
  }
  assert.ok(braking)
  assert.ok(a.brake)
  near(a.v,0)
  const stopped=[...a.p],phase=a.phase
  for(let i=0;i<25;i++)flow.update(.1,obstacle)
  near(dist(a.p,stopped),0);near(a.phase,phase)
  for(let i=0;i<45;i++)flow.update(.1,away)
  assert.ok(progress(obstacle,a.p)>2&&a.v>1&&a.phase>phase)
})

test('跟车先排队再依次放行，不追尾也不穿透前车',()=>{
  const {flow,put,agents:[first,last],obstacle}=straight('car','car')
  put(first,10);put(last,16)
  let queued=false
  for(let i=0;i<145;i++){
    flow.update(.1,i<70?obstacle:away)
    if(last.reason==='queue')queued=true
    assert.ok(progress(last.p,first.p)>first.half+last.half)
    if(i===69){
      near(first.v,0);near(last.v,0)
      assert.ok(first.brake&&last.brake)
    }
  }
  assert.ok(queued)
  assert.ok(progress(obstacle,last.p)>0)
})

test('非玩家行人停在车道中时车辆也会等待，行人继续前进后车辆才跟上',()=>{
  const {flow,put,agents:[car,person]}=straight('car','walk')
  put(car,10);put(person,3)
  const pace=person.speed
  person.v=person.speed=0
  for(let i=0;i<35;i++)flow.update(.1,away)
  near(car.v,0)
  assert.ok(car.brake)
  const stopped=car.p
  person.speed=pace
  for(let i=0;i<30;i++){
    flow.update(.1,away)
    assert.ok(progress(car.p,person.p)>car.half+person.half)
  }
  assert.ok(progress(stopped,car.p)>1)
})

test('人行道相遇时，行人向空的一侧让路，经过后回到原轨迹',()=>{
  for(const side of [-1,1]){
    const {flow,put,agents:[person]}=straight('walk')
    put(person,5,person.road)
    const target=at(person.p,2,side*.4)
    let moved=false
    for(let i=0;i<42;i++){
      flow.update(.1,target)
      if(side*person.side<-.1)moved=true
      assert.ok(dist(person.p,target)>person.width+.32)
      assert.ok(block.project(person.p,true).d<2.5)
    }
    assert.ok(moved)
    assert.ok(progress(target,person.p)>1)
    near(person.side,0,.01)
  }
})

test('无玩家干扰时，连续两分钟每位交通参与者都能持续取得进展',()=>{
  const flow=createTraffic(world,away)
  const previous=new Map(flow.agents.map(a=>[a,0]))
  for(let window=0;window<4;window++){
    for(let i=0;i<300;i++)flow.update(.1,away)
    for(const a of flow.agents){
      const advanced=a.travelled-previous.get(a)
      assert.ok(advanced>1,'第 '+(window+1)+' 个 30 秒，'+a.k+' #'+a.id+' 停在 '+a.node.id+'，'+a.reason+'，前进 '+advanced)
      previous.set(a,a.travelled)
    }
  }
})

test('玩家在每条街道双向均靠右，步行、骑行和公交分道，窄道收窄',()=>{
  const modes=['walk','bike','ebike','bus']
  function lateral(from,to,mode){
    const a=world.nodes[from],b=world.nodes[to]
    const points=travelLane(world,[a,a,b,b],mode)
    assert.deepEqual(points[0],a);assert.deepEqual(points.at(-1),b)
    assert.ok(points.length>2)
    const p=points[1]
    return ((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/dist(a,b)
  }
  let roads=0,paths=0
  for(const {a,b,len,path} of world.edges){
    if(len<=3.4)continue
    for(const [from,to] of [[a,b],[b,a]]){
      const [walk,bike,ebike,bus]=modes.map(k=>lateral(from,to,k))
      if(path){
        assert.ok(walk>0&&walk<.5&&bike===walk&&ebike===walk)
        paths++
      }else{
        assert.ok(walk>bike&&walk>ebike&&bike>bus&&ebike>bus&&bus>0)
        roads++
      }
    }
  }
  assert.ok(roads>0&&paths>0)
  assert.deepEqual(travelLane(world,[[1,2],[3,4],[6,7]],'boat'),[[1,2],[3,4],[6,7]])
})

test('全路网所有玩家路线保留起终点，中途每段均满足旧存档离路距离限制',()=>{
  const s=createLife({name:'小林',age:26,family:'独自生活',year:2026},world)
  // Most routes share bends. Check every distinct sample and midpoint on
  // the same network once, including a separate projection for buses.
  const checked=new Set()
  function onStreet(p,bus){
    const key=bus+' '+p
    if(checked.has(key))return
    assert.ok(world.project(p,bus).d<2.5,key)
    checked.add(key)
  }
  for(const mode of ['walk','bike','ebike','bus']){
    const bus=mode==='bus'
    const ids=bus?world.stops:Object.keys(world.nodes)
    for(const i of ids)for(const j of ids){
      const a=bus?world.places[i].point:world.nodes[i],b=bus?world.places[j].point:world.nodes[j]
      const raw=world.route(a,b,bus)
      const lane=travelLane(world,raw,mode)
      near(dist(lane[0],a),0)
      near(dist(lane.at(-1),b),0)
      for(const [n,p] of lane.entries()){
        onStreet(p,bus)
        if(!n)continue
        assert.ok(dist(lane[n-1],p)>.0001)
        const midpoint=mix(lane[n-1],p,.5)
        onStreet(midpoint,bus)
      }
      s.pos=lane[Math.floor(lane.length/2)]
      s.mode=bus?'walk':mode
      assert.ok(validLife(s,world),mode+' '+i+' → '+j)
    }
  }
})

test('公交驶过路口中心后先清空路口，迎面等候的左转汽车随后通行',()=>{
  const flow=createTraffic(block,away)
  const bus=flow.agents.find(a=>a.k==='bus'),car=flow.agents.find(a=>a.k==='car')
  flow.agents.splice(0,flow.agents.length,bus,car)
  placeBefore(bus,'B',5)
  placeBefore(car,'B',6)
  let waited=false
  for(let frame=0;frame<75;frame++){
    flow.update(.1,away)
    if(car.v<.04&&car.brake&&bus.travelled<6)waited=true
    assert.ok(dist(bus.p,car.p)>bus.width+car.width)
  }
  assert.ok(waited)
  assert.ok(bus.travelled>10&&car.travelled>10,'路口双方持续互等')
})

test('手动迎向车辆和行人不能穿过，反向离开不受阻',()=>{
  for(const kind of ['walk','car','bus','bike']){
    const {flow,put,agents:[b]}=straight(kind)
    put(b,8)
    for(const mode of ['walk','bike','ebike']){
      const p=at(b.p,3),q=at(b.p,-4)
      const stopped=flow.move(p,q,7,mode,false)
      assert.ok(progress(b.p,stopped)>=b.half+.29)
      assert.deepEqual(flow.move(stopped,p,7,mode,false),p)
    }
  }
})

test('玩家横穿时提前让行，等待期间没有越过行人，过街后恢复',()=>{
  const {flow,put,agents:[car],obstacle}=straight('car')
  put(car,8)
  let yielded=false
  for(let i=0;i<140;i++){
    const side=-2.4+i*.075,p=at(obstacle,0,side)
    flow.update(1/30,p)
    if(car.brake&&side<-.98)yielded=true
    if(Math.abs(side)<.8)assert.ok(progress(car.p,p)>car.half)
  }
  assert.ok(yielded)
  assert.ok(progress(obstacle,car.p)>3)
})

test('门口被礼让车辆占用时先到空处避让，车辆驶离后步行抵达',()=>{
  for(const dt of [.0333,.04,.083,.12]){
    const {flow,put,agents:[car]}=straight('car')
    put(car,8)
    car.v=0
    const goal=at(car.p,.4,.56),start=at(car.p,1.57,.35)
    const trip={mode:'walk',point:start,path:[goal]}
    for(let t=0;t<10&&trip.path.length;t+=dt){
      const before=trip.point
      advanceTrip(trip,flow.move,dt,modes)
      flow.update(dt,trip.point,travelMode(trip))
      assert.ok(dist(before,trip.point)<=modes.walk[1]*dt+.01)
      assert.ok(dist(car.p,trip.point)>car.width+.32)
      assert.ok(block.project(trip.point).d<2.5)
    }
    assert.ok(car.travelled>3)
    assert.deepEqual(trip.point,goal)
  }
})

test('自动出行绕开慢车和行人，凤山转弯、公交进站和斜街绕行可到达',()=>{
  for(const dt of [.04,.083,.12]){
    for(const [source,dest,mode] of [
      ['home','in77','bus'],['home','in77','bike'],['home','hefang','walk'],
      ['home','wushan','bike'],['in77','home','bus'],['fengshan','hubin','walk'],
      ['hefang','station','bike'],['plot','hefang','ebike'],['theatre','damanong','walk']
    ]){
      const start=world.places[source].curb,end=world.places[dest]
      const flow=createTraffic(world,start)
      const raw=world.route(start,end.point,mode==='bus')
      const trip={mode,point:start,path:streetRoute(world,raw,mode,start,end)}
      const label=source+' → '+dest+' '+mode+' @ '+dt
      for(let t=0;trip.path.length&&t<35;t+=dt){
        const before=trip.point
        advanceTrip(trip,flow.move,dt,modes)
        flow.update(dt,trip.point,travelMode(trip))
        assert.ok(world.project(trip.point).d<2.5,label)
        assert.ok(dist(before,trip.point)<=modes[mode][1]*dt+.02,label)
        for(const a of flow.agents)assert.ok(dist(a.p,trip.point)>.53,label+' '+a.k)
      }
      assert.deepEqual(trip.point,end.curb,label)
    }
  }
})
