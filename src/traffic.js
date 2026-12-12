import {clamp,dist,mix} from './world.js'

const plus=(p,v,d)=>[p[0]+v[0]*d,p[1]+v[1]*d]
const direction=(p,q)=>{const d=dist(p,q)||1;return [(q[0]-p[0])/d,(q[1]-p[1])/d]}
const right=v=>[-v[1],v[0]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]
const delta=(p,q)=>[q[0]-p[0],q[1]-p[1]]
const signAngle=(p,q)=>Math.atan2(q[0]-p[0],q[1]-p[1])
const mod=(x,n)=>(x%n+n)%n
const motor=k=>k==='car'||k==='bus'

// Offset connected segments onto the right side of the street. A quadratic
// curve with tangents on the adjoining lanes makes the turn continuous.
function corner(a,p,b,offset){
  const u=direction(a,p),v=direction(p,b)
  const cross=u[0]*v[1]-u[1]*v[0],cos=dot(u,v)
  const inset=offset*cross/Math.max(.45,1+cos)
  const control=plus(plus(p,right(u),offset),u,-inset)
  if(cos>.9999)return [control]
  const radius=Math.min(Math.min(dist(a,p),dist(p,b))*.35,Math.max(.38,1.78-inset))
  const start=plus(control,u,-radius),end=plus(control,v,radius)
  return Array.from({length:13},(_,j)=>{
    const t=j/12
    return mix(mix(start,control,t),mix(control,end,t),t)
  })
}
export function travelLane(world,raw,mode){
  const points=raw.filter((p,i)=>!i||dist(p,raw[i-1])>.001)
  if(points.length<2||mode==='boat')return points
  const offset=mode==='walk'?1.62:mode==='bus'?.69:1.07
  const lane=i=>world.project(mix(points[i],points[i+1],.5)).path?.36:offset
  const out=[points[0]]
  for(let i=0;i<points.length;i++){
    const p=points[i],a=points[i-1],b=points[i+1]
    if(!a||!b){
      const q=a||b,d=dist(p,q)
      if(d>3.4){
        const vec=direction(a||p,b||p)
        out.push(plus(plus(p,vec,(a?-1:1)*Math.min(2.2,d*.29)),right(vec),lane(a?i-1:i)))
      }
    }else if(Math.min(dist(a,p),dist(p,b))>3.4 && dot(direction(a,p),direction(p,b))>-.8){
      out.push(...corner(a,p,b,Math.min(lane(i-1),lane(i))))
    }else out.push(p)
  }
  out.push(points.at(-1))
  return out
}

// The first and last few metres link the road graph to the pavement by the
// door. Travellers approach the door on foot after leaving a bus.
export function streetRoute(world,raw,mode,start,place){
  if(mode==='boat')return travelLane(world,raw,mode)
  const points=raw.filter((p,i)=>!i||dist(raw[i-1],p)>.001)
  if(points.length>2&&dist(points[0],points[1])<3.35)points.shift()
  const route=travelLane(world,points,mode)
  if(route.length>1&&dist(start,route[0])<3.4)route.shift()
  if(place){
    while(route.length&&dist(place.point,route.at(-1))<2.16)route.pop()
    route.push([...place.curb])
  }
  return route
}

export function travelMode(trip){
  return trip.mode==='bus'&&trip.path.length===1?'walk':trip.mode
}

export function advanceTrip(trip,move,dt,speeds){
  const before=trip.point
  let heading
  while(dt>1e-6&&trip.path.length){
    const mode=travelMode(trip),speed=speeds[mode][1]
    const point=trip.point,goal=trip.path[0],d=dist(point,goal)
    const next=move(point,goal,Math.min(speed*dt,d),mode)
    const moved=dist(point,next),remaining=dist(next,goal)
    if(moved>.001)heading=signAngle(point,next)
    const arrived=remaining<.01
    trip.point=arrived?[...goal]:next
    // A point sampled from a curve can be occupied. Follow the next tangent
    // from our current position, never snap a traveller through an obstacle.
    if(!arrived){
      if(trip.path.length>1&&mode!=='bus'&&remaining<2.75&&remaining>d-.2*Math.min(speed*dt,d))trip.path.shift()
      break
    }
    trip.path.shift()
    dt-=d/speed
  }
  return {moving:dist(before,trip.point)>.001,heading}
}

