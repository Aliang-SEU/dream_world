import * as T from 'three'

// Local dimensions are metres. Boundary lines run through wall centres.
// Each room owns the half on its side, so adjacent rooms can have
// independent wall paint and the same unobstructed doorway.
const paint=[0xf2eee5,0xdfcdb5,0x9daa98,0x8b9fa7,0xc08670,0x515955]
const half=.064, tau=Math.PI*2
const {abs,cos,sin,floor,max,min,round}=Math
const clamp=(n,a,b)=>min(b,max(a,n))
const wrap=n=>n-floor(n)
const choose=(value,n)=>Number.isInteger(value)&&value>=0&&value<n?value:0
const colorCache=new Map()
function swatch(hex) {
  if(!colorCache.has(hex))colorCache.set(hex,new T.Color(hex))
  return colorCache.get(hex)
}

// Only raw, deterministic surface samples are cached. Texture objects remain
// local to the returned model and can be disposed on a floor-plan change.
const samples=new Map()
const noiseGrid=new Float32Array(128*128)
let seed=1522
for(let i=0;i<noiseGrid.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  noiseGrid[i]=seed/4294967296-.5
}
function noise(x,y,N=128) {
  const i=floor(x),j=floor(y),m=N-1
  let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v)
  const a=(j&m)*128,b=((j+1)&m)*128,c=i&m,d=(i+1)&m
  return (noiseGrid[a+c]*(1-u)+noiseGrid[a+d]*u)*(1-v)
      +(noiseGrid[b+c]*(1-u)+noiseGrid[b+d]*u)*v
}
function grainMap(type,n) {
  const rgba=new Uint8Array(n*n*4)
  let s=14542+type
  function fleck(){
    s=(Math.imul(s,1664525)+1013904223)>>>0
    return s/4294967296-.5
  }
  for(let j=0;j<n;j++){
    const v=(j+.5)/n,row=floor(v*16),t=wrap(v*16),shift=noiseGrid[row*124+6]
    for(let i=0;i<n;i++){
      const u=(i+.5)/n,q=(j*n+i)*4,N=fleck()
      let red,green,blue
      if(type===0||type===1){
        // Quarter-sawn boards, offset end joints, fine fibres and occasional
        // growth-ring distortions around small knots.
        const x=wrap(u+shift),idx=row*19+floor(x*2),local=wrap(x*2)
        const tone=noiseGrid[241+idx],rx=local-.5-noiseGrid[1922+idx]*.43
        const ry=t-.5-noiseGrid[2919+idx]*.51
        const r=rx*rx*78+ry*ry*5,knotted=noiseGrid[892+idx]>.24
        const knot=knotted?Math.exp(-r*1.54):0
        const bend=noise(u*4,row+16,4)*.16+noise(u*16,row+5,16)*.032+knot*.41*ry
        const wave=t+bend
        const ring=sin(tau*(wave*10+sin(u*tau)*.29+tone))
        const fibres=noise(u*16,wave*87+row*3,16)
        const coarse=noise(u*8,wave*14+row,8)
        const cut=min(t,1-t,local*8,(1-local)*8)
        const seam=cut<.0158?-41:cut<.034?5:0
        const tint=tone*25+ring*3+fibres*24+coarse*22+N*9+seam-knot*47
        red=(type===0?204:116)+tint
        green=(type===0?167:78)+tint*.916-tone*3
        blue=(type===0?120:58)+tint*.814-tone*9
      }else if(type===5){
        const plaster=249+N*10+noise(u*8,v*8,8)*5
        red=green=blue=plaster
      }else{
        const count=type===4?16:4
        const a=u*count,b=v*count
        const line=min(wrap(a),1-wrap(a),wrap(b),1-wrap(b))
        const variation=noiseGrid[floor(a)+32*floor(b)]
        const soft=noise(u*8,v*8,8)*.57+noise(u*32,v*32,32)*.26+noise(u*128,v*128)*.17
        if(type===4){
          const k=N*12+variation*32+soft*12+(line<.018?60:line<.05?-9:0)
          red=104+k;green=128+k;blue=129+k
        }else if(type===2){
          const vein=abs(noise(u*4+soft,v*4+soft,4)+soft*.33)
          const k=soft*18+N*6+variation*9-31*Math.exp(-vein*58)-10*Math.exp(-vein*12)-(line<.0048?28:0)
          red=216+k;green=217+k;blue=214+k
        }else{
          const k=soft*27+N*17+variation*5-(N<-.492?16:0)-(line<.0042?13:0)
          red=175+k;green=170+k;blue=161+k
        }
      }
      rgba[q]=clamp(round(red),0,255);rgba[q+1]=clamp(round(green),0,255)
      rgba[q+2]=clamp(round(blue),0,255);rgba[q+3]=255
    }
  }
  return rgba
}
function texture(type) {
  const size=type===5?128:512
  if(!samples.has(type))samples.set(type,grainMap(type,size))
  const map=new T.DataTexture(samples.get(type),size,size,T.RGBAFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.colorSpace=T.SRGBColorSpace
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
  return map
}

// Meshes are batched by room and material, including all glass and casing.
// A vertex colour at the floor's perimeter softens the wall/floor junction.
class Batch {
  constructor(group,material,kind,id) {
    this.group=group;this.mat=material;this.kind=kind;this.id=id
    this.pos=[];this.uv=[];this.tint=[];this.faces=[]
  }
  face(a,b,c,d,color,tones=[1,1,1,1],axis=0,repeat=1) {
    const start=this.pos.length/3,{r,g,b:blue}=swatch(color)
    let i=0
    for(const p of [a,b,c,d]){
      this.pos.push(...p)
      const k=tones[i++]
      this.tint.push(r*k,g*k,blue*k)
      this.uv.push((axis===2?p[2]:p[0])/repeat,(axis===0?p[2]:p[1])/repeat)
    }
    this.faces.push(start,start+1,start+2,start,start+2,start+3)
  }
  box(c,x,y,z,w,h,d,shaded=false) {
    if(min(w,h,d)<.0001)return
    const l=x-w/2,r=x+w/2,a=y-h/2,b=y+h/2,n=z-d/2,s=z+d/2
    const p=[l,a,n],q=[r,a,n],t=[r,a,s],u=[l,a,s]
    const P=[l,b,n],Q=[r,b,n],R=[r,b,s],S=[l,b,s]
    const tint=shaded?[.67,.67,1,1]:undefined
    this.face(u,t,R,S,c,tint,1);this.face(q,p,P,Q,c,tint,1)
    this.face(p,u,S,P,c,tint,2);this.face(t,q,Q,R,c,tint,2)
    this.face(S,R,Q,P,c);this.face(p,q,t,u,c)
  }
  finish(){
    if(!this.faces.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.tint,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setIndex(this.faces);g.computeVertexNormals()
    const m=new T.Mesh(g,this.mat)
    m.userData.kind=this.kind
    if(this.id!=null)m.userData.roomId=this.id
    m.name=(this.id||'base')+' / '+this.kind
    m.receiveShadow=true;m.castShadow=this.kind!=='floor'&&this.kind!=='glass'
    this.group.add(m)
  }
}

function flooring(mesh,room,index){
  const {x,z,w,d}=room
  const steps=L=>{
    const a=[0,.054,.074,.109,.177,.32,.566].filter(v=>v<L*.49)
    return [...a,...a.map(v=>L-v).reverse()]
  }
  const us=steps(w),vs=steps(d)
  const shade=(u,v)=>1-.33*Math.exp(-15*max(0,min(u,v,w-u,d-v)-half))
  const repeat=[3.2,3.2,3.04,3.6,1.92][index]
  for(let i=1;i<us.length;i++)for(let j=1;j<vs.length;j++){
    const l=us[i-1],r=us[i],a=vs[j-1],b=vs[j]
    mesh.face([x+l,0,z+b],[x+r,0,z+b],[x+r,0,z+a],[x+l,0,z+a],0xffffff,
      [shade(l,b),shade(r,b),shade(r,a),shade(l,a)],0,repeat)
  }
}

function boundaries(rooms){
  const edges=[]
  for(const room of rooms)for(const side of ['N','S','E','W']){
    const horizontal=side==='N'||side==='S',forward=side==='N'||side==='W'
    const lo=horizontal?room.x:room.z,hi=lo+(horizontal?room.w:room.d)
    const at=horizontal?room.z+(forward?0:room.d):room.x+(forward?0:room.w)
    const doors=(room.doors||[]).filter(d=>d.side===side)
      .map(d=>[lo+d.at-d.width/2,lo+d.at+d.width/2])
    edges.push({side,room,horizontal,sign:forward?1:-1,lo,hi,at,doors})
  }
  for(const e of edges){
    const neighbours=edges.filter(q=>q.horizontal===e.horizontal&&e.sign!==q.sign&&
      abs(e.at-q.at)<.001&&q.lo<e.hi-.001&&q.hi>e.lo+.001)
    const cuts=[e.lo,e.hi,...neighbours.flatMap(q=>[q.lo,q.hi])]
      .filter(a=>a>=e.lo&&a<=e.hi).sort((a,b)=>a-b)
    e.parts=[]
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i],m=(a+b)/2
      if(b-a<.001)continue
      const next=neighbours.find(n=>n.lo<=m&&n.hi>=m)
      const doors=[...e.doors,...(next?.doors||[])].filter(([l,r])=>r>a+.001&&l<b-.001)
        .map(([l,r])=>[max(a,l),min(b,r)]).sort((A,B)=>A[0]-B[0])
      const apertures=[]
      for(const door of doors){
        const last=apertures[apertures.length-1]
        if(last&&last[1]+.001>=door[0])last[1]=max(last[1],door[1])
        else apertures.push(door)
      }
      e.parts.push({a,b,exterior:!next,doors:apertures})
    }
  }
  for(const e of edges){
    // Collinear outer walls meet exactly at the room boundary. At a
    // corner the exterior run wins, with a horizontal tie-breaker.
    const joint=(p,exterior)=>{
      const continues=edges.some(q=>q!==e&&q.side===e.side&&near(e.at,q.at)&&
        q.parts.some(b=>b.exterior&&(near(b.a,p)||near(b.b,p))))
      if(exterior&&continues)return 0
      const outside=edges.some(q=>q.horizontal!==e.horizontal&&near(q.at,p)&&
        q.parts.some(b=>b.exterior&&b.a<=e.at+.001&&b.b>=e.at-.001))
      if(!e.horizontal||(!exterior&&outside))return half
      return exterior?-half:0
    }
    e.start=joint(e.lo,e.parts[0]?.exterior)
    e.end=joint(e.hi,e.parts.at(-1)?.exterior)
  }
  return edges
}

