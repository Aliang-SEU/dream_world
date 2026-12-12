import * as T from 'three'
import {dressBus,dressStation} from './wujiang-decals.js'
import {wujiang} from './wujiang.js'
import {backdrop} from './wujiang-skyline.js'
import {baked} from '../baked.js'
import {traveller} from '../vehicles.js'
import {clamp} from '../world.js'
import {environment,masonry,pavement,planting,parking,glazing} from './wujiang-street.js'

// Coordinates in the road frame: -Z is northwest. The camera is raised
// slightly above pedestrian eye level at the reference panorama position.
const viewpoints=[
  [.59,.89,13,0,.09],
  [4.59,.683,9.92,-.097,.018],
  [3.71,.69,1.16,-1.96,.13],
  [0,.89,5.15,1.39,.07]
]
// All dimensions below are in the street model's frame. Allow space
// for the walker's shoulders on either side of each physical obstacle.
const body=.145
const limits=[
  // Depot columns, pedestrian rail and tree trunks.
  ...[4.809,7.199,9.589].map(z=>[-4.495,-4.339,z-.075,z+.075]),
  [-3.095,-3.055,3.19,11.36],
  ...[[-3.735,4.392],[-3.788,7.817],[-3.85,10.728]].map(([x,z])=>[x-.084,x+.084,z-.084,z+.084]),
  // The raised beds continue behind the first row of parked bicycles.
  [-2.913,-2.385,2.63,16.5],[2.385,2.913,2.63,16.5],
  ...[13.25,15.65].flatMap(z=>[[-3.67,-3.04,z-.07,z+.07],[3.04,3.67,z-.07,z+.07]]),
  // Station enclosure, A marker, bins and the cycle parking strip.
  [3.13,5.8,3.15,6.81],[2.9,3.45,5.88,6.41],[2.95,3.44,6.92,7.21],
  [2.95,4.01,8.46,14.18],
  [5.83,6.63,2.38,3.01]
]
function solid(x,z){
  return limits.some(([x0,x1,z0,z1])=>x>x0-body&&x<x1+body&&z>z0-body&&z<z1+body)
}

