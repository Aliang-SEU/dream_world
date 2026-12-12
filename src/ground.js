import * as T from 'three'

export const shore=z=>-38+2*Math.sin((z+27)/8)-Math.max(0,z+2)*.69
export const bank=x=>32.5-.54*x
export function rng(seed=15){return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)}

const SIDE=192, HALF=SIDE/2, TAU=Math.PI*2
const canal=[[-24,49],[-21,34],[-20,27],[-22,20],[-11,13],[-8,-58]]
const islands=[[-68,-14,9,4],[-70,-10,5,5],[-62,-9,4,2],[-70,22,8,4],[-80,-33,6,3]]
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
  const rand=rng(520),res=16,c=surface(SIDE*res)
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
    pat.setTransform(new DOMMatrix().scale(1/res))
    return pat
  }
  const slabs=paving(12,8,'#898881',['#c3c1b8','#bdbdb4','#c3bfb4','#bdb9ae','#c6c4ba'],true)
  const slate=paving(8,4,'#727b78',['#a8a99e','#afafa4','#a1a7a2','#9ba3a1','#abaea5'],true)
  const plaza=paving(16,16,'#9f9d95',['#c0bdb3','#c7c4b9','#c1bdb1','#c7c4b8'])
  const granite=paving(6,6,'#817f79',['#b6b8af','#b8b6ae','#b4b6b3','#acafad'])
  const neutral='#848b84'
  c.lineJoin='round'
  c.fillStyle='#8eac73';c.fillRect(-HALF,-HALF,SIDE,SIDE)
  for(let i=0;i<800;i++) pool(rand()*192-96,rand()*192-96,rand()*8+.8,rand()*6+.5,i%3?'#3c72353b':'#e4d88f69','#9daf6600')
  for(let i=0;i<4300;i++)oval(rand()*192-96,rand()*192-96,rand()*.9+.034,rand()*.47+.062,i%2?'#4e703a14':'#fded9b10')

  // Store the water mask in the colour texture's alpha. Opaque roads, islands
  // and stone quays written later automatically cut out the animated surface.
  const cut=fn=>{c.save();c.globalCompositeOperation='destination-out';c.globalAlpha=.755;fn();c.restore()}
  const contour=Array.from({length:193},(_,i)=>[shore(i-96),i-96])
  const lake=[[-96,-96],...contour,[-96,96]]
  path(contour,'#6e805d',5.2);path(contour,slabs,4.33);path(contour,'#8e8977',.83)
  const jade=c.createLinearGradient(-90,-8,-36,9)
  jade.addColorStop(0,'#245d62');jade.addColorStop(.58,'#277473');jade.addColorStop(1,'#418577')
  path(lake,jade)
  c.save();c.clip()
  for(const [w,col] of [[14,'#70beb21a'],[8,'#66b59d28'],[4,'#91c78d39'],[1.18,'#18473564'],[.32,'#203431c4']])path(contour,col,w)
  c.restore();cut(()=>path(lake,'#fff'))
  const river=[[-96,bank(-96)],[96,bank(96)],[96,bank(96)+20],[-96,bank(-96)+20]]
  path(river,'#808776',4.1);path(river,slabs,3.7);path(river,'#9c9a8b',.51)
  const flow=c.createLinearGradient(0,bank(0),8.363,bank(0)+15.484)
  flow.addColorStop(0,'#295654');flow.addColorStop(.09,'#559d91');flow.addColorStop(.37,'#377f81')
  flow.addColorStop(.68,'#32767d');flow.addColorStop(.95,'#548c83');flow.addColorStop(1,'#31585a')
  path(river,flow);cut(()=>path(river,'#fff'))
  for(const [x,z,w,d] of islands){
    // Source-over restores opaque land. The dark rim remains in the water.
    pool(x,z,w+2.19,d+1.318,'#1d5247bc','#275f5100')
    oval(x,z,w+.19,d+.17,'#546955');oval(x,z,w+.104,d+.109,'#b8b093')
    oval(x,z,w,d,'#809d5b');pool(x,z,w,d,'#365836cb','#80ad4d00')
  }
  for(let x=-33;x<=60;x+=17)for(let z=-64;z<50;z+=16){
    if(z+14>bank(x+14)||z>17&&x>17)continue
    if(world.year===1986&&x>18&&z>=-16)continue
    const old=z>=-16&&x<=0
    c.fillStyle=old?'#afac9f':'#99ad7d'
    c.fillRect(x+1,z+1,14.8,14.0)
    c.fillStyle=old?slate:slabs
    c.fillRect(x+1,z+7.52,14.85,1.01)
    c.fillRect(x+8,z+1,1,14)
  }
  for(const lot of world.lots||[]){
    const {x,z}=lot
    const w=3.17,d=2.58
    c.fillStyle=lot.kind==='lane'||lot.kind==='villa'?slate:plaza
    c.fillRect(x-w,z-d,w*2,d*2+.529)
  }
  for(const p of Object.values(world.places)){
    if(['hubin','fengshan','plot'].includes(p.id))continue
    const [x,z]=p.at,w=p.id==='in77'?6.58:4.69
    c.fillStyle=['hefang','wushan','damanong','hutang'].includes(p.id)?slate:plaza
    c.fillRect(x-w,z-3.547,2*w,7.21)
    for(const s of [-1,1]){
      path([[x+s*(w-.279),z+3.406],[x+s*(w-.279),z-3.235]],neutral,.095)
      path([[x+s*(w-.46),z+3.406],[x+s*(w-.46),z-3.235]],neutral,.046)
    }
    path([[x-w+.278,z+3.405],[x+w-.278,z+3.405]],neutral,.093)
  }
  for(const [w,col] of [[3.148,'#7b8375'],[2.989,slate],[2.236,'#625e55'],[2.015,'#374c45'],[1.849,'#447e6a']])path(canal,col,w)
  cut(()=>path(canal,'#fff',1.821))

  c.lineCap='round'
  const paths=world.edges.filter(e=>e.path),roads=world.edges.filter(e=>!e.path)
  function network(edges,styles){
    c.beginPath()
    for(const {u,v} of edges){c.moveTo(...u);c.lineTo(...v)}
    c.setLineDash([])
    for(const [w,style] of styles){c.lineWidth=w;c.strokeStyle=style;c.stroke()}
  }
  network(paths,[[2.1,'#7c7767'],[1.94,slabs],[1.64,slate]])
  network(roads,[[4.392,'#808572'],[4.268,granite],[3.212,'#6c6f69'],[3.091,'#c8c7bb'],[2.919,'#585e5c'],[2.76,'#6f7578']])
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
  for(const {x,z} of world.lots||[])pool(x,z,4.621,3.826,'#172926be','#1b302300')
  for(const p of Object.values(world.places)){
    if(['hubin','fengshan','plot'].includes(p.id))continue
    pool(...p.at,p.id==='in77'?8.673:6.16,4.95,'#182a28df','#1d2b2700')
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
  const c=surface(768),tex=new T.CanvasTexture(c.canvas)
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
          if(x-shore(z)>h*3+w+3&&Math.abs(z-bank(x)-10)>h*3+d+14&&Math.abs(x+13)>13)continue
          forms.push({x,z,h,w,d,k:m.name})
        }
      }
      forms.sort((a,b)=>b.h-a.h)
    }
    c.setTransform(4,0,0,4,384,384)
    c.clearRect(-96,-96,SIDE,SIDE)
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
    vec2 p=(uv-0.5)*vec2(192.,-192.);
    vec4 grain=texture2D(hzGrain,p*.213);
    vec4 broad=texture2D(hzGrain,p*.046);
    vec3 land=lit*(1.+(grain.b-.5)*.49+(grain.a-.5)*.172+(broad.a-.5)*.156);
    if(mask<.12)return land;

    float t=hzSeconds;
    bool river=(p.y+.54*p.x>32.45);
    float flow=river?1.42:1.;
    vec2 drift=t*(river?vec2(-.026,.013):vec2(.009,-.018));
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
    vec4 shoreLight=texture2D(hzReflection,uv+offset/192.);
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
  material.customProgramCacheKey=()=> 'hangzhou-ground-1'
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
