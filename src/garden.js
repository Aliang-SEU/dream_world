// Scenic details share the building kit's flat colours and buffer layout.
// Pass a seeded PRNG to make a street identical on each visit.
import { atelier } from './landmarks.js'
const {sin,cos,PI,max,min}=Math, TAU=2*PI
const shift=([x,y,z],a,b,c)=>[x+a,y+b,z+c]
const polar=([x,y,z],a,d,h=0)=>[x+d*sin(a),y+h,z+d*cos(a)]
const bark=[0x665346,0x55473b,0x7a6855,0x685c4d]
const sycamore=[0x93856e,0xa79b80,0x857a63,0x776d58,0xb3a38a]
const leaf={
  plane:[0x314e40,0x425f45,0x557348,0x637f4b,0x789253,0x8a9e59],
  tree:[0x243f36,0x355944,0x43694c,0x55794f,0x658556,0x80995c],
  hedge:[0x2a4939,0x38593c,0x476a41,0x557948,0x6c8850,0x81985b],
  bloom:[0x444f3a,0x546348,0x69784e,0x85905b,0x9c9f68,0xb1af77],
  flowers:[0x725c52,0x927464,0xb2937c,0xc4a18d,0xd9b8a4,0xe9d3be],
  willow:[0x344f3a,0x476340,0x5c7844,0x6e8848,0x859b55,0x96a963],
  pine:[0x1d382e,0x284637,0x365a43,0x456e50,0x527a55,0x678964]
}

export function garden(kind,r=Math.random) {
  const b=atelier(kind)
  switch(kind) {
    case 'willow': willow(b,r);break
    case 'bloom': case 'plane': case 'tree': broadleaf(b,r,kind);break
    case 'pine': pine(b,r);break
    case 'hedge': hedge(b,r);break
    case 'lotus': lotus(b,r);break
    case 'pavilion': pavilion(b);break
    case 'stone': stone(b);break
    case 'fountain': fountain(b);break
    case 'stop': stop(b);break
  }
  const model=b.model()
  if (Object.hasOwn(leaf,kind)) soften(model)
  return model
}

// Blend normals over each continuous branch and leaf cluster, retaining
// non-indexed buffers and each face's material for the instancing pass.
function soften(model) {
  const normals=new Map(), faces=[]
  for(const m of model.children) {
    const {position:p,normal:n}=m.geometry.attributes
    for(let i=0;i<p.count;i++) {
      const key=p.getX(i)+','+p.getY(i)+','+p.getZ(i)
      let a=normals.get(key)
      if(!a){a=[0,0,0];normals.set(key,a)}
      a[0]+=n.getX(i);a[1]+=n.getY(i);a[2]+=n.getZ(i)
      faces.push([n,i,a])
    }
  }
  for(const [n,i,a] of faces) {
    const length=Math.hypot(...a)
    if(length<1e-4) continue // Two-sided fronds retain their individual normals.
    const scale=.78/length
    const x=n.getX(i)*.22+a[0]*scale,y=n.getY(i)*.22+a[1]*scale,z=n.getZ(i)*.22+a[2]*scale
    const l=Math.hypot(x,y,z)||1
    n.setXYZ(i,x/l,y/l,z/l)
  }
}

// Open, tapering branches sit a little way inside the previous fork.
function branch(b,from,to,r0,r1,paint=bark,n=4) {
  const [dx,dy,dz]=to.map((v,i)=>v-from[i])
  const az=Math.atan2(dx,dz),el=Math.atan2(dy,Math.hypot(dx,dz))
  const ring=(p,rad)=>Array.from({length:n},(_,i)=>{
    const a=(i+.17)*TAU/n,u=rad*cos(a),v=-rad*sin(a)
    return shift(p,u*cos(az)+v*sin(az)*sin(el),-v*cos(el),-u*sin(az)+v*cos(az)*sin(el))
  })
  b.belt(paint,ring(shift(from,-dx*.056,-dy*.056,-dz*.056),r0),ring(to,r1))
}

