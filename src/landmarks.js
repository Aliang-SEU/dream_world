import * as THREE from 'three'

// Local axes: +Y up, +Z street. All silhouettes, roof ridges and signs are geometry.
// Batch by colour so a street may share both materials and shadows.
const PI = Math.PI, TAU = PI * 2
const { sin, cos, abs, pow, round, max, min, hypot } = Math
const P = {
  ink: 0x293948, roof: 0x405668, tile: 0x516e7f, slate: 0x6b8792,
  copper: 0x22645f, jade: 0x388381, patina: 0x589e94,
  red: 0xb34e34, fire: 0xd85436, lantern: 0xf55332, garnet: 0x843b32,
  walnut: 0x623c33, wood: 0x935536, oak: 0xbd7c45,
  brass: 0xd09b51, gold: 0xf5c162, honey: 0xf6d592, ivory: 0xfff0c7,
  white: 0xfffaeb, plaster: 0xf7ecd5, sand: 0xd6be97, taupe: 0xa99b87,
  stone: 0xc8c7b7, cool: 0x9eabb2, granite: 0x74818a, rock: 0x53636b,
  glass: 0x4b8796, deep: 0x315c70, light: 0x7fc6cd, ice: 0xcce8e4,
  teal: 0x1f736f, green: 0x5d985c, leaf: 0x90b94a,
  shell: 0xe3ebed, pearl: 0xf7f8ee, iron: 0x465663,
}
const mats = new Map()
const add = ([x,y,z], [a,b,c]) => [x+a,y+b,z+c]
const sub = ([x,y,z], [a,b,c]) => [x-a,y-b,z-c]
const mul = ([x,y,z], s) => [x*s,y*s,z*s]
const cross = ([x,y,z], [a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a]
const unit = v => mul(v,1/(hypot(...v)||1))
const mix = (a,b,t) => add(mul(a,1-t),mul(b,t))
function ring(x,y,z,rx,rz,n=8,offset=-PI/n) {
  return Array.from({length:n},(_,i)=>[x+rx*sin(TAU*i/n+offset),y,z+rz*cos(TAU*i/n+offset)])
}
function rect(x,y,z,w,d,a=0) {
  return [[-1,1],[1,1],[1,-1],[-1,-1]].map(([u,v])=>[x+u*w*.5*cos(a)+v*d*.5*sin(a),y,z+v*d*.5*cos(a)-u*w*.5*sin(a)])
}
export function atelier(name) {
  const colors = new Map()
  function tri(c,a,b,d) {
    if (hypot(...cross(sub(b,a),sub(d,a))) < .0000001) return
    if (!colors.has(c)) colors.set(c,[])
    colors.get(c).push(...a,...b,...d)
  }
  const quad=(c,a,b,d,e)=>{tri(c,a,b,d);tri(c,a,d,e)}
  function cap(c,pts,reverse=false) {
    const q=reverse?[...pts].reverse():pts
    for(let i=1;i<q.length-1;i++) tri(c,q[0],q[i],q[i+1])
  }
  function belt(c,A,B) {
    for(let i=0;i<A.length;i++){
      const j=(i+1)%A.length
      quad(Array.isArray(c)?c[i%c.length]:c,A[i],A[j],B[j],B[i])
    }
  }
  function solid(c,A,B,top=c) {belt(c,A,B);cap(top,B);cap(c,A,true)}
  function box(c,x,y,z,w,h,d,a=0) {solid(c,rect(x,y-h/2,z,w,d,a),rect(x,y+h/2,z,w,d,a))}
  function drum(c,x,y,z,r,h,n=8,rt=r) {solid(c,ring(x,y-h/2,z,r,r,n),ring(x,y+h/2,z,rt,rt,n))}
  function rod(c,A,B,r=.045,n=4) {
    const axis=unit(sub(B,A))
    const e=unit(cross(axis,abs(axis[1])>.95?[1,0,0]:[0,1,0])), f=cross(axis,e)
    const circle=p=>Array.from({length:n},(_,i)=>add(p,add(mul(e,r*cos(TAU*i/n+PI/n)),mul(f,r*sin(TAU*i/n+PI/n)))))
    solid(c,circle(A),circle(B))
  }
  function ball(c,x,y,z,w,h=w,d=w,n=10,m=6) {
    let prev
    for(let j=0;j<=m;j++) {
      const a=PI*(j/m-.5), next=ring(x,y+h*sin(a),z,w*cos(a),d*cos(a),n)
      if(prev) belt(c,prev,next)
      prev=next
    }
  }
  function arch(c,x,y,z,r,h,d,w,m=14,a0=0,a1=PI) {
    let last
    for(let i=0;i<=m;i++) {
      const a=a0+(a1-a0)*i/m
      const slice=[[r,h,d],[r-w,h-w,d],[r-w,h-w,-d],[r,h,-d]].map(([rx,ry,t])=>[x+rx*cos(a),y+ry*sin(a),z+t*.5])
      if(last) belt(c,slice,last)
      last=slice
    }
  }
  // Rolled tile roofs. The corners rise independently of the catenary of each pitch.
  function roof(x,y,z,w,d,h,{n=4,top=w*.47,end=0,lift=min(.38,h*.35),
      c=P.roof,tile=P.tile,ridge=P.ink,lip=P.brass,trim=.095,steps=0}={}) {
    const corners=(W,D)=>n===4?rect(x,y,z,W,D):ring(x,y,z,W/2,D/2,n)
    const rim=corners(w,d), head=corners(top,n===4?end:top)
    const point=(i,u,t)=>{
      const a=mix(rim[i],rim[(i+1)%n],u),b=mix(head[i],head[(i+1)%n],u)
      const q=mix(a,b,t)
      q[1]+=h*(.35*t+.65*t*t)+lift*pow(abs(u*2-1),3.4)*pow(1-t,2)
      return q
    }
    const ts=[0,.3,.64,1]
    for(let i=0;i<n;i++){
      const k=steps || (n===4?max(6,round(hypot(...sub(rim[i],rim[(i+1)%n]))/.34)):5)
      for(let j=0;j<k;j++){
        const u=j/k,v=(j+1)/k
        const a=point(i,u,0),b=point(i,v,0)
        for(let s=1;s<ts.length;s++){
          const t=ts[s-1],t1=ts[s]
          quad(j%3===0?tile:c,point(i,u,t),point(i,v,t),point(i,v,t1),point(i,u,t1))
        }
        const a1=add(a,[0,-trim*.7,0]),b1=add(b,[0,-trim*.7,0])
        const a2=add(a,[0,-trim*1.18,0]),b2=add(b,[0,-trim*1.18,0])
        quad(ridge,a1,b1,b,a)
        quad(lip,a2,b2,b1,a1)
        tri(P.walnut,[x,y-.13,z],b2,a2)
      }
      for(let s=1;s<ts.length;s++){
        const a=point(i,0,ts[s-1]),b=point(i,0,ts[s])
        rod(ridge,add(a,[0,.035,0]),add(b,[0,.035,0]),trim*.84)
      }
      const tip=point(i,0,0)
      const peak=add(add(tip,mul(unit(sub(tip,[x,tip[1],z])),trim*1.12)),[0,trim*1.7,0])
      rod(ridge,tip,peak,trim*.88)
    }
    if(n===4 && top>0) {
      box(ridge,x,y+h+.043,z,top+.36,.145,.16)
      for(const s of [-1,1]) rod(ridge,[x+s*top*.5,y+h,z],[x+s*(top*.5+.25),y+h+.23,z],.104)
    }
  }
  function spire(x,y,z,r,h) {
    drum(P.brass,x,y+h*.17,z,r,h*.34,8,r*.35)
    drum(P.gold,x,y+h*.64,z,r*.3,h*.72,8,.015)
    for(let j=0;j<4;j++) drum(P.gold,x,y+h*(.32+.117*j),z,r*(.7-j*.11),h*.052)
    ball(P.honey,x,y+h*.86,z,r*.26,r*.29,r*.26,6,4)
  }
  function stairs(x,y,z,w,h,d,n=4,c=P.stone){
    for(let j=0;j<n;j++) box(c,x,y+h*(j+.5)/n,z-d*(j+.5)/n,w,h/n,d/n)
  }
  function lamp(x,y,z,r=.2) {
    drum(P.walnut,x,y+r*1.45,z,.025,r*1.2,5)
    drum(P.gold,x,y,z,r*.54,r*2.2)
    ball(P.lantern,x,y,z,r,r*1.2,r,8,6)
    drum(P.gold,x,y,z,r*1.012,r*.16)
    drum(P.red,x,y-r*1.5,z,r*.132,r*.9,5,r*.072)
  }
  // A front door with wood lattice and a contrasting sill, scaled to a shop bay.
  function windowBay(x,y,z,w,h,frame=P.walnut,glass=P.honey,bars=2) {
    box(frame,x,y,z,w,h,.095)
    box(glass,x,y+.035,z+.055,w-.122,h-.17,.035)
    for(let j=1;j<=bars;j++) box(frame,x-w*.5+j*w/(bars+1),y+.03,z+.089,.045,h-.13,.04)
    box(frame,x,y+h*.183,z+.09,w,.047,.04)
    box(frame,x,y-h*.42,z+.085,w,h*.175,.055)
  }
  function rail(x,y,z,w,c=P.red) {
    box(c,x,y+.34,z,w,.08,.08)
    box(c,x,y+.1,z,w,.055,.065)
    const n= Math.ceil(w/.44)
    for(let j=0;j<=n;j++) box(c,x+w*(j/n-.5),y+.2,z,.052,.4,.056)
  }
  function sign(x,y,z,w,h,word,c=P.gold,bg=P.walnut) {
    box(P.brass,x,y,z,w,h,.095)
    box(bg,x,y,z+.05,w-.07,h-.072,.054)
    const advance=min(w/(word.length+.25),h*.91)
    const l=advance*.40
    ;[...word].forEach((ch,j)=>{
      const ox=x+(j-(word.length-1)*.5)*advance
      const put=([u,v])=>[ox+(u-5)*l*.2,y+(5-v)*l*.2,z+.09]
      for(const s of (glyphs[ch]||'1121').split(' ')){
        const pts=s.match(/../g).map(t=>put(t.split('').map(Number)))
        for(let i=1;i<pts.length;i++){
          const a=pts[i-1],b=pts[i],r=l*.108
          const [u,v]=sub(b,a),f=r/(hypot(u,v)||1)
          const e=[v*f,-u*f,0],t=[u*f*.44,v*f*.44,0]
          quad(c,add(sub(a,t),e),add(add(b,t),e),sub(add(b,t),e),sub(sub(a,t),e))
        }
      }
    })
  }
  function model() {
    const g=new THREE.Group()
    g.name=name
    for(const [c,vertices] of colors){
      if(!mats.has(c)) mats.set(c,new THREE.MeshLambertMaterial({color:c}))
      const geom=new THREE.BufferGeometry()
      geom.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
      geom.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(vertices.length/3*2),2))
      geom.computeVertexNormals()
      const mesh=new THREE.Mesh(geom,mats.get(c))
      mesh.castShadow=mesh.receiveShadow=true
      g.add(mesh)
    }
    return g
  }
  return {tri,quad,belt,cap,solid,box,drum,rod,ball,arch,roof,spire,stairs,lamp,windowBay,rail,sign,model}
}