// Offsets are positive into the room, on all four sides.
function along(edge,batch,color,start,end,bottom,top,depth,thickness,shaded=false){
  const u=(start+end)/2,v=edge.at+depth*edge.sign,y=(bottom+top)/2
  if(edge.horizontal)batch.box(color,u,y,v,end-start,top-bottom,thickness,shaded)
  else batch.box(color,v,y,u,thickness,top-bottom,end-start,shaded)
}

function windowBay(e,start,end,ctx){
  const {trim,glass,linen}=ctx,l=start,r=end
  const wet=e.room.id==='bath'
  const bottom=wet?1.29:.806,top=2.293
  const frame=0x4d585b
  const beam=(color,x1,x2,y1,y2,v,t)=>along(e,trim,color,x1,x2,y1,y2,v,t)
  beam(0xf0e9d9,l-.064,r+.064,bottom-.051,bottom+.012,0,.13)
  beam(0xa0988d,l-.037,r+.037,bottom-.062,bottom-.049,.055,.022)
  for(const u of [l+.028,r-.028])beam(frame,u-.03,u+.03,bottom,top,-.014,.079)
  for(const y of [bottom+.045,top-.031])beam(frame,l,r,y-.031,y+.031,-.016,.09)
  const count=max(1,round((r-l)/.894))
  for(let i=0;i<count;i++){
    const a=l+.041+i*(r-l-.082)/count,b=a+(r-l-.082)/count
    const p=(x,y)=>[x,y,e.at-.024]
    glass.face(p(a,bottom+.041),p(b,bottom+.041),p(b,top-.029),p(a,top-.029),
      wet?0xe1eeec:0xc2dae4,[.57,.74,1.21,1.12],1)
    if(i>0)beam(frame,a-.023,a+.023,bottom+.04,top-.038,-.01,.092)
    if(i===count-1){
      const h=(bottom+top)*.5-.139
      beam(0x232e34,b-.052,b-.026,h-.063,h+.073,.024,.036)
      beam(0xd9dedb,b-.055,b-.023,h-.081,h+.032,.049,.023)
    }
  }
  beam(0x859091,l+.051,r-.051,top-.32,top-.295,-.003,.037)
  if(wet){
    for(let i=0;i<5;i++)beam(0xe5dfcb,l+.001,r-.001,top-.078-i*.066,top-.051-i*.066,.055,.035)
    return {bottom,top}
  }
  // Folded linen either side of a recessed opening. The scalloped shape is
  // actual geometry, so a raking view reveals the depth of the pleats.
  beam(0x70624e,l-.139,r+.139,2.331,2.354,.073,.014)
  for(const side of [-1,1]){
    const at=side<0?l-.117:r+.117,span=min(.401,.228*(r-l))
    const atFold=(j,up)=>{
      const t=j/24,x=at-side*t*span*(up?.86:1)
      const offset=.073+.005*sin(5*t*tau)+.001*cos(t*tau)
      return [x,up?2.338:.123+.019*sin(t*tau*5.5),e.at+offset]
    }
    for(let j=0;j<24;j++){
      const a=atFold(j,false),b=atFold(j+1,false),c=atFold(j+1,true),d=atFold(j,true)
      const left=.86+.14*sin(5*j*tau/24),right=.86+.14*sin(5*(j+1)*tau/24)
      linen.face(a,b,c,d,0xeee8db,[left*.8,right*.8,right,left],1)
    }
  }
  return {bottom,top}
}

