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

// Open tapered sections meet inside the next fork. A slightly asymmetric
// collar at the base blends into the roots.
function branch(b,from,to,r0,r1,paint=bark,n=4) {
  const [dx,dy,dz]=to.map((v,i)=>v-from[i])
  const az=Math.atan2(dx,dz),el=Math.atan2(dy,Math.hypot(dx,dz))
  const ring=(p,rad)=>Array.from({length:n},(_,i)=>{
    const a=(i+.17)*TAU/n,u=rad*cos(a),v=-rad*sin(a)
    return shift(p,u*cos(az)+v*sin(az)*sin(el),-v*cos(el),-u*sin(az)+v*cos(az)*sin(el))
  })
  b.belt(paint,ring(from,r0),ring(to,r1))
}

function base(b,r,phase,paint,height,lean) {
  const foot=[0,.01,0], heel=polar(foot,phase,.038,.35)
  const elbow=polar(heel,phase,lean,height*.38)
  const fork=polar(elbow,phase+2.64,lean*.71,height*.62-.36)
  branch(b,foot,heel,.316,.181,paint,8)
  branch(b,heel,elbow,.194,.151,paint,7)
  branch(b,elbow,fork,.166,.134,paint,6)
  for(let i=0;i<5;i++){
    const p=polar(foot,phase+i*TAU/5,.31+.21*r(),.016)
    branch(b,p,heel,.026,.123,paint,3)
  }
  return fork
}

// Stagger the lobes of the canopy. A dark flattened underside, broken
// silhouette and a few overhanging leafy shoots keep the outer edges soft.
function cluster(b,r,colors,p,rx,ry,rz,light=0,n=6,sprouts=2) {
  const a=r()*TAU, dx=(r()-.5)*rx*.39, dz=(r()-.5)*rz*.39
  const rim=[],crown=[]
  for(let j=0;j<n;j++){
    const t=a+(j+r()*.37)*TAU/n,d=.79+r()*.42
    rim.push(shift(p,rx*d*sin(t),ry*(r()*.52-.49),rz*d*cos(t)))
    const k=.41+r()*.38
    crown.push(shift(p,rx*k*sin(t+.32)+dx,ry*(.31+r()*.52),rz*k*cos(t+.32)+dz))
  }
  const low=shift(p,0,-.79*ry,0),tip=shift(p,dx,.95*ry,dz)
  for(let j=0;j<n;j++){
    const k=(j+1)%n
    b.tri(colors[light],rim[k],rim[j],low)
    b.quad(colors[light+1+(r()>.71?1:0)],rim[j],rim[k],crown[k],crown[j])
    b.tri(colors[light+2+(r()>.75?1:0)],crown[j],crown[k],tip)
  }
  for(let j=0;j<sprouts;j++){
    const k=Math.floor(j*n/sprouts),root=rim[k]
    const dir=Math.atan2(root[0]-p[0],root[2]-p[2])
    const size=min(rx,rz)*(.22+r()*.22)
    const start=polar(root,dir,-size*.53,ry*.23)
    const end=polar(root,dir,size,-ry*.23)
    for(let v=-1;v<=1;v++) {
      const left=polar(root,dir+PI/2,v*size*.36,-v*v*size*.16)
      const right=polar(root,dir+PI/2,(v+1)*size*.36,-((v+1)**2)*size*.16)
      const point=polar(end,dir+PI/2,(v+.5)*size*.48,(r()-.5)*size)
      b.tri(colors[light+2],start,left,right)
      b.tri(colors[light+1],left,point,right)
    }
  }
}