const glyphs={
  杭:'1343 2129 2417 2446 6172 5393 49666464848899', 州:'212618 1334 5159 3345 6365 8189', 站:'2132 1343 1427 4537 1847 6165 6393 5595985855',
  百:'1191 5143 2383882823 2585', 货:'3114 2225 515494 935479 258588 2825 56483919 6799',
  龙:'1393 41462819 616894 8172 965799', 井:'1383 1696 31362819 7179', 茶:'1393 3133 7173 5416 5496 2787 5559 3719 7799',
  胡:'1545 2125 1545481815 496261918999 6494 6696', 庆:'5162 9383232619 3595 62654639 658899',
  余:'1634517696 3474 2696 545948 3719 7799', 堂:'5153 1223 8271 149493 3575773735 5759 2787 1999',
  丝:'311343162656 817393167696 1999', 绸:'311343162646 1847 4951919989 6393 7274 6595 6686886866',
  灵:'21818525 2383 55574819 1627 8696 5699', 隐:'114123351629 2119 6143 538273 53939545 4484 4759 6789 8699 3829',
  寺:'2383 5154 1494 1696 747958 3748', 城:'1343 2128 1847 39555292 558567 718799 9689 8172',
  隍:'114123351629 2119 6143 5393965653 5484 4797 7779 3999', 阁:'1122 139399 1319 53576687 456295 4787894947',
  雷:'2181 129294 1214 5154 2434 7494 2686892926 2787 5659', 峰:'13173944 2128 546295 53827745 4787 5696 4999 7679',
  六:'4152 1494 3519 6599', 和:'1241 1343 2129 2316 2346 6393986863', 塔:'1343 2128 1847 4393 5254 8284 7646 7696 5797995957',
  菜:'1292 3133 7173 2473 2536 4556 8576 2797 5659 5619 5699', 场:'1343 2128 1847 529254949979 6549 8569',
}

export function landmark(kind,year=2026) {
  const a=atelier(kind)
  if(kind==='hutang') pharmacy(a)
  else if(kind==='chenghuang'&&year>=2000) cityGod(a)
  else if(['leifeng','bao','pagoda'].includes(kind)) pagodas(a,kind,year)
  else if(['lingyin','chenghuang'].includes(kind)) hall(a,kind,year)
  else if(['tea','silk','house'].includes(kind)) lane(a,kind)
  else if(kind==='sun') conference(a)
  else if(kind==='moon') theatre(a)
  else if(kind==='station') railway(a,year)
  else if(kind==='gate') waterGate(a)
  else if(['tower','lotus'].includes(kind)) riverside(a,kind)
  else commercial(a,kind)
  return a.model()
}

