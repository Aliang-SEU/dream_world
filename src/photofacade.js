import * as T from 'three'

// Source rectangles are measured in the unaltered Commons photos.
// An unmatched triangle keeps the original procedural material. Assign one
// continuous mapping per *face* rather than bleeding across adjacent trim.
const clamp=x=>Math.max(0,Math.min(1,x))
const tile=x=>1-Math.abs(x-2*Math.floor(x*.5)-1)
const heights={gate:720,station:640,moon:657,sun:640,hutang:643,mixc:960}
const width=kind=>kind==='mixc'?1280:960
const jobs=new WeakMap()
const near=(x,value,d=.002)=>Math.abs(x-value)<d

// Return a blend strength and a local position -> photograph point function.
// Photo coordinates use a top-left origin. Three.js texture UVs are flipped
// exactly once in assignUV, keeping the JPEG itself unchanged.
function patch(kind,x,y,z,nx,ny,nz) {
  if(kind==='mixc'){
    // Project reflections on the individual tower windows, leaving each
    // ledge, corner and service floor distinct from the glass behind it.
    if(nz>.999&&y>2.32&&[-1.043,-.853,-1.065,-.875,-.9075].some(d=>near(z,d,.002))){
      return [.62,(u,v)=>[481+60*tile((u+2.32)/1.49),499-127*tile((v-2.32)/3.136)]]
    }
    // Stone beside the glazed corner on the east wing.
    if(nz>.9&&x>2.53&&x<4.54&&y>.75&&y<2.398&&near(z,2.043-(x-2.531)*.732/2.009,.003))
      return [.65,(u,v)=>[838+130*clamp((u-2.531)/2.009),643+19*clamp((u-2.531)/2.009)-82*clamp((v-.018)/2.38)]]
    if(nz>.999&&near(z,2.067,.0001)&&x>-.965&&x<.205&&y>.69&&y<2.566)
      return [.98,(u,v)=>{
        const t=clamp((u+.965)/1.17),s=clamp((2.566-v)/1.876)
        return [477+70*t-(13-7*t)*s,554+221*s]
      }]
    if(nz>.999&&near(z,1.994,.0001)&&x>-2.87&&x<-1.206&&y>.064&&y<.744)
      return [.96,(u,v)=>{
        const t=clamp((u+2.87)/1.664),s=clamp((.744-v)/.68)
        return [328+130*t-s*(1+4*t),754-5*t+(83+6*t)*s]
      }]
    return
  }
  if(kind==='gate'){
    const front=Math.abs(nz)>.999
    if(front && near(Math.abs(z),2.367,.003)&&Math.abs(x)<.119&&y>1.22&&y<2.27)
      return [.81,(u,v)=>[502+u*106,315-(v-(z>0?1.967:1.474))*145]]
    // A clean panel left of the arch. Mirrored repeats stay inside the
    // brickwork even on the side walls and the crenellated parapet.
    if((front || Math.abs(nx)>.999)&&((y<3.044 && Math.abs(z)<2.34) || y>3.22))
      return [.66,(u,v,w)=>[115+215*tile((front?u:w)*.53+.62),510-233*tile(v*.43)]]
    return
  }
  if(kind==='station'){
    // The hotel windows are separate inset panes on both sides of the void.
    // Match their individual bays so there are no duplicate painted windows.
    if(nz>.999 && near(z,1.159) && Math.abs(x)>1.16 && y>1.3 && y<3.193){
      const right=x>0,side=right?1:-1
      const col=Math.round((x-side*2.586)/.403),row=Math.round((y-1.39)/.211)
      const x0=side*2.586+col*.403,y0=1.39+row*.211
      const px=(right?748:207)+43.2*col,py=193+16.9*((8-row)%7)
      return [.91,(u,v)=>[px+(u-x0)*92,py-(v-y0)*74]]
    }
    if(nz>.999 && near(z,1.1155) && Math.abs(x)>1.1)
      return [.32,(u,v)=>[397+171*clamp((Math.abs(u)-1.09)/2.99),156-17*clamp((v-1.002)/2.4)]]
    // Sloping glass roof panels. Never project into the open passage.
    if(nz>.83&&nz<.87&&ny>.49&&ny<.56&&y>3.31&&y<4.25){
      const edge=Math.abs(x)>1.32
      return [.83,(u,v)=>[79+(u+4)*101,100+(edge?50:28)*clamp((4.243-v)/.932)]]
    }
    if(nz>.999&&near(z,1.3175)&&y>3.3)
      return [.68,(u,v)=>[378+(u+1.121)*92,154-(v-3.3)*30]]
    return
  }
  if(kind==='moon'){
    // The inclined curtain is composed of tall strips. Avoid the trees,
    // reflected skyline above the rim and the protruding central foyer.
    if(nz>.898&&nz<.912&&ny>.41&&ny<.44&&near(z,.469-(y-.592)*1.376/2.923,.003)){
      if(x<0)return [.82,(u,v)=>{
        const t=clamp((u+4.307)/4.307)
        return [110+t*218,403+12*t-(v-.592)*31]
      }]
      return [.8,(u,v)=>{
        const t=clamp(u/4.307)
        return [659+t*169,431-(v-.592)*20*(1-.36*t)]
      }]
    }
    // Two truncated cones have their own crops. Horizontal strips stay
    // horizontal as the radius increases from the floor to the roof.
    if(Math.abs(ny)>.224&&Math.abs(ny)<.27&&z>.13&&y>.6&&y<2.945){
      const top=y>2.129
      const r=top?.826+.205*(y-2.13)/.812:.867+.42*(y-.603)/1.526
      if(!near(Math.hypot(x,z-1.104),r,.011))return
      return [.84,(u,v,w)=>{
        const side=u/Math.max(.001,Math.hypot(u,w-1.104))
        return top?[506+73*side,334-15*clamp((v-2.13)/.812)]:[509+99*side,431-74*clamp((v-.603)/1.526)]
      }]
    }
    return
  }
  if(kind==='sun'){
    // Orthographic projection within the gold sphere, inset from the
    // photographed silhouette. The metal fins remain separately modelled.
    if(y<.95||y>5.813||Math.abs(ny)>.998)return
    const radius=Math.hypot(x,y-3.081,z+.224)
    if(!near(radius,2.731,.051))return
    return [.83,(u,v)=>[478+u*55.8,307.5-(v-3.081)*60.1]]
  }
  if(kind==='hutang'){
    // Only the clean lime plaster at the left of the pharmacy photograph
    // is square enough for projection. Keep the raised lettering intact.
    if(nz>.999&&near(z,2.194))return [.4,(u,v)=>[8+98*clamp((u+3.83)/7.66),331-320*clamp(v/3.868)]]
  }
}

