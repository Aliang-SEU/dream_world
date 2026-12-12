import * as T from 'three'
import {planFor} from './design.js'
import {canPlace,roomAt,catalog} from './plans.js'
import {shell} from './shell.js'
import {furnishing,disposeRoom} from './room.js'

// The city renderer sleeps while this canvas is open. Redraw only on input.
export function createStage(canvas,{select,move,notify}){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,90)
  const sun=new T.DirectionalLight(0xffebce,2.05)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(innerWidth<720?1024:2048)
  sun.shadow.normalBias=.015;sun.shadow.bias=-.00018
  const fill=new T.DirectionalLight(0xfff4df,.64)
  fill.position.set(5,3,6)
  scene.add(sun,sun.target,fill,new T.HemisphereLight(0xf2f6ff,0xe1c3a1,1.56))
  const focus=new T.Vector3(),ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),0)
  const nodes=new Map()
  const frame=new T.Group()
  const hilite=new T.MeshBasicMaterial({color:0xffde87,transparent:true,opacity:.94,depthTest:false,depthWrite:false})
  for(let k=0;k<4;k++){
    const bar=new T.Mesh(new T.BoxGeometry(),hilite)
    bar.renderOrder=9
    frame.add(bar)
  }
  scene.add(frame)
  let w,h,draft,plan,house,selected,active,skin='',zoom=1,yaw=.29,flat=false,press=null,raf
  function paint(){
    if(raf)return
    raf=requestAnimationFrame(()=>{raf=0;renderer.render(scene,camera)})
  }
  function fit(){
    if(!plan||!w||!h)return
    const pitch=flat?Math.PI/2-.0001:1.01,az=flat?0:yaw
    const c=Math.abs(Math.cos(az)),s=Math.abs(Math.sin(az))
    const wide=plan.width*c+plan.depth*s+.28
    const tall=(plan.width*s+plan.depth*c+.38)*Math.sin(pitch)+2.85*Math.cos(pitch)
    const unit=Math.max(wide/w,tall/h)*(w<550?1.065:1.12)/zoom
    camera.left=-w*unit/2;camera.right=-camera.left
    camera.top=h*unit/2;camera.bottom=-camera.top
    focus.y=flat?0:1.17
    camera.position.set(Math.sin(az)*Math.cos(pitch),Math.sin(pitch),Math.cos(az)*Math.cos(pitch)).multiplyScalar(42).add(focus)
    camera.lookAt(focus);camera.updateProjectionMatrix();camera.updateMatrixWorld()
    paint()
  }
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(Math.max(1,Math.min(2,Math.max(1.25,devicePixelRatio),Math.sqrt(3000000/(w*h)))))
    renderer.setSize(w,h,false);fit()
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas)
  function center(){
    zoom=1;focus.set(plan.width/2,0,plan.depth/2);fit()
  }
  function outline(x,z,width,depth,invalid=false){
    frame.visible=true
    frame.position.set(x,.045,z)
    hilite.color.set(invalid?0xff5b4d:0xffdf89)
    frame.children.forEach((bar,k)=>{
      const side=k%2,v=k>=2?1:-1
      bar.scale.set(side?.034:width,.016,side?depth:.034)
      bar.position.set(side?v*width*.5:0,0,side?0:v*depth*.5)
    })
  }
  function mark(item,invalid=false){
    const {w,d}=catalog[item.kind]
    outline(item.x,item.z,(item.r%2?d:w)+.07,(item.r%2?w:d)+.07,invalid)
  }
  function display(next,itemId,roomId){
    draft=next;selected=itemId;active=roomId
    const layout=planFor(draft)
    const reset=plan!==layout
    if(reset){
      plan=layout;center()
      const cx=plan.width/2,cz=plan.depth/2
      sun.target.position.set(cx,0,cz);sun.position.set(cx-6,12,cz-4.5)
      const edge=Math.hypot(cx,cz)+.7
      Object.assign(sun.shadow.camera,{left:-edge,right:edge,top:edge,bottom:-edge,near:1,far:36})
      sun.shadow.camera.updateProjectionMatrix()
    }
    const key=JSON.stringify(draft.finishes)
    if(reset||key!==skin){
      if(house)disposeRoom(house)
      house=shell(plan,draft.finishes);scene.add(house);skin=key
      renderer.shadowMap.needsUpdate=true
    }
    frame.visible=false
    for(const [id,node] of nodes){
      if(!draft.items.some(i=>i.id===id&&node.userData.style===i.kind+i.finish)){
        disposeRoom(node);nodes.delete(id);renderer.shadowMap.needsUpdate=true
      }
    }
    for(const i of draft.items){
      let node=nodes.get(i.id)
      if(!node){
        node=furnishing(i);node.userData.style=i.kind+i.finish
        nodes.set(i.id,node);scene.add(node)
        renderer.shadowMap.needsUpdate=true
      }
      if(node.position.x!==i.x||node.position.z!==i.z||node.rotation.y!==i.r*Math.PI/2){
        node.position.set(i.x,0,i.z);node.rotation.y=i.r*Math.PI/2
        renderer.shadowMap.needsUpdate=true
      }
      if(i.id===selected)mark(i)
    }
    const area=plan.rooms.find(r=>r.id===active)
    if(!selected&&area)outline(area.x+area.w/2,area.z+area.d/2,area.w-.18,area.d-.18)
    paint()
  }
  function point(e){
    const b=canvas.getBoundingClientRect()
    ray.setFromCamera({x:(e.clientX-b.left)/w*2-1,y:1-(e.clientY-b.top)/h*2},camera)
    return ray.ray.intersectPlane(ground,new T.Vector3())
  }
  function adjustZoom(scale,e){
    const before=e&&point(e)
    zoom=T.MathUtils.clamp(zoom*scale,1,3.5)
    if(zoom===1)return center()
    fit()
    if(before){focus.add(before.sub(point(e)));limitPan()}
  }
  function limitPan(){
    focus.x=T.MathUtils.clamp(focus.x,0,plan.width)
    focus.z=T.MathUtils.clamp(focus.z,0,plan.depth)
    fit()
  }
  function controls(op){
    if(op==='reset'){yaw=.29;flat=false;center()}
    if(op==='flat'){flat=!flat;center()}
    if(op==='turn'){flat=false;yaw=yaw>.65?-.76:yaw+.38;fit()}
    if(op==='in'||op==='out')adjustZoom(op==='in'?1.24:1/1.24)
    return flat
  }
  canvas.onwheel=e=>{e.preventDefault();if(!press)adjustZoom(Math.exp(-e.deltaY*.0015),e)}
  canvas.onpointerdown=e=>{
    if(press||e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    const anchor=point(e)
    const hit=ray.intersectObjects([...nodes.values(),house],true).find(h=>h.object.userData.itemId||h.object.userData.roomId)
    const item=draft.items.find(i=>i.id===hit?.object.userData.itemId)
    const roomId=hit?.object.userData.roomId??roomAt(plan,anchor.x,anchor.z)?.id
    press={id:e.pointerId,x:e.clientX,y:e.clientY,anchor,item,roomId}
  }
  canvas.onpointermove=e=>{
    if(press?.id!==e.pointerId)return
    if(!press.moving&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<5)return
    press.moving=true
    const p=point(e),{item,anchor}=press
    if(!item){
      if(zoom>1){focus.add(anchor.clone().sub(p));limitPan()}
      else if(!flat){yaw=T.MathUtils.clamp(yaw+(e.clientX-press.x)*.006,-1.06,1.06);press.x=e.clientX;fit()}
      return
    }
    const snap=n=>Math.round(n*20)/20
    const to={...item,x:snap(item.x+p.x-anchor.x),z:snap(item.z+p.z-anchor.z)}
    const ok=canPlace(plan,draft.items,to)
    press.next=ok?to:null
    const node=nodes.get(item.id)
    node.position.set(to.x,0,to.z)
    mark(to,!ok);renderer.shadowMap.needsUpdate=true;paint()
  }
  function end(e,cancel){
    if(press?.id!==e.pointerId)return
    const {moving,item,roomId,next}=press;press=null
    if(cancel){display(draft,selected,active);return}
    if(moving){
      if(!item)return
      if(next)return move(next)
      display(draft,selected,active);notify('位置放不下，已移回原位。请避开墙、门口和家具。')
    }else if(item||roomId)select(item,roomId)
  }
  canvas.onpointerup=e=>end(e,false)
  canvas.onlostpointercapture=canvas.onpointercancel=e=>end(e,true)
  resize()
  return {display,controls,get busy(){return !!press},dispose(){
    observer.disconnect();cancelAnimationFrame(raf)
    disposeRoom(scene);sun.shadow.dispose();renderer.dispose();renderer.forceContextLoss()
  }}
}