function pagodas({box,drum,roof,spire,stairs,sign,ball,rod},kind,year) {
  const liu=kind==='pagoda', bao=kind==='bao'
  if(bao) {
    drum(P.granite,0,.21,0,2.07,.42,8,1.84)
    drum(P.stone,0,.55,0,1.66,.28)
    for(let j=0;j<7;j++) {
      const y=.68+j*1.29,r=1.21-j*.102
      drum(P.oak,0,y+.55,0,r,1.15,8,r-.081)
      for(let k=0;k<8;k++) {
        const a=k*PI/4
        box(P.sand,r*.895*sin(a),y+.56,r*.895*cos(a),r*.53,1,.045,a)
        if(k%2===j%2) box(P.walnut,r*.905*sin(a),y+.63,r*.905*cos(a),r*.25,.51,.066,a)
        const q=a+PI/8
        rod(P.brass,[r*sin(q),y,r*cos(q)],[(r-.078)*sin(q),y+1.11,(r-.078)*cos(q)],.073)
      }
      drum(P.walnut,0,y+1.08,0,r+.043,.15,8,r+.17)
      drum(P.rock,0,y+1.21,0,r+.2,.16,8,r-.08)
    }
    drum(P.rock,0,10.08,0,.79,.86,8,.12)
    spire(0,10.42,0,.29,1.73)
    return
  }
  if(!liu && year<2002) {
    drum(P.taupe,0,.3,0,3.18,.6,9,2.82)
    drum(P.green,0,.63,0,2.88,.16,9,2.6)
    for(let j=0;j<9;j++) {
      const a=j*TAU/9,h=.45+.56*abs(sin(j*1.3))
      for(let i=0;i<3+(j%3);i++) box(i%2?P.wood:P.oak,1.34*sin(a),.82+h*i*.25,1.34*cos(a),1.1,h*.25,.65,a)
    }
    box(P.rock,0,.66,2.35,1.03,1.32,.36)
    box(P.stone,0,1.3,2.35,1.07,.2,.46)
    return
  }
  const n=liu?13:5,dy=liu?.815:1.83
  drum(P.granite,0,.17,0,3.18,.34)
  drum(liu?P.walnut:P.sand,0,.48,0,3.03,.38)
  drum(P.stone,0,.71,0,3.17,.17)
  stairs(0,0,3.72,1.72,.8,1.09,5)
  for(let i=0;i<n;i++) {
    const r=liu?2.37-i*.086:2.42-i*.215,y=.8+dy*i
    const h=liu?.6:1.28,top=i===n-1
    drum(liu?P.walnut:P.garnet,0,y+h/2,0,r,h)
    if(!liu) {
      drum(P.gold,0,y+.084,0,r+.39,.17)
      drum(P.red,0,y+.176,0,r+.43,.095)
    }
    for(let j=0;j<8;j++) {
      const a=j*PI/4
      const front=(c,t,h0,w,q,d=.058,u=0)=>box(c,t*sin(a)+u*cos(a),y+h0,t*cos(a)-u*sin(a),w,q,d,a)
      const b=r*cos(PI/8),w=r*.765
      front(liu?P.sand:P.honey,b,h*.56,w*.715,h*.62,.075)
      front(liu?P.ink:P.walnut,b+.05,h*.5,w*.48,h*.78,.045)
      if(!liu) {
        for(let k=-1;k<=1;k++) front(P.oak,b+.095,h*.53,.044,h*.7,.052,k*w*.151)
        front(P.red,b+.38,.55,w+.31,.08,.081)
        for(let k=-1;k<=1;k++) front(P.red,b+.38,.366,.065,.42,.065,k*(w+.31)/3)
        const A=a-PI/8
        drum(P.fire,(r+.22)*sin(A),y+.68,(r+.22)*cos(A),.091,1.27,5)
        drum(P.brass,(r+.22)*sin(A),y+.97,(r+.22)*cos(A),.119,.118,5)
      }
    }
    drum(liu?P.wood:P.gold,0,y+h-.048,0,r+.31,.135)
    const width=2*(r+(liu?.63:.88))
    roof(0,y+h,0,width,width,top?(liu?.85:1.25):(dy-h+.05),{
      n:8,top:top?0:2*(r-.12),lift:liu?.139:.276,steps:liu?3:5,trim:liu?.073:.104,
      c:liu?P.roof:P.copper,tile:liu?P.tile:P.jade,ridge:liu?P.ink:P.patina,
      lip:liu?P.oak:P.gold
    })
    if(!i) sign(0,y+h-.19,r+.195,1.32,.43,liu?'六和塔':'雷峰塔')
  }
  spire(0,.8+(n-1)*dy+(liu?1.44:2.51),0,.42,liu?1.15:1.47)
}

function hall({box,drum,roof,spire,stairs,sign,lamp,windowBay,rail},kind,year) {
  if(kind==='chenghuang' && year<2000) {
    drum(P.stone,0,.18,0,2.38,.36,6)
    for(let i=0;i<6;i++) drum(P.red,sin((i+.5)*PI/3)*1.8,1.47,cos((i+.5)*PI/3)*1.8,.128,2.26)
    roof(0,2.55,0,5.8,5.8,1.27,{n:6,top:0,lift:.41})
    spire(0,3.78,0,.21,.66)
    return
  }
  box(P.granite,0,.2,0,7,.4,4.6)
  box(P.stone,0,.486,0,7.22,.22,4.84)
  stairs(0,0,3.29,2.38,.59,1.03)
  const w=6.32,d=3.94,h=2.55,y=.57,z=d*.5,cnt=5
  box(0xf4b647,0,y+h*.52,0,w,h*1.04,d)
  for(let j=0;j<cnt;j++) {
    const x=(j-(cnt-1)*.5)*w/cnt
    windowBay(x,y+h*.442,z,w/cnt*.877,h*.828,P.garnet,j===2?P.walnut:P.honey)
  }
  box(P.gold,0,y+h-.2,z+.17,w+.25,.245,.323)
  for(let j=0;j<=cnt;j++) {
    const x=(j/cnt-.5)*w
    drum(P.red,x,y+h*.5,z+.297,.123,h)
    box(P.wood,x,y+h-.087,z+.309,.32,.21,.488)
    box(P.teal,x,y+h+.047,z+.304,.47,.138,.59)
    drum(P.stone,x,y+.114,z+.297,.165,.228)
  }
  box(P.copper,0,y+h+.065,0,w+.7,.21,d+.875)
  roof(0,y+h+.114,0,w+1.79,d+2.14,.79,{top:w*.84,end:d*.74,lip:P.gold})
  for(const s of [-1,1]) lamp(s*2.23,y+h-.57,z+.79,.225)
  sign(0,y+h-.253,z+.63,2.21,.78,'灵隐寺',P.honey,P.ink)
  const k=y+h+.86
  box(P.walnut,0,k+.324,0,w*.825,.7,d*.74)
  for(let j=-3;j<=3;j++) box(P.honey,j*w*.108,k+.321,d*.37,.26,.392,.066)
  roof(0,k+.58,0,w+1.13,d+1.18,1.33,{top:w*.59,lift:.43})
  for(const s of [-1,1]) rail(s*2.33,.58,2.56,2.15,P.stone)
  drum(P.ink,0,.83,3.21,.34,.81,8,.54)
  drum(P.brass,0,1.247,3.21,.596,.12)
  for(let j=-1;j<=1;j++) drum(P.red,.14*j,1.57,3.24,.027,.56,5)
}

function lane({box,drum,roof,stairs,sign,lamp,windowBay,rail,rod,ball},kind) {
  const house=kind==='house',silk=kind==='silk',tea=kind==='tea'
  const w=house?5.6:6.28,d=3.85,h=tea?2.56:4.16
  const frame=tea?P.teal:silk?0x884543:P.walnut
  box(P.rock,0,.167,0,w+.16,.334,d+.24)
  box(P.plaster,0,h/2+.151,0,w,h-.25,d)
  box(frame,0,1.98,2,w+.17,.18,.32)
  stairs(0,0,2.43,w*.44,.32,.43,2)
  for(let j=-1;j<=1;j++) {
    windowBay(j*w*.312,1.13,1.969,w*.267,1.62,frame,j===0?P.wood:tea?P.ice:P.honey,3)
    if(!tea)windowBay(j*w*.312,3.219,1.969,w*.258,1.096,frame,house?P.deep:P.sand,3)
  }
  if(!tea){
    roof(0,2.291,1.93,w+.84,1.39,.42,{top:w+.4,lift:.164,steps:12})
    box(P.walnut,0,2.707,2.065,w,.134,.269)
    rail(0,2.69,2.28,w-.15,frame)
  }
  roof(0,h,0,w+.91,4.972,1.118,{top:w+.269,c:tea?P.copper:P.roof,tile:tea?P.jade:P.tile,lift:.18})
  for(const s of [-1,1]) {
    for(let j=0;j<2;j++) {
      box(P.walnut,s*w*.5,1.235,2.097-j*.51,.149,2.21,.216)
      if(!tea) windowBay(s*w*.5*1.005,3.2,1.073-j*2,.35,1.057,P.rock,P.glass,1)
    }
    if(!silk)lamp(s*w*.332,1.78,2.428,.209)
    if(house) {
      for(let k=-2;k<=2;k++) {
        const y=h+1.58-abs(k)*.48
        box(P.white,s*w*.498,y/2,k*.824,.219,y,.839)
        box(P.tile,s*w*.498,y,k*.824,.36,.162,.963)
        box(P.ink,s*w*.498,y+.117,k*.824,.196,.097,.94)
      }
    }
  }
  if(silk) {
    sign(0,2.037,2.762,1.457,.75,'丝绸',P.ivory,0x993c4e)
    const dye=[0xdd4d4f,0xf6a683,0xe8bf5d,0x21928a,0x407bae,0x735285]
    for(let j=0;j<6;j++){
      const x=j<3?-2.67+j*.57:1.53+(j-3)*.57
      const h=1.22+(j%3)*.176
      box(dye[j],x,1.995-h/2,2.57,.56,h,.069)
      box(P.honey,x,2.11-h,2.616,.56,.076,.04)
      rod(P.brass,[x-.21,1.69,2.616],[x+.21,1.1,2.616],.03)
    }
  } else if(tea) {
    sign(0,2.165,2.35,2.093,.742,'龙井茶',P.ivory,P.teal)
    for(const s of [-1,1]){
      const x=s*2.13
      drum(P.wood,x,.351,2.953,.23,.703)
      drum(P.oak,x,.757,2.953,.739,.137,12)
      for(let j=-1;j<=1;j++) drum(P.leaf,x+j*.352,.843,2.953,.19,.106,8,.138)
      drum(P.brass,x,.872,2.953,.762,.071,12)
      drum(P.green,x,.923,2.953,.684,.035,12)
    }
  } else {
    for(const s of [-1,1])rod(P.wood,[s*2.552,2.867,2.957],[s*2.552,4.151,2.957],.054)
    rod(P.wood,[-2.551,3.865,2.957],[2.551,3.865,2.957],.025)
    for(let j=0;j<4;j++)box([P.plaster,P.glass,P.fire,P.gold][j],-1.454+j*.899,3.556,2.957,.739,.667,.068)
    drum(P.wood,-2.18,.42,2.865,.376,.84,10,.482)
    for(let j=-1;j<2;j++)ball(j?P.green:P.leaf,-2.18+j*.228,1.052,2.865,.339,.413,.331)
  }
}

