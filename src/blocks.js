// 8 × 6 lots. The landmark kit batches flat-shaded faces by material.
import { atelier } from './landmarks.js'

const ink=0x333d42, roof=0x495659, tile=0x536163, slate=0x627172
const wood=0x77513e, walnut=0x563e34, oak=0xa27750, brass=0xb79562
const ivory=0xf0e8d5, white=0xf2f0e7, sand=0xb4aa96, paper=0xe4dfcf
const stone=0xbab9ad, granite=0x797f80, deep=0x354b54, glass=0x536f79, ice=0xb2c3c1
const red=0x984e3d, green=0x376660, honey=0xc8aa7c, sky=0x7b969d
const steel=0x737f81, concrete=0x939693, tar=0x656b6b, sill=0xcfcfc3
const signs = [green,red,walnut,0x335778]
const paints = [paper,white,0xd2d4ca,0xded8ca]
const brick = [0xc9b69f,0xb99985,0xcabcac,0xc5bca7,0xc9aa89]
const fabric = [0x9b5446,0x496777,0xb8935e,0x567162]
const sides = [-1,1]
const kinds = { lane, flat, office, villa, site, shop }

export function block(kind, year=2026, seed=0) {
  let state=seed|0
  const rand=()=>{
    state=(state+0x6D2B79F5)|0
    let t=Math.imul(state^(state>>>15),1|state)
    t^=t+Math.imul(t^(t>>>7),61|t)
    return ((t^(t>>>14))>>>0)/4294967296
  }
  const b=atelier(kind)
  b.pick=values=>values[Math.floor(rand()*values.length)]
  b.rand=rand
  b.year=year
  b.box(stone,0,.04,0,8,.08,6)
  ;(Object.hasOwn(kinds,kind)?kinds[kind]:lane)(b,seed)
  return b.model()
}

// A facade is a local XY drawing. Rotate it to face the side or back
// without paying for tiny boxes for every pane of glass and mullion.
function face(b,side=0) {
  const toWorld=[
    (x,y,z)=>[x,y,z], (x,y,z)=>[z,y,-x],
    (x,y,z)=>[-x,y,-z], (x,y,z)=>[-z,y,x]
  ][side]
  const draw=(c,x,y,z,w,h)=>{
    const l=x-w*.5, r=x+w*.5, t=y+h*.5, d=y-h*.5
    b.quad(c,toWorld(l,d,z),toWorld(r,d,z),toWorld(r,t,z),toWorld(l,t,z))
  }
  draw.patch=(c,z,...pts)=>b.quad(c,...pts.map(([x,y])=>toWorld(x,y,z)))
  return draw
}

function panes(draw,x,y,z,w,h,frame,col,count=2) {
  draw(frame,x,y,z,w,h)
  draw(col,x,y,z+.012,w-.12,h-.13)
  const variant=Math.abs(Math.round(x*18+y*37+z*79))%11
  const left=x-w*.5+.062,right=x+w*.5-.062,top=y+h*.5-.068
  const reveal=col===honey?0xe1c495:col===deep?glass:col===sky?ice:sky
  draw.patch(reveal,z+.019,[left,top-h*(.26+.026*variant)],[right,top-h*.175],[right,top],[left,top])
  draw(ink,x,top-.016,z+.022,w-.12,.031)
  draw(sill,x,y-h*.5+.033,z+.037,w+.052,.06)
  if(variant<4) draw(variant===3?paper:sand,left+w*.106,y,z+.024,w*.21,h-.15)
  else if(variant<8) draw(ice,x,top-h*.155,z+.024,w-.12,.038)
  for(let j=1;j<count;j++) draw(frame,x+w*(j/count-.5),y,z+.032,.039,h-.1)
}

// Thin top-facing inlays avoid dozens of hidden faces on roof details.
function patch(b,c,x,y,z,w,d) {
  const l=x-w*.5,r=x+w*.5,t=z-d*.5,f=z+d*.5
  b.quad(c,[l,y,f],[r,y,f],[r,y,t],[l,y,t])
}

function ac(b,x,y,z) {
  const draw=face(b),z0=z+.158
  b.box(sill,x,y,z,.632,.384,.29)
  const p=t=>[x-.113+.143*Math.sin(t),y+.143*Math.cos(t),z0]
  for(let i=0;i<8;i++) b.tri(tar,[x-.113,y,z0],p((i+1)*Math.PI/4),p(i*Math.PI/4))
  draw(concrete,x-.113,y,z0+.007,.077,.073)
  for(let i=-1;i<=1;i++) draw(steel,x+.166,y+i*.061,z0,.148,.023)
}

