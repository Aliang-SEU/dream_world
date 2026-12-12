import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// All dimensions in metres. A material selector is baked into the combined
// mesh, so upholstery, oak and metal can share one PBR draw call per item.
const [MATTE, WOOD, UPRIGHT, LINEN, STONE, CERAMIC, METAL, LUMINOUS, LEAF, RUG, ALONG_Z] =
  Array.from({length:11},(_,n)=>n)
const styles=[
  {timber:0xc8a077,grain:0xa77b55,frame:0x68584a,fabric:0xd7c9b6,cover:0xe9dfcd,pillow:0x9e8a6e,throw:0x9c674b,
   tile:0xe6dfd4,metal:0x997d56,enamel:0xeee9df,mat:0xbfae96,trim:0x795e47},
  {timber:0x76513e,grain:0x513729,frame:0x2a2927,fabric:0x51565a,cover:0x9fa2a1,pillow:0xb1987b,throw:0x38454f,
   tile:0x6f7372,metal:0x8e877d,enamel:0xdddcd5,mat:0x7e8181,trim:0x3a4144},
  {timber:0xb98f60,grain:0x795539,frame:0x353f37,fabric:0x31584e,cover:0x93a89b,pillow:0xd4bc91,throw:0x34564b,
   tile:0xd4cebc,metal:0xb58b4f,enamel:0xe9e8db,mat:0x9baca1,trim:0x445b4b}
]
const PI=Math.PI,H=PI/2,TAU=PI*2,S=[-1,1]
const paper=0xeee8db,porcelain=0xf2f2ed,ink=0x252929,steel=0xa4adaf,smoke=0x535b5e
const V=(...p)=>new T.Vector3(...p),up=V(0,1,0),Q=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z))
const neutral=Q(),horizontal=Q(H),side=Q(0,0,H)
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,12,8),stick=new T.CylinderGeometry(1,1,1,8)