function riverside({box,drum,ball,rod,belt,cap,quad,solid,tri},kind) {
  if(kind==='tower') {
    box(P.glass,0,.536,0,7.246,1.072,4.64)
    box(P.ice,0,1.109,0,7.404,.228,4.843)
    for(let i=-5;i<=5;i++) box(P.deep,.574*i,.547,2.427,.387,.832,.074)
    for(let s of [-1,1]) {
      const x=1.762*s,z=-.48*s,n=s===1?14:18
      const loop=(t,e=0)=>ring(x,1.15+t*.609,z,1.57-t*.007+e,1.862-t*.007+e,8,-.195)
      for(let j=0;j<n;j++) {
        const a=loop(j),b=loop(j+.831),c=loop(j+1)
        belt([P.light,P.glass,P.deep,P.glass,P.ice,P.light,P.glass,P.deep],a,b)
        belt(P.ice,b,c)
      }
      for(let j=0;j<8;j++) rod(j%2?P.glass:P.ice,loop(0,.02)[j],loop(n,.02)[j],.085)
      const brow=loop(n+1.04,.025).map(([u,v,w])=>[u,v+(u-x)*s*.513,w])
      belt(P.shell,loop(n),brow)
      cap(P.ice,brow)
      box(P.glass,x,1.772+n*.609,z,.765,.569,.884)
      rod(P.pearl,[x,1.91+n*.609,z],[x,2.95+n*.609,z],.045)
    }
    return
  }
  if(kind==='lotus') {
    const ell=(y,r)=>ring(0,y,0,4.032*r,3.056*r,56)
    solid(P.stone,ell(0,.946),ell(.336,1))
    solid(P.deep,ell(.335,.763),ell(1.663,.882))
    solid(0xbd7352,ell(1.662,.823),ell(1.691,.814))
    solid(P.green,ell(1.69,.695),ell(1.714,.695))
    for(let j=0;j<5;j++)belt(j%2?P.deep:P.light,ell(1.69+j*.137,.65+j*.03),ell(1.83+j*.137,.683+j*.03))
    for(let tier=0;tier<2;tier++){
      const n=tier?28:27
      for(let j=0;j<n;j++) {
        const a=(j+(tier?.5:0))*TAU/n
        const p=(k,r,h)=>[4.085*r*sin(a+k*TAU/n),h,3.08*r*cos(a+k*TAU/n)]
        const base=p(0,.789,.32),mid=p(.17,tier?1.016:1.044,tier?2.103:1.613)
        const l=p(-.573,.948,tier?1.933:1.213),r=p(.568,.946,tier?2.137:1.415)
        const tip=p(.248,tier?.971:1.063,tier?3.256+.31*cos(2*a):2.034)
        tri(P.pearl,base,mid,l);tri(P.shell,base,r,mid)
        tri(P.pearl,l,mid,tip);tri(0xc7d4de,mid,r,tip)
        tri(P.cool,tip,mid,l);tri(P.shell,tip,r,mid)
        if(tier){
          const q=p(.194,.65,2.733+.274*cos(2*a))
          tri(P.white,l,tip,q);tri(P.shell,tip,r,q)
          tri(P.ice,q,tip,l);tri(P.cool,q,r,tip)
        }
      }
    }
  }
}

function commercial({box,drum,arch,sign,windowBay,rod,quad,cap,ball},kind) {
  if(kind==='workshop') {
    box(0xb6634b,0,1.528,0,7.714,3.056,4.327)
    box(P.walnut,0,.189,0,7.821,.381,4.412)
    for(let i=-1;i<=1;i++){
      const x=i*2.533
      const face=z=>[[x-1.27,3.03,z],[x+1.268,3.03,z],[x-.513,4.135,z]]
      cap(P.red,face(2.163));cap(P.garnet,face(-2.163),true)
      for(const s of [-1,1]){
        const a=x+s*1.347,b=x-.51
        const A=[[a,3.018,2.33],[b,4.225,2.33],[b,4.225,-2.33],[a,3.018,-2.33]]
        cap(s===1?P.roof:P.ice,A,s===1)
        rod(P.ink,A[0],A[1],.103)
        rod(P.ink,A[1],A[2],.115)
        rod(P.ink,A[3],A[0],.085)
      }
      windowBay(x,1.586,2.168,1.701,1.933,P.ink,i?P.light:P.walnut,3)
      box(P.sand,x,2.62,2.178,1.934,.143,.224)
      box(P.garnet,x-1.155,1.528,2.203,.186,3.054,.176)
    }
    drum(P.garnet,-2.983,3.634,-1.714,.585,7.268,12,.373)
    for(let j=0;j<4;j++)drum(P.sand,-2.983,4.61+j*.817,-1.714,.481-.02*j,.135,12)
    drum(P.rock,-2.983,7.321,-1.714,.469,.224,12)
    drum(P.ink,-2.983,7.436,-1.714,.331,.04,12)
    return
  }
  if(kind==='market'){
    const cols=[0xc8452b,P.teal,0xf4b547]
    box(P.plaster,0,1.404,-.434,7.21,2.808,3.727)
    arch(P.teal,0,2.733,-.344,3.841,1.53,4.329,.21,28)
    const row=Array.from({length:25},(_,i)=>[3.764*cos(i*PI/24),2.689+1.46*sin(i*PI/24),1.744])
    cap(P.light,row)
    cap(P.cool,row.map(([x,y])=>[x,y,-2.316]),true)
    for(let j=-6;j<=6;j++) {
      const height=Math.sqrt(1-(j/7)**2)*1.41
      box(P.ice,j*.507,2.684+height/2,1.762,.072,height,.088)
    }
    sign(0,3.275,1.915,2.511,.796,'菜场',P.white,P.teal)
    for(let j=-1;j<=1;j++){
      const x=j*2.382
      box(P.deep,x,1.109,1.432,2.198,2.196,.064)
      box(P.oak,x,.478,2.604,2.242,.956,.926)
      for(let k=0;k<7;k++){
        const c=k%2?P.white:cols[j+1]
        const s=x+(k-3)*.332
        quad(c,[s-.166,2.167,3.094],[s+.166,2.167,3.094],[s+.166,2.739,1.391],[s-.166,2.739,1.391])
        box(c,s,2.058,3.094,.333,.24,.075)
        for(let i=0;i<2;i++) ball([P.green,P.leaf,P.lantern,P.gold][(j+1+round(k/4))%4],s,1.039,2.464+i*.327,.171,.15,.168,6,4)
      }
      for(const s of [-1,1])box(P.wood,x+s*1.098,1.09,3,.078,2.16,.078)
    }
    return
  }
  const w=7.028,h=5.635
  box(P.sand,0,h*.5,0,w,h,4.423)
  box(P.granite,0,.27,0,w+.13,.54,4.546)
  box(P.white,0,h+.027,0,w+.287,.207,4.566)
  for(let j=0;j<3;j++){
    const y=.933+1.493*j
    box(P.iron,0,y+.207,2.24,w-.167,1.123,.106)
    const cnt=10
    for(let i=0;i<cnt;i++) {
      const x=w*(i+.5)/cnt-w/2
      box(P.glass,x,y+.21,2.312,w/cnt-.154,1.01,.049)
      box(P.plaster,x-w/(2*cnt)+.095,y+.18,2.358,.106,1.316,.165)
    }
    box(P.white,0,y+.899,2.42,w+.218,.164,.689)
    for(let s of [-1,1])for(let i=-2;i<=2;i++)box(P.glass,s*w*.5,y+.168,i*.794,.121,.961,.553)
  }
  {
    sign(0,h+.657,1.781,5.328,1.401,'杭州百货',P.fire,P.plaster)
    for(let j=-4;j<=4;j++)box(P.red,j*.718,5.087,2.451,.254,.67,.297)
  }
  const u=6.57
  box(P.plaster,0,1.861,2.768,u,.248,1.54)
  box(P.red,0,1.862,3.544,u,.189,.078)
  for(let j=0;j<4;j++)drum(P.plaster,(j/3-.5)*(u-.299),.876,3.347,.109,1.752)
}


