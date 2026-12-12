import {dress} from '../photofacade.js'
import {photosByKind} from '../photos.js'
import {streetMaterial,contactShadows} from '../materials.js'
import * as T from 'three'
import {garden} from '../garden.js'
import {landmark,atelier} from '../landmarks.js'
import {block} from '../blocks.js'
import {pier,in77,umbrella,dressMall} from './lakeside.js'
import {shore,bank,rng,ground} from '../ground.js'
import {dist,mix} from '../world.js'

// Convert colour groups to one geometry per prototype. All repeated street
// furniture, trees and building types share geometry and instance buffers.
function baked(group){
  group.updateMatrixWorld()
  const meshes=[]
  let count=0
  group.traverse(o=>{if(o.isMesh){meshes.push(o);count+=o.geometry.attributes.position.count}})
  const pos=new Float32Array(count*3),normal=new Float32Array(count*3),color=new Uint8Array(count*3)
  let offset=0
  for(const m of meshes){
    const geo=m.geometry
    if(geo.index)throw Error('模型需要非索引顶点')
    geo.applyMatrix4(m.matrixWorld)
    const {position:p,normal:n}=geo.attributes,c=m.material.color
    pos.set(p.array,offset);normal.set(n.array,offset)
    for(let j=0;j<p.count;j++){
      color[offset++]=Math.round(c.r*255);color[offset++]=Math.round(c.g*255);color[offset++]=Math.round(c.b*255)
    }
    geo.dispose()
  }
  const geom=new T.BufferGeometry()
  for(const [key,a] of Object.entries({position:pos,normal,color}))geom.setAttribute(key,new T.BufferAttribute(a,3,key==='color'))
  return geom
}

