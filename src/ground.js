import * as T from 'three'
import {lake,river,northBank,southBank,canals,islands,ponds,causeways,canalWidths,causewayWidths,nearWater} from './cities/waters.js'

export function rng(seed=15){return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)}

const SIDE=320, HALF=SIDE/2, TAU=Math.PI*2
function surface(size){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  return canvas.getContext('2d')
}

// A repeating tile stores two components of the water slope, fine grit and
// slower variations. One lookup gives all the small-scale detail on land.
function relief(){
  const n=256,rand=rng(382)
  const pixels=new Uint8Array(n*n*4),height=new Float32Array(n*n)
  for(const m of [4,8,16,32,64]){
    const cell=n/m,grid=Float32Array.from({length:m*m},()=>rand()-.5)
    const smooth=u=>u*u*(3-2*u)
    for(let y=0;y<n;y++){
      const row=(y/cell|0)*m,next=(row+m)%(m*m),v=smooth((y%cell)/cell)
      for(let x=0;x<n;x++){
        const i=x/cell|0,j=(i+1)%m,u=smooth((x%cell)/cell)
        const a=grid[row+i]*(1-u)+grid[row+j]*u
        const b=grid[next+i]*(1-u)+grid[next+j]*u
        height[y*n+x]+=(a+(b-a)*v)*Math.pow(4/m,.72)
      }
    }
  }
  const val=(x,y)=>height[((y+n)%n)*n+(x+n)%n]
  const byte=t=>Math.max(0,Math.min(255,Math.round(127.5+127.5*t)))
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const q=(i+j*n)*4
    pixels[q]=byte((val(i+1,j)-val(i-1,j))*8.8)
    pixels[q+1]=byte((val(i,j+1)-val(i,j-1))*8.8)
    pixels[q+2]=rand()*255
    pixels[q+3]=byte(val(i,j)*1.63)
  }
  const tex=new T.DataTexture(pixels,n,n,T.RGBAFormat)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return tex
}