function condenser(b,x,y,z) {
  b.box(tar,x,y+.134,z,.936,.278,.944)
  b.box(sill,x,y+.343,z,.903,.159,.916)
  const top=y+.43
  const rim=i=>[x+.34*Math.sin(i*Math.PI/5),top,z+.34*Math.cos(i*Math.PI/5)]
  for(let j=0;j<10;j++) b.tri(ink,[x,top,z],rim(j),rim(j+1))
  for(let j=-2;j<=2;j++) patch(b,steel,x,top+.01,z+j*.113,.63-Math.abs(j)*.067,.034)
}

function terrace(b,h,z,depth,style) {
  const {box,pick}=b,c=pick([concrete,0x999891,0xa7a49b]),w=7.28
  patch(b,c,0,h,z,w,depth)
  for(let i=1;i<6;i++) patch(b,0x818785,w*(i/6-.5),h+.006,z,.017,depth)
  for(let i=1;i<4;i++) patch(b,0x818785,0,h+.007,z+depth*(i/4-.5),w,.017)
  for(const s of sides) {
    box(sill,0,h+.096,z+s*(depth*.5+.05),w+.21,.233,.099)
    box(sill,s*(w*.5+.05),h+.096,z,.1,.233,depth)
    box(tar,0,h+.021,z+s*(depth*.5-.04),w,.036,.08)
  }
  const x=pick([-.98,-1.86,-2.22]),back=z-.913
  box(style==='flat'?sand:steel,x,h+.355,back,1.649,.71,1.536)
  box(sill,x,h+.746,back,1.79,.105,1.7)
  patch(b,tar,x,h+.804,back,1.567,1.482)
  face(b)(ink,x+.327,h+.307,back+.782,.46,.59)
  box(sill,x,h+.056,back+.918,1.088,.112,.303)
  box(steel,.397,h+.069,back,2.812,.145,.22)
  condenser(b,1.192,h,back)
  if(style!=='flat'||b.rand()<.4) condenser(b,2.231,h,back)
  if(style==='shop'){
    // A timber terrace and a slatted sun shade above the shopfronts.
    patch(b,oak,-1.328,h+.017,z+1.186,3.922,1.663)
    for(let s of sides)for(const k of sides) box(walnut,-1.32+s*1.72,h+.437,z+1.17+k*.611,.061,.847,.061)
    for(let i=0;i<9;i++) box(oak,-3.118+.45*i,h+.886,z+1.177,.164,.067,1.549)
    for(const s of sides) {
      box(wood,-1.32,h+.805,z+1.17+s*.614,3.751,.115,.087)
      box(oak,-1.327+s*.4,h+.151,z+1.17,.266,.265,1.27)
    }
    box(white,-1.327,h+.26,z+1.17,.457,.522,1.29)
    for(let i=0;i<2;i++) {
      box(sand,1.896,h+.144,z+.7+i*.869,2.54,.288,.52)
      box(0x5c7657,1.896,h+.327,z+.7+i*.869,2.461,.185,.451)
    }
  }else if(style==='office') {
    box(steel,1.923,h+.071,z+.177,.185,.138,1.28)
    for(const k of [1.192,2.231]) condenser(b,k,h,z+.894)
    for(let j=0;j<4;j++) {
      box(steel,-2.653+.825*j,h+.152,z+1.205,.793,.276,1.475)
      patch(b,glass,-2.653+.825*j,h+.3,z+1.205,.709,1.355)
      patch(b,sky,-2.653+.825*j,h+.309,z+.767,.704,.458)
    }
  }else{
    // Inclined solar collector with a horizontal hot-water tank.
    const px=pick([-1.73,-.24,1.462])
    for(const s of sides)box(steel,px+.637*s,h+.228,z+.593,.082,.46,.085)
    b.rod(sill,[px-.975,h+.506,z+.593],[px+.975,h+.506,z+.593],.169,8)
    for(let i=0;i<12;i++){
      const x=px-.859+.143*i
      b.quad(i%4===0?glass:deep,[x,h+.11,z+1.848],[x+.124,h+.11,z+1.848],
        [x+.124,h+.487,z+.669],[x,h+.487,z+.669])
    }
    box(steel,px,h+.064,z+1.833,1.825,.133,.1)
  }
}