// Continuous rings keep the trunk closed through bends. Raised ribs at
// ground level broaden into the roots, fading into the bark as they rise.
function base(b,r,phase,paint,height,lean) {
  const foot=[0,.006,0]
  const fork=polar(foot,phase+.27,lean*.73,height)
  const bends=[foot,polar(foot,phase,.036,.18),polar(foot,phase,lean*.82,height*.42),
    polar(foot,phase+.18,lean,height*.69),fork]
  const radius=[.217,.178,.148,.126,.1]
  const roots=Array.from({length:9},(_,j)=>j%2?.128*r()+.086:-.02*r())
  let lower
  for(let i=0;i<bends.length;i++) {
    const level=roots.map((reach,j)=>polar(bends[i],phase+j*TAU/9+i*.066,
      radius[i]+reach*[1,.27,.061,.04,0][i],(i===1||i===2)?reach*.55:0))
    if(lower)b.belt(paint,lower,level)
    lower=level
  }
  b.cap(paint[0],lower)
  return fork
}

// A folded blade catches the sky on one flank and shade on the other.
// Each spray shares an origin, but its leaves vary in curl, reach and tilt.
function blade(b,r,color,p,a,reach,dy,width) {
  const tip=polar(p,a,reach,dy)
  const center=polar(p,a,reach*(.51+.19*r()),dy*.51+width*.28)
  const side=a+PI*.5
  b.tri(color,p,polar(center,side,-width,-width*(.12+.55*r())),tip)
  b.tri(color,p,tip,polar(center,side,width*.92,-width*(.08+.48*r())))
}

// Keep the shaded heart of a branch small. On its two exposed layers,
// overlapping leaf fans break up both the silhouette and the upper surface.
function cluster(b,r,colors,p,rx,ry,rz,light=0,n=6) {
  const a=r()*TAU, rim=[],crown=[]
  const pine=colors===leaf.pine
  const point=(t,d,h)=>shift(p,rx*d*sin(t),ry*h,rz*d*cos(t))
  const top=point(a,.17,.86),bottom=point(a,-.16,-.59)
  const size=(rx+rz)*.5
  for(let i=0;i<n;i++){
    const t=a+(i+.27*r())*TAU/n
    rim.push(point(t,.57+.21*r(),.06-.32*r()))
    crown.push(point(t+.21,.36+.19*r(),.36+.3*r()))
  }
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    b.tri(colors[light],rim[j],rim[i],bottom)
    b.quad(colors[light+1],rim[i],rim[j],crown[j],crown[i])
    b.tri(colors[light+2],crown[i],crown[j],top)
    for(let layer=0;layer<2;layer++){
      const t=a+(i+layer*.5+.24*r())*TAU/n
      const root=layer?point(t,.17,.61):point(t,.49,.13+.25*r())
      const tint=light+layer+1
      const blades=layer?2:3
      for(let k=0;k<blades;k++){
        const angle=t+(k-(blades-1)*.5)*.7+(r()-.5)*.38
        const length=size*(.395+.285*r())
        const lift=ry*((layer?.16:-.24)-r()*.47)
        const width=size*(pine?.13:.17)*(.74+.58*r())
        blade(b,r,colors[tint+(r()<.42?1:0)],root,angle,length,lift,width)
      }
    }
  }
}