// Hand-drawn paths in a 16×16 square. The street lettering and the old
// entrance plaque read in opposite directions, as on their respective walls.
const brush = {
  胡:'1574 4139 292d 29686c2d 9297796d5e 92e1eecc 96d5 89e9',
  慶:'7182 32e2 333a1d 6366 9396 35d4d636 38d7e8 494b 697aaa b9ca 7889 6a4c 6bbaac8d5f 6c9ded',
  餘:'413315 4163 3445 252e5c 25656929 2767 496c 5b6a b19365 b1d4f5 95d5 78e8 b5be9d 9a7d daed',
  堂:'8174 2344 d2b4 1615e4e6 474a 46b6b949 7a7e 3bcb 1efe',
  國:'111e 11e1ee1e 35c5 3767693937 3b7a 828999bcdb b79a7c a3b4',
  藥:'12e2 4143 a1a3 351435281957 3627 8384 6494986864 6696 d4b6e5b8e8e7 1aea 898e 6a4c1d 9acced',
  號:'2151542421 1666 3738584d2d 84897d5e 84e4d6 a1a4 a3e3 86d6 9698c7 9a9c7e babdedec',
  杭:'1564 313e 3519 4568 8193 6494e3 867b6d5e 86b6bccefd',
  州:'2417 41473b2e 6376 818e a4b7 d1de',
  站:'3143 1464 263a 665b 1c7b a1a8 a5f4 79e8ee7e79',
}
function lettering({quad},word,x,y,z,pitch,h,c,turn=0,size=1) {
  const point=(u,v)=>[x+u*cos(turn),y+v,z-u*sin(turn)]
  for(let j=0;j<word.length;j++){
    const paths=brush[word[j]].split(' ')
    for(let s=0;s<paths.length;s++){
      const chars=paths[s].match(/../g)
      const pts=chars.map(t=>[(j+.5-word.length/2)*pitch+(parseInt(t[0],16)-7.5)*pitch*.054,(7.5-parseInt(t[1],16))*h*.066])
      for(let i=1;i<pts.length;i++){
        const [u,v]=pts[i-1],[a,d]=pts[i],l=hypot(a-u,d-v)
        if(!l)continue
        const dx=(a-u)/l,dy=(d-v)/l
        const r=pitch*(.029+.008*abs(dy)+.004*sin(s*13))*size
        const ink=(t,k)=>point(u+dx*l*t+dy*k*r,v+dy*l*t-dx*k*r)
        quad(c,ink(-.37*r/l,.64),ink(.76,1.13),ink(.76,-1.13),ink(-.37*r/l,-.64))
        quad(c,ink(.76,1.13),ink(1+.54*r/l,.56),ink(1+.54*r/l,-.66),ink(.76,-1.13))
      }
    }
  }
}
function pharmacy(a){
  const polar=([x,y,z],a,d,h=0)=>[x+d*sin(a),y+h,z+d*cos(a)]
  const {box,roof,windowBay,lamp,rod,ball,quad}=a
  const chalk=0xfcf6e5,ink=0x262a2b,granite=0x85827c
  // The Hefang Street advertising wall and the Dajing Lane stone entrance
  // bound two sides of a compact courtyard. The stone doorway faces +X.
  box(chalk,0,1.74,-.36,7.44,3.48,4.79)
  box(P.rock,0,.13,-.36,7.52,.26,4.93)
  for(let i=-1;i<=1;i++) {
    roof(i*2.416,3.43,-.592,2.557,4.138,.768,{top:1.974,lift:.083,steps:9,trim:.064,lip:P.rock})
  }
  for(const x of [-3.697,-1.242,1.242,3.697]) {
    for(let k=-2;k<=2;k++) {
      const y=4.514-abs(k)*.369,z=-.398+k*1.006
      box(chalk,x,y/2,z,.164,y,1.025)
      box(P.ink,x,y,z,.219,.104,1.039)
      box(P.tile,x,y+.093,z,.107,.075,1.034)
    }
  }
  box(chalk,0,1.934,2.102,7.66,3.868,.184)
  box(ink,0,3.917,2.102,7.805,.108,.305)
  for(let i=-28;i<=28;i++)box(P.roof,i*.136,3.99,2.102,.089,.061,.331)
  lettering(a,'胡慶餘堂國藥號',0,2.604,2.204,1.059,1.593,ink,0,1.125)
  // Narrow shop bays against the base of the white wall.
  for(let j=-3;j<=3;j++){
    const x=j*1.076
    windowBay(x,.646,2.246,1.034,1.19,P.walnut,j%2?P.wood:P.ink,2)
    box(P.walnut,x,.289,2.521,.957,.556,.481)
    box(P.oak,x,.594,2.521,1,.089,.556)
    for(let k=-1;k<=1;k++){
      box(k===0?P.wood:P.oak,x+.288*k,.714,2.56,.245,.124,.287)
      ball([P.gold,P.fire,P.green][k+1],x+.288*k,.783,2.55,.123,.079,.148,7,4)
    }
    box(P.teal,x,1.15,2.451,1,.183,.112)
    if(j%2===0)lamp(x-.39,1.012,2.831,.116)
    for(let k=0;k<8;k++) {
      const q=x+(k-3.5)*.1345
      quad(k%2?P.roof:P.ink,[q-.068,1.271,2.872],[q+.068,1.271,2.872],[q+.068,1.553,2.164],[q-.068,1.553,2.164])
      rod(P.rock,[q-.067,1.27,2.88],[q-.067,1.554,2.165],.018)
    }
    box(P.walnut,x,1.258,2.855,1.078,.068,.083)
  }
  const z=-.375
  const wall=(c,u,v,w,h,off,thick=.075)=>box(c,off,v,z-u,thick,h,w)
  wall(granite,0,1.839,4.91,3.678,3.83,.228)
  // Diagonal stone bond, with alternating cool and warm grey faces.
  const shade=[0xa29e93,0x999995,0xaea99f,0xa9abaa,0x908f88]
  for(let i=-8;i<=8;i++)for(let j=0;j<=12;j++){
    if((i+j)%2)continue
    const p=(u,v)=>[3.948,.261+(j+v)*.268,z-(i+u)*.274]
    quad(shade[(i+8+j*2)%5],p(0,-.954),p(.964,0),p(0,.954),p(-.964,0))
  }
  for(const s of [-1,1]){
    wall(P.cool,s*2.271,1.85,.274,3.7,3.99,.127)
    wall(P.rock,s*2.271,3.731,.339,.112,3.99,.189)
    wall(P.taupe,s*.749,1.044,.229,2.088,4.03,.154)
    wall(P.rock,s*1.568,.283,1.164,.566,4.184,.428)
    wall(P.stone,s*1.568,.56,1.218,.073,4.184,.468)
    for(let j=0;j<7;j++){
      const u=j*TAU/7
      const p=[4.19,.57,z-1.568*s],t=polar(p,u,.405,.557)
      rod(P.green,p,t,.067);rod(P.teal,t,polar(p,u,.512,.394),.074)
    }
  }
  wall(P.rock,0,3.422,4.767,.081,3.981,.147)
  wall(P.stone,0,3.574,4.97,.162,4.025,.216)
  wall(P.rock,0,3.723,5,.133,4.022,.213)
  wall(0x242226,0,.908,1.273,1.819,4.009,.051)
  wall(P.sand,0,1.969,2.216,.307,4.024,.219)
  wall(P.brass,0,2.685,2.033,.841,4.049,.144)
  wall(0x443733,0,2.684,1.938,.741,4.127,.065)
  lettering(a,'堂餘慶',4.169,2.692,z,.575,.583,P.honey,PI/2,1.066)
  for(let i=-2;i<=2;i++)wall(granite,i*.862,3.458,.119,.171,4.079,.136)
  wall(P.stone,0,.043,1.654,.086,4.131,.452)
}