function material(){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.79,metalness:.025})
  m.name='Interior finishes'
  m.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float finishId; varying float fId; varying vec3 fPos; varying vec3 fNormal;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        fId=finishId;fPos=position;fNormal=normal;
      `)
    shader.fragmentShader=`
      varying float fId;
      varying vec3 fPos;
      varying vec3 fNormal;
      float fHash(vec2 p){
        vec3 q=fract(vec3(p.x,p.y,p.x)*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float fNoise(vec2 p){
        vec2 i=floor(p),d=fract(p);d=d*d*(3.-2.*d);
        return mix(mix(fHash(i),fHash(i+vec2(1,0)),d.x),mix(fHash(i+vec2(0,1)),fHash(i+1.),d.x),d.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 fn=abs(normalize(fNormal));
      vec2 plane=fn.y>max(fn.x,fn.z)?fPos.xz:(fn.x>fn.z?fPos.zy:fPos.xy);
      float textureGain=1.0;
      float matRoughness=.72;
      float matMetal=.012;
      float fiberFade=1.-smoothstep(.001,.013,length(fwidth(fPos)));
      if((fId>.5&&fId<2.5)||fId>9.5){
        vec3 w=fId>9.5?fPos.zyx:(fId>1.5?fPos.yxz:fPos.xyz);
        float r=length(w.yz+vec2(.413,.296));
        float knot=fNoise(vec2(w.x*2.9,r*6.7))-.5;
        float stripe=r*112.+knot*1.8+sin(w.x*5.1)*.13;
        float openPore=fNoise(vec2(w.x*8.,stripe*3.));
        textureGain=.916+.128*openPore+.068*sin(stripe*2.3)*(.35+.65*fiberFade)+.09*knot;
        matRoughness=.5+.12*openPore;
      }else if(abs(fId-3.)<.4||abs(fId-9.)<.4){
        vec2 weave=plane*(fId>8.?178.:282.);
        float n=fNoise(plane*35.);
        float thread=sin(weave.x*6.28)*sin(weave.y*6.28);
        textureGain=.94+n*.114+fiberFade*(thread*.115+(fHash(floor(weave))-.5)*.105);
        matRoughness=.96;
      }else if(abs(fId-4.)<.4){
        float cloud=fNoise(plane*3.7+.51*fNoise(plane*7.9));
        float vein=1.-smoothstep(.005,.037,abs(cloud-.53));
        textureGain=.944+cloud*.117-.086*vein+.082*(fNoise(plane*119.)-.5);
        matRoughness=.38;
      }else if(abs(fId-5.)<.4){
        matRoughness=.273;
      }else if(abs(fId-6.)<.4){
        matMetal=.47;matRoughness=.32;
      }else if(abs(fId-7.)<.4){
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(.26,.205,.122);
        matRoughness=.69;
      }else if(abs(fId-8.)<.4){
        matRoughness=.48;
        textureGain=.92+.16*fNoise(plane*72.);
      }
      diffuseColor.rgb*=textureGain*mix(.76,1.,smoothstep(.002,.16,fPos.y));
    `).replace('#include <roughnessmap_fragment>','float roughnessFactor=matRoughness;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=matMetal;')
  }
  return m
}

class Pieces{
  constructor(){
    this.positions=[];this.normals=[];this.colors=[];this.ids=[];this.indices=[]
    this.frame=new T.Matrix4()
  }
  local(x,y,z,q,fn){
    const prev=this.frame
    this.frame=prev.clone().multiply(new T.Matrix4().compose(V(x,y,z),q,V(1,1,1)))
    fn();this.frame=prev
  }
  add(geom,c,x=0,y=0,z=0,w=1,h=1,d=1,k=0,q=neutral){
    const m=new T.Matrix4().compose(V(x,y,z),q,V(w,h,d)).premultiply(this.frame)
    const nm=new T.Matrix3().getNormalMatrix(m)
    const {position,normal}=geom.attributes, offset=this.positions.length/3
    const a=V(),rgb=new T.Color(c)
    for(let j=0;j<position.count;j++){
      a.fromBufferAttribute(position,j).applyMatrix4(m);this.positions.push(a.x,a.y,a.z)
      a.fromBufferAttribute(normal,j).applyNormalMatrix(nm);this.normals.push(a.x,a.y,a.z)
      this.colors.push(rgb.r,rgb.g,rgb.b);this.ids.push(k)
    }
    if(geom.index)for(const index of geom.index.array)this.indices.push(offset+index)
    else for(let j=0;j<position.count;j++)this.indices.push(offset+j)
  }
  box(c,x,y,z,w,h,d,k=0,r=0,q){
    if(r)this.add(new RoundedBoxGeometry(w,h,d,1,r),c,x,y,z,1,1,1,k,q)
    else this.add(cube,c,x,y,z,w,h,d,k,q)
  }
  oval(c,x,y,z,w,h=w,d=w,k=0,q){
    this.add(ball,c,x,y,z,w,h,d,k,q)
  }
  cyl(c,x,y,z,r,h,k=0,base=r,n=18,q){
    this.add(new T.CylinderGeometry(r,base,h,n),c,x,y,z,1,1,1,k,q)
  }
  line(c,r,a,b,k=0,base=r,n=8){
    const dir=V(...b).sub(V(...a)),l=dir.length(),p=V(...a).addScaledVector(dir,.5)
    const q=new T.Quaternion().setFromUnitVectors(up,dir.normalize())
    if(base===r&&n===8)this.add(stick,c,p.x,p.y,p.z,r,l,r,k,q)
    else this.cyl(c,p.x,p.y,p.z,r,l,k,base,n,q)
  }
  ring(c,x,y,z,r,t,k=0,q=horizontal,n=24){
    this.add(new T.TorusGeometry(r,t,6,n),c,x,y,z,1,1,1,k,q)
  }
  // [radius, height] cross section. Returning down the inside gives an open lip.
  lathe(c,x,y,z,points,k=0,n=24,scaleZ=1){
    this.add(new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),n),c,x,y,z,1,1,scaleZ,k)
  }
  grid(c,k,n,m,point,flip=false){
    const pos=[],tri=[]
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      pos.push(...point(i/n,j/m))
      if(!i||!j)continue
      const a=j*(n+1)+i,d=a-1,b=a-n-1,e=b-1
      if(flip)tri.push(e,b,d,b,a,d)
      else tri.push(e,d,b,b,d,a)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setIndex(tri);g.computeVertexNormals()
    this.add(g,c,0,0,0,1,1,1,k)
  }
  mesh(m){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.setAttribute('finishId',new T.Uint8BufferAttribute(this.ids,1))
    g.setIndex(this.indices);g.computeBoundingSphere()
    const obj=new T.Mesh(g,m)
    obj.castShadow=true;obj.receiveShadow=true
    return obj
  }
}

// Convex upholstered faces with recessed seams. Separate cushions pick up
// soft shadow lines without a texture image or a draw call for each one.
function soft(b,c,x,y,z,w,h,d,r=.05,rotation=neutral,puff=.011){
  const g=new RoundedBoxGeometry(w,h,d,3,r),p=g.attributes.position
  const wave=(v)=>1-Math.min(1,v*v)
  for(let i=0;i<p.count;i++){
    const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i)
    const u=2*X/w,v=2*Y/h,a=2*Z/d
    const sag=(1+.156*Math.sin(7*u+3*a))*puff
    p.setXYZ(i,
      X+sag*.44*u*wave(v)*wave(a),
      Y+sag*v*wave(u)*wave(a),
      Z+sag*a*wave(u)*wave(v))
  }
  g.computeVertexNormals()
  b.add(g,c,x,y,z,1,1,1,LINEN,rotation)
}
function trim(b,c,x,y,z,w,d,r=.034){
  const path=[]
  for(let j=0;j<4;j++)for(let k=0;k<5;k++){
    const a=(j+k/4)*H
    path.push(V(x+(j===0||j===3?1:-1)*(w/2-r)+Math.cos(a)*r,y,
      z+(j<2?1:-1)*(d/2-r)+Math.sin(a)*r))
  }
  b.add(new T.TubeGeometry(new T.CatmullRomCurve3(path,true),44,.0028,4,true),c,0,0,0,1,1,1,LINEN)
}

function foliage(b,x,y,z,k=1){
  for(let i=0;i<6;i++){
    const a=i*2.4,len=(.085+.023*(i%3))*k,dz=Math.sin(a)*len,dx=Math.cos(a)*len
    const Y=y+k*(.176+.035*(i%4))
    b.line(0x617049,.0027*k,[x,y,z],[x+dx,Y,z+dz],LEAF)
    for(let j=0;j<3;j++){
      const q=Q(.61,a+j*.94,.71)
      b.oval([0x718761,0x60724a,0x879468][(i+j)%3],x+dx*(1-j*.15),Y-.028*j*k,z+dz*(1-j*.15),.022*k,.041*k,.009*k,LEAF,q)
    }
  }
}
function vase(b,x,y,z,c,k=1,green=true){
  b.add(new T.LatheGeometry([[0,0],[.061,0],[.077,.022],[.088,.095],[.075,.143],[.042,.188],[.039,.239],
   [.032,.239],[.032,.181],[.018,.06],[0,.06]].map(p=>new T.Vector2(...p)),18),c,x,y,z,k,k,k,CERAMIC)
  if(green)foliage(b,x,y+.204*k,z,k)
}
function book(b,x,y,z,w,d,c,h=.025,a=0){
  b.local(x,y,z,Q(0,a),()=>{
    b.box(c,0,h*.5,0,w,h,d)
    b.box(paper,.003,h*.49,0,w-.004,h*.71,d+.001)
    b.box(c,-w*.48,h*.5,0,.011,h,d+.005)
  })
}
function cup(b,x,y,z,c){
  b.lathe(c,x,y,z,[[0,0],[.033,0],[.04,.009],[.043,.088],[.039,.088],[.036,.032],[0,.029]],CERAMIC,16)
  b.cyl(0x44291a,x,y+.075,z,.038,.002)
  b.ring(c,x+.047,y+.047,z,.022,.006,CERAMIC,neutral,14)
}

function sofa(b,p){
  for(const s of S)for(const d of S)b.cyl(p.grain,1.064*s,.071,.349*d,.041,.142,UPRIGHT,.034,12)
  b.box(p.grain,0,.153,0,2.25,.078,.832,WOOD,.023)
  soft(b,p.fabric,0,.263,0,2.345,.181,.884,.052)
  soft(b,p.fabric,0,.552,-.371,2.324,.58,.173,.065,Q(-.023))
  for(const s of S){
    soft(b,p.fabric,1.084*s,.438,.003,.202,.499,.888,.074)
    soft(b,p.fabric,.487*s,.405,.086,.962,.166,.709,.057)
    trim(b,p.pillow,.487*s,.452,.086,.956,.702,.062)
    soft(b,p.fabric,.479*s,.685,-.221,.952,.503,.218,.073,Q(-.167),.017)
    soft(b,s<0?p.pillow:p.cover,.765*s,.669,-.012,.358,.374,.142,.069,Q(-.237,-s*.228,-s*.148),.022)
  }
  soft(b,p.throw,.366,.596,.067,.465,.198,.141,.069,Q(-.151,.042,.047),.016)
  // A folded linen throw follows the seat, falls over the welt, then hangs free.
  const fall=[[-.113,.516],[.035,.523],[.23,.52],[.348,.516],[.415,.51],[.45,.47],[.457,.381],[.458,.282],[.46,.189],[.461,.149]]
  const drape=(u,v)=>{
    const t=v*(fall.length-1),i=Math.min(fall.length-2,Math.floor(t)),a=t-i
    const wave=.0054*Math.cos(u*24+v*1.5)+.0041*Math.sin(u*15-v*.92)
    return [-.567+.393*u-.033*v,fall[i][1]*(1-a)+fall[i+1][1]*a+wave,fall[i][0]*(1-a)+fall[i+1][0]*a+.59*wave]
  }
  b.grid(p.throw,LINEN,27,18,drape)
  for(const a of [.77,.83])b.grid(p.cover,LINEN,27,1,(u,v)=>{
    const [x,y,z]=drape(u,a+.012*v);return [x,y,z+.0018]
  })
  for(let i=0;i<23;i++){
    const [x,y,z]=drape(i/22,1);b.line(p.throw,.0022,[x,y,z],[x-.006,y-.03-.007*Math.sin(i),z+.001],LINEN)
  }
}

function bed(b,p,single){
  const w=single?1.194:1.793
  b.box(p.grain,0,.099,0,w-.24,.198,1.86,WOOD,.017)
  b.box(p.timber,0,.241,.019,w-.035,.192,2.01,WOOD,.019)
  b.box(p.timber,0,.558,-.972,w,1.116,.131,WOOD,.026)
  const n=single?1:2
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*(w-.072)/n
    soft(b,p.fabric,x,.708,-.89,(w-.092)/n,.698,.079,.027,Q(-.04),.006)
  }
  soft(b,paper,0,.437,.051,w-.082,.217,1.883,.049)
  trim(b,p.cover,0,.499,.051,w-.087,1.879,.052)
  soft(b,p.cover,0,.57,.293,w-.029,.166,1.46,.072,neutral,.022)
  soft(b,paper,0,.656,-.318,w-.052,.049,.237,.021,Q(-.103))
  for(let j=0;j<n;j++){
    const x=(j-(n-1)/2)*.812
    soft(b,0xeee8db,x,.705,-.64,.784,.419,.172,.076,Q(-.524,.021*(j||-1)),.024)
    soft(b,j?p.pillow:p.fabric,x,.657,-.466,.608,.295,.139,.066,Q(-.412,-.061*(j||-1)),.016)
  }
  // A woven bed runner drapes over the mattress, above a recessed wood plinth.
  const half=w/2
  const curve=[[-half+.005,.35],[-half+.006,.506],[-half+.008,.627],[-half+.041,.674],[-half+.144,.683],[0,.697],
    [half-.144,.683],[half-.041,.674],[half-.008,.627],[half-.006,.493],[half-.005,.345]]
  const sheet=(u,v)=>{
    const t=u*10,i=Math.min(9,Math.floor(t)),s=t-i
    return [curve[i][0]*(1-s)+curve[i+1][0]*s,
      curve[i][1]*(1-s)+curve[i+1][1]*s+.005*Math.cos(24*v+3*u)+.004*Math.cos(v*9+10*u),.453+.354*v+.014*Math.sin(u*11.1)]
  }
  b.grid(p.throw,LINEN,30,18,sheet)
  for(const k of [.109,.155,.867,.919])b.grid(p.cover,LINEN,30,1,(u,v)=>{
    const a=sheet(u,k+.013*v);a[1]+=.0019;a[0]+=Math.sign(a[0])*.0018;return a
  })
}

function chair(b,p,x,z,side){
  b.local(x,0,z,Q(0,side===1?Math.PI:0),()=>{
    for(const s of S)for(const d of S){
      b.cyl(p.frame,.196*s,.003,.193*d,.018,.006,MATTE,.017,8)
      b.line(p.grain,.024,[.196*s,.005,.193*d],[.164*s,.416,.163*d],UPRIGHT,.017)
      if(d<0)b.line(p.timber,.022,[.164*s,.383,-.163],[.2*s,.793,-.229],UPRIGHT,.024)
    }
    b.box(p.grain,0,.394,0,.422,.053,.413,WOOD,.018)
    soft(b,p.fabric,0,.445,.001,.451,.074,.426,.031,neutral,.008)
    // The bent wood rail is curved around the back and thins towards the ends.
    for(let j=0;j<10;j++){
      const a=(j-5)*.146,d=a+.146
      const px=t=>Math.sin(t)*.358,pz=t=>-.238+.358*(1-Math.cos(t))
      b.box(p.timber,(px(a)+px(d))/2,.756,(pz(a)+pz(d))/2,.054,.158,.04,WOOD,.009,Q(-.119,-(a+d)/2,0))
    }
  })
}

function table(b,p){
  const w=1.573,d=.752
  for(const s of S)for(const t of S){
    b.cyl(p.grain,s*.698,.005,t*.286,.026,.01,UPRIGHT,.025,8)
    b.line(p.timber,.042,[s*.698,.009,t*.286],[s*.658,.703,t*.237],UPRIGHT,.026,12)
    chair(b,p,s*.369,t*.464,t)
  }
  b.box(p.grain,0,.682,0,w-.17,.095,d-.18,WOOD,.017)
  b.box(p.timber,0,.731,0,w,.056,d,WOOD,.023)
  for(const s of S)for(const t of S){
    const x=s*.368,z=t*.197
    b.box(p.mat,x,.761,z,.409,.004,.281,RUG)
    b.lathe(p.enamel,x,.763,z,[[0,0],[.068,0],[.105,.009],[.116,.022],[.109,.023],[.084,.013],[0,.01]],CERAMIC,24)
    b.box(p.throw,x+.147,.772,z,.048,.014,.171,LINEN,.004)
    for(const j of S)b.line(p.grain,.0027,[x+.148+.005*j,.781,z-t*.108],[x+.148+.004*j,.781,z+t*.109],WOOD)
    b.cyl(p.tile,x-.142,.811,z-.058*t,.032,.091,CERAMIC,.025,14)
  }
  vase(b,.018,.76,-.022,0x737f67,.854)
}
function desk(b,p){
  b.box(p.timber,0,.734,-.224,1.391,.052,.619,WOOD,.016)
  for(const s of S)b.line(p.frame,.021,[.623,.003,-.2+.263*s],[.598,.717,-.205+.228*s],METAL,.016)
  b.box(p.grain,-.476,.328,-.22,.354,.656,.497,UPRIGHT,.013)
  for(let i=0;i<3;i++){
    const y=.126+.209*i
    b.box(p.timber,-.477,y,.035,.351,.198,.03,WOOD,.006)
    b.box(p.frame,-.477,y+.059,.052,.137,.011,.013,METAL,.002)
  }
  b.box(ink,.145,.777,-.283,.432,.026,.288,METAL,.01)
  b.box(0x474d4b,.145,.794,-.317,.401,.011,.162,METAL)
  for(let j=0;j<5;j++)for(let i=0;i<12;i++)b.box(0x232526,-.037+.033*i,.801,-.378+.032*j,.028,.006,.026)
  b.box(smoke,.145,.794,-.181,.134,.008,.061)
  b.local(.145,.792,-.417,Q(-.209),()=>{
    b.box(ink,0,.144,0,.431,.288,.019,METAL,.009)
    b.box(0x405c63,0,.145,.011,.405,.253,.005,LUMINOUS)
    b.box(0x6f8587,-.047,.157,.016,.249,.145,.002)
    b.box(0xd4caab,-.113,.201,.018,.083,.009,.001)
    b.box(0xb3c5c2,.13,.155,.016,.079,.144,.002)
  })
  book(b,-.411,.761,-.183,.223,.268,0x485b50,.037,-.11)
  book(b,-.408,.799,-.19,.201,.239,0xb39a77,.031,.062)
  cup(b,.465,.761,-.143,p.enamel)
  b.cyl(p.frame,.52,.775,-.421,.091,.028,METAL)
  b.line(p.frame,.011,[.52,.785,-.421],[.564,1.123,-.419],METAL)
  b.line(p.metal,.012,[.564,1.123,-.419],[.365,1.227,-.28],METAL)
  b.cyl(p.frame,.355,1.19,-.278,.037,.122,METAL,.078,22,Q(.28,0,-.39))
  b.oval(0xffe7bc,.331,1.126,-.26,.052,.016,.051,LUMINOUS)
  chair(b,p,.13,.269,1)
}
function cabinet(b,p){
  for(const s of S)for(const d of S)b.cyl(p.frame,.713*s,.085,d*.186,.022,.17,METAL,.016)
  b.box(p.grain,0,.432,-.011,1.558,.562,.445,WOOD,.018)
  for(const s of S){
    b.box(p.timber,s*.521,.432,.217,.503,.532,.042,UPRIGHT,.007)
    for(let i=0;i<16;i++)b.box(p.grain,s*.521+.03*(i-7.5),.428,.238,.006,.516,.007)
    b.cyl(p.metal,s*.304,.458,.24,.016,.015,METAL,.016,12,horizontal)
  }
  b.box(0x352c25,0,.426,.218,.486,.501,.021)
  for(let i=0;i<2;i++){
    b.box(p.timber,0,.299+.263*i,.226,.486,.238,.027,WOOD,.007)
    b.box(p.metal,0,.364+.264*i,.242,.153,.017,.012,METAL,.003)
  }
  b.box(p.tile,0,.726,-.004,1.593,.043,.483,STONE,.012)
  vase(b,-.55,.748,-.056,p.enamel,1.105)
  vase(b,-.347,.748,.051,p.throw,.723,false)
  book(b,.434,.748,-.017,.371,.277,0x333f3d,.051,.05)
  book(b,.428,.801,-.018,.345,.257,p.throw,.037,-.061)
  b.lathe(p.metal,.433,.84,-.015,[[0,0],[.053,0],[.114,.052],[.108,.053],[.047,.011],[0,.011]],METAL)
  b.local(.042,.75,-.163,Q(-.108),()=>{
    b.box(p.frame,0,.242,0,.374,.485,.026,UPRIGHT,.006)
    b.box(paper,0,.242,.017,.351,.461,.009)
    b.box(0xb69b7b,0,.267,.024,.267,.316,.004)
    b.cyl(p.throw,-.026,.316,.028,.079,.006,0,.079,28,horizontal)
    b.box(p.fabric,.028,.173,.033,.188,.083,.005)
  })
}
function coffee(b,p){
  b.lathe(p.grain,0,0,0,[[0,0],[.174,0],[.194,.024],[.194,.296],[.229,.322],[0,.323]],UPRIGHT,36,.818)
  for(let i=0;i<32;i++){
    const a=TAU*i/32
    b.cyl(p.timber,.192*Math.cos(a),.168,.158*Math.sin(a),.008,.273,UPRIGHT,.008,6)
  }
  b.lathe(p.tile,0,.321,0,[[0,0],[.495,0],[.534,.009],[.544,.026],[.539,.042],[.523,.047],[0,.047]],STONE,48,.542)
  book(b,-.186,.369,.024,.241,.303,0x62705b,.028,-.265)
  book(b,-.175,.398,.025,.192,.25,0xd1bda1,.021,-.112)
  b.box(p.frame,-.173,.42,.019,.122,.021,.108,WOOD,.008)
  b.cyl(p.grain,.167,.381,-.04,.158,.024,WOOD,.165,26)
  cup(b,.117,.394,-.029,p.enamel)
  cup(b,.217,.394,-.029,p.fabric)
}

function plant(b,p){
  b.lathe(p.enamel,0,0,0,[[0,0],[.123,0],[.136,.014],[.168,.315],[.168,.334],[.155,.336],[.151,.27],[0,.27]],CERAMIC,28)
  b.cyl(0x493624,0,.297,0,.154,.049)
  for(let i=0;i<3;i++){
    const a=2.4*i,R=.05+i*.012,h=1.449-i*.218
    const stem=y=>[Math.cos(a)*R+.02*Math.sin(y*7+i),y,Math.sin(a)*R+.024*Math.cos(y*5+i)]
    for(let j=0;j<5;j++)b.line(0x67533a,.012-j*.0015,stem(.31+(h-.31)*j/5),stem(.31+(h-.31)*(j+1)/5),UPRIGHT)
    for(let j=0;j<7;j++){
      const y=h-j*.094,pt=stem(y),angle=j*2.38+i*2.094
      const r=.16+.024*Math.sin(angle*3)
      const root=[pt[0]+Math.cos(angle)*.034,y+.047,pt[2]+Math.sin(angle)*.034]
      b.line(0x537048,.004,pt,root,LEAF)
      const leaf=(u,t)=>{
        const s=2*t-1,w=.071*Math.sin(u*PI)*s,dist=.035+r*u
        const Y=root[1]+u*(.092+.049*Math.sin(angle))+.036*Math.sin(u*PI)-.021*s*s*Math.sin(PI*u)
        return [(dist*Math.cos(angle)-w*Math.sin(angle))+pt[0]*(1-u*.51),Y,
          (dist*Math.sin(angle)+w*Math.cos(angle))+pt[2]*(1-u*.51)]
      }
      b.grid([0x37613b,0x56794b,0x627c48,0x2c523c][(i+j)%4],LEAF,7,4,leaf)
      b.grid(0x49663c,LEAF,7,4,leaf,true)
      for(let n=0;n<3;n++)b.line(0x81965a,.0017,leaf(n/3,.5),leaf((n+1)/3,.5),LEAF,.0013,4)
    }
  }
}
function lamp(b,p){
  b.lathe(p.tile,0,0,0,[[0,0],[.151,0],[.166,.011],[.166,.044],[.153,.05],[0,.05]],STONE)
  b.cyl(p.metal,0,.759,0,.013,1.465,METAL,.014)
  b.cyl(p.frame,0,.157,0,.023,.217,METAL)
  b.cyl(p.metal,0,1.384,0,.035,.153,METAL)
  b.lathe(0xece1c8,0,1.238,0,[[.218,0],[.218,.016],[.155,.309],[.15,.311],[.212,.016],[.212,0]],LUMINOUS,36)
  for(const [y,r]of [[1.243,.218],[1.548,.153]])b.ring(p.pillow,0,y,0,r,.004,LINEN,horizontal,36)
  for(let i=0;i<3;i++)b.line(p.metal,.002,[0,1.386,0],[.189*Math.cos(i*2.094),1.368,.189*Math.sin(i*2.094)],METAL)
  b.oval(0xffe5ad,0,1.436,0,.039,.057,.039,LUMINOUS)
  b.line(p.metal,.0028,[.043,1.356,0],[.043,1.129,0],METAL)
  b.cyl(p.frame,.043,1.116,0,.007,.041)
}
function rug(b,p){
  b.box(p.mat,0,.006,0,2.414,.012,1.684,RUG,.005)
  for(const s of S){
    for(let i=0;i<99;i++){
      const z=(i-49)*.0169
      b.line(p.cover,.0027,[1.195*s,.006,z],[s*(1.235+.008*Math.sin(i*4)),.004,z+.006*Math.cos(i)],RUG,.0031,4)
    }
    for(const [n,w] of [[.032,.018],[.097,.026],[.128,.005]]){
      b.box(p.trim,0,.0127,s*(.838-n),2.402-2*n,.0014,w,RUG)
      b.box(p.trim,s*(1.204-n),.0127,0,w,.0014,1.671-2*n,RUG)
    }
  }
  for(let j=-8;j<=8;j++)for(let i=0;i<5;i++){
    const t=i*.021
    b.line(i%2?p.pillow:p.cover,.0022,[-.911,.013,.066*j+t],[.024,.013,.066*j+t-.086],RUG,.0022,4)
    b.line(i%2?p.pillow:p.cover,.0022,[.024,.013,.066*j+t-.086],[.932,.013,.066*j+t],RUG,.0022,4)
  }
}

function tap(b,p,x,y,z,h=.247){
  const c=p.metal
  b.cyl(c,x,y+.022,z,.024,.044,METAL)
  b.cyl(c,x,y+h/2,z,.014,h,METAL)
  const r=.073
  const point=a=>[x,y+h+r*Math.sin(a),z+r-r*Math.cos(a)]
  for(let i=0;i<12;i++)b.line(c,.011,point(i*PI/12),point((i+1)*PI/12),METAL)
  b.cyl(c,x,y+h-.022,z+.146,.016,.048,METAL)
  b.line(c,.006,[x,y+.045,z],[x+.061,y+.137,z+.016],METAL)
}
function kitchen(b,p){
  const light=p.fabric===styles[0].fabric?0xebe4d8:p.fabric
  b.box(p.frame,0,.06,-.041,2.077,.12,.516)
  b.box(p.grain,0,.443,-.021,2.171,.668,.566)
  for(const s of S)b.box(p.timber,s*1.074,.816,-.017,.022,.113,.572,UPRIGHT)
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.542
    if(i===2){
      b.box(ink,x,.484,.274,.536,.686,.051,METAL,.01)
      b.box(0x323638,x,.422,.302,.474,.386,.012,CERAMIC,.006)
      b.box(steel,x,.676,.31,.438,.017,.021,METAL,.005)
      for(const t of S)b.cyl(steel,x+.176*t,.764,.303,.024,.021,METAL,.024,12,horizontal)
      b.box(0x222624,x,.766,.303,.179,.057,.006)
      b.box(0x90ad9f,x,.766,.307,.079,.012,.005,LUMINOUS)
    }else{
      const n=i===3?3:1
      for(let j=0;j<n;j++){
        b.box(p.timber,x,.109+.758*(j+.5)/n,.283,.535,.758/n-.009,.041,UPRIGHT,.005)
        b.box(p.frame,x,.083+.758*(j+1)/n,.302,.463,.017,.012)
      }
    }
  }
  // Four stone slabs leave a real opening for the inset bowl.
  const slab=(x,z,w,d)=>b.box(p.tile,x,.894,z,w,.053,d,STONE,.006)
  slab(-.954,-.001,.276,.632);slab(.353,-.001,1.478,.632)
  slab(-.601,-.248,.434,.139);slab(-.601,.263,.434,.106)
  b.box(smoke,-.601,.793,.016,.428,.033,.388,METAL)
  b.cyl(steel,-.601,.815,.02,.038,.012,METAL)
  for(const s of S){
    b.box(steel,-.601+s*.212,.854,.016,.012,.145,.397,METAL)
    b.box(steel,-.601,.855,.015+s*.194,.435,.147,.012,METAL)
  }
  tap(b,p,-.6,.923,-.233)
  b.box(ink,.269,.928,.022,.547,.017,.451,CERAMIC,.008)
  for(const t of S)b.ring(0x9a9b98,.269+t*.135,.938,.024,.096,.0026,METAL,horizontal,22)
  b.cyl(0x565d5b,.39,1.004,.017,.092,.127,METAL,.087,24)
  b.cyl(steel,.39,1.069,.017,.096,.013,METAL)
  b.cyl(ink,.39,1.089,.017,.027,.028)
  for(const t of S)b.box(ink,.39+t*.109,1.043,.017,.051,.013,.065,METAL,.005)
  b.box(p.tile,0,1.346,-.299,2.173,.857,.04,STONE)
  for(let i=0;i<5;i++){
    const x=(i-2)*.434
    b.box(light,x,1.93,-.141,.428,.716,.345,0,.007)
    b.box(p.frame,x,1.579,.033,.398,.012,.011,METAL)
  }
  b.box(0xb6ada2,.303,1.537,-.098,.701,.069,.421,METAL,.012)
  b.box(0xf9e8c9,-.421,1.565,-.106,1.198,.013,.021,LUMINOUS)
  b.box(p.timber,-.135,1.085,-.221,.19,.311,.019,UPRIGHT,.008,Q(-.14))
  for(let i=0;i<3;i++){
    b.cyl(p.enamel,.681+i*.146,.996+.017*i,-.129,.059,.149+.034*i,CERAMIC)
    b.cyl(p.grain,.681+i*.146,1.075+.034*i,-.129,.062,.017,WOOD)
  }
  vase(b,.865,.923,.13,p.cover,.667)
}

function sink(b,p){
  b.box(p.grain,0,.125,-.032,.661,.25,.419,WOOD,.014)
  b.box(p.timber,0,.492,-.018,.748,.486,.486,WOOD,.008)
  for(let j=0;j<2;j++){
    b.box(p.timber,0,.368+.244*j,.227,.744,.224,.041,WOOD,.009)
    b.box(p.frame,0,.451+.244*j,.249,.541,.016,.018,METAL)
  }
  b.box(p.tile,0,.759,-.004,.79,.056,.519,STONE,.009)
  b.lathe(porcelain,-.037,.786,.044,[[0,0],[.141,0],[.176,.021],[.219,.086],[.23,.119],[.22,.126],
    [.209,.118],[.187,.07],[.133,.029],[0,.02]],CERAMIC,40,.724)
  b.cyl(steel,-.037,.809,.044,.021,.006,METAL)
  tap(b,p,-.037,.788,-.176,.186)
  b.cyl(p.cover,.269,.845,.099,.037,.113,CERAMIC)
  b.cyl(p.metal,.269,.927,.099,.014,.057,METAL)
  b.box(p.metal,.251,.951,.099,.052,.009,.015,METAL)
  b.box(p.tile,0,1.335,-.264,.735,1.187,.018,STONE,.004)
  // Restrained reflection tint stays readable with no environment map.
  b.cyl(p.metal,0,1.516,-.231,.352,.043,METAL,.352,48,horizontal)
  b.cyl(0x9bafb2,0,1.516,-.208,.339,.009,CERAMIC,.339,48,horizontal)
  b.ring(0xe2d3ae,0,1.516,-.2,.315,.003,LUMINOUS,neutral,48)
}
function toilet(b,p){
  b.lathe(porcelain,0,0,.043,[[0,0],[.143,0],[.151,.029],[.124,.125],[.129,.201],[.179,.281],
    [.191,.334],[.191,.373],[.174,.391],[0,.391]],CERAMIC,32,1.491)
  b.box(porcelain,0,.24,-.178,.321,.464,.238,CERAMIC,.042)
  b.box(porcelain,0,.593,-.257,.419,.482,.212,CERAMIC,.049)
  b.box(0xe8ebe7,0,.835,-.257,.422,.042,.221,CERAMIC,.019)
  b.cyl(steel,0,.859,-.251,.035,.009,METAL,.035,16)
  b.box(0x5b6660,0,.864,-.251,.003,.001,.063)
  b.oval(0xd8dbd5,0,.39,.094,.191,.021,.261,CERAMIC)
  b.oval(porcelain,0,.417,.094,.196,.031,.262,CERAMIC)
  b.box(p.metal,0,.398,-.128,.244,.028,.047,METAL,.007)
}
function shower(b,p,glass){
  b.box(p.tile,0,.033,0,.891,.066,.891,STONE,.017)
  b.box(steel,0,.067,-.331,.576,.008,.067,METAL,.004)
  for(let j=0;j<9;j++)b.box(smoke,(j-4)*.063,.072,-.327,.039,.001,.031)
  for(const s of S){
    // Only the perimeter of the side frame is opaque.
    glass.box(0xbad3d6,.426*s,1.07,-.004,.009,1.982,.822)
    for(const t of S)b.box(p.frame,s*.425,1.084,t*.425,.025,2.046,.026,METAL)
    for(const y of [.074,2.082]){
      b.box(p.frame,s*.425,y,0,.025,.026,.861,METAL)
      b.box(p.frame,0,y,s*.425,.871,.026,.025,METAL)
    }
  }
  b.box(p.tile,0,1.072,-.43,.837,2.023,.031,STONE)
  for(let j=1;j<4;j++)b.box(p.grain,0,.056+j*.504,-.412,.835,.002,.002)
  glass.box(0xc9dddd,.001,1.074,.419,.816,1.978,.009)
  b.box(p.frame,-.173,1.072,.422,.013,1.988,.013,METAL)
  b.box(p.frame,-.113,1.085,.438,.013,.366,.016,METAL)
  b.line(steel,.011,[0,.949,-.342],[0,2.052,-.342],METAL)
  b.line(steel,.011,[0,2.052,-.342],[0,2.052,.017],METAL)
  b.cyl(p.frame,0,2.025,.017,.134,.035,METAL,.134,32)
  b.cyl(steel,0,2.005,.017,.122,.008,METAL,.122,32)
  b.cyl(steel,0,1.01,-.342,.033,.251,METAL,.033,18,side)
  b.line(steel,.014,[.161,1.13,-.331],[.161,1.491,-.317],METAL)
  b.cyl(steel,.161,1.524,-.327,.05,.031,METAL,.05,20,Q(1.31))
  const hose=new T.CatmullRomCurve3([V(.081,1.01,-.332),V(.119,.555,-.229),V(.259,.625,-.263),V(.161,1.127,-.337)])
  b.add(new T.TubeGeometry(hose,24,.005,6,false),steel,0,0,0,1,1,1,METAL)
  b.box(p.metal,-.274,1.247,-.328,.209,.019,.129,METAL)
  for(const i of S)b.cyl(i<0?p.enamel:p.fabric,-.274+.043*i,1.342,-.328,.031,.171,CERAMIC)
}

const makers={sofa,bed:(b,p)=>bed(b,p,false),single:(b,p)=>bed(b,p,true),table,desk,cabinet,coffee,plant,lamp,rug,kitchen,sink,toilet,shower}
export function furniture(kind,finish=0){
  if(!Object.hasOwn(makers,kind))throw new RangeError('Unknown furniture: '+kind)
  const group=new T.Group(),pieces=new Pieces(),glass=new Pieces()
  group.name='furniture-'+kind
  makers[kind](pieces,styles[finish]??styles[0],glass)
  group.add(pieces.mesh(material()))
  if(glass.indices.length){
    const panel=new T.MeshStandardMaterial({vertexColors:true,roughness:.19,metalness:.06,opacity:.135,transparent:true,
      side:T.DoubleSide,depthWrite:false})
    panel.forceSinglePass=true
    const screens=glass.mesh(panel)
    screens.castShadow=screens.receiveShadow=false
    group.add(screens)
  }
  return group
}
