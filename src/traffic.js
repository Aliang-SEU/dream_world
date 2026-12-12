import {clamp,dist,mix} from './world.js'

const plus=(p,v,d)=>[p[0]+v[0]*d,p[1]+v[1]*d]
const direction=(p,q)=>{const d=dist(p,q)||1;return [(q[0]-p[0])/d,(q[1]-p[1])/d]}
const right=v=>[-v[1],v[0]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]
const delta=(p,q)=>[q[0]-p[0],q[1]-p[1]]
const signAngle=(p,q)=>Math.atan2(q[0]-p[0],q[1]-p[1])
const mod=(x,n)=>(x%n+n)%n
const motor=k=>k==='car'||k==='bus'

// Intersect the right-hand lane offsets, reducing the miter on tight
// bends. The control points of two consecutive turns must stay in order.
function bend(a,p,b,offset){
  const u=direction(a,p),v=direction(p,b)
  const cross=u[0]*v[1]-u[1]*v[0],cos=dot(u,v)
  const span=Math.min(dist(a,p),dist(p,b))*.46
  const slope=cross/Math.max(.08,1+cos)
  if(slope>0)offset=Math.min(offset,Math.max(0,span-.42)/slope)
  if(slope<0)offset=Math.min(offset,2.42/Math.hypot(1,slope))
  const inset=offset*slope
  return {control:plus(plus(p,right(u),offset),u,-inset),inset,u,v,span}
}
function curve({control,inset,u,v,span}){
  const cos=dot(u,v)
  if(cos>.9999)return [control]
  const radius=Math.min(span,Math.max(.38,.30/(1+cos),1.78-inset))
  const start=plus(control,u,-radius),end=plus(control,v,radius)
  const steps=cos<-.5?24:12
  return Array.from({length:steps+1},(_,j)=>{
    const t=j/steps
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
      const turn=bend(a,p,b,Math.min(lane(i-1),lane(i)))
      turn.span-=turn.inset
      out.push(...curve(turn))
    }else out.push(p)
  }
  out.push(points.at(-1))
  return out
}

// The first and last few metres link the road graph to the pavement by the
// door. Walk between the stop and the bus at either end of the trip.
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
  return trip.mode==='bus'&&(trip.path.length===1||trip.path.length===trip.boardAt)?'walk':trip.mode
}