function cityGod(a) {
  const {box,drum,roof,rod,ball,arch,stairs,sign,lamp,tri}=a
  // A stone base and vaulted entrance support two red gallery levels.
  const grey=[0x758187,0x929893,0x9e9d8f,0xaaa58e]
  box(P.rock,0,.748,0,6.909,1.496,4.838)
  for(let i=0;i<7;i++)for(let j=0;j<14;j++){
    box(grey[(i+j*3)%4],(j-6.5)*.49,.114+i*.211,2.419,.48,.201,.069)
  }
  box(0x263039,0,.42,2.469,1.239,.84,.078)
  ball(0x263039,0,.805,2.493,.62,.541,.061,18,10)
  arch(P.sand,0,.77,2.555,.693,.686,.24,.139)
  for(const s of [-1,1])box(P.sand,s*.624,.433,2.555,.141,.868,.244)
  box(P.stone,0,1.537,0,7.108,.18,4.996)
  stairs(0,0,3.224,1.614,.259,.591,3)
  // Each face shares its column spacing, timber brackets, windows and rails.
  function level(x,y,z,w,d,h,cols,rail){
    box(0x532e2b,x,y+h/2,z,w,h,d)
    for(let k=0;k<4;k++){
      const m=k*PI/2,width=k%2?d:w,depth=k%2?w:d,n=width>2?cols:2,W=width/n
      const front=(c,u,t,v,l,H,D)=>box(c,x+u*cos(m)+(depth/2+v)*sin(m),y+t,z-u*sin(m)+(depth/2+v)*cos(m),l,H,D,m)
      for(let i=0;i<n;i++){
        const u=(i+.5-n/2)*W
        front(P.garnet,u,.422*h,.022,W*.924,.73*h,.093)
        front(P.sand,u,.514*h,.078,.75*W,.391*h,.043)
        if(width>2)for(let j=-1;j<=1;j++)front(P.wood,u+.188*j*W,.489*h,.126,.038,h*.458,.043)
        front(P.walnut,u,.649*h,.127,W*.845,.039,.044)
      }
      for(let j=0;j<=n;j++){
        const u=(j-n/2)*W
        front(P.red,u,.5*h,.168,.089,h,.117)
        front(P.wood,u,h-.124,.234,.144,.107,.227)
        front(P.oak,u,h-.041,.265,.265,.067,.286)
        if(rail)front(P.red,u,.218,.362,.056,.428,.058)
      }
      if(rail)for(const t of [.121,.362])front(P.red,0,t,.359,width+.591,.063,.063)
    }
    box(P.red,x,y+h,z,w+.617,.133,d+.617)
    box(P.brass,x,y+h+.071,z,w+.678,.039,d+.678)
  }
  const eaves={c:0x474d52,tile:0x606261,ridge:0x342f2c,lip:P.oak}
  level(0,1.589,0,6.154,4.117,1.296,6,true)
  sign(0,2.537,2.508,1.621,.478,'城隍阁')
  for(let s of [-1,1])lamp(s*1.404,2.47,2.544,.147)
  roof(0,3.006,0,8.136,6.276,.944,{...eaves,top:5.814,end:3.923,lift:.421,trim:.096})
  box(P.walnut,0,3.919,0,6.993,.151,4.912)
  level(0,3.981,0,5.922,3.858,1.235,6,true)
  level(0,5.183,0,4.94,3.201,1.137,5,false)
  roof(0,5.211,0,6.942,4.918,.644,{...eaves,top:4.939,end:2.353,lift:.358})
  roof(0,6.394,0,6.324,4.636,.988,{...eaves,top:3.061,lift:.338})
  // Four outlying, double-eaved turrets frame the central roof.
  for(let s of [-1,1])for(let t of [-1,1]){
    const x=s*2.516,z=t*1.596
    level(x,4.03,z,1.361,1.344,1.243,2,true)
    level(x,5.585,z,1.197,1.17,.743,2,false)
    roof(x,5.363,z,2.872,2.684,.588,{...eaves,top:1.182,end:.811,lift:.326,trim:.069,steps:6})
    roof(x,6.418,z,2.785,2.534,.719,{...eaves,top:0,lift:.321,trim:.06,steps:6})
    drum(P.brass,x,7.311,z,.093,.493,6,.012)
    ball(P.gold,x,7.199,z,.089,.106,.089,6,4)
  }
  level(0,6.617,0,2.923,2.249,1.132,3,true)
  roof(0,7.872,0,5.531,4.694,1.187,{...eaves,top:1.643,lift:.514,trim:.097})
  for(const s of [-1,1]){
    const k=[0,9.419,s*.984]
    const pediment=[[-.754*s,8.694,s*1.149],[.754*s,8.694,s*1.149],k]
    tri(P.oak,...pediment)
    ball(P.brass,0,8.95,s*1.13,.114,.106,.043,8,4)
    for(let t of [-1,1]){
      const p=[t*.739,8.672,s*1.148]
      rod(P.walnut,p,k,.098)
      rod(P.brass,k,[.092*t,9.632,.936*s],.046)
    }
  }
  drum(P.brass,0,9.497,0,.195,1.017,8,.027)
  ball(P.gold,0,9.281,0,.217,.219,.217,8,6)
  ball(P.honey,0,9.682,0,.129,.144,.129,8,6)
  drum(P.brass,0,10.146,0,.031,.668,6,.011)
}