function props(kind){
  const b=atelier(kind)
  if(kind==='lamp'){
    b.drum(0x52615c,0,1.18,0,.055,2.36,5)
    b.drum(0x42525a,0,.22,0,.13,.44,6,.08)
    b.drum(0xffefac,0,2.47,0,.17,.38,6,.23);b.drum(0x264a46,0,2.74,0,.31,.17,6,.045)
  }else if(kind==='plot'){
    for(const x of [-4,4])for(const z of [-2.8,2.8])b.box(0x8e6b48,x,.5,z,.16,1,.16)
    for(const x of [-4,4])b.box(0xe6b366,x,.69,0,.1,.16,5.6)
    for(const z of [-2.8,2.8])b.box(0xe6b366,0,.69,z,8,.16,.1)
    b.box(0x996e43,0,.8,0,.25,1.6,.25);b.box(0xf8e0ae,0,1.75,0,2.5,1.32,.23)
    b.box(0x539465,0,1.75,.13,.27,.9,.08);b.box(0x539465,0,1.75,.13,.92,.27,.08)
  }else if(kind==='hill'){
    b.ball(0x45634b,0,-.2,0,1,1,1,12,6)
  }
  return b.model()
}
export function scenery(world,s){
  const {year}=world,layer=new T.Group(),catalog=new Map(),random=rng(385),heights={}
  const geoMat=streetMaterial(),shadows=[]
  const groundMesh=ground(world);layer.add(groundMesh)
  const anchors=Object.values(world.places)
  function make(k,seed){
    if(k==='in77')return in77()
    if(k==='pier')return pier()
    if(k==='umbrella')return umbrella()
    if(['flat','office','site','villa','lane','shop'].includes(k))return block(k,year,seed+59)
    if(['lamp','hill','plot'].includes(k))return props(k)
    if(['tree','hedge','bloom','plane','willow','pine','stone','pavilion','stop','lotus'].includes(k))return garden(k,rng(112+seed))
    return landmark(k,year)
  }
  function put(k,x,z,scale=1,angle=0,y=0,seed=0){
    const key=k+':'+seed
    let item=catalog.get(key)
    if(!item){
      const geometry=baked(make(k,seed))
      geometry.computeBoundingBox()
      item={geometry,matrices:[],k};catalog.set(key,item)
    }
    const mat=new T.Matrix4().makeRotationY(angle)
    const [w,h,d]=typeof scale==='number'?[scale,scale,scale]:scale
    mat.scale(new T.Vector3(w,h,d));mat.setPosition(x,y,z)
    if(!['stone','lotus','pier','hill'].includes(k)){
      const size=item.geometry.boundingBox.getSize(new T.Vector3())
      shadows.push([x,z,Math.max(.52,size.x*w*.91),Math.max(.52,size.z*d*.94)])
    }
    item.matrices.push(mat)
    return item.geometry.boundingBox.max.y*h+y
  }
  for(const p of anchors){
    let kind=p.kind
    if(p.id==='plot'&&s.house)kind=s.house
    const [x,z]=p.at
    heights[p.id]=put(kind,x,z,p.id==='home'?.92:p.id==='wushan'?1.06:1,p.id==='hutang'?-.31:p.id==='station'?-.08:0)
    if(p.id==='plot'&&s.yard){put('pavilion',x-5,z+2,.58);put('bloom',x+5,z+1,.94)}
  }
  for(const id of world.stops){
    const [x,z]=world.places[id].point
    put('stop',x+(id==='hefang'?2.9:-2.8),z-1.89,.65)
  }
  for(let i=0;i<6;i++){
    const x=-88+random()*12,z=3+i*8
    put('hill',x,z,[10+random()*4,3+random()*3,9])
  }
  for(const [x,z] of [[-70,-12],[-65,-13],[-69,22],[-80,-33]]){
    put('pavilion',x,z,.78)
    for(let i=0;i<5;i++)put(i%2?'willow':'bloom',x+random()*6-3,z+random()*4-2,.54+random()*.26,i)
  }
  for(const [x,z] of [[-60,-3],[-65,2],[-56,3]])put('stone',x,z,1.2)
  put('hill',-54,28,[11,4,7]);put('leifeng',-55,27,1.07,0,3.75)
  for(let i=0;i<48;i++){
    const x=-57+random()*16,z=23+random()*12
    put(i%3?'pine':'bloom',x,z,.6+random()*.55,i,Math.max(0,3.35-Math.hypot(x+54,z-28)*.3))
  }
  for(let i=0;i<29;i++){
    const z=-59+i*3.6,x=shore(z)
    if(Math.abs(z+15)>3&&Math.abs(z-16)>4)put(i%4===2?'bloom':'willow',x+.5,z,.84+random()*.29,i)
    for(let j=0;j<4;j++)put('lotus',x-1-random()*3,z+random()*2,.55+random()*.72,random()*6)
  }
  for(let i=0;i<46;i++){
    const x=-42+i*2.65
    if(world.project([x,bank(x)-1.9]).d>1.8)put(i%4?'plane':'bloom',x,bank(x)-1.9,.73+random()*.34,i)
    put('tree',x,bank(x)+21.6,.72+random()*.6,i)
  }
  // The saved layout is independent of random decoration. A contributor can
  // upgrade one lot while every other building retains its ID and transform.
  const slots=world.lots
  for(const {x,z,kind,scale,seed} of slots){
    put(kind,x,z,scale,0,0,seed)
  }
  for(let i=0;i<990;i++){
    const x=random()*140-59,z=random()*127-66,d=world.project([x,z]).d
    if(x<shore(z)+1||(z>bank(x)-2.5&&z<bank(x)+20)||d<2.32)continue
    if(anchors.some(p=>Math.abs(x-p.at[0])<5.25&&Math.abs(z-p.at[1])<3.85))continue
    if(slots.some(p=>Math.abs(x-p.x)<3.35&&Math.abs(z-p.z)<2.61))continue
    const k=i%9===0?'bloom':i%3?'tree':'hedge'
    put(k,x,z,.65+random()*.61,i)
  }
  for(const e of world.edges){
    if(e.path)continue
    for(let i=1;i<=3;i++){
      const [x,z]=mix(e.u,e.v,i/4),a=Math.atan2(e.v[1]-e.u[1],e.v[0]-e.u[0])
      if(anchors.some(p=>dist(p.point,[x,z])<4.8))continue
      const dx=2.14*Math.sin(a),dz=2.14*Math.cos(a)
      if(i===2)put('lamp',x-dx,z+dz)
      else put(random()<.18?'bloom':'plane',x+dx,z-dz,.69+random()*.19,random()*6)
    }
  }
  for(const {geometry,matrices,k} of catalog.values()){
    const mesh=new T.InstancedMesh(geometry,geoMat,matrices.length)
    matrices.forEach((mat,i)=>mesh.setMatrixAt(i,mat))
    geometry.computeBoundingSphere()
    mesh.userData.instances=matrices.map(matrix=>({matrix,box:geometry.boundingBox.clone().applyMatrix4(matrix),ball:geometry.boundingSphere.clone().applyMatrix4(matrix)}))
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    const photo=photosByKind[k]
    if(photo&&k==='in77')mesh.userData.projectPhoto=()=>dressMall(mesh,photo.file)
    if(photo&&['station','gate','moon','sun','hutang'].includes(k))mesh.userData.projectPhoto=()=>dress(mesh,photo.file)
    mesh.name=k;mesh.castShadow=mesh.receiveShadow=true;layer.add(mesh)
  }
  layer.add(contactShadows(shadows))
  layer.userData={heights,slots,tick(t,dim,coords){
    geoMat.userData.night.value=dim
    groundMesh.userData.tick?.(t,dim,coords)
  }}
  return layer
}