function paint(world){
  const rand=rng(520),pixels=globalThis.innerWidth<760?3072:4096,res=pixels/SIDE,c=surface(pixels)
  c.scale(res,res);c.translate(HALF,HALF)
  function path(line,color,width=0,dash=[]){
    c.beginPath();for(const [x,z] of line)c.lineTo(x,z)
    if(width){c.setLineDash(dash);c.strokeStyle=color;c.lineWidth=width;c.stroke()}
    else{c.fillStyle=color;c.fill()}
  }
  function oval(x,z,w,h,clr){
    c.fillStyle=clr;c.beginPath();c.ellipse(x,z,w,h,0,0,TAU);c.fill()
  }
  function pool(x,z,w,h,center,outer){
    c.save();c.translate(x,z);c.scale(w,h)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,center);g.addColorStop(1,outer)
    oval(0,0,1,1,g);c.restore()
  }
  function paving(w,h,base,tints,offset=false){
    const s=192,t=surface(s)
    t.fillStyle=base;t.fillRect(0,0,s,s)
    for(let y=0;y<s;y+=h)for(let x=-w;x<s;x+=w){
      const a=x+(offset && (y/h)%2?w/2:0)
      t.fillStyle=tints[rand()*tints.length|0]
      t.fillRect(a+.33,y+.34,w-.66,h-.68)
      t.fillStyle='#ffffff1e';t.fillRect(a+.19,y+.145,w-.36,.54)
    }
    const pat=c.createPattern(t.canvas,'repeat')
    pat.setTransform(new DOMMatrix().scale(1/16))
    return pat
  }
  const slabs=paving(12,8,'#898881',['#c3c1b8','#bdbdb4','#c3bfb4','#bdb9ae','#c6c4ba'],true)
  const slate=paving(8,4,'#727b78',['#a8a99e','#afafa4','#a1a7a2','#9ba3a1','#abaea5'],true)
  const plaza=paving(16,16,'#9f9d95',['#c0bdb3','#c7c4b9','#c1bdb1','#c7c4b8'])
  const granite=paving(6,6,'#817f79',['#b6b8af','#b8b6ae','#b4b6b3','#acafad'])
  const neutral='#848b84'
  c.lineJoin=c.lineCap='round'
  c.fillStyle='#93aa79';c.fillRect(-HALF,-HALF,SIDE,SIDE)
  // A broad, warm urban wash connects adjacent parcels without imposing
  // a second, artificial street grid on the actual road network.
  const town=[[-67,-160],[160,-160],[160,160],[-62,160],[-50,50],[-30,32],[-25,22],
    [-26,12],[-37,8],[-51,12],[-56,1],[-48,-12],[-45,-19],[-52,-37]]
  path(town,'#b2b3a2')
  for(const width of [12,8,6,4,2])path(town,'#93aa7977',width)
  for(const [x,z,w,d] of [[-90,-40,40,18],[-124,0,30,57],[-70,38,28,18],[-46,26,18,22],[-52,59,33,22]]){
    pool(x,z,w,d,'#3b654a','#52745400')
  }
  for(let i=0;i<1550;i++)pool(rand()*SIDE-HALF,rand()*SIDE-HALF,rand()*10+.8,rand()*7+.5,i%3?'#48663725':'#e7dd9a40','#9daf6600')
  for(let i=0;i<5100;i++)oval(rand()*SIDE-HALF,rand()*SIDE-HALF,rand()*.9+.034,rand()*.47+.062,i%2?'#4e703a14':'#fded9b10')
  const paths=world.edges.filter(e=>e.path),roads=world.edges.filter(e=>!e.path)
  network(roads,[[10,'#b3b09f50'],[6.18,'#8c9b74b3']])
  network(paths,[[4.3,'#8aa26d']])

  // Store the water mask in the colour texture's alpha. Opaque roads, islands
  // and stone quays written later automatically cut out the animated surface.
  const cut=(line,width=0,alpha=.736)=>{
    c.save();c.globalCompositeOperation='destination-out';c.globalAlpha=alpha;path(line,'#fff',width);c.restore()
  }
  const loop=p=>[...p,p[0]]
  const promenade=(line,layers)=>{for(const [width,col] of layers)path(line,col,width)}
  const shore=loop(lake)
  promenade(shore,[[5.5,'#749461'],[2.8,'#91ab72'],[.48,'#787f6a']])
  // Stone promenade around Hubin, softer planted wetlands on the west bank.
  promenade(lake.slice(14,46),[[3.14,slabs],[.72,'#998f79'],[.34,'#666d62']])
  const jade=c.createLinearGradient(-108,-23,-48,10)
  jade.addColorStop(0,'#275f5a');jade.addColorStop(.56,'#297575');jade.addColorStop(1,'#39877f')
  path(lake,jade)
  c.save();c.clip()
  promenade(shore,[[10,'#74c5aa18'],[5,'#a6d69529'],[2.6,'#93be8a39'],[.81,'#224d426e'],[.25,'#1c332dbb']])
  c.restore();cut(lake)
  for(const p of islands){
    path(loop(p),'#505f50',.39);path(loop(p),'#c7bd99',.213);path(p,'#789858')
  }
  for(const p of ponds){path(p,'#477f6b');cut(p)}
  causeways.forEach((line,i)=>{
    const w=causewayWidths[i]
    promenade(line,[[w+.13,'#585945'],[w,'#9ba86a'],[w*.61,slabs]])
  })
  for(const bank of [northBank,southBank]){
    promenade(bank,[[9.81,'#829c6b'],[6.18,'#9cb57c'],[3.34,slabs],[1.02,'#958d7d'],[.46,'#5f706d']])
  }
  const flow=c.createLinearGradient(33,76,103,-39)
  flow.addColorStop(0,'#4b7975');flow.addColorStop(.44,'#39777d');flow.addColorStop(1,'#396e76')
  path(river,flow)
  c.save();c.clip()
  for(const bank of [northBank,southBank]){
    promenade(bank,[[11,'#76b3a223'],[6,'#8bc8b132'],[2.5,'#97c4ac2f'],[.81,'#2c525776']])
  }
  c.restore();cut(river,0,.891)
  canals.forEach((line,i)=>{
    const w=canalWidths[i]
    promenade(line,[[w+1.86,'#869e70'],[w+1.07,slate],[w+.24,'#646655'],[w,'#447e71']])
    cut(line,w)
  })
  function footprint(x,z,angle=0,scale=1){
    c.save();c.translate(x,z);c.rotate(-angle)
    if(Array.isArray(scale))c.scale(scale[0],scale[2])
    else c.scale(scale,scale)
  }
  for(const lot of world.lots||[]){
    footprint(lot.x,lot.z,lot.angle,lot.scale)
    const w=4.108,d=3.077
    c.fillStyle=lot.kind==='lane'||lot.kind==='villa'?slate:plaza
    c.fillRect(-w,-d,w*2,d*2+.429)
    pool(0,0,5.4,4.24,'#172926be','#1b302300')
    c.restore()
  }
  for(const p of Object.values(world.places)){
    if(p.street){
      footprint(...world.nodes[p.id],p.angle,p.scale)
      c.fillStyle=slabs;c.fillRect(-9.6,2.8,17.6,9.3)
      c.restore();continue
    }
    if(['hubin','fengshan','plot'].includes(p.id))continue
    footprint(...p.at,p.angle,p.scale)
    const w=p.id==='in77'?6.58:4.69
    c.fillStyle=['hefang','wushan','damanong','hutang'].includes(p.id)?slate:plaza
    c.fillRect(-w,-3.547,2*w,7.21)
    for(const s of [-1,1]){
      path([[s*(w-.279),3.406],[s*(w-.279),-3.235]],neutral,.095)
      path([[s*(w-.46),3.406],[s*(w-.46),-3.235]],neutral,.046)
    }
    path([[-w+.278,3.405],[w-.278,3.405]],neutral,.093)
    pool(0,0,w*1.31,4.95,'#182a28df','#1d2b2700')
    c.restore()
  }
  function network(edges,styles){
    c.beginPath()
    for(const {u,v} of edges){c.moveTo(...u);c.lineTo(...v)}
    c.setLineDash([])
    for(const [w,style] of styles){c.lineWidth=w;c.strokeStyle=style;c.stroke()}
  }
  network(paths,[[2.1,'#7c7767'],[1.94,slabs],[1.64,slate]])
  network(roads,[[4.392,'#777d71'],[4.268,granite],[3.212,'#6c6f69'],[3.091,'#dad7c9'],[2.919,'#515959'],[2.76,'#606867']])
  const joins={}
  for(const e of roads)for(const p of [e.a,e.b])joins[p]=(joins[p]||0)+1
  c.lineCap='butt'
  function cover(x,z) {
    oval(x,z,.272,.272,'#81837e');oval(x,z,.249,.249,'#3d4544')
    oval(x,z,.202,.202,'#5e6662')
    for(let j=-2;j<=2;j++){
      const h=Math.sqrt(.036-j*j*.0049)
      path([[x-h,z+.07*j],[x+h,z+.07*j]],'#343c3a',.038)
    }
  }
  function arrow(x,z,s){
    c.save();c.translate(x,z);c.scale(s,s)
    path([[-.631,-.046],[.064,-.046],[.017,-.15],[.591,0],[.017,.15],[.064,.046],[-.631,.046]],'#f5f1e8c9')
    c.restore()
  }
  for(const {u,v,len,a,b} of roads){
    const ang=Math.atan2(v[1]-u[1],v[0]-u[0])
    c.save();c.translate(...u);c.rotate(ang)
    if(len>5.3){
      for(let s of [-1,1]){
        const z=1.33*s
        // Worn wheel paths, storm drains, kerb seams, tactile paving.
        for(const y of [.37,.92]){
          path([[1.81,s*y],[len-1.81,s*y]],'#383c4114',.285)
          path([[2.075,s*y],[len-2.075,s*y]],'#383c410e',.126)
        }
        path([[1.705,z],[len-1.705,z]],'#555d60',.117)
        path([[1.736,s*1.214],[len-1.736,s*1.214]],'#ebe9d4cb',.058)
        path([[2.15,s*1.841],[len-2.15,s*1.841]],'#d5b676',.136)
        path([[2.15,s*1.841],[len-2.15,s*1.841]],'#997f527a',.076,[.08,.18])
        for(let j=2.24;j<len-2.17;j+=.806)path([[j,1.462*s],[j,1.611*s]],'#616965b5',.048)
        const grate=s===1?len*.38:len*.62
        path([[grate-.265,z],[grate+.265,z]],'#3a4443',.16)
        path([[grate-.252,z],[grate+.252,z]],'#7c8884',.151,[.042,.068])
      }
      const start=joins[a]>2?2.645:1.676,end=joins[b]>2?len-2.645:len-1.676
      path([[start,0],[end,0]],'#f0cf82',.077,[.791,.598])
      if(len>9)cover(len*(.432+rand()*.178),rand()>.5?.614:-.614)
      if(len>13.55){
        arrow(3.82,-.641,-1);arrow(len-3.82,.641,1)
      }
      for(const s of [1,-1]){
        const x=s>0?2.08:len-2.08
        if((s===1?joins[a]:joins[b])<3)continue
        c.fillStyle='#e7e6dacb'
        for(let j=0;j<8;j++)c.fillRect(x-.374,-1.223+j*.329,.748,.153)
        path([[x+s*.601,0],[x+s*.601,-s*1.189]],'#f3efe3d8',.092)
      }
    }
    c.restore()
  }
  const tex=new T.CanvasTexture(c.canvas)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return tex
}

