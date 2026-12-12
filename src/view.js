import {boatTracks} from './cities/waters.js'
import {outdoorPhoto} from './photos.js'
import * as T from 'three'
import {scenery} from './cities/scenery.js'
import {traveller} from './vehicles.js'
import {createTraffic} from './traffic.js'
import {mix,clamp,dist} from './world.js'
function free(root){
  root?.traverse(o=>{
    if(o.isInstancedMesh)o.dispose()
    o.geometry?.dispose()
    o.material?.map?.dispose()
    o.material?.dispose()
  })
  root?.removeFromParent()
}
const vec=new T.Vector3()
const sunDay=0xffe1b3
export function createView(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:false})
  const scene=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,.1,460)
  const perspective=new T.PerspectiveCamera(37,1,.08,500)
  const volume=new T.Frustum(),vp=new T.Matrix4(),ray=new T.Raycaster(),haze=new T.Fog(0xd3d8cd,35,90)
  let camera=ortho
  const light=new T.DirectionalLight(sunDay,2.08)
  const ambient=new T.HemisphereLight(0xfffeff,0xffecd4,1.98)
  light.position.set(-66,79,39);light.castShadow=true
  Object.assign(light.shadow.camera,{left:-87,right:87,top:82,bottom:-82,near:.5,far:230})
  light.shadow.mapSize.setScalar(innerWidth>760?2048:1024)
  light.shadow.bias=-.00028;light.shadow.normalBias=.075;light.shadow.radius=2
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false
  scene.add(ambient,light)
  scene.background=new T.Color(0xd3d8cd)
  let flow,lastT=0,actorClock=0,prevPos=null
  let w,h,ratio,layer,world,actor,routeLine,ring,indoor,traffic,coords=[],lastMode='',currentAge=0,roomKey=0
  let camX=-32,camZ=-4,span=94,pitch=.74,yaw=0,photos=false
  function resize(){
    w=window.innerWidth;h=window.innerHeight;ratio=w/h
    renderer.setPixelRatio(Math.min(devicePixelRatio,Math.max(1,Math.min(2,Math.sqrt(2400000/(w*h))))))
    renderer.setSize(w,h,false)
  }
  resize()
  function load(area,s){
    free(layer);free(traffic)
    if(world?.year!==area.year){lastMode='';free(actor);actor=null}
    world=area;layer=scenery(world,s);scene.add(layer)
    renderer.shadowMap.needsUpdate=true
    traffic=new T.Group();coords=[];scene.add(traffic)
    function extra(k,path,period,scale){
      const obj=traveller(k,area.year,30);obj.scale.setScalar(scale)
      traffic.add(obj);coords.push({obj,k,path,period})
    }
    boatTracks.forEach((track,i)=>extra('boat',track,30+i*7,i<3?.8:1.32))
    flow=createTraffic(world,s.pos)
    for(const a of flow.agents){
      const obj=traveller(a.k,area.year,a.id%6===3?66:30,1+a.id%7)
      obj.scale.setScalar(a.scale)
      traffic.add(obj);coords.push({obj,k:a.k,agent:a})
    }
    if(!ring){
      ring=new T.Group();scene.add(ring)
      for(const [r0,r1,color] of [[.78,.834,0xffedb2],[.88,.902,0xffedb2]]){
        const m=new T.Mesh(new T.RingGeometry(r0,r1,36),new T.MeshBasicMaterial({color,side:T.DoubleSide}))
        m.rotation.x=-Math.PI/2;ring.add(m)
      }
    }
  }
  function focus([x,z],width,instant=false,angle=0,tilt=.76,dt=.016,framing=null){
    const t=instant?1:1-Math.exp(-dt*6.6)
    span+=(width-span)*t;camX+=(x-camX)*t;camZ+=(z-camZ)*t;yaw+=(angle-yaw)*t;pitch+=(tilt-pitch)*t
    camera=indoor?ortho:perspective
    const range=indoor?125:span/(2*Math.tan(perspective.fov*Math.PI/360)*ratio)
    if(indoor){
      ortho.left=-span/2;ortho.right=span/2;ortho.top=span/(ratio*2);ortho.bottom=-ortho.top
    }else{
      // Tall screens need a greater camera distance for a district-wide
      // shot. Keep the whole map in the frustum without reducing precision
      // in street-level views.
      perspective.near=Math.max(.08,range-260)
      perspective.far=Math.max(500,range+260)
      perspective.aspect=ratio
      // Frame the building in the unobstructed part of the viewport.
      if(framing)perspective.setViewOffset(w,h,framing.dx,framing.dy,w,h)
      else if(perspective.view?.enabled)perspective.clearViewOffset()
      haze.near=range*.86
      haze.far=range+(framing?14:Math.min(76,Math.max(26,range*.96)))
    }
    scene.fog=indoor?null:haze
    const yt=indoor?1.45:framing?.height??.6
    camera.position.set(camX+range*Math.sin(yaw)*Math.cos(pitch),yt+range*Math.sin(pitch),camZ+range*Math.cos(yaw)*Math.cos(pitch))
    camera.lookAt(camX,yt,camZ);camera.updateProjectionMatrix();camera.updateMatrixWorld()
  }
  function screen(x,y,z){
    vec.set(x,y,z).project(camera);return [(vec.x+1)*w/2,(1-vec.y)*h/2]
  }
  function pick(x,y){
    ray.setFromCamera({x:x/w*2-1,y:1-y/h*2},camera)
    const p=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),vec)
    return p?[p.x,p.z]:[camX,camZ]
  }
  function homeItem(x,y){
    if(!indoor?.userData.layout)return
    ray.setFromCamera({x:x/w*2-1,y:1-y/h*2},camera)
    return ray.intersectObject(indoor,true)[0]?.object.userData.itemId
  }
  function line(start,path){
    free(routeLine);routeLine=null
    if(!path.length)return
    const pts=[start,...path].map(([x,z])=>new T.Vector3(x,.17,z))
    routeLine=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineDashedMaterial({color:0xfff293,dashSize:.7,gapSize:.3}))
    routeLine.computeLineDistances();scene.add(routeLine)
  }
  async function enter(kind,design){
    const token=++roomKey
    if(kind){
      const [mod,image]=await Promise.all([
        design?import('./home/room.js'):import('./interiors.js'),
        outdoorPhoto(kind)
      ])
      if(token!==roomKey)return false
      const next=design?mod.buildRoom(design):mod.interior(kind,world.year)
      if(next.userData.outdoor){
        const texture=new T.Texture(image)
        const aspect=image.naturalWidth/image.naturalHeight
        if(aspect<2){texture.repeat.y=aspect/2;texture.offset.y=(1-texture.repeat.y)*.5}
        else{texture.repeat.x=2/aspect;texture.offset.x=(1-texture.repeat.x)*.5}
        texture.needsUpdate=true
        texture.colorSpace=T.SRGBColorSpace
        const backdrop=new T.Mesh(new T.PlaneGeometry(14.5,7.25),new T.MeshBasicMaterial({map:texture}))
        backdrop.position.set(0,3.61,-4.18);next.add(backdrop)
      }
      free(indoor);indoor=next;scene.add(indoor)
    }else{free(indoor);indoor=null}
    const size=design?8.5:87
    Object.assign(light.shadow.camera,{left:-size,right:size,top:size,bottom:-size})
    light.shadow.camera.updateProjectionMatrix()
    light.shadow.normalBias=design?.018:.075
    light.target.position.set(design?5:0,0,design?4:0)
    light.target.updateMatrixWorld()
    if(design)light.position.set(-1,12,-.5)
    else light.position.set(-66,79,39)
    scene.background.set(design?0x243d3a:kind?0x313e3a:0xd3d8cd)
    renderer.shadowMap.needsUpdate=true
    return true
  }
  const sight=new T.Ray(),head=new T.Vector3(),hit=new T.Vector3()
  function draw(t,state,mode,pos,facing,moving,cover,inspect=false){
    if(lastMode!==mode||currentAge!==state.age){
      free(actor);actor=traveller(mode,world.year,state.age);scene.add(actor);lastMode=mode;currentAge=state.age
    }
    const dt=clamp(t-lastT,0,.125);lastT=t
    const dim=indoor||cover?0:clamp((state.minute-1000)/300,0,1)
    const residential=!!indoor?.userData.layout
    light.color.set(sunDay).lerp(new T.Color(0xff974e),dim);light.intensity=2.09-dim*1.65
    ambient.intensity=(indoor?1.8:1.58)-dim*.74;ambient.color.set(0xe0edfc).lerp(new T.Color(0x7291cd),dim)
    ambient.groundColor.set(residential?0xe1c3a1:0xa89682)
    if(residential){
      ambient.color.set(0xfff6ec);ambient.intensity=2.03
      light.color.set(0xffebce)
    }
    haze.color.set(0xd3d8cd).lerp(new T.Color(0x333953),dim)
    if(!indoor)scene.background.copy(haze.color)
    layer.visible=traffic.visible=!indoor
    actor.visible=!cover&&!inspect;ring.visible=!indoor&&!cover&&!inspect
    actor.position.set(pos[0],residential?.02:.044,pos[1])
    const stride=prevPos?dist(pos,prevPos):0
    const turn=Math.atan2(Math.sin(facing-actor.rotation.y),Math.cos(facing-actor.rotation.y))
    actor.rotation.y+=stride>3||!prevPos?turn:clamp(turn,-dt*9,dt*9)
    if(moving)actorClock+=Math.min(dt*1.76,stride/(mode==='walk'?1.74:4.65))
    prevPos=[...pos]
    actor.scale.setScalar(residential?.8:indoor?.71:(mode==='bus'? .57:mode==='boat'?1.1:.66))
    ring.position.set(pos[0],.115,pos[1]);ring.scale.setScalar(1+.08*Math.sin(t*4))
    actor.userData.tick?.(moving&&mode!=='boat'?actorClock:t,moving)
    if(!indoor)flow.update(dt,pos,mode)
    if(!indoor)coords.forEach(({obj,k,path,period,agent:a},i)=>{
      if(a){
        obj.position.set(a.p[0],.032,a.p[1]);obj.rotation.y=a.angle
        obj.userData.brake?.(a.brake)
        obj.userData.tick?.(a.phase+i*.402,a.v>.08)
        obj.visible=span>75||dist(a.p,[camX,camZ])<span*1.35
        return
      }
      const [start,end]=path,phase=t/period*Math.PI*2+i*1.84
      const [x,z]=mix(start,end,.5-.5*Math.cos(phase))
      const angle=Math.atan2(end[0]-start[0],end[1]-start[1])
      const side=1.12*Math.sin(phase)
      obj.position.set(x+side*Math.cos(angle),.12+Math.sin(i+t*3)*.045,z-side*Math.sin(angle))
      obj.rotation.y=angle+Math.atan2(1.12*Math.cos(phase),dist(start,end)*.5*Math.sin(phase))
      obj.userData.tick?.(t,true)
    })
    if(!indoor){
      layer.userData.tick(t,dim,coords)
      // Keep all the shadow casters for the single baked shadow pass.
      volume.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      const full=renderer.shadowMap.needsUpdate
      head.set(pos[0],1.35,pos[1])
      sight.origin.copy(camera.position)
      sight.direction.subVectors(head,camera.position).normalize()
      const maxD=camera.position.distanceTo(head)-.4
      for(const mesh of layer.children){
        const all=mesh.userData.instances
        if(!all)continue
        let n=0
        for(const item of all){
          if(!full&&!volume.intersectsSphere(item.ball))continue
          if(mesh.name!=='wujiang'&&!full&&!inspect&&!cover&&span<85&&sight.intersectBox(item.box,hit)&&hit.distanceTo(camera.position)<maxD)continue
          mesh.setMatrixAt(n++,item.matrix)
        }
        mesh.count=n;mesh.visible=n!==0;mesh.instanceMatrix.needsUpdate=true
        if(n&&!full&&mesh.userData.projectPhoto){
          mesh.userData.projectPhoto();delete mesh.userData.projectPhoto
        }
      }
    }
    renderer.render(scene,camera)
  }
  async function street(){
    const {streetScene}=await import('./cities/wujiang-walk.js')
    renderer.shadowMap.needsUpdate=true
    return streetScene(renderer,root=>{
      free(root)
      renderer.shadowMap.needsUpdate=true
    })
  }
  return {street,load,draw,focus,screen,pick,homeItem,line,enter,resize,move:(...args)=>flow.move(...args),get ratio(){return ratio},get span(){return span},
    get spots(){return indoor?.userData?.spots||[]},
    get heights(){return layer?.userData.heights},stats:()=>({vehicles:flow?.agents.filter(a=>a.brake).length,...renderer.info.render,...renderer.info.memory,slots:layer?.userData.slots.length||0,facades:layer?.children.filter(m=>m.isInstancedMesh&&m.material.map).map(m=>m.name)||[]})}
}