// From the player's perspective each road user is an oriented capsule. Use
// small swept steps, including at low frame rates. A passenger bus queues;
// on foot or on two wheels we may pass on the free side of the pavement.
function clearance(p,b){
  const f=[Math.sin(b.angle),Math.cos(b.angle)]
  const segment=b.half-b.width
  return dist(p,plus(b.p,f,clamp(dot(delta(b.p,p),f),-segment,segment)))-b.width
}
export function moveOnStreet(world,agents,from,goal,budget,mode,auto=true){
  if(mode==='boat')return dist(from,goal)<=budget?goal:plus(from,direction(from,goal),budget)
  const bus=mode==='bus',radius=bus ? .58 : .30
  const forward=bus?.97:mode==='walk'?0:.4
  let p=from
  const nearby=agents.filter(b=>dist(from,b.p)<budget+5)
  if(!nearby.length){
    const direct=dist(from,goal)<=budget?goal:plus(from,direction(from,goal),budget)
    if(world.project(direct).d<2.38)return direct
  }
  while(budget>1e-5){
    const d=dist(p,goal)
    if(d<1e-5)return goal
    const stride=Math.min(.18,budget,d),heading=direction(p,goal),n=right(heading)
    const candidates=auto&&!bus?[0,.38,-.38,.77,-.77,1.19,-1.19,1.57,-1.57]:[0]
    let best=-Infinity,next
    for(const a of candidates){
      const v=a===0?heading:plus([heading[0]*Math.cos(a),heading[1]*Math.cos(a)],n,Math.sin(a))
      const q=a===0&&stride>=d?goal:plus(p,v,stride)
      let score=Math.cos(a)
      if(score<=best)continue
      if(world.project(q).d>2.38&&world.project(q).d>=world.project(p).d)continue
      for(const b of nearby){
        if(dot(delta(p,b.p),v)<-b.half)continue
        // An agent already alongside must not trap us when moving away.
        if(forward&&clearance(q,b)<radius+.075&&clearance(q,b)<clearance(p,b)-1e-6){score=-Infinity;break}
        const before=clearance(plus(p,v,forward),b)
        const after=clearance(plus(q,v,forward),b)
        if(after<=radius+.075&&after<before-1e-6){score=-Infinity;break}
        if(after>=before||bus||!auto)continue
        const look=clearance(plus(q,v,forward+Math.min(.68,d-stride)),b)
        score-=Math.max(0,radius+.17-look)*2.6
      }
      if(score>best){best=score;next=q}
    }
    if(!next)break
    p=next;budget-=stride
    if(p===goal)return goal
  }
  return p
}

// A closed polyline is parameterised by arc length, never by elapsed wall time.
function circuit(nodes,ids,lane){
  const parts=[],stops=[]
  let length=0,last
  function append(p){
    if(last&&dist(last,p)>1e-5){
      const d=dist(last,p)
      parts.push({start:length,end:length+d,a:last,b:p})
      length+=d
    }
    last=p
  }
  ids.forEach((id,i)=>{
    const p=nodes[id],curve=corner(nodes[ids[mod(i-1,ids.length)]],p,nodes[ids[(i+1)%ids.length]],lane)
    curve.forEach((q,j)=>{
      append(q)
      if(j===(curve.length-1)/2)stops.push({id,at:length,turn:curve.length>1})
    })
  })
  append(parts[0].a)
  function at(s){
    s=mod(s,length)
    let lo=0,hi=parts.length-1
    while(lo<hi){const m=(lo+hi)>>1;if(parts[m].end<s)lo=m+1;else hi=m}
    const t=parts[lo]
    return mix(t.a,t.b,(s-t.start)/(t.end-t.start))
  }
  return {at,stops,length}
}