export function ground(world){
  const material=new T.MeshLambertMaterial({map:paint(world)})
  const plane=new T.Mesh(new T.PlaneGeometry(SIDE,SIDE),material)
  plane.rotation.x=-Math.PI/2;plane.receiveShadow=true;plane.position.y=-.025
  plane.name='上城 · 地面与水系'
  lakeLight(plane)
  return plane
}

// For an orthographic camera the position of a reflected point on the
// surface depends on eye direction, not camera pan or zoom. Project simple
// proxies of the instanced trees and architecture to a small reusable atlas.
// No recursive scene render, extra geometry or per-frame pixel readback.
function reflectedBanks(plane,clock){
  const n=1024,c=surface(n),tex=new T.CanvasTexture(c.canvas)
  tex.generateMipmaps=false
  tex.minFilter=T.LinearFilter
  tex.colorSpace=T.SRGBColorSpace
  const trees=new Set(['tree','willow','bloom','plane','pine','hill','hedge'])
  const colors={willow:'#4b7642',pine:'#254933',plane:'#577446',tree:'#416339',bloom:'#bf8983',hill:'#406f53',hedge:'#3c7047',stone:'#acbea5',sun:'#c28c46',moon:'#7ab0bc',in77:'#93989b'}
  let prevX=0,prevZ=0,last=-100,forms
  const lastView=new T.Vector3()
  plane.onBeforeRender=(_renderer,_scene,camera)=>{
    if(!plane.parent)return
    const e=camera.matrixWorld.elements
    const dx=e[8]/Math.max(.25,e[9]),dz=e[10]/Math.max(.25,e[9])
    if(forms&&(Math.abs(dx-prevX)+Math.abs(dz-prevZ)<.138&&lastView.distanceToSquared(camera.position)<1.5||clock.value-last<.22))return
    last=clock.value;prevX=dx;prevZ=dz;lastView.copy(camera.position)
    if(!forms){
      forms=[]
      for(const m of plane.parent.children){
        if(!m.isInstancedMesh||!m.userData.instances)continue
        const bounds=m.geometry.boundingBox
        if(!bounds)continue
        for(const {matrix} of m.userData.instances){
          const b=bounds.clone().applyMatrix4(matrix),x=(b.min.x+b.max.x)*.5,z=(b.min.z+b.max.z)*.5
          const w=(b.max.x-b.min.x)*.5,d=(b.max.z-b.min.z)*.5,h=b.max.y
          if(h<.85)continue
          if(!nearWater(x,z,h*2.6+Math.max(w,d)+2))continue
          forms.push({x,z,h,w,d,k:m.name})
        }
      }
      forms.sort((a,b)=>b.h-a.h)
    }
    c.setTransform(n/SIDE,0,0,n/SIDE,n/2,n/2)
    c.clearRect(-HALF,-HALF,SIDE,SIDE)
    for(const {x,z,h,w,d,k} of forms){
      const q=h/(Math.max(e[13],.1)+h)
      const a=camera.isOrthographicCamera?dx*h:(e[12]-x)*q,b=camera.isOrthographicCamera?dz*h:(e[14]-z)*q
      const shadow=colors[k]||'#5b7270'
      c.fillStyle=shadow;c.strokeStyle=shadow
      if(trees.has(k)){
        c.beginPath()
        c.ellipse(x+a*.725,z+b*.725,w,d,0,0,TAU)
        c.fill()
        c.lineWidth=.28;c.beginPath();c.moveTo(x,z);c.lineTo(x+a*.662,z+b*.662);c.stroke()
      }else{
        const steps=Math.min(14,Math.max(1,Math.ceil(h)))
        for(let i=steps;i>=0;i--){
          const t=i/steps
          let scale=1
          if(k==='leifeng'||k==='chenghuang'||k==='pavilion')scale=(1-t*.46)*(i%2?.8:1)
          if(k==='sun')scale=i===0?1:.68*Math.sqrt(1-(t-.5)**2*3.88)
          c.fillStyle=i%2&&k!=='pier'?shadow:'#324f4b'
          c.fillRect(x+a*t-w*scale,z+b*t-d*scale,w*scale*2,d*scale*2)
        }
      }
    }
    tex.needsUpdate=true
  }
  return tex
}