function broadleaf(b,r,kind) {
  const tall=kind==='plane',blossom=kind==='bloom',small=kind==='tree'
  const phase=TAU*r(),paint=tall?sycamore:bark,green=leaf[kind]
  const fork=base(b,r,phase,paint,tall?1.81:1.27,tall?.139:.215)
  const arms=small?4:5,spread=tall?1.52:small?1.04:1.32
  for(let i=0;i<arms;i++){
    const a=phase+(i+.29*r())*TAU/arms
    const reach=spread*(.76+.33*r()),lift=.42+r()*.39
    const crook=polar(fork,a,reach*.51,lift)
    branch(b,fork,crook,.093,.065,paint,5)
    for(let j=0;j<(small?2:3);j++){
      const dir=a-.72+j*(small?1.16:.75)+r()*.25
      const h=(j===1?.52:.08)+.54*r()
      const end=polar(crook,dir,reach*(.37+.43*r()),h)
      branch(b,crook,end,.062,.023,paint)
      const s=(.78+r()*.31)*(small?.84:1)
      const tint=h>.62?1:0
      cluster(b,r,green,end,s,s*(tall?.87:.73),s*.94,tint,blossom?4:5)
      if(blossom)flowerSpray(b,r,end,s,dir)
    }
  }
  const top=polar(fork,phase+1,.24,tall?1.86:small?1.46:1.51)
  branch(b,fork,top,.093,.037,paint,5)
  cluster(b,r,green,top,.94,.87,.93,2,7)
  if(!small)for(let i=0;i<2;i++){
    const q=polar(top,phase+i*2.76,.688,.04+r()*.23)
    cluster(b,r,green,q,.69,.56,.72,2,5)
    if(blossom)flowerSpray(b,r,q,.78,phase+i*2.76)
  }
}

function flowerSpray(b,r,p,size,a) {
  for(let i=0;i<3;i++){
    const dir=a+i*2.4
    const h=size*(.39+.11*r())
    const root=polar(p,dir,size*(.12+.42*r()),h)
    for(let j=0;j<3;j++){
      const tint=2+Math.floor(r()*4)
      blade(b,r,leaf.flowers[tint],root,dir+j*2.094,size*(.11+.108*r()),.014+r()*.082,.081*size)
    }
  }
}

function pine(b,r) {
  const phase=r()*TAU,c=leaf.pine
  let last=base(b,r,phase,bark,1.23,.34)
  for(let i=0;i<7;i++) {
    const dir=phase+i*2.43+.25*r(),t=i/7
    const node=polar(last,dir,.08+.15*r(),.308+r()*.093)
    branch(b,last,node,.117-.077*t,.107-.075*t,bark,5)
    const len=(1.15+.26*r())*(1-.6*t),joint=polar(node,dir,len*.64,-.17+r()*.21)
    branch(b,node,joint,.074,.06)
    for(let j=0;j<2;j++) {
      const a=dir+(j?.65:-.59)
      const end=polar(joint,a,len*.68,.174+r()*.16)
      branch(b,joint,end,.057,.021)
      const s=(1-.35*t)*(.96+.18*r())
      cluster(b,r,c,end,.852*s,.442*s,.76*s,i>4?1:0,5)
    }
    last=node
  }
  cluster(b,r,c,shift(last,0,.21,0),.75,.564,.695,2,6)
}

function willow(b,r) {
  const c=leaf.willow,phase=r()*TAU
  const fork=base(b,r,phase,bark,1.77,.43)
  for(let j=0;j<8;j++) {
    const dir=phase+j*2.399+.31*r(),high=j>4
    const elbow=polar(fork,dir,high?.35:.72,.43+.26*r())
    const node=polar(elbow,dir+.55,high?.242:.49,high?1.16:.44+.41*r())
    branch(b,fork,elbow,.105,.078,bark,5)
    branch(b,elbow,node,.091,.04)
    const s=.92+r()*.16
    cluster(b,r,c,node,s,s*.77,s*.93,high?2:0,5)
    for(let i=0;i<6;i++){
      const a=dir+(i/5-.5)*3.56+r()*.15
      const origin=polar(node,a,s*(.4+.23*r()),.12+.19*r())
      const length=min(origin[1]-.44,(high?.72:1.36)+1.27*r())
      const tilt=.24+.31*r(),width=.029+r()*.031
      const center=t=>shift(polar(origin,a,tilt*(1-(1-2*t)**2)+.228*t,-length*t),.182*t*t,0,.093*t)
      const point=(t,k)=>polar(center(t),a+PI*.5+.65*t,k*width)
      const A=point(0,-.41),B=point(0,.41),C=point(.31,-1),D=point(.31,1)
      const E=point(.67,-.51),F=point(.67,.51),G=center(1)
      const light=(high?2:1)+(i%3===1?1:0)
      b.quad(c[light],A,C,D,B);b.quad(c[light],A,B,D,C)
      b.quad(c[light+1],C,E,F,D);b.quad(c[light+1],C,D,F,E)
      b.tri(c[light+1],E,G,F);b.tri(c[light+1],E,F,G)
      for(const [pivot,side] of [[.32,-1],[.57,1],[.68,-1]]) {
        const o=center(pivot),q=polar(o,a+PI*.52,.155*side,-.244)
        const edge=polar(o,a+PI*.52,.11*side,-.079)
        b.tri(c[light+1],o,q,edge);b.tri(c[light+1],o,edge,q)
      }
    }
  }
}