function conference({solid,belt,cap,drum,rod,quad}) {
  const ellipse=(y,r)=>ring(0,y,.19,r*4.267,r*3.669,64)
  solid(P.deep,ellipse(0,.908),ellipse(.425,.968))
  belt(0xf3d08a,ellipse(.432,1),ellipse(.836,.592))
  belt(P.honey,ellipse(.344,1),ellipse(.432,1))
  cap(0xd0b16f,ellipse(.836,.592))
  cap(P.cool,ellipse(.344,1),true)
  const A=ellipse(.354,.956),B=ellipse(.771,.658),C=ellipse(.028,.91)
  for(let i=0;i<64;i++){
    rod(i%2?0xdcb875:0xfbe0a0,A[i],B[i],.016)
    if(i%2===0)rod(P.sand,C[i],A[i],.028)
  }
  // Two long cuts in the low podium reveal the glass hall underneath.
  for(const a of [0,PI]){
    const sector=(y,r)=>Array.from({length:17},(_,i)=>[r*4.276*sin(a+(i-8)*.074),y,.19+r*3.682*cos(a+(i-8)*.074)])
    belt([P.glass,P.deep,P.glass],sector(.481,.982),sector(.65,.827))
    for(let i=0;i<=16;i++)rod(P.cool,sector(.487,.982)[i],sector(.655,.827)[i],.011)
  }
  drum(P.granite,0,.822,-.224,2.172,.218,48)
  drum(P.deep,0,.998,-.224,1.768,.179,48)
  // Horizontal gold sunshades end at the tall, unbroken entrance glazing.
  const cy=3.081,R=2.731,count=80
  const arc=(y,e=0)=>{const radius=Math.sqrt(max(.0001,R*R-(cy-y)**2))+e;return ring(0,y,-.224,radius,radius,count,-PI/count)}
  const facing=i=>i<7||i>73||i===11||i===69||i===40
  const amber=[0xd99a39,0xf3bc5d,0xffdf89,0xe9a942,0xc0843c,0xbe833a]
  const mirror=[0xe8ae52,0xeec174,0xd99b50,0xffda8b,0xebac4f]
  const band=(y0,y1,e0,e1,type,j)=>{
    const color=Array.from({length:count},(_,i)=>{
      if(facing(i))return mirror[(i+Math.floor(j/6))%5]
      if(type==='glass')return i%3===0?0x7c5a35:0x564637
      if(type==='lip')return 0xffdf87
      if(type==='shade')return 0x9c6b32
      return amber[(Math.floor(i/10)+j%2)%6]
    })
    belt(color,arc(y0,e0),arc(y1,e1))
  }
  for(let j=0;j<13;j++){
    const y=.954+j*.264
    band(y,y+.164,.013,0,'glass',j)
    band(y+.164,y+.194,0,.023,'shade',j)
    band(y+.194,y+.237,.023,.019,'gold',j)
    band(y+.237,y+.264,.019,0,'lip',j)
    const a=arc(y+.194,.021),d=arc(y+.194,.113)
    for(let i=0;i<count;i++){
      if(facing(i))continue
      const k=(i+1)%count
      const c=0xf6c065
      const off=t=>add(t,[0,.033,0])
      quad(c,d[i],d[k],off(d[k]),off(d[i]))
      quad(0xffd689,off(d[i]),off(d[k]),off(a[k]),off(a[i]))
    }
  }
  const y0=.954+.264*13
  for(let j=0;j<12;j++){
    const p=.498+(PI*.5-.498)*j/12,q=.498+(PI*.5-.498)*(j+1)/12
    const y=j?cy+R*sin(p):y0,y2=cy+R*sin(q)
    band(y,y2-.009,0,0,'gold',j)
    band(y2-.009,y2,0,0,'shade',j)
  }
  for(let i=-7;i<=7;i++){
    for(let j=0;j<13;j++){
      const h=.954+j*.264,k=(i+count)%count
      rod(0x976633,arc(h,.014)[k],arc(h+.264,.018)[k],.009)
    }
  }
  drum(0xc88a33,0,5.81,-.224,.17,.026,12)
}

function theatre({quad,belt,solid,box,drum,rod,stairs}) {
  // The inclined front of mullioned glass meets an ellipsoidal metal shell.
  const w=4.307,d=3.052,h=2.923,base=.592
  const edge=t=>.833-1.376*t
  const shell=(i,j,offset=0)=>{
    const a=PI*i/52,v=PI*j/48,t=sin(v)
    return [cos(a)*(w+offset)*cos(v),base+h*t,edge(t)-sin(a)*(d+offset)*cos(v)-.364]
  }
  const glass=(u,t)=>[w*u,base+h*t,edge(t)-.364]
  const aft=(u,t)=>[w*u,base+h*t,edge(t)-.364-.047]
  const palette=[0xe0e9e9,0xc7d7dd,0xe8efef,0xd5e4e9]
  for(let j=0;j<24;j++)for(let i=0;i<52;i++){
    const black=(j===2||j===5||j===10||j===14||j===18)&&i%17<12
    quad(black?P.deep:palette[Math.floor(i/8)%4],shell(i,j),shell(i+1,j),shell(i+1,j+1),shell(i,j+1))
    quad(0x849fac,shell(i,j,.009),shell(i+1,j,.009),shell(i+1,j+.063,.009),shell(i,j+.063,.009))
  }
  const oval=(y,r)=>ring(0,y,-.936,r*w,r*1.826,52)
  solid(P.deep,oval(0,.898),oval(base,1))
  const glassColors=[0x448396,0x6bafbf,0x518e9f,0x81bdca,0x528ba2]
  const count=52,H=u=>Math.sqrt(max(0,1-u*u))
  for(let j=0;j<count;j++){
    const u=j/count*2-1,v=(j+1)/count*2-1
    const c=glassColors[Math.floor(j/3)%5]
    quad(c,glass(u,0),glass(v,0),glass(v,H(v)),glass(u,H(u)))
    rod(P.ice,glass(u,H(u)),glass(v,H(v)),.041)
    if(j>0)rod(P.ice,glass(u,0),glass(u,H(u)),.017)
    quad(P.deep,aft(u,0),aft(u,H(u)),aft(v,H(v)),aft(v,0))
  }
  for(let j=1;j<=16;j++) {
    const t=j/17,a=H(t)
    rod(P.cool,add(glass(-a,t),[0,0,.015]),add(glass(a,t),[0,0,.015]),.016)
  }
  for(let i=0;i<52;i++){
    const A=shell(i,0),B=shell(i+1,0)
    quad(P.deep,[A[0],0,A[2]],[B[0],0,B[2]],B,A)
    rod(P.ice,A,B,.031)
  }
  // Flared circular foyer and its wraparound terrace.
  const z=1.104,tier=(y,r)=>ring(0,y,z,r,r,40)
  solid(P.cool,tier(.057,1.169),tier(.543,1.569))
  drum(P.shell,0,.567,z,1.689,.156,48)
  for(const [bottom,top,lo,hi] of [[.603,2.129,.867,1.287],[2.13,2.942,.826,1.031]]){
    const A=tier(bottom,lo),B=tier(top,hi)
    belt([0x31606a,0x325665,0x487b80,0x537f91],A,B)
    for(let j=0;j<40;j++)rod(P.cool,A[j],B[j],.022)
    for(let k=1;k<4;k++){
      const y=bottom+(top-bottom)*k/4,r=lo+(hi-lo)*k/4
      drum(P.rock,0,y,z,r+.021,.037,40)
    }
    drum(P.shell,0,top,z,hi+.118,.092,40)
    drum(P.granite,0,top+.06,z,hi+.086,.045,40)
  }
  drum(P.cool,0,3.101,z,1.139,.168,48,1.211)
  drum(P.shell,0,3.193,z,1.202,.046,48)
  for(const s of [-1,1]) {
    stairs(s*1.213,0,3.077,.634,.614,1.208,11,P.stone)
    for(const j of [-1,1]){
      const x=s*1.213+j*.333
      rod(P.shell,[x,.069,3.072],[x,.702,1.866],.067)
      rod(P.iron,[x,.236,3.072],[x,.869,1.866],.014)
    }
  }
  box(P.deep,0,.293,.26,8.469,.586,.339)
  for(let i=-12;i<=12;i++) box(P.ice,.344*i,.293,.453,.047,.586,.046)
  box(P.shell,0,.578,.519,8.788,.109,.54)
  box(0x3a6779,0,1.59,.117,1.366,2.01,1.883)
}