const itineraries=[
  'a b c d plot h home g in77 hubin',
  'c g k market home d',
  'home h theatre market',
  'g in77 hutang k',
  'j hefang hutang damanong wushan',
  'k station l market',
  'd home market theatre h plot',
  'g home h i f plot d c',
  'damanong station k hutang',
  'a hubin in77 b',
  'home g c d',
  'station damanong fengshan n'
]

export function createTraffic(world,origin){
  const agents=[],reservations=new Map()
  let lastPlayer=origin
  function put(k,route,fraction,speed,scale,reverse=false){
    const ids=itineraries[route].split(' ')
    if(reverse)ids.reverse()
    for(let i=0;i<ids.length;i++){
      if(!world.links[ids[i]].some(([id,,path])=>id===ids[(i+1)%ids.length]&&!path))throw Error('车道未连接 '+ids[i])
    }
    const walk=k==='walk'
    const road=circuit(world.nodes,ids,walk?1.68:k==='bike'?1.12:.675)
    let s=road.length*fraction
    for(let i=0;i<30;i++){
      if(dist(road.at(s),origin)>4.3&&agents.every(o=>dist(o.p,road.at(s))>4))break
      s+=3.2
    }
    const half=k==='bus'?1.57:k==='car'?1.04:walk?.22:.82
    const width=k==='bus'?.61:k==='car'?.49:walk?.22:.28
    const agent={id:agents.length,k,walk,road,s,half,width,scale,speed,v:speed*.56,
      p:road.at(s),angle:signAngle(road.at(s-.12),road.at(s+.12)),side:0,phase:0,travelled:0}
    agents.push(agent)
  }
  put('bus',0,.13,4.5,.56)
  ;[1,2,3,4,5,6,7,8,9,10,11,0,7].forEach((r,i)=>put('car',r,(i*.417+.17)%1,4.15+(i%4)*.32,.63,i%3===1))
  ;[0,3,4,5,6,7,8,9,10,1,2,11].forEach((r,i)=>put('walk',r,(i*.277+.04)%1,1.13+(i%4)*.126,.58+i%3*.024,!!(i%2)))
  ;[1,4,7,5].forEach((r,i)=>put('bike',r,(i*.34+.21)%1,2.28+i*.21,.55))
  function step(dt,player,velocity,mode){
    // The first vehicle to reach an intersection reserves it until its tail
    // clears. Give an approaching pedestrian or rider priority over a turn.
    for(const [id,o] of reservations)if(dist(world.nodes[id],o.p)>4.6+o.half)reservations.delete(id)
    for(const a of agents){
      const {road,s}=a
      const ahead=road.stops.map(j=>({...j,d:mod(j.at-s,road.length)})).sort((x,y)=>x.d-y.d)[0]
      a.node=ahead
      if(motor(a.k)&&ahead.d<4.35+a.half&&!reservations.has(ahead.id))reservations.set(ahead.id,a)
    }
    const avatar={p:player,velocity,width:mode==='bus'?.72:mode==='walk'?.32:.41,half:mode==='bus'?1.8:mode==='walk'?.32:.87,k:mode,player:true}
    for(const a of agents){
      const {p,s,road,v,walk,half,width,node}=a
      const heading=direction(road.at(s-.12),road.at(s+.12)),normal=right(heading)
      let target=a.speed,side=0,limit=Infinity
      const yieldTo=(gap,reason,otherSpeed=0)=>{
        const bound=Math.sqrt(otherSpeed**2+2*(walk?2.8:4.5)*Math.max(0,gap))
        if(bound<target){target=bound;a.reason=reason}
        limit=Math.min(limit,Math.max(0,gap)+otherSpeed*dt)
      }
      a.reason=''
      if(motor(a.k)){
        if(node.d<8&&node.d>half+2.4&&dist(player,world.nodes[node.id])<1.16&&Math.hypot(...velocity)<.22)
          yieldTo(node.d-half-2.45,'player')
        if(node.turn&&node.d<4.5)target=Math.min(target,2.06)
        if(node.d<9&&reservations.has(node.id)&&reservations.get(node.id)!==a)
          yieldTo(node.d-half-2.62,'junction')
      }
      for(const b of [avatar,...agents]){
        if(a===b||dist(p,b.p)>12)continue
        const rel=delta(p,b.p),along=dot(rel,heading),lateral=dot(rel,normal)
        const u=b.velocity||[Math.sin(b.angle)*b.v,Math.cos(b.angle)*b.v]
        const forward=dot(u,heading),cross=dot(u,normal)
        const vulnerable=b.player||b.walk||b.k==='bike'
        const margin=width+b.width+(vulnerable?.16:.075)
        if(along<-.04)continue
        if(walk&&!b.player&&(!b.walk||b.id>a.id))continue
        if(walk&&along<2.15&&Math.abs(lateral)<margin+.05){
          // Step aside, staying on the pavement; if boxed in, wait.
          const desired=lateral>0?-.39:.61
          side=desired
          if(along<.7&&Math.abs(lateral)<width+b.width+.035)yieldTo(along-.58,'give-way')
          continue
        }
        if(walk)continue
        const closing=v-forward
        const horizon=clamp((along*closing-lateral*cross)/(closing**2+cross**2+.001),0,1.65)
        const crossing=Math.abs(cross)>.18&&Math.abs(lateral+cross*horizon)<margin&&Math.abs(along-closing*horizon)<half+b.width+.6
        const arc=road.at(s+Math.min(7,along))
        const inTurn=node.turn&&node.d<4.8&&dist(arc,b.p)<margin+.36
        if(Math.abs(lateral)>margin&&!crossing&&!inTurn)continue
        if(vulnerable){
          if(a.k==='bike'&&!b.player&&b.k==='bike'&&b.id>a.id)continue
          if(a.k==='bike'&&Math.abs(lateral)>.52&&!crossing)continue
          const gap=along-half-(crossing?b.width:b.half)-.51
          yieldTo(gap,b.player?'player':'pedestrian',crossing?0:Math.max(0,forward)*.72)
        }else{
          if(a.k==='bike'&&b.v<.4&&b.reason==='pedestrian')continue
          if(forward<-.35&&Math.abs(lateral)>.92)continue
          const aligned=Math.cos(b.angle-a.angle)>.73
          if(!aligned&&reservations.get(b.node.id)===a)continue
          if(!aligned&&reservations.get(node.id)===a&&dist(p,b.p)>half+b.half+.5)continue
          yieldTo(along-half-(aligned?b.half:b.width)-.55,'queue',aligned?Math.max(0,forward)*.78:0)
        }
      }
      const dv=clamp(target-v,-dt*(walk?3.7:6.2),dt*(walk?1.6:2.4))
      a.nextV=Math.min(v+dv,limit/dt)
      a.brake=a.nextV+1e-4<v||a.nextV<.12
      a.nextSide=clamp(a.side+clamp(side-a.side,-dt*.94,dt*.94),-.39,.61)
    }
    for(const a of agents){
      a.v=a.nextV
      const ds=a.v*dt
      a.s=mod(a.s+ds,a.road.length);a.travelled+=ds
      const now=a.road.at(a.s),next=a.road.at(a.s+.18)
      const slide=right(direction(now,next)),p=plus(now,slide,a.nextSide)
      const desired=signAngle(a.p,p)
      if(dist(a.p,p)>.0001)a.angle+=clamp(Math.atan2(Math.sin(desired-a.angle),Math.cos(desired-a.angle)),-dt*4.2,dt*4.2)
      a.p=p;a.side=a.nextSide
      a.phase+=ds/(a.walk?1.42:3.6)
    }
  }
  function update(dt,player,mode='walk'){
    dt=clamp(dt,0,.15)
    if(!dt)return
    if(dist(lastPlayer,player)>dt*22+.01)lastPlayer=player
    const velocity=delta(lastPlayer,player).map(v=>v/dt)
    const n=Math.ceil(dt*30)
    for(let i=1;i<=n;i++)step(dt/n,mix(lastPlayer,player,i/n),velocity,mode)
    lastPlayer=[...player]
  }
  return {agents,update,move:(...args)=>moveOnStreet(world,agents,...args)}
}