// Paired rows of blue-grey tiles on a gently concave gable, capped at the ridge.
function gable(b,x,y,z,w,d,h,wall,finish=roof) {
  const {box,tri,quad}=b
  const count=Math.ceil(w/.166)
  for(const side of sides) {
    const p=(u,v)=>[x+side*w*(u-.5),y+h*v*(.68+.32*v),z+side*d*.5*(1-v)]
    for(let j=0;j<count;j++) {
      const u=j/count, v=(j+1)/count
      const colour=j%6===0?0x475557:j%4===2?tile:finish
      quad(colour,p(u,0),p(v,0),p(v,.5),p(u,.5))
      quad(colour,p(u,.5),p(v,.5),p(v,1),p(u,1))
      const ridge=t=>{const q=p((u+v)*.5,t);q[1]+=.029;return q}
      for(const t of [0,.5]){
        quad(0x5e6b6b,p(u,t),ridge(t),ridge(t+.5),p(u,t+.5))
        quad(roof,ridge(t),p(v,t),p(v,t+.5),ridge(t+.5))
      }
    }
    box(ink,x,y-.036,z+side*(d*.5-.04),w,.1,.1)
    const end=(v,u)=>[x+side*(w*.5-.14),y+h*v*(.68+.32*v),z-side*u*d*.5*(1-v)]
    for(const s of sides){
      const a=end(0,0), c=end(0,s), m=end(.5,s), peak=end(1,0)
      if(s===1){tri(wall,a,c,m);tri(wall,a,m,peak)}
      else {tri(wall,a,m,c);tri(wall,a,peak,m)}
    }
  }
  box(ink,x,y+h+.035,z,w,.135,.14)
  for(const s of sides) box(finish,x+s*(w*.5-.084),y+h+.14,z,.16,.17,.16)
}

function shade(b,x,y,z,w,d,c,striped=false) {
  const n=striped?9:1
  for(let i=0;i<n;i++){
    const l=x+w*(i/n-.5),r=l+w/n,t=i%2?ivory:c
    const a=[l,y-.22,z+d],f=[r,y-.22,z+d],g=[r,y,z],h=[l,y,z]
    b.quad(t,a,f,g,h)
    b.quad(t,h,g,f,a)
    b.quad(t,[l,y-.38,z+d],[r,y-.38,z+d],f,a)
  }
  b.box(walnut,x,y-.37,z+d-.03,w,.047,.06)
}

function lantern(b,x,y,z) {
  b.drum(brass,x,y,z,.096,.49,6)
  b.ball(0xb8462b,x,y,z,.159,.21,.159,6,4)
  b.drum(red,x,y-.287,z,.025,.15,4)
}

function lane(b) {
  const {box,pick,year}=b, front=face(b),rear=face(b,2)
  for (const s of sides) {
    const x=1.941*s,h=pick([3.92,4.18,4.42,4.69]),c=pick(paints)
    const trim=pick([wood,walnut]),accent=pick(signs)
    box(c,x,(h+.08)/2,-.45,3.875,h-.08,4.6)
    box(granite,x,.255,-.44,3.875,.35,4.64)
    gable(b,x,h,-.3,3.88,5.26,.94,c)
    box(trim,x,h-.115,1.9,3.8,.17,.14)
    box(trim,x,2.32,1.91,3.82,.16,.15)
    for(const j of [-1,0,1]) {
      panes(front,x+1.12*j,h*.5+1.16,1.87,1.035,h-2.87,trim,pick([honey,deep,glass]),3)
      panes(rear,-x+1.12*j,h*.5+1.16,2.77,.88,h-2.97,trim,glass)
      box(trim,x+1.12*j,1.08,1.893,.992,1.96,.1)
      panes(front,x+1.12*j,1.32,1.965,.94,1.28,walnut,j===0?deep:honey,3)
      front(oak,x+1.12*j,.445,1.968,.81,.3)
    }
    for(const dx of sides) box(walnut,x+dx*1.744,1.19,1.98,.12,2.18,.19)
    shade(b,x,2.38,1.94,3.62,.87,year<2000?pick(fabric):accent,false)
    b.sign(x,2.52,2.107,1.48,.503,s<0?'龙井茶':'丝绸',ivory,accent)
    for(const j of [-1,1]){
      box(walnut,x+1.09*j,h*.5+1.154,1.923,.062,h-2.352,.165)
      box(trim,x+j*.97,h-.136,2.014,.053,.196,.465)
    }
    box(walnut,x,2.731,1.985,3.625,.094,.345)
    for(const k of [-1,0,1])panes(rear,-x+k*1.12,1.445,2.79,.78,.9,trim,glass,2)
    lantern(b,x+s*1.48,1.895,2.63)
    box(sand,x,.145,2.105,2.4,.13,.55)
    const edge=face(b,s===1?1:3)
    for(const z of [-1.4,.55]) panes(edge,z,h*.5+1.16,3.896,.74,.87,trim,deep,2)
  }
  box(white,0,2.45,-.45,.117,4.76,4.72)
  box(roof,0,4.85,-.45,.16,.11,4.81)
}

// Thin rails and tubing attached to a facade need only a pair of triangles.
function stroke(draw,c,z,x,y,u,v,w){
  const k=.5*w/Math.hypot(u-x,v-y),a=(v-y)*k,d=(x-u)*k
  draw.patch(c,z,[x+a,y+d],[u+a,v+d],[u-a,v-d],[x-a,y-d])
}