function assignUV(geom,kind){
  const pos=geom.attributes.position,n=geom.attributes.normal
  const uv=new Float32Array(pos.count*2),weight=new Uint8Array(pos.count)
  let active=0
  for(let i=0;i<pos.count;i+=3){
    const x=(pos.getX(i)+pos.getX(i+1)+pos.getX(i+2))/3
    const y=(pos.getY(i)+pos.getY(i+1)+pos.getY(i+2))/3
    const z=(pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2))/3
    const hit=patch(kind,x,y,z,n.getX(i),n.getY(i),n.getZ(i))
    if(!hit)continue
    const [strength,project]=hit
    for(let j=i;j<i+3;j++){
      const [u,v]=project(pos.getX(j),pos.getY(j),pos.getZ(j))
      uv[2*j]=clamp(u/width(kind));uv[2*j+1]=1-clamp(v/heights[kind])
      weight[j]=Math.round(strength*255)
    }
    active++
  }
  if(!active)return false
  geom.setAttribute('uv',new T.BufferAttribute(uv,2))
  geom.setAttribute('facadeMix',new T.BufferAttribute(weight,1,true))
  return true
}

function photoMaterial(shared,map){
  const material=shared.clone()
  material.map=map
  material.userData.night=shared.userData.night
  material.onBeforeCompile=(shader,renderer)=>{
    // Run the shared material's own shader hook to retain night lighting,
    // ambient shading and tone response. Only change local surface albedo.
    shared.onBeforeCompile(shader,renderer)
    shader.vertexShader='attribute float facadeMix; varying float vFacadeMix;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFacadeMix=facadeMix;')
    shader.fragmentShader='varying float vFacadeMix;\n'+shader.fragmentShader
      .replace('#include <map_fragment>','')
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        if(vFacadeMix>0.0){
          vec3 localPhoto=texture2D(map,vMapUv).rgb;
          diffuseColor.rgb=mix(diffuseColor.rgb,localPhoto,vFacadeMix);
        }
      `)
  }
  material.customProgramCacheKey=()=> 'dream-city-photofacade-v1-'+shared.customProgramCacheKey()
  return material
}

// Decoding may finish after a save is loaded or a new district is installed.
// Dispose events and a per-mesh token keep stale work from reviving old maps.
export async function dress(mesh,photoURL,makePanels){
  const kind=mesh?.name,geom=mesh?.geometry,shared=mesh?.material
  if(!photoURL||typeof photoURL!=='string'||!Object.hasOwn(heights,kind)
    ||!geom?.attributes?.position||!geom.attributes.normal||geom.index||!shared||shared.map)return false
  const token={}
  jobs.set(mesh,token)
  function cancel(){if(jobs.get(mesh)===token)jobs.delete(mesh)}
  mesh.addEventListener('dispose',cancel)
  geom.addEventListener('dispose',cancel)
  shared.addEventListener('dispose',cancel)
  let map,panels
  try{
    const photo=new Image()
    photo.decoding='async'
    photo.src=photoURL
    await photo.decode()
    if(jobs.get(mesh)!==token||mesh.geometry!==geom||mesh.material!==shared
      ||photo.naturalWidth!==width(kind)||photo.naturalHeight!==heights[kind])return false
    panels=makePanels?.()
    if(!assignUV(panels||geom,kind)){panels?.dispose();return false}
    map=new T.Texture(photo)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    map.needsUpdate=true
    mesh.material=photoMaterial(shared,map)
    if(panels){mesh.geometry=panels;geom.dispose()}
    return true
  }catch{
    panels?.dispose();map?.dispose()
    return false
  }finally{
    cancel()
    mesh.removeEventListener('dispose',cancel)
    geom.removeEventListener('dispose',cancel)
    shared.removeEventListener('dispose',cancel)
  }
}