function waterGate({box,rod,arch}) {
  // One waterway through three parallel masonry vaults. +Z is the north
  // facade. The south opening is narrower and has a slot along the jambs.
  const masonry=[0x60686a,0x687373,0x59666b,0x69706d,0x6d7679,0x566365]
  const width=4.013
  for(const [z,d,r,h] of [[1.552,1.55,1.51,1.64],[0,1.548,1.51,1.851],[-1.551,1.55,1.126,1.147]]) {
    const y0=.122
    arch(P.rock,0,y0,z,r+.138,h+.138-y0,d,.137,26)
    for(const s of [-1,1]){
      for(let row=0;row<29;row++) {
        const pitch=.105,y=(row+.5)*pitch
        const x=y>h+.125?0:(r+.074)*Math.sqrt(max(0,1-Math.pow(max(0,y-y0)/(h+.125-y0),2)))
        const n=z===0?1:Math.ceil((width-x)/.363)
        let start=x
        for(let col=0;col<n;col++){
          const end=col===n-1?width:x+(width-x)*(col+1-(row%2)*.41)/n
          const c=masonry[(col*11+row*3+row*row+15+s)%6]
          box(c,s*(start+end)/2,y,z,end-start-.007,pitch-.006,d+.007*((col+row)%4))
          start=end
        }
      }
    }
    for(let s of [-1,1])box(P.granite,s*(r+.177),.144,z,.294,.288,d+.031)
    if(z===0)continue
    const face=z+Math.sign(z)*d*.5
    arch(z<0?P.cool:P.stone,0,y0,face,r+.129,h+.129-y0,.099,.131,23)
    arch(P.rock,0,y0,face,r+.16,h+.16-y0,.071,.033,23)
    for(let j=1;j<23;j++){
      const a=j*PI/23,t=face+Math.sign(z)*.054
      rod(P.granite,[r*cos(a),y0+(h-y0)*sin(a),t],[(r+.144)*cos(a),y0+(h+.144-y0)*sin(a),t],.012)
    }
    for(let s of [-1,1]) {
      box(P.stone,s*2.923,.081,face,2.15,.162,.301)
      if(z>0)box(P.rock,s*1.536,1.025,face,.189,.118,.153)
    }
    box(P.taupe,0,h+.327,face,.224,.463,.081)
  }
  box(P.rock,0,3.096,0,8.126,.111,4.811)
  box(P.cool,0,3.16,0,8.012,.056,4.653)
  for(let j=-5;j<=5;j++)box(P.granite,j*.716,3.195,0,.018,.021,4.161)
  for(let s of [-1,1]){
    const z=s*2.177
    box(P.rock,0,3.367,z,8.032,.363,.309)
    for(let j=-4;j<=4;j++){
      const x=j*.898
      for(let t of [-1,1])box(P.rock,x+t*.199,3.72,z,.23,.347,.31)
      box(P.rock,x,3.887,z,.624,.172,.318)
      box(P.granite,x,3.999,z,.677,.063,.359)
    }
  }
}

function railway(a,year) {
  const {box,roof,rod,quad,windowBay,sign}=a
  if(year<1999){
    box(P.plaster,0,1.039,0,7.694,2.078,3.962)
    roof(0,2.035,0,8.36,4.747,1.664,{top:5.417,lift:.183,lip:P.rock})
    for(let i=-4;i<=4;i++)windowBay(.842*i,.893,2.041,.682,1.422,P.walnut,P.deep,2)
    box(P.white,0,1.376,1.156,2.934,2.752,2.681)
    roof(0,2.807,1.458,3.774,2.988,1.228,{top:0,lift:.396,lip:P.rock})
    for(let j=-1;j<=1;j++)windowBay(j*.851,.921,2.523,.799,1.705,P.wood,P.ink,2)
    sign(0,2.206,2.593,2.239,.811,'杭州站',P.ink,P.white)
    for(let s of [-1,1]){
      box(P.wood,s*1.404,1.247,2.608,.166,2.494,.164)
      roof(s*2.699,1.833,1.884,2.899,1.312,.425,{top:2.274,lift:.122,trim:.059})
    }
    return
  }
  // Central void between two hotel wings, spanned by a glazed transfer floor.
  const cladding=year>=2015?0xe0d6bd:0xc2b2a0
  box(P.deep,0,.547,0,8.156,1.094,4.661)
  box(P.stone,0,.765,.297,8.434,.142,4.946)
  box(P.granite,0,1.138,0,8.391,.153,4.833)
  for(let j=-8;j<=8;j++){
    box(P.sand,j*.489,.363,2.374,.109,.726,.138)
    box(j%2?P.red:P.teal,j*.465,1.103,2.444,.451,.166,.086)
  }
  for(const s of [-1,1]) {
    const x=s*2.586
    box(cladding,x,2.201,-.394,2.985,2.396,3.019)
    for(let i=0;i<9;i++){
      const y=1.39+i*.211
      for(let k=0;k<7;k++) {
        const u=x+(k-3)*.403
        box((k+3*i)%5===1?P.glass:P.deep,u,y,1.133,.242,.109,.052)
        box(P.sand,u,y,1.172,.018,.117,.047)
        box(P.cool,u,y-.053,1.169,.253,.021,.064)
      }
      for(let k=0;k<6;k++){
        box(P.deep,s*4.081,y,.808-k*.441,.045,.111,.249)
        box(P.glass,x+(k-2.5)*.459,y,-1.923,.327,.117,.053)
      }
    }
    box(P.sand,s*.933,2.424,-.057,.172,2.433,2.053)
    box(P.stone,s*1.028,2.857,.924,.272,.09,.139)
    box(P.deep,s*.936,2.22,.999,.046,1.913,.032)
    box(P.shell,s*3.941,3.789,-.47,.326,1.152,2.859)
    rod(P.granite,[s*3.779,4.122,-.807],[s*3.779,4.996,-.807],.018)
  }
  box(P.taupe,0,3.29,-.396,8.132,.397,3.013)
  box(P.rock,0,3.667,-.568,7.989,1.059,2.383)
  const tile=(u,t)=>[u,3.311+t*.932,1.12-.585*t]
  for(let j=0;j<80;j++){
    const x=(j-40)*.1
    quad(j%6===0?P.rock:P.iron,tile(x,0),tile(x+.1,0),tile(x+.1,1),tile(x,1))
    rod(P.cool,tile(x,0),tile(x,1),.014)
  }
  for(let i=1;i<7;i++)rod(P.granite,tile(-4,i/7),tile(4,i/7),.011)
  box(P.sand,0,4.246,-.642,8.038,.075,2.527)
  for(const side of [-1,1]){
    for(let j=0;j<3;j++){
      box(P.cool,side*(3.5-j*.431),4.356,-1.385,.349,.156,.653)
      box(P.granite,side*(3.5-j*.431),4.443,-1.385,.313,.045,.475)
    }
  }
  box(P.granite,0,4.303,-.563,3.056,.094,1.651)
  for(let j=-6;j<=6;j++)box(P.deep,j*.229,4.36,-.561,.197,.019,1.539)
  box(cladding,0,3.544,1.109,2.242,.488,.417)
  for(let i=-4;i<=4;i++)box(P.rock,i*.219,3.531,1.346,.112,.133,.071)
  // The triangular entrance remains visible through the open middle.
  box(P.iron,0,1.473,-.964,1.772,.789,1.833)
  for(let s of [-1,1])for(let j=0;j<4;j++){
    rod(cladding,[0,2.011-j*.104,.32],[(.854-j*.108)*s,1.21,.32],.061)
  }
  box(P.shell,0,1.184,2.312,3.192,.157,.873)
  box(P.stone,0,.972,2.589,2.587,.115,.817)
  for(let j=-1;j<=1;j++){
    const x=j*.812
    box(P.granite,x,1.444,2.216,.046,.444,.047)
    box(P.deep,x,1.33,2.209,.429,.093,.047)
  }
  for(let i=0;i<3;i++)lettering(a,'杭州站'[i],(i-1)*.812,1.643,2.338,.503,.443,0xec3226,0,1.396)
}