// Low pitched tile roofs on renovated walk-ups, with vented gable ends.
function attic(b,h,clay){
  const {box,quad,tri}=b,c=clay?0x905943:roof,cap=clay?0xb0785e:slate
  for(const s of sides){
    const p=(x,t)=>[s*x,h+.19+.846*t,-.39+s*2.57*(1-t)]
    quad(c,p(-3.94,0),p(3.94,0),p(3.94,1),p(-3.94,1))
    for(let i=1;i<24;i++){
      const x=7.88*(i/24-.5)
      const top=t=>{const a=p(x,t);a[1]+=.037;return a}
      quad(cap,p(x-.046,0),top(0),top(1),p(x-.046,1))
      quad(c,top(0),p(x+.046,0),p(x+.046,1),top(1))
    }
    box(ink,0,h+.148,p(0,0)[2],7.88,.118,.076)
    const g=face(b,s>0?1:3),x=.39*s
    tri(paper,[3.806*s,h+.091,-.39+2.57*s],[3.806*s,h+.091,-.39-2.57*s],[3.806*s,h+.958,-.39])
    g(tar,x,h+.433,3.818,.69,.283)
    for(const d of [-1,0,1]) g(stone,x,h+.432+d*.076,3.832,.654,.035)
    const u=s*2.72
    box(sand,u,h+.919,-1.12,.48,.495,.393)
    box(ink,u,h+1.19,-1.12,.43,.097,.361)
    box(sill,u,h+1.262,-1.12,.566,.074,.473)
  }
  box(cap,0,h+1.037,-.39,7.93,.141,.183)
}

function entrance(b,draw,accent,unit){
  const {box}=b
  box(stone,0,.126,2.532,1.364,.092,.866)
  box(sill,0,.208,2.435,1.258,.074,.664)
  draw(ink,0,.91,2.112,1.106,1.34)
  for(const s of sides){
    draw(accent,s*.253,.797,2.129,.484,1.027)
    draw(deep,s*.253,.939,2.138,.402,.661)
    draw.patch(glass,2.151,[s*.253-.201,.847],[s*.253+.201,1.072],[s*.253+.201,1.269],[s*.253-.201,1.269])
    draw(steel,s*.253,.422,2.15,.406,.178)
    draw(white,s*.077,.821,2.169,.034,.257)
    box(granite,s*.59,.941,2.237,.114,1.48,.307)
    draw(paper,s*.587,.327,2.402,.103,.204)
  }
  draw(honey,0,1.453,2.126,.988,.154)
  for(let i=-2;i<3;i++)draw(ink,i*.194,1.449,2.135,.036,.167)
  box(accent,0,1.675,2.462,1.482,.132,.838)
  box(sill,0,1.765,2.455,1.541,.068,.911)
  // Blue enamel unit number, set on the projecting canopy fascia.
  draw(0x254d6d,0,1.692,2.919,.462,.242)
  const segments=[[0,2,1,2],[1,2,1,1],[1,1,1,0],[1,0,0,0],[0,0,0,1],[0,1,0,2],[0,1,1,1]]
  for(const i of ['012345','12','01643','01623','5612'][unit]){
    const [x,y,u,v]=segments[i]
    stroke(draw,white,2.931,.087*x-.044,1.61+.081*y,.087*u-.044,1.61+.081*v,.027)
  }
  // Mail slots and a small red notice board beside the stairwell.
  draw(ink,-1.76,.483,2.875,.934,.395)
  for(let i=0;i<4;i++)for(const j of sides){
    const x=-2.087+.218*i,y=.481+j*.089
    draw(0x89948d,x,y,2.888,.202,.165)
    draw(deep,x,y+.036,2.896,.147,.025)
  }
  draw(red,1.76,.477,2.876,.869,.375)
  for(let j=-1;j<=1;j++){
    draw(j?paper:honey,1.76+j*.254,.462,2.889,.217,.247)
    draw(sand,1.76+j*.254,.514,2.899,.165,.034)
  }
}