function commuters(scene){
  const actors=new T.Group()
  scene.add(actors)
  const movers=[],walkers=[],upper=[],lanes=[-1.74,-.58,.58,1.74]
  function vehicle(lane,z,variant,bus=false,stop=3.18){
    const obj=traveller(bus?'bus':'car',2026,32,variant)
    const x=lanes[lane],cruise=bus?2.62:3.11+.066*variant
    obj.scale.set(...(bus?[.444,.509,.745]:[.424,.401,.459]))
    obj.position.set(x,0,z);obj.rotation.y=Math.PI
    actors.add(obj)
    if(bus)dressBus(obj)
    movers.push({obj,x,z,lane,stop,v:z<0?cruise:0,cruise,half:bus?2.046:.735,r:bus?.489:.342})
  }
  // The bus and white saloon are still at the light. The two other
  // lead cars are clearing the junction, already past the zebra crossing.
  vehicle(0,5.95,0,true,3.904)
  vehicle(1,-.61,0)
  vehicle(2,5.22,0,false,4.485)
  vehicle(3,-2.48,2)
  for(let i=0;i<4;i++){
    vehicle(i,-7-i*3.2,4-i)
    vehicle(i,19+i*2.83,2+i)
    vehicle(i,33+i*2.32,6-i)
    const car=traveller('car',2026,28,2*i)
    car.scale.set(.428,.407,.481);car.rotation.y=i%2?Math.PI*.5:-Math.PI*.5
    car.position.set(-11+i*8,2.219,i%2?1.87:-1.92)
    car.userData.brake(false)
    actors.add(car);upper.push(car)
  }
  // Separate pavement tracks leave the station entrance, bike racks,
  // trees and the pedestrian crossing clear.
  for(const [x,z,variant,min,max] of [
    [-3.42,5,3,2.78,12.74],[-4.13,9.8,4,2.69,15.94],
    [5.43,10.8,1,8.1,17.8],[4.98,13,2,8.1,18.4],
    [-4.04,-12,5,-18,-3],[4.17,-7,6,-17,-3]
  ]){
    const person=traveller('walk',2026,variant===4?66:26,variant)
    person.position.set(x,0,z)
    person.scale.setScalar(.228);actors.add(person)
    walkers.push({person,s:variant%2?1:-1,phase:variant,min,max})
  }
  const bulbs=[0xff3622,0xffb31e,0x34ef9a].map((color,i)=>{
    const bulb=new T.Mesh(new T.SphereGeometry(.048,12,8),new T.MeshBasicMaterial({color}))
    bulb.position.set(.509+.18*i,1.809,3.416);bulb.scale.z=.36
    scene.add(bulb);return bulb
  })
  let t=0
  function tick(dt,x,z){
    t+=dt
    const cycle=t%25,green=cycle>=9&&cycle<22
    bulbs.forEach((bulb,i)=>bulb.visible=i===(green?2:cycle<9?0:1))
    for(const car of movers){
      const {obj,lane,half}=car,front=car.z-half
      let gap=!green&&front>2.97?front-car.stop:Infinity
      if(Math.abs(car.x-x)<car.r+body+.04&&z<front)gap=Math.min(gap,front-z-.49)
      for(const next of movers){
        if(next.lane===lane&&next.z<car.z)gap=Math.min(gap,front-next.z-next.half-.369)
      }
      const target=Math.min(car.cruise,Math.sqrt(5.5*Math.max(0,gap)))
      const slowing=target<car.v
      car.v=clamp(target,car.v-dt*3.85,car.v+dt*1.67)
      if(dt>0)car.v=Math.min(car.v,Math.max(0,gap)/dt)
      car.z-=car.v*dt
      if(car.z< -42)car.z=Math.max(42,...movers.filter(a=>a.lane===lane).map(a=>a.z+6))
      obj.position.z=car.z
      obj.userData.brake(slowing||car.v<.05)
    }
    for(const car of upper){
      car.position.x+=Math.sign(car.rotation.y)*dt*4.48
      if(Math.abs(car.position.x)>36)car.position.x*=-1
    }
    for(const w of walkers){
      const {person}=w,p=person.position
      const next=p.z+w.s*.492*dt
      const distance=Math.hypot(x-p.x,z-next)
      const yielding=distance<.36&&distance<Math.hypot(x-p.x,z-p.z)
      const moving=!yielding&&next>=w.min&&next<=w.max&&!solid(p.x,next)
      if(moving){p.z=next;w.phase+=dt*.78}
      else w.s*=-1
      person.rotation.y=w.s===1?0:Math.PI
      person.userData.tick(w.phase,moving)
    }
  }
  function blocked(x,z){
    return movers.some(a=>Math.abs(a.x-x)<a.r+body&&Math.abs(a.z-z)<a.half+body)||
      walkers.some(({person:{position:p}})=>Math.hypot(x-p.x,z-p.z)<body+.125)
  }
  return {tick,actors,blocked}
}