function buildWalls(edge,ctx,index){
  const {wall,trim}=ctx
  const c=paint[index],base=index===5?0x393f3d:0xe2dacc
  for(const part of edge.parts){
    const {a,b,exterior,doors}=part
    const back=exterior?-half:0,thick=half-back,middle=(back+half)/2
    const north=exterior&&edge.side==='N'
    const height=north?2.58:exterior?({W:1.035,E:.683,S:.385}[edge.side]):.786
    const low=!north
    const body=(l,r,y,h)=>along(edge,wall,c,l,r,y,h,middle,thick,true)
    const strip=(color,l,r,y,h,v,t)=>along(edge,trim,color,l,r,y,h,v,t)
    function solid(l,r){
      if(r-l<.001)return
      const L=l+(near(l,edge.lo)?edge.start:0),R=r-(near(r,edge.hi)?edge.end:0)
      if(north&&r-l>1.32&&edge.room.id!=='kitchen'){
        const span=r-l,margin=clamp(span*.174,.302,1.145)
        const left=l+margin,right=r-margin
        const {bottom,top}=windowBay(edge,left,right,ctx)
        body(L,left,0,height);body(right,R,0,height)
        body(left,right,0,bottom);body(left,right,top,height)
      }else body(L,R,0,height)
      const inset=edge.horizontal?half:.08
      const u=max(l,edge.lo+inset),v=min(r,edge.hi-inset)
      strip(base,u,v,.013,.096,half+.008,.016)
      strip(0x847869,u,v,.002,.012,half+.006,.016)
      strip(index===5?0x78807a:0xf3ede2,u,v,.096,.108,half+.007,.018)
      if(low){
        strip(0xddd8cd,L,R,height,height+.029,middle,thick)
        strip(0xf3eee4,L,R,height+.029,height+.038,middle,thick)
      }else strip(0xf7f1e8,L,R,height-.108,height-.084,half+.013,.028)
    }
    let p=a
    for(const [l,r] of doors){
      solid(p,l)
      for(const [u,side] of [[l,-1],[r,1]]){
        // Jamb and architrave sit outside the clear width of the passage.
        const x=u+side*.047
        strip(0xb19571,x-.045,x+.045,.002,height+.036,middle,thick)
        strip(0xe4d2b6,x-.047,x+.047,.004,height+.043,half+.009,.024)
        strip(0x8d7456,x-.033,x+.033,.012,height+.047,middle,thick)
      }
      if(exterior||edge.sign>0){
        strip(0xbfb09b,l,r,.001,.009,0,.131)
        strip(0x967a4c,l,r,.008,.012,.042,.012)
        if(exterior&&edge.side==='S'){
          strip(0x837e71,l-.106,r+.106,-.159,-.017,-.263,.423)
          strip(0xb6b0a0,l-.09,r+.09,-.018,-.007,-.263,.4)
          strip(0x896e4c,l+.054,r-.054,-.007,.004,-.242,.283)
        }
      }
      p=r
    }
    solid(p,b)
  }
}
const near=(s,t)=>abs(s-t)<.001