function cycleShelter(b,draw,x){
  const {box,quad}=b
  for(const s of sides)box(steel,x+s*.476,.71,2.788,.039,1.277,.039)
  const p=(u,v)=>[x+u,1.54-.195*v,1.939+v]
  quad(0x497874,p(-.559,1),p(.559,1),p(.559,0),p(-.559,0))
  for(let i=-2;i<=2;i++)quad(0x91aaa6,p(.218*i-.022,1),p(.218*i+.022,1),
    [x+.218*i+.022,1.561,1.939],[x+.218*i-.022,1.561,1.939])
  box(steel,x,1.338,2.937,1.14,.077,.049)
  // A step-through city bicycle with a rear rack and a front wire basket.
  for(const s of sides){
    const p=(i,r)=>[x+.298*s+Math.cos(i*Math.PI/5)*r,.239+Math.sin(i*Math.PI/5)*r]
    for(let i=0;i<10;i++)draw.patch(ink,2.546,p(i,.159),p(i+1,.159),p(i+1,.132),p(i,.132))
    for(let i=0;i<5;i++)stroke(draw,steel,2.55,...p(i,.14),...p(i+5,.14),.009)
  }
  const line=(c,a,y,d,v,w=.035)=>stroke(draw,c,2.568,x+a,y,x+d,v,w)
  line(ink,-.306,.235,-.129,.454)
  line(red,-.121,.521,-.048,.232)
  line(red,-.306,.235,-.052,.235)
  line(red,-.052,.235,.22,.472)
  line(ink,.305,.235,.197,.612)
  line(ink,.197,.612,.114,.614,.046)
  draw(ink,x-.13,.52,2.581,.145,.048)
  draw(steel,x-.285,.429,2.577,.253,.029)
  draw.patch(walnut,2.583,[x+.259,.446],[x+.388,.446],[x+.418,.581],[x+.241,.581])
}

function flowers(b,draw,x,y){
  const pot=b.pick([red,oak,0x976451]),tips=b.pick([0xd5907c,0xf2ce89,paper])
  b.box(pot,x,y+.077,2.775,.547,.152,.185)
  draw(wood,x,y+.132,2.878,.568,.048)
  for(let i=-3;i<=3;i++){
    const u=x+i*.066,v=y+.23+.122*b.rand()
    const p=[u+i*.038,v,2.776+.057*Math.sin(i*2)]
    b.tri(i%2?0x507242:0x809152,[u-.079,y+.151,2.84],[u+.071,y+.151,2.84],p)
    if(i%2)draw(tips,p[0],v-.024,p[2]+.033,.052,.055)
  }
}

function laundry(b,draw,x,y,sheet){
  const tint=b.pick([0x577a95,0xcb8b73,0x789286,0xe5b969]),z=2.902
  draw(steel,x,y,z,1.972,.028)
  for(const s of sides)draw(ink,x+s*.932,y+.125,z,.03,.28)
  if(sheet){
    // A hanging quilt with uneven folded edges and two woven stripes.
    for(let j=0;j<6;j++){
      const p=i=>[x-.773+i*.256,y-.733+.032*Math.cos(i*1.8)]
      draw.patch(j%2?ivory:0xd4d6cf,z+.013,p(j),p(j+1),[p(j+1)[0],y],[p(j)[0],y])
    }
    for(const d of [0,.078])draw(tint,x,y-.61+d,z+.027,1.539,.031)
  }else{
    const u=x-.38
    draw(tint,u,y-.339,z+.016,.418,.492)
    for(const s of sides){
      stroke(draw,tint,z+.017,u+s*.164,y-.15,u+s*.383,y-.294,.166)
      stroke(draw,white,z+.021,u+s*.288,y-.232,u+s*.273,y-.21,.16)
    }
    draw(white,u,y-.092,z+.024,.184,.039)
    draw(paper,x+.409,y-.309,z+.016,.422,.608)
    draw(tint,x+.409,y-.534,z+.026,.422,.052)
  }
  for(const u of sheet?[-.68,.68]:[-.53,-.22,.253,.572])draw(oak,x+u,y-.035,z+.032,.036,.103)
}

function balcony(b,draw,x,y,paint,trim,closed,shadeTop,load){
  const {box,pick,quad}=b
  box(sill,x,y+.025,2.366,2.057,.106,.976)
  box(paint,x,y+.306,2.788,2.051,.474,.12)
  box(paper,x,y+.563,2.785,2.098,.059,.162)
  draw(trim,x,y+.152,2.864,2.041,.065)
  // Return walls, including their inside faces and the top coping.
  for(const s of sides){
    const p=(r,v,t)=>[x+s*r,y+v,2.369+s*t]
    for(const [r,d] of [[1.025,1],[.951,-1]]){
      const a=.37*d
      quad(paper,p(r,.076,a),p(r,.076,-a),p(r,.579,-a),p(r,.579,a))
    }
    quad(paper,p(.951,.579,.37),p(1.025,.579,.37),p(1.025,.579,-.37),p(.951,.579,-.37))
    if(closed){
      const side=face(b,s>0?1:3)
      side(sill,-s*2.344,y+1.139,s*x+1.025,.898,1.12)
      side(glass,-s*2.344,y+1.139,s*x+1.036,.792,.967)
      side(sill,-s*2.344,y+1.409,s*x+1.042,.82,.037)
    }
  }
  if(closed){
    panes(draw,x,y+1.136,2.812,2.049,1.107,sill,pick([deep,glass,sky]),4)
    draw(sill,x,y+1.412,2.857,2.041,.049)
    box(trim,x,y+1.67,2.367,2.092,.074,.983)
  }else{
    panes(draw,x,y+.824,1.952,1.856,1.347,trim,pick([deep,glass,sky,honey]),3)
    if(shadeTop)shade(b,x,y+1.609,1.943,2.052,.903,pick(fabric))
    if(load)laundry(b,draw,x,y+1.233,load==='quilt')
    else flowers(b,draw,x+pick([-.484,.468]),y+.593)
  }
}