function broadleaf(b,r,kind) {
  const tall=kind==='plane',blossom=kind==='bloom',small=kind==='tree'
  const phase=TAU*r(),paint=tall?sycamore:bark,green=leaf[kind]
  const fork=base(b,r,phase,paint,tall?1.86:1.28,tall?.146:.21)
  const arms=small?4:5,spread=tall?1.48:small?1.01:1.32
  for(let i=0;i<arms;i++){
    const a=phase+(i+.21*r())*TAU/arms
    const reach=spread*(.68+.34*r()),lift=.51+r()*.32
    const crook=polar(fork,a,reach*.51,lift)
    branch(b,fork,crook,.113,.083,paint,5)
    for(let j=0;j<(small?2:3);j++){
      const dir=a-.82+j*.78+r()*.23
      const h=(j===1?.37:.06)+.46*r()
      const end=polar(crook,dir,reach*(.33+.44*r()),h)
      branch(b,crook,end,.072,.026,paint)
      const size=(.72+r()*.33)*(small?.8:1)
      const tint=h>.59?1:0
      cluster(b,r,green,end,size,size*(tall?.89:.69),size*.93,tint,7,2)
      const pos=polar(end,dir,.46*size,size*(.36+.22*r()))
      const c=blossom&&j!==0?leaf.flowers:green
      cluster(b,r,c,pos,.55*size,.47*size,.52*size,tint+1,5,1)
    }
  }
  const top=polar(fork,phase+1,.35,tall?1.86:small?1.44:1.47)
  branch(b,fork,top,.111,.043,paint,5)
  cluster(b,r,green,top,.91,.86,.96,2,7,2)
  if(!small)for(let i=0;i<2;i++) {
    const q=polar(top,phase+i*2.757,.657,.04+r()*.22)
    cluster(b,r,blossom?leaf.flowers:green,q,.62,.555,.68,2,6,1)
  }
}

function pine(b,r) {
  const phase=r()*TAU,c=leaf.pine
  let last=base(b,r,phase,bark,1.23,.34)
  for(let i=0;i<7;i++) {
    const dir=phase+i*2.43+.25*r(),t=i/7
    const node=polar(last,dir,.12+.15*r(),.308+r()*.093)
    branch(b,last,node,.145-.09*t,.121-.088*t,bark,5)
    const len=(1.15+.26*r())*(1-.6*t),joint=polar(node,dir,len*.64,-.17+r()*.21)
    branch(b,node,joint,.074,.06)
    for(let j=0;j<2;j++) {
      const a=dir+(j?.65:-.59)
      const end=polar(joint,a,len*.68,.174+r()*.16)
      branch(b,joint,end,.057,.021)
      const s=(1-.35*t)*(.9+.18*r())
      cluster(b,r,c,end,.825*s,.417*s,.76*s,i>4?1:0,7,3)
      const bud=polar(end,a,.42*s,.118)
      cluster(b,r,c,bud,.41*s,.23*s,.41*s,1,5,1)
    }
    last=node
  }
  cluster(b,r,c,shift(last,0,.26,0),.72,.591,.689,2,7,2)
}

function willow(b,r) {
  const c=leaf.willow,phase=r()*TAU
  const fork=base(b,r,phase,bark,1.77,.398)
  for(let j=0;j<9;j++) {
    const dir=phase+j*2.399+.31*r(),high=j>5
    const elbow=polar(fork,dir,high?.35:.72,.43+.26*r())
    const node=polar(elbow,dir+.55,high?.242:.49,high?1.16:.44+.41*r())
    branch(b,fork,elbow,.105,.078,bark,5)
    branch(b,elbow,node,.091,.04)
    const s=.89+r()*.15
    cluster(b,r,c,node,s,s*.738,s*.93,high?2:0,7,1)
    for(let i=0;i<8;i++){
      const a=dir+(i/7-.5)*3.56+r()*.15
      const origin=polar(node,a,s*(.39+.39*r()),.18+.31*r())
      const length=min(origin[1]-.44,(high?.72:1.36)+1.27*r())
      const tilt=.16+.25*r(),width=.067+r()*.056
      const center=(t)=>shift(polar(origin,a,tilt*(1-(1-2*t)**2)+.228*t,-length*t),.182*t*t,0,.093*t)
      const point=(t,k)=>polar(center(t),a+PI*.5+.65*t,k*width)
      const A=point(0,-.41),B=point(0,.41),C=point(.31,-1),D=point(.31,1)
      const E=point(.67,-.51),F=point(.67,.51),G=center(1)
      const light=(high?2:1)+(i%3===1?1:0)
      b.quad(c[light],A,C,D,B);b.quad(c[light],A,B,D,C)
      b.quad(c[light+1],C,E,F,D);b.quad(c[light+1],C,D,F,E)
      b.tri(c[light+1],E,G,F);b.tri(c[light+1],E,F,G)
      if(i%2){
        const tip=polar(center(.83),a+PI*.5,.166,-.071)
        b.tri(c[light],F,E,tip);b.tri(c[light],E,F,tip)
      }
    }
  }
}

function hedge(b,r){
  for(let i=0;i<5;i++){
    const q=[(i-2)*.447,.288+r()*.16,(r()-.5)*.481]
    const s=.457+r()*.28
    cluster(b,r,leaf.hedge,q,s,s*.863,s,i%2,6,2)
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