export function shell(layout,finishes={}){
  const group=new T.Group()
  group.name='户型 / '+layout.id
  const surfaces=new Map()
  function material(index){
    if(!surfaces.has(index)){
      const map=texture(index)
      surfaces.set(index,new T.MeshStandardMaterial({
        vertexColors:true,map,roughness:[.54,.49,.34,.85,.39,.91][index],
        bumpMap:map,bumpScale:[.0024,.0024,.00078,.0015,.0017,.00041][index]
      }))
    }
    return surfaces.get(index)
  }
  const trimMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.62})
  const daylight=new T.MeshStandardMaterial({
    vertexColors:true,emissive:0xbcdde4,emissiveIntensity:.24,roughness:.19,metalness:.16,side:T.DoubleSide
  })
  const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.95,side:T.DoubleSide})
  const edges=boundaries(layout.rooms)
  for(const room of layout.rooms){
    const finish=finishes?.[room.id]
    const floorId=choose(finish?.floor,5),wallId=choose(finish?.wall,6)
    const create=(kind,m)=>new Batch(group,m,kind,room.id)
    const batches={
      floor:create('floor',material(floorId)),wall:create('wall',material(5)),
      trim:create('trim',trimMaterial),glass:create('glass',daylight),linen:create('linen',fabric)
    }
    flooring(batches.floor,room,floorId)
    batches.trim.box(0x817e75,room.x+room.w/2,-.083,room.z+room.d/2,room.w,.159,room.d)
    batches.trim.box(0x474b47,room.x+room.w/2,-.183,room.z+room.d/2,room.w-.005,.041,room.d-.005)
    for(const edge of edges)if(edge.room===room)buildWalls(edge,batches,wallId)
    for(const b of Object.values(batches))b.finish()
  }
  return group
}