function hedge(b,r){
  for(let i=0;i<4;i++){
    const q=[(i-1.5)*.58,.288+r()*.16,(r()-.5)*.481]
    const s=.457+r()*.28
    cluster(b,r,leaf.hedge,q,s,s*.863,s,i%2,4)
  }
}

function lotus(b,r) {
  const {tri,rod,ball}=b
  const pink=[0xbc737d,0xd5a5a1,0xefd7cd],g=[0x3e715d,0x598764,0x739350]
  for(let j=0;j<5;j++){
    const a=j*TAU/5+r()*.21,R=.238+.144*r(),p=polar([0,0,0],a,.409,.03+j*.016)
    const pt=t=>polar(p,a+t,R*(1+.047*sin(t*5)),.029+.034*sin(t+1))
    for(let i=0;i<11;i++) tri(i%4===0?g[1]:g[j%3],p,pt(.342+5.83*i/11),pt(.342+5.83*(i+1)/11))
  }
  rod(0x558348,[0,0,0],[0,.394,0],.019)
  for(let j=0;j<3;j++){
    for(let i=0;i<7;i++){
      const a=TAU*i/7+j*.43,R=.243-j*.061
      const center=[0,.339+j*.01,0]
      const left=polar(center,a-.525,.787*R,.067),right=polar(center,a+.525,.787*R,.067)
      const tip=polar(center,a,R,.127+j*.041)
      tri(pink[j],center,left,tip);tri(pink[j],center,tip,right)
      tri(pink[max(0,j-1)],tip,left,center);tri(pink[max(0,j-1)],right,tip,center)
    }
  }
  ball(0xffc335,0,.488,0,.068,.052,.072,7,4)
}

function pavilion({drum,roof,spire,rod}) {
  drum(0x819aa0,0,.137,0,1.644,.274,6)
  drum(0xebe2c9,0,.31,0,1.782,.167,6)
  const p=(j,h)=>polar([0,h,0],(j-.5)*PI/3,1.438)
  for(let j=0;j<6;j++){
    const [x,,z]=p(j,0)
    drum(0xb94c33,x,1.32,z,.092,1.886,6)
    drum(0xccc6b4,x,.469,z,.132,.192,6)
    drum(0xf2c166,x,2.092,z,.164,.144,6)
    if(j%3){
      rod(0x943626,p(j,.759),p(j+1,.759),.111)
      rod(0xbf4e31,p(j,1.104),p(j+1,1.104),.059)
    }
  }
  drum(0x206362,0,2.241,0,1.636,.257,6)
  roof(0,2.398,0,4.032,4.032,1.161,{n:6,top:0,steps:6,trim:.076,lift:.349,c:0x3a596b,tile:0x516f7e})
  spire(0,3.552,0,.163,.462)
}