export function advanceTrip(trip,move,dt,speeds){
  const before=trip.point
  if(trip.mode==='bus')trip.boardAt??=trip.path.length
  let heading
  while(dt>1e-6&&trip.path.length){
    const mode=travelMode(trip)
    const point=trip.point,goal=trip.path[0],d=dist(point,goal)
    // A bus waits for moving traffic. If both parties have stopped, allow
    // a low-speed manoeuvre around the stationary queue on the same street.
    if(trip.watch?.goal!==goal)trip.watch={goal,anchor:point,best:d,time:0}
    const watch=trip.watch
    if(!watch.via&&watch.best>d+.12){watch.best=d;watch.time=0;watch.checked=0}
    watch.time+=dt
    const passing=watch.time>1.2||!!watch.via
    const speed=passing?Math.min(speeds[mode][1],2.5):speeds[mode][1]
    const next=move(point,goal,Math.min(speed*dt,passing?Infinity:d),mode,true,passing?watch:null)
    const moved=dist(point,next),remaining=dist(next,goal)
    if(moved>.001)heading=signAngle(point,next)
    const arrived=remaining<.01
    trip.point=arrived?[...goal]:next
    // A point sampled from a curve can be occupied. Follow the next tangent
    // from our current position, never snap a traveller through an obstacle.
    if(!arrived){
      if(!watch.via&&trip.path.length>1&&(mode!=='bus'||passing)&&remaining<2.75&&remaining>d-.2*Math.min(speed*dt,d))trip.path.shift()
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
// Test wide turns first, then finer gaps in a queue, on both sides.
const turnOptions=[4,8,12,16,2,6,10,14,1,3,5,7,9,11,13,15]
  .flatMap(i=>i===16?[Math.PI]:[i*Math.PI/16,-i*Math.PI/16])
// A side step can land us outside the tangent of a sharp bend. Reacquire
// the road centreline there instead of walking into the edge indefinitely.
function detour(world,nearby,start,goal,radius,anchor){
  function clear(a,b){
    const d=dist(a,b),v=direction(a,b)
    for(let i=1,n=Math.ceil(Math.min(d,5)/.2);i<=n;i++){
      const p=plus(a,v,Math.min(d,5)*i/n)
      if(world.project(p).d>2.37)return false
      for(const other of nearby)if(clearance(p,other)<radius+.078&&clearance(p,other)<clearance(a,other))return false
    }
    return true
  }
  if(clear(start,goal))return
  const v=direction(start,goal)
  let refuge
  for(const r of [1,2,3,4]){
    for(const angle of turnOptions){
      const p=plus(plus(start,v,r*Math.cos(angle)),right(v),r*Math.sin(angle))
      if(!clear(start,p))continue
      if(clear(p,goal))return p
      // If a yielding vehicle is already across our destination, step
      // out of its path first so it can finish crossing and free the curb.
      if(!refuge&&r>=2&&nearby.length&&nearby.every(a=>{
        if(dist(p,a.p)<a.half+1)return false
        const along=dot(delta(a.p,p),[Math.sin(a.angle),Math.cos(a.angle)])
        return dist(p,a.road.at(a.s+clamp(along,0,5)))>a.width+radius+.49
      }))refuge=p
    }
  }
  if(refuge)return refuge
  // A diversion at a fork can put us on a different branch. Rejoin via
  // a connected junction when the direct approach crosses the roadside.
  if(world.project(mix(start,goal,.5)).d>2.37){
    if(dist(start,anchor)>1)return anchor
  }
}
export function moveOnStreet(world,agents,from,goal,budget,mode,auto=true,passing=null){
  if(mode==='boat')return dist(from,goal)<=budget?goal:plus(from,direction(from,goal),budget)
  const bus=mode==='bus',radius=bus ? .58 : .30
  let p=from
  const nearby=agents.filter(b=>dist(from,b.p)<budget+5)
  if(passing){
    if(!passing.checked||passing.time>passing.checked+(passing.via?6:.6)){
      passing.via=detour(world,nearby,from,goal,radius,passing.anchor)
      passing.checked=passing.time
    }
    if(passing.via&&dist(p,passing.via)>.15)goal=passing.via
    else passing.via=null
  }
  if(!nearby.length){
    const direct=dist(from,goal)<=budget?goal:plus(from,direction(from,goal),budget)
    if(world.project(direct).d<2.38)return direct
  }
  while(budget>1e-5){
    const d=dist(p,goal)
    if(d<1e-5)return goal
    const stride=Math.min(.18,budget,d),heading=direction(p,goal),n=right(heading)
    const forward=bus?.97:mode==='walk'?0:Math.min(.4,d-stride)
    const candidates=auto&&(!bus||passing)?[0,.38,-.38,.77,-.77,1.19,-1.19,1.57,-1.57]:[0]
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
        if(after>=before||(bus&&!passing)||!auto)continue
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
  // If a pavement narrows on a short link, follow its actual tangent,
  // not the direction of the original street centreline.
  const bends=ids.map((id,i)=>bend(nodes[ids.at(i-1)],nodes[id],nodes[ids[(i+1)%ids.length]],lane))
  bends.forEach((turn,i)=>{
    const a=bends.at(i-1).control,p=turn.control,b=bends[(i+1)%ids.length].control
    const span=Math.min(dist(a,p),dist(p,b))*.46
    const arc=curve({...turn,span,u:direction(a,p),v:direction(p,b)})
    arc.forEach((q,j)=>{
      append(q)
      if(j===(arc.length-1)/2)stops.push({id:ids[i],at:length,turn:arc.length>1})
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
  function nextStop(s){
    for(const j of stops)if(j.at>=s)return {...j,d:j.at-s}
    return {...stops[0],d:stops[0].at+length-s}
  }
  return {at,stops,length,nextStop}
}

// District data describes each loop once, without repeating its first node.
// Cars, cyclists and pedestrians share the centreline but take different lanes.
const roadCache=new WeakMap()
function getRoad(world,index,lane,reverse){
  const lines=world.circuits
  if(!Array.isArray(lines)||!lines.length)throw Error('街区缺少交通环线')
  const line=lines[index%lines.length]
  if(typeof line!=='string')throw Error('交通环线格式错误 '+index)
  if(!roadCache.has(world))roadCache.set(world,new Map())
  const cache=roadCache.get(world),key=lane+' '+reverse+' '+line
  if(cache.has(key))return cache.get(key)
  const ids=line.trim().split(/\s+/)
  if(ids.length<3)throw Error('交通环线过短 '+line)
  if(reverse)ids.reverse()
  for(let i=0;i<ids.length;i++){
    const a=ids[i],b=ids[(i+1)%ids.length]
    if(!world.links[a]?.some(([id,len,path])=>id===b&&len>0&&!path))throw Error('车道未连接 '+a+' → '+b)
  }
  const road=circuit(world.nodes,ids,lane)
  cache.set(key,road)
  return road
}

export function createTraffic(world,origin){
  const agents=[],reservations=new Map()
  let lastPlayer=origin
  function put(k,route,fraction,speed,scale,reverse=false){
    const walk=k==='walk'
    const road=getRoad(world,route,walk?1.68:k==='bike'?1.12:.675,reverse)
    let s=road.length*fraction
    for(let i=0;i<30;i++){
      if(dist(road.at(s),origin)>4.3&&agents.every(o=>dist(o.p,road.at(s))>4))break
      s+=3.2
    }
    s=mod(s,road.length)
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
  function step(dt,player,velocity,mode,arrival){
    // The first vehicle to reach an intersection reserves it until its tail
    // clears. Give an approaching pedestrian or rider priority over a turn.
    for(const [id,o] of reservations){
      // The next stop line can be only a few metres away. Once past the
      // centre, release the old junction as soon as the tail is clear.
      const reach=o.node.id===id?4.6:2.25
      if(dist(world.nodes[id],o.p)>reach+o.half)reservations.delete(id)
    }
    const waiting=new Map()
    for(const a of agents){
      const ahead=a.road.nextStop(a.s)
      a.node=ahead
      if(!motor(a.k)||ahead.d>=4.35+a.half||reservations.has(ahead.id))continue
      // The first *in line* goes next, independent of the array order.
      const b=waiting.get(ahead.id)
      if(!b||ahead.d-a.half<b.node.d-b.half)waiting.set(ahead.id,a)
    }
    for(const [id,a] of waiting)reservations.set(id,a)
    // Opposite lanes on a short link can both reach the next stop line
    // before vacating the previous junction. Give one vehicle the full
    // crossing; the other still owns its lane and waits behind its line.
    for(const [id,a] of reservations){
      const b=reservations.get(a.node.id)
      if(b&&a.id<b.id&&b.node.id===id)reservations.set(a.node.id,a)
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
        if(a===b||(p[0]-b.p[0])**2+(p[1]-b.p[1])**2>144)continue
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
          const alignment=Math.cos(b.angle-a.angle)
          if(alignment<-.94&&Math.abs(lateral)>margin)continue
          if(forward<-.35&&Math.abs(lateral)>.92)continue
          const aligned=alignment>.73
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
      const s=mod(a.s+ds,a.road.length)
      const now=a.road.at(s),next=a.road.at(s+.18)
      const slide=right(direction(now,next)),p=plus(now,slide,a.nextSide)
      // A lateral avoidance step can cross the player's destination within
      // one low-rate frame. Keep that space clear as well as the swept path.
      if(dist(p,arrival)<a.width+.32&&dist(p,arrival)<dist(a.p,arrival)){
        a.v=0;a.brake=true
        continue
      }
      a.s=s;a.travelled+=ds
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
    for(let i=1;i<=n;i++)step(dt/n,mix(lastPlayer,player,i/n),velocity,mode,player)
    lastPlayer=[...player]
  }
  return {agents,update,move:(...args)=>moveOnStreet(world,agents,...args)}
}