function flat(b,seed) {
  const {box,pick,rand,year}=b,front=face(b),rear=face(b,2)
  // The district reuses four seeds. Keep distinct roof lines even when the
  // random generator would otherwise choose the same height for all four.
  const style=seed&3,levels=[3,5,4,4][style],h=levels*1.73+.19
  const paint=[0xd0cbb6,0xccc6b7,0xc79d83,0xd7c8ad][style]
  const trim=[slate,green,0x795349,0x476d6c][style],pitched=style%2===0
  const band=pick([sand,0xc1b7a6,0xb3ac9b]),edges=[face(b,1),face(b,3)]
  box(paint,0,h/2,-.422,7.54,h,4.645)
  box(granite,0,.21,-.422,7.612,.262,4.72)
  box(paper,0,h,-.422,7.86,.2,4.99)
  if(pitched)attic(b,h,style===2)
  else {
    box(granite,0,h+.142,-.422,7.87,.105,5.01)
    terrace(b,h+.204,-.422,4.682,'flat')
  }
  box(paper,0,h*.5,1.988,1.265,h,.22)
  entrance(b,front,trim,style+1)
  const sheltered=style===3||style===0
  if(sheltered)cycleShelter(b,front,3.31)
  for(const s of sides){
    box(sill,3.684*s,h*.5,1.953,.069,h-.132,.083)
    box(trim,s*.59,(h+1.79)*.5,2.121,.077,h-1.79,.076)
    const side=edges[s>0?0:1]
    side(band,.421*s,h*.5,3.784,.716,h-.27)
    side(granite,.31*s,h*.5,3.798,.087,h-.29)
    side(paper,.281*s,h*.5,3.809,.053,h-.25)
    side(steel,.65*s,.854,3.829,.436,.546)
    side(stone,.65*s,.861,3.844,.367,.462)
    side(ink,.65*s,.964,3.857,.25,.102)
  }
  // Modest service windows on the side and rear elevations leave geometry
  // for the glazed balconies, laundry and planting visible from the street.
  const small=(draw,x,y,z,w)=>{
    draw(sill,x,y,z,w,.885)
    draw(pick([glass,deep,sky,deep,honey]),x,y,z+.012,w-.117,.774)
    draw(steel,x,y,z+.026,.039,.774)
    draw(ice,x,y+.195,z+.026,w-.117,.04)
    if(rand()<.36) draw(sand,x-w*.257,y,z+.021,w*.279,.771)
  }
  for(let i=0;i<levels;i++) {
    const y=.18+i*1.73
    if(i){
      panes(front,0,y+.587,2.117,.892,.942,trim,ice,3)
      front(trim,0,y+.784,2.168,.84,.047)
      front(band,0,y-.016,2.123,1.086,.157)
    }
    for(const s of sides) {
      for(const j of [1.52,2.93]) small(rear,s*j,y+.876,2.777,1.12)
      for(const side of edges){
        const t=side===edges[0]?1:-1
        small(side,.421*t+s*1.367,y+.873,3.795,.933)
      }
      const side=edges[s>0?0:1]
      side(band,.421*s,y+1.512,3.786,4.61,.097)
      side(steel,.31*s,y+1.377,3.818,.166,.046)
      front(steel,3.684*s,y+1.376,2.007,.128,.053)
      const wash=i===1&&s===1?'quilt':i===2&&s===-1?'shirt':null
      const closed=i>0&&!wash&&rand()<(style===1?.78:.46)
      const awning=i===levels-1||(!i&&(!sheltered||s<0))||rand()<.21
      balcony(b,front,s*1.76,y,i?paint:band,trim,closed,awning,wash)
      panes(front,s*3.212,y+.917,1.936,.791,.96,paper,pick([glass,deep,sky]))
      if(year>=2006&&(i||s<0||!sheltered)&&(rand()<.62||i===1)){
        ac(b,s*3.19,y+.232,2.04)
        stroke(front,sill,1.999,s*3.666,y+.626,s*3.426,y+.357,.041)
      }
    }
  }
}

