import {dress} from '../photofacade.js'
import {photosByKind} from '../photos.js'
import {streetMaterial,contactShadows} from '../materials.js'
import * as T from 'three'
import {garden} from '../garden.js'
import {landmark,atelier} from '../landmarks.js'
import {block} from '../blocks.js'
import {pier,in77,umbrella,dressMall} from './lakeside.js'
import {rng,ground} from '../ground.js'
import {lake,northBank,southBank,causeways,causewayWidths,waterAt,nearWater} from './waters.js'
import {dist,mix} from '../world.js'

import {baked} from '../baked.js'
import {mixc} from './mixc.js'
import {wujiang} from './wujiang.js'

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
    if(k==='wujiang')return wujiang()
    if(k==='mixc')return mixc()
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
    if(!['stone','lotus','pier','hill','wujiang'].includes(k)){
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
    if(p.street){
      put(kind,...world.nodes[p.id],p.scale,p.angle)
      heights[p.id]=2.22*p.scale
    }else heights[p.id]=put(kind,x,z,p.scale??1,p.angle??0)
    if(p.id==='plot'&&s.yard){put('pavilion',x-5,z+2,.58);put('bloom',x+5,z+1,.94)}
  }
  for(const id of world.stops){
    const [x,z]=world.places[id].point
    if(id==='mixc')put('stop',x-3.55,z-4.31,.52,-.51)
    else put('stop',x+(id==='hefang'?2.9:-2.8),z-1.89,.65)
  }
  // Keep scenic dressing independent of street and lot generation. Space
  // the planting by distance along the shore, not by tracing-point density.
  const scenic=rng(1967),point=(u,v)=>[(u-1750)/15,(v-810)/15]
  function follow(line,gap,fn){
    let d=gap*.38,n=0
    for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i],l=dist(a,b)
      for(;d<l;d+=gap){
        const [x,z]=mix(a,b,d/l)
        fn(x,z,(b[1]-a[1])/l,(a[0]-b[0])/l,n++)
      }
      d-=l
    }
  }
  function clear(x,z){
    return !waterAt(x,z)&&world.project([x,z]).d>1.87&&
      !anchors.some(p=>Math.abs(x-p.at[0])<5.25&&Math.abs(z-p.at[1])<4.12)&&
      !world.lots.some(p=>Math.abs(x-p.x)<3.63&&Math.abs(z-p.z)<3.1)
  }
  // Baoshi Shan, the west hills, Leifeng and the southern ridge below
  // Wushan. Keep hills behind the streets rather than lifting the player.
  // Use the same height function for both the irregular ridge mesh and the
  // tree roots. A level summit supports the stone bases of the pagodas.
  function elevation(x,z){
    const q=(x*x+z*z)*(1.24+.08*Math.sin(7*x+3*z)+.12*Math.cos(5*z-3*x)+.09*Math.sin(8*z+9*x))
    const t=Math.max(0,Math.min(1,(q-.15)/.85))
    return .83*(1-t)**2*(1+2*t)-.03
  }
  const ridge=new T.PlaneGeometry(2,2,22,22).rotateX(-Math.PI/2)
  const vertices=ridge.getAttribute('position'),tints=[]
  const pineColor=new T.Color(0x456b44),meadow=new T.Color(0xb6ce8e),tint=new T.Color()
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),z=vertices.getZ(i),y=elevation(x,z)
    vertices.setY(i,y)
    const mottling=.16*Math.sin(x*13+z*4)*Math.cos(z*12)+.09*Math.sin(z*7-x*9)
    tint.copy(meadow).lerp(pineColor,Math.min(.99,Math.max(0,y*1.34+.11+mottling)))
    tints.push(tint.r,tint.g,tint.b)
  }
  ridge.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  ridge.computeVertexNormals()
  const hillGeometry=ridge.toNonIndexed()
  hillGeometry.computeBoundingBox()
  catalog.set('hill:0',{geometry:hillGeometry,matrices:[],k:'hill'})
  const hills=[]
  for(const [u,v,w,h,d,spire] of [
    [253,282,10,4.2,9],[428,197,13,6.1,10],[552,146,11,5.2,8],
    [645,180,6.4,3.7,4.81,'bao'],[30,345,11,4.8,8],[-131,591,11,6,19],
    [-103,900,12,5.5,12],[93,1184,12,4.3,7],[249,1476,16,5,10],
    [442,1571,16,6.3,12],[629,1461,12,4.4,8],[699,1197,5.61,3.6,4.31,'leifeng'],
    [1034,1199,6.15,4.3,6],[1123,1256,8.4,3.9,5.1],[1052,1426,10,5.3,9],
    [969,1564,12,5.2,10],[1142,1628,9,4.3,11]
  ]){
    const [x,z]=point(u,v)
    let size=Math.min(1,(world.project([x,z]).d-1.7)/Math.max(w,d))
    for(const p of anchors)size=Math.min(size,(dist(p.at,[x,z])-4.25)/Math.max(w,d))
    if(size<.24||waterAt(x,z))continue
    const rx=w*size,rz=d*size,high=h*size
    hills.push({x,z,rx,rz})
    put('hill',x,z,[rx,high,rz])
    if(spire)put(spire,x,z,(spire==='leifeng'?.69:.53)*Math.min(1,size*1.6),0,.8*high-.14)
    for(let j=0;j<Math.ceil(9*size);j++){
      const a=scenic()*Math.PI*2,r=spire?.49+.4*scenic():.89*Math.sqrt(scenic())
      const dx=Math.cos(a)*r,dz=Math.sin(a)*r,px=x+rx*dx,pz=z+rz*dz
      const y=Math.max(0,elevation(dx,dz)*high-.047)
      if(!waterAt(px,pz))put(j===3?'bloom':'pine',px,pz,.51+scenic()*.39,a,y,j%3)
    }
  }
  // Gushan, Xiaoyingzhou and the smaller islets.
  for(const [u,v,k] of [[506,475,.61],[592,885,.32],[556,673,.31],[427,636,.26],[238,581,.43]]){
    const [x,z]=point(u,v)
    if(!waterAt(x,z)&&world.project([x,z]).d>1.3)put('pavilion',x,z,k)
  }
  for(const [u,v] of [[433,521],[528,533],[542,469],[564,507],[491,454],[611,887],
    [549,911],[623,957],[579,963],[631,933],[424,633],[240,560],[128,729],[421,1115]]){
    const [x,z]=point(u,v)
    if(!waterAt(x,z)&&world.project([x,z]).d>1.04)put(scenic()<.36?'bloom':'willow',x,z,.3+.16*scenic(),scenic()*6)
  }
  // The three hollow stone lanterns south of Xiaoyingzhou share one mesh.
  const lantern=atelier('santan')
  lantern.drum(0x95958b,0,.031,0,.294,.134,10,.264)
  lantern.ball(0xb6b6a6,0,.326,0,.233,.263,.233,10,5)
  for(let i=0;i<5;i++){
    const a=i*Math.PI*.4
    lantern.ball(0x3c4741,.216*Math.sin(a),.326,.216*Math.cos(a),.051,.057,.051,6,3)
  }
  lantern.drum(0x7d867e,0,.578,0,.095,.108,8,.272)
  lantern.drum(0xbab6a3,0,.719,0,.063,.192,8,.116)
  lantern.ball(0x979884,0,.855,0,.068,.075,.068,6,4)
  const stoneGeometry=baked(lantern.model())
  stoneGeometry.computeBoundingBox()
  catalog.set('santan:0',{geometry:stoneGeometry,matrices:[],k:'santan'})
  for(const [u,v] of [[561,1004],[615,997],[589,1036]])put('santan',...point(u,v))
  causeways.forEach((line,i)=>follow(line,2.62,(x,z,nx,nz,j)=>{
    const off=(j%2?.43:-.43)*causewayWidths[i]
    const px=x+nx*off,pz=z+nz*off
    if(!waterAt(px,pz)&&world.project([px,pz]).d>.88)put(j%4?'willow':'bloom',px,pz,.42+scenic()*.16,scenic()*6)
  }))
  follow([...lake,lake[0]],3.82,(x,z,nx,nz,j)=>{
    const px=x+nx*1.32,pz=z+nz*1.32
    if(clear(px,pz))put(j%5?'willow':'bloom',px,pz,.53+scenic()*.33,scenic()*6)
    if(j%3||x>-52&&Math.abs(z+20)<4)return
    for(let k=0;k<4;k++){
      const d=.53+scenic()*1.67,t=scenic()*2.89-1.44
      const u=x-nx*d+nz*t,v=z-nz*d-nx*t
      if(waterAt(u,v))put('lotus',u,v,.47+scenic()*.53,scenic()*6)
    }
  })
  for(const bank of [northBank,southBank])follow(bank,4.56,(x,z,nx,nz,j)=>{
    if(x<1||x>131||z>72||z< -65)return
    const offset=bank===northBank?2.57:-2.37,px=x+offset*nx,pz=z+offset*nz
    if(clear(px,pz))put(j%6?'tree':'bloom',px,pz,.69+scenic()*.29,scenic()*6)
  })
  // The saved layout is independent of random decoration. A contributor can
  // upgrade one lot while every other building retains its ID and transform.
  const street=world.places.wujiang
  function inStreet(x,z){
    if(!street)return false
    const [cx,cz]=world.nodes.wujiang,c=Math.cos(street.angle),s=Math.sin(street.angle)
    const u=(x-cx)*c-(z-cz)*s,v=(x-cx)*s+(z-cz)*c
    return Math.abs(u)<7&&v>-2.5&&v<8.5
  }
  const slots=world.lots
  for(const {x,z,kind,scale,seed} of slots){
    put(kind,x,z,scale,0,0,seed)
  }
  for(let i=0;i<990;i++){
    const x=random()*140-59,z=random()*127-66,d=world.project([x,z]).d
    if(inStreet(x,z)||nearWater(x,z,1.51)||d<2.32||hills.some(p=>((x-p.x)/p.rx)**2+((z-p.z)/p.rz)**2<1))continue
    if(anchors.some(p=>Math.abs(x-p.at[0])<5.25&&Math.abs(z-p.at[1])<3.85))continue
    if(slots.some(p=>Math.abs(x-p.x)<3.35&&Math.abs(z-p.z)<2.61))continue
    const k=i%9===0?'bloom':i%3?'tree':'hedge'
    put(k,x,z,.65+random()*.61,i)
  }
  for(const e of world.edges){
    if(e.path)continue
    for(let i=1;i<=3;i++){
      const [x,z]=mix(e.u,e.v,i/4),a=Math.atan2(e.v[1]-e.u[1],e.v[0]-e.u[0])
      if(inStreet(x,z)||anchors.some(p=>dist(p.point,[x,z])<4.8))continue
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
    if(photo&&k==='mixc')mesh.userData.projectPhoto=()=>dress(mesh,photo.file,()=>baked(mixc(true)))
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