export function streetScene(renderer,free){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(66,1,.026,135)
  const sun=environment(scene)
  for(const model of [wujiang(true),backdrop()]){
    const mesh=new T.Mesh(baked(model),masonry())
    mesh.scale.y=.72;mesh.name=model.name
    mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)
  }
  pavement(scene);planting(scene);parking(scene)
  dressStation(scene)
  const probe=glazing(scene,renderer)
  const traffic=commuters(scene)
  let x,z,y,yaw,pitch,mag,index,steps=0,disposed=false,friend=null
  // A local encounter is cancelled on exit. Settle the cost only when
  // the friend reaches the top step and waves at the player.
  function meet(done){
    if(friend)return
    const actor=traveller('walk',2026,28,3)
    actor.scale.setScalar(.231)
    traffic.actors.add(actor)
    friend={actor,upper:actor.getObjectByName('arm1'),lower:actor.getObjectByName('forearm1'),time:0,done}
  }
  function greet(dt){
    const f=friend,p=f.actor.position
    f.time+=dt
    const progress=clamp(f.time/1.75,0,1),scaled=clamp((f.time-1.56)*2.8,0,1)
    p.set(4.62,.054+.155*progress,4.35+1.77*progress)
    f.actor.userData.tick(f.time,progress<1)
    f.actor.rotation.y=Math.atan2(x-p.x,z-p.z)*scaled
    const wave=scaled*clamp((4.55-f.time)*2,0,1)
    f.upper.rotation.z=wave*1.53
    f.lower.rotation.z=wave*(1.34+.39*Math.sin(f.time*9))
    if(f.time>2.36&&f.done){const done=f.done;f.done=null;done()}
  }
  function clear(a,b){
    return a>=-4.98&&a<=5.94&&b>=-2.18&&b<=15.9&&!solid(a,b)&&!traffic.blocked(a,b)
  }
  function go(i){
    if(!viewpoints[i])return false
    const [a,height,b,heading,tilt]=viewpoints[i]
    // The road camera can be occupied between visits. Move the camera
    // to the adjoining lane divider without displacing any traffic.
    const safe=[a,a-.59,a+.59,a-.34,a+.34].find(q=>clear(q,b))
    if(safe===undefined)return false
    x=safe;y=height;z=b;yaw=heading;pitch=tilt
    index=i;mag=1;steps=0;return true
  }
  go(0)
  function draw(dt,keys,joy,ratio){
    if(disposed)return
    dt=clamp(dt,0,.12)
    const dx=Number(!!(keys.d||keys.arrowright))-Number(!!(keys.a||keys.arrowleft))+joy[0]
    const dz=Number(!!(keys.s||keys.arrowdown))-Number(!!(keys.w||keys.arrowup))+joy[1]
    const n=Math.hypot(dx,dz)
    if(n>.1&&!friend?.done){
      const d=dt*(keys.shift?2.19:1.24)/Math.max(1,n)
      const count=Math.ceil(n*d/.06)||1
      const sx=d*(Math.cos(yaw)*dx-Math.sin(yaw)*dz)/count
      const sz=d*(Math.cos(yaw)*dz+Math.sin(yaw)*dx)/count
      const lastX=x,lastZ=z
      for(let j=0;j<count;j++){
        if(clear(x+sx,z))x+=sx
        if(clear(x,z+sz))z+=sz
      }
      if(x!==lastX||z!==lastZ){
        y+=(.673-y)*(1-Math.exp(-dt*4.7));steps+=dt
      }
    }
    traffic.tick(dt,x,z)
    if(friend)greet(dt)
    // Preserve horizontal composition in landscape and offer a wider
    // vertical field on phones, without stretching the buildings.
    camera.aspect=ratio
    camera.fov=clamp(360/Math.PI*Math.atan(1.257*mag/Math.max(1.3,ratio)),28,92)
    camera.position.set(x,y+.009*Math.sin(steps*10),z)
    camera.rotation.set(pitch,-yaw,0,'YXZ')
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
  }
  return {go,draw,meet,
    get meeting(){return !!friend},
    get atGate(){return Math.hypot(x-4.44,z-6.94)<3.46&&x>3.05&&z>6.76},
    turn(dx,dy){yaw-=dx*.0041*mag;pitch=clamp(pitch+dy*.0039*mag,-1.24,1.25)},
    zoom(factor){mag=clamp(mag*factor,.48,1.28)},
    stats:()=>({index,x,y,z,yaw,pitch,mag}),
    dispose(){
      if(disposed)return
      disposed=true
      sun.shadow.dispose()
      probe.dispose()
      // Detach the group to release rig textures. Keep its descendants
      // attached during traversal so shadows and brake lamps are freed too.
      traffic.actors.removeFromParent()
      free(traffic.actors)
      free(scene)
    }
  }
}