const ripple = /* glsl */`
  uniform float hzSeconds;
  uniform float hzDim;
  uniform sampler2D hzGrain;
  uniform sampler2D hzReflection;
  uniform vec4 hzBoats[7];

  vec3 hzSurface(vec2 uv,vec3 lit,float mask) {
    vec2 p=(uv-0.5)*vec2(${SIDE}.,-${SIDE}.);
    vec4 grain=texture2D(hzGrain,p*.213);
    vec4 broad=texture2D(hzGrain,p*.046);
    vec3 land=lit*(1.+(grain.b-.5)*.31+(grain.a-.5)*.134+(broad.a-.5)*.132);
    if(mask<.12)return land;

    float t=hzSeconds;
    float river=smoothstep(.783,.869,mask);
    float flow=1.+river*.42;
    vec2 drift=t*mix(vec2(.009,-.018),vec2(-.022,.021),river);
    vec2 a=texture2D(hzGrain,p*vec2(.042,.089)+drift).rg-.5;
    vec2 b=texture2D(hzGrain,mat2(.098,.082,-.041,.246)*p+vec2(.009,-.038)*t-a*.008).rg-.5;
    vec2 c=texture2D(hzGrain,p*vec2(.213,.42)-drift*1.72+b*.019).rg-.5;
    vec2 slope=(a*.66+b*.51+c*.31)*flow;
    vec3 eye=isOrthographic?vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):normalize(cameraPosition-vec3(p.x,-.025,p.y));
    vec3 norm=normalize(vec3(slope.x*.257,1.,slope.y*.354));
    vec3 bounce=reflect(-eye,norm);
    float grazing=1.-max(dot(eye,norm),0.);
    float fresnel=.046+.88*grazing*grazing*grazing;
    vec2 offset=(slope*vec2(.94,-.53)+a*.625)*(.81+grazing);
    vec4 shoreLight=texture2D(hzReflection,uv+offset/${SIDE}.);
    float covered=shoreLight.a*.887;
    float lightness=clamp(1.-bounce.y*.82+(broad.a-.5)*.24,0.,1.);
    vec3 sky=mix(vec3(.232,.518,.687),vec3(.796,.876,.862),lightness);
    sky=mix(sky,vec3(.131,.189,.289)+lightness*vec3(.14,.076,.025),hzDim);
    vec3 depth=lit*(1.+.33*slope.y+.21*slope.x+.242*(broad.a-.49));
    vec3 color=mix(depth,sky,fresnel+.029);
    color=mix(color,shoreLight.rgb*(1.-hzDim*.6),covered*.736);
    // Broad broken highlights plus narrow moving glitter. A wider glint
    // survives the map-view minification of the fine waves.
    float highlight=slope.y+.296*slope.x+.213*(broad.a-.5);
    float gloss=smoothstep(.254,.493,highlight);
    float spark=smoothstep(.413,.533,highlight);
    vec3 glint=mix(vec3(.93,.986,.944),vec3(.98,.51,.137),hzDim);
    float spec=.135*gloss+.69*spark;
    color+=glint*spec*(1.-covered)*(.86-.46*hzDim);
    color+=glint*.029*smoothstep(.025,.257,slope.y-.1*grain.r);

    // Each wake originates at its live boat, changing direction on turns.
    float foam=0.;
    for(int i=0;i<7;++i){
      vec4 hull=hzBoats[i];
      vec2 d=p-hull.xy;
      if(dot(d,d)<55.){
        float behind=-dot(d,hull.zw);
        float across=abs(dot(d,vec2(hull.w,-hull.z)));
        float distanceToWake=abs(across-.257-.285*behind+.23*b.x);
        float spread=.127+.025*behind;
        float shape=smoothstep(-.16,.738,behind)*(1.-smoothstep(1.,6.65,behind));
        foam+=shape*((1.-smoothstep(.018,spread,distanceToWake))*.61
          +.3*(1.-smoothstep(.08,.64+.218*behind,across)));
      }
    }
    color+=vec3(.35,.493,.436)*foam*(1.+b.y)*(1.-hzDim*.78);
    return mix(land,color,smoothstep(.12,.674,mask));
  }
`

function lakeLight(plane){
  const clock={value:0},dim={value:0},grain=relief(),reflection=reflectedBanks(plane,clock)
  const boats=Array.from({length:7},()=>new T.Vector4(512,512,0,1))
  const material=plane.material
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{hzSeconds:clock,hzDim:dim,hzGrain:{value:grain},hzReflection:{value:reflection},hzBoats:{value:boats}})
    shader.fragmentShader=ripple+shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight = hzSurface(vMapUv,outgoingLight,1.-sampledDiffuseColor.a);\n#include <opaque_fragment>')
  }
  material.customProgramCacheKey=()=> 'hangzhou-ground-2'
  material.addEventListener('dispose',()=>{grain.dispose();reflection.dispose()})
  plane.userData.tick=(seconds,dark=0,coords=[])=>{
    clock.value=seconds;dim.value=dark
    let i=0
    for(const {obj,k} of coords){
      if(k!=='boat'||!obj||i===boats.length)continue
      boats[i++].set(obj.position.x,obj.position.z,Math.sin(obj.rotation.y),Math.cos(obj.rotation.y))
    }
    for(;i<boats.length;i++)boats[i].set(512,512,0,1)
  }
}