function stone({drum,ball}) {
  const light=0xe9e5cf,cool=0xbbc3b8,dark=0x46595d
  drum(cool,0,.072,0,.326,.144,10)
  drum(light,0,.188,0,.357,.112,10)
  ball(light,0,.473,0,.334,.368,.334,10,6)
  for(let j=0;j<5;j++) {
    const a=TAU*j/5
    ball(dark,.295*sin(a),.475,.295*cos(a),.079,.078,.079,6,4)
  }
  drum(cool,0,.737,0,.285,.098,8,.261)
  drum(light,0,.875,0,.199,.231,8,.185)
  drum(cool,0,1,0,.277,.067)
  drum(light,0,1.092,0,.325,.144,8,.091)
  ball(cool,0,1.237,0,.112,.127,.112,7,4)
  ball(light,0,1.396,0,.077,.092,.077,7,4)
}

function stop({box,rod,ball}) {
  const green=0x157469,grey=0x3c5358,light=0xfff6de
  for(let s of [-1,1]) {
    box(grey,1.198*s,1,0,.103,2,.107)
    rod(grey,[s*1.198,1.567,0],[s*1.198,2.046,.594],.055)
  }
  box(green,0,2.075,.121,3.083,.156,1.215)
  box(0x5aa68a,0,2.167,.121,3.121,.055,1.236)
  box(green,0,1.205,-.015,2.4,1.133,.062)
  box(light,0,1.196,.024,2.219,.872,.064)
  for(let j=-1;j<2;j++) {
    box(j===1?0xe9804c:green,j*.684,1.465,.077,.569,.162,.039)
    for(let k=0;k<3;k++)box(0x7caaaa,j*.684,1.302-k*.142,.077,.537,.042,.027)
  }
  box(0xad753e,0,.488,.194,1.768,.128,.401)
  for(let s of [-1,1])box(grey,.68*s,.22,.216,.124,.45,.254)
  box(grey,1.524,1.111,.677,.075,2.222,.083)
  ball(green,1.524,2.143,.677,.266,.266,.062,10,6)
  box(light,1.524,2.157,.742,.316,.221,.061)
  box(green,1.524,2.189,.774,.241,.111,.042)
}

function fountain({drum,rod,ball}) {
  const pearl=0xf3e5ce,silver=0xb7b3a3,shine=0xfff3de,water=0x95dcdf
  drum(0xb7bdb8,0,.105,0,2.569,.21,24)
  drum(pearl,0,.29,0,2.49,.217,24)
  drum(0x63bdc8,0,.405,0,2.312,.044,24)
  drum(silver,0,.624,0,.87,.395,12,.732)
  drum(pearl,0,1.082,0,.627,.551,12,.463)
  drum(shine,0,1.355,0,.713,.146,12)
  // Eight idealised musicians in two rings.
  for(let j=0;j<8;j++) {
    const high=j<3,a=(high?j/3:(j-3)/5)*TAU
    const [x,y,z]=polar([0,0,0],a,high?.319:1.046,high?1.414:.438),h=high?1.262:.972
    const p=(u,v)=>[x+u*cos(a),y+v*h,z-u*sin(a)]
    drum(pearl,x,y+h*.25,z,.243,h*.5,6,.085)
    drum(shine,x,y+h*.596,z,.102,h*.266,6,.163)
    ball(pearl,...p(.031,.86),.123,.143,.123,7,4)
    ball(silver,...p(.042,.971),.069,.087,.071,6,4)
    for(const side of [-1,1]) {
      rod(pearl,p(side*.109,.668),p(side*.233,.749),.055)
      rod(pearl,p(side*.233,.749),p(side*.245,side>0?1.092:.534),.049)
    }
    const arc=t=>polar([0,0,0],a+.326,1.256+.894*t,.417+2.323*t*(1-t))
    for(let k=0;k<6;k++)rod(k%2?water:0xdff4f0,arc(k/6),arc((k+1)/6),.033)
  }
}