function office(b) {
  const {box,pick}=b, n=pick([4,5,6]), h=1.65*n+1.8
  const frame=pick([ice,sill,concrete]),pane=pick([glass,0x496573,0x577678])
  box(deep,0,h*.5,0,7.28,h,4.91)
  box(frame,0,h+.03,0,7.53,.19,5.1)
  terrace(b,h+.135,0,4.85,'office')
  for(let side=0;side<4;side++){
    const span=side%2?4.91:7.28,z=side%2?3.64:2.455
    const count=side%2?5:8,f=face(b,side)
    for(let i=0;i<=n;i++){
      const y=.986+i*1.65
      for(let j=0;j<count;j++){
        const x=span*((j+.5)/count-.5)
        const dark=(j+side)%5===2||i===0||b.rand()<.12
        const l=x-span/count*.5+.028,right=x+span/count*.5-.028
        f(dark?deep:pane,x,y,z+.025,span/count-.056,1.386)
        const slope=t=>y+.172+.317*Math.sin(t*.617+i*.565+side)
        f.patch(dark?glass:sky,z+.042,[l,slope(j)],[right,slope(j+1)],[right,y+.693],[l,y+.693])
        if(i>0&&b.rand()<.27)f(0x9faeaa,x,y+.458,z+.054,span/count-.086,.383)
        if(i>0&&b.rand()<.18)f(ice,x,y+.241,z+.057,span/count-.099,.04)
      }
      f(frame,0,y-.77,z+.061,span,.07)
      f(slate,0,y-.855,z+.063,span,.08)
    }
    for(let j=0;j<=count;j++) f(frame,span*(j/count-.5),h*.5,z+.066,j%3?.039:.134,h)
  }
  box(frame,0,1.958,2.677,3.2,.14,.587)
  for(const s of sides) box(frame,s*1.416,.982,2.833,.115,1.893,.115)
  box(stone,0,.14,2.76,2.78,.12,.474)
  for(let j=-2;j<=2;j++) box(steel,j*.456,.923,2.528,.043,1.684,.058)
  for(const s of sides)for(const z of sides)box(sill,3.652*s,h*.5,z*2.459,.145,h,.147)
}

function villa(b) {
  const {box,pick,year}=b,front=face(b),rear=face(b,2)
  const h=pick([2.75,3.06,4.23,4.61]),c=pick(paints), trim=pick([wood,walnut])
  box(c,0,h*.5,-1.27,7.37,h,2.88)
  box(stone,0,.265,-1.27,7.44,.371,2.93)
  gable(b,0,h,-1.21,7.89,3.456,1.16,c)
  for(const s of sides){
    const edge=face(b,s===1?1:3)
    box(c,s*3.61,.88,1.42,.2,1.61,2.646)
    box(roof,s*3.61,1.733,1.42,.314,.156,2.733)
    box(c,s*2.274,.88,2.622,2.67,1.61,.246)
    box(roof,s*2.286,1.733,2.622,2.83,.156,.336)
    box(trim,s*.87,1.19,2.63,.18,2.254,.18)
    box(trim,s*2.393,1.296,.279,.137,2.436,.166)
    for(const y of h<4?[1.355]:[1.335,3.197]){
      panes(front,s*1.893,y,.191,2.04,1.235,trim,honey,5)
      panes(rear,s*1.91,y,2.728,1.62,1.118,trim,glass)
      panes(edge,s*1.35,y,3.705,.81,.94,trim,deep)
    }
    panes(front,s*2.255,1.068,2.762,.865,.596,granite,deep,4)
    b.drum(wood,s*1.339,.268,1.125,.181,.356,7,.256)
    for(let i=0;i<4;i++) b.ball(i%2?0x516c48:0x657d51,s*1.339+.138*Math.sin(i*1.57),.533+.042*i,1.125+.138*Math.cos(i*1.57),.19,.172,.192,5,3)
  }
  box(trim,0,1.178,.25,1.384,2.2,.16)
  panes(front,0,1.538,.352,1.25,1.231,walnut,deep,4)
  box(sand,0,.125,1.51,1.33,.08,2.849)
  for(let j=0;j<5;j++) patch(b,stone,0,.173,.41+.553*j,1.237,.494)
  for(const s of sides) {
    box(trim,s*3.33,h*.5,.243,.083,h,.096)
    box(trim,s*2.22,h-.17,.198,2.492,.132,.364)
    box(sill,s*1.92,.219,.35,2.58,.247,.297)
  }
  box(walnut,0,2.075,2.623,1.964,.23,.19)
  gable(b,0,2.189,2.568,2.414,.764,.38,c)
  lantern(b,.684,1.752,2.74)
  if(year>=2006) box(slate,1.37,1.16,2.773,.39,.243,.061)
}

function site(b) {
  const {box,pick,rod,year}=b,levels=pick([2,3,4]),h=levels*1.79+.16
  const fence=year<2000?oak:pick([green,glass,slate])
  for(let level=0;level<levels;level++) {
    const y=level*1.79
    for(const z of [-2.216,1.434]) for(const x of [-3.23,-1.08,1.08,3.23])
      box(stone,x,y+.97,z,.237,1.842,.237)
    box(granite,0,y+1.796,-.391,7.118,.207,4.183)
    box(stone,0,y+1.927,-.391,7.149,.087,4.214)
    if(level<levels-1) box(red,-2.136,y+.873,-2.14,1.942,1.581,.18)
  }
  for(const x of [-3.4,-1.7,0,1.7,3.4]) box(brass,x,h*.5+.228,1.92,.074,h+.433,.074)
  for(let j=0;j<levels;j++) {
    const y=j*1.79+.393
    box(oak,0,y,1.92,6.954,.077,.08)
    for(const s of sides) rod(brass,[s*3.4,y,1.92],[s*1.7,y+1.789,1.92],.055)
  }
  for(const s of sides) {
    box(fence,s*3.841,.756,-.05,.127,1.394,5.64)
    box(fence,s*2.54,.756,2.705,2.719,1.394,.13)
    box(white,s*2.54,1.45,2.705,2.747,.109,.156)
    box(brass,s*1.195,.827,2.722,.12,1.584,.146)
  }
  box(fence,0,.756,-2.776,7.767,1.394,.13)
  for(let j=0;j<3;j++) box(oak,-1.83,.208+j*.22,.834,2.382,.199,.747)
  for(const s of sides){
    box(steel,0,h+.344,-.391+s*2.016,7.021,.05,.061)
    for(let j=0;j<5;j++) box(steel,1.67*(j-2),h+.179,-.391+s*2.016,.045,.47,.046)
    for(let k=0;k<7;k++)box(concrete,s*(1.376+k*.395),.751,2.786,.047,1.288,.025)
  }
  box(oak,1.19,h+.098,-.542,2.24,.2,1.16)
  for(let j=0;j<5;j++)box(sand,1.19,h+.262,-.916+j*.205,2.28,.16,.17)
  // Lift mast and the red marker above the unfinished slabs.
  box(brass,-2.47,h+.788,-.83,.136,1.709,.136)
  box(brass,-1.555,h+1.4,-.83,2.23,.107,.148)
  rod(brass,[-2.47,h+1.615,-.83],[-.55,h+1.4,-.83],.054)
  box(red,-2.47,h+1.73,-.83,.255,.17,.233)
}

function shop(b) {
  const {box,pick,year}=b,front=face(b), old=year<2000
  const trim=pick(signs),c=pick(old?brick:paints),levels=pick([2,2,3]),h=2.38+levels*1.55
  box(c,0,h*.5,-.31,7.58,h,4.802)
  box(sand,0,h-.084,-.31,7.722,.22,5)
  box(white,0,h+.064,-.31,7.83,.128,5.09)
  terrace(b,h+.142,-.31,4.765,'shop')
  for(let side=0;side<4;side++){
    const edge=face(b,side), span=side%2?4.44:7.21
    const z=[2.115,3.813,2.731,3.813][side],n=side%2?3:4
    for(let i=0;i<levels;i++) {
      const y=3.063+1.55*i
      for(let j=0;j<n;j++){
        const x=span*((j+.5)/n-.5)+(side===1?.31:side===3?-.31:0)
        panes(edge,x,y,z,span/n-.135,1.204,old?walnut:slate,pick([deep,glass,glass,sky]),old?3:2)
      }
    }
  }
  for(let j=-1;j<=1;j++){
    const x=j*2.436
    panes(front,x,1.087,2.112,2.28,1.846,walnut,j?honey:deep,3)
    shade(b,x,2.337,2.188,2.29,.746,j===0?trim:pick(fabric),j===0)
    box(c,x+1.193,1.05,2.24,.146,2.014,.29)
  }
  box(c,-3.658,1.05,2.24,.146,2.014,.29)
  box(trim,0,2.434,2.202,7.649,.423,.182)
  for(const i of [-1,0,1]) {
    b.sign(i*2.434,2.434,2.31,1.48,.393,['丝绸','百货','龙井茶'][i+1],ivory,trim)
    box(steel,i*2.434,2.001,2.288,2.359,.049,.391)
  }
  if(old) b.sign(0,h+.508,1.918,2.484,.84,'百货',red,ivory)
  else for(const s of sides) box(trim,s*3.624,h*.5+.765,2.256,.147,h-1.48,.201)
}
