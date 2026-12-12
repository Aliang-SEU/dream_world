import {atelier} from '../landmarks.js'

// Hangzhou MixC. The podium, landscaped roof and the two staggered office
// towers share one compressed map footprint. +Z faces the main entrance.
// References: Commons / 杭州钱江新城 8, 20200712杭州柏悦酒店, Hzmixc 8.
const steel=0x89959b,alloy=0xd1dad7,slate=0x494f54,ink=0x212632,iron=0x343d47
const glass=0x39596c,blue=0x6794ab,mint=0xaabeaf,sage=0x889e96,pearl=0xd1dfd3
const stone=0xe2c6ae,clay=0xb18e78,pale=0xefe7d6,gold=0xf3a02f,light=0xffebc3
const sides=[-1,1],tau=Math.PI*2
const lift=(path,y)=>path.map(([x,z])=>[x,y,z])

// A panel in a vertical plane following a facade edge. Offsets are measured
// outwards from the glass, so mullions and slab edges have independent depths.
function wall(b,[x,z],[u,v]){
  const length=Math.hypot(u-x,v-z),dx=(u-x)/length,dz=(v-z)/length
  const p=(a,y,d)=>[x+dx*a-dz*d,y,z+dz*a+dx*d]
  return (color,y,h,a=0,w=length,d=0)=>{
    b.quad(color,p(a,y,d),p(a+w,y,d),p(a+w,y+h,d),p(a,y+h,d))
  }
}

function tower(b,cx,z,floors,hand){
  const pitch=.196,base=2.32
  const panes=[0x54788e,0x638599,0x547185,0x7593a3]
  function prism(offset,w,depth,n,setback){
    const x=cx+offset*hand,h=base+pitch*n
    const front=z+depth/2+setback,back=z-depth/2+setback
    const edges=[[x-w/2,front],[x+w/2,front],[x+w/2,back],[x-w/2,back]]
    b.solid(steel,lift(edges,base),lift(edges,h),steel)
    for(let k=0;k<4;k++){
      const a=edges[k],e=edges[(k+1)%4],width=k%2?depth:w
      const pane=wall(b,a,e)
      const inner=k%2&&Math.sign(a[0]-cx)!==Math.sign(offset*hand)
      for(let j=inner?floors-4:0;j<n;j++){
        const y=base+pitch*j,service=j===11||j===n-7
        pane(service?iron:panes[(j*3+k)%4],y,.116,0,width,.003)
        pane(service?slate:0xb0b8bb,y+.12,.076,0,width,.006)
        if((j+k)%3===2){
          const at=((j*7+k*3)%13)/16
          pane(j%7?blue:light,y+.032,.059,width*at,width*.105,.009)
        }
      }
      const divisions=Math.round(width/.139)
      for(let i=1;i<divisions;i++)pane(iron,base,h-base,i*width/divisions,.006,.013)
      pane(alloy,h-.042,.043,0,width,.017)
    }
    b.box(slate,x,h+.047,z+setback,w*.75,.094,depth*.76)
    b.box(steel,x,h+.09,z+setback,w*.68,.08,depth*.7)
    for(let j=-1;j<=1;j++)b.box(alloy,x+j*w*.184,h+.138,z+setback,w*.062,.02,depth*.45)
  }
  prism(-.69,.794,1.408,floors-3,-.084)
  prism(.478,1.486,1.62,floors,0)
  for(const s of sides){
    b.box(ink,cx-.27*hand,base+pitch*(floors-3)/2,z+s*.788,.067,pitch*(floors-3),.092)
  }
  if(hand<0){
    const h=base+pitch*floors
    // Set-back hotel wing and the small ochre monogram at the crown.
    prism(-1.495,.776,1.183,floors-12,.186)
    b.box(gold,cx-.933,h-.242,z+.841,.302,.302,.054)
    for(const s of sides)b.rod(light,[cx-.933,h-.154,z+.87],[cx-.933+s*.098,h-.296,z+.87],.023,4)
  }
}

function logo(b,x,y,z,s){
  // Individual strokes, including the small raised “The”, stay legible in
  // the untextured map renderer. The amber diagonal extends across the x.
  function draw(c,d,dx,dy){
    const line=(r,...pts)=>{
      for(let i=2;i<pts.length;i+=2){
        const ax=pts[i-2],ay=pts[i-1],bx=pts[i],by=pts[i+1]
        const u=bx-ax,v=by-ay,l=.5*r/Math.hypot(u,v)
        const p=(a,t,f,m)=>[x+s*(a+dx+(m*v+f*u*.48)*l),y+s*(t+dy+(-m*u+f*v*.48)*l),z+d]
        b.quad(c,p(ax,ay,-1,1),p(bx,by,1,1),p(bx,by,1,-1),p(ax,ay,-1,-1))
      }
    }
    line(1.48,0,0,0,8,3.7,3,7.4,8,7.4,0)
    line(1.43,10.4,0,10.4,5);line(1.56,10.4,7.2,10.4,8)
    line(1.52,13,5.3,18.2,-1.4)
    line(1.44,17.4,5.3,12.4,-.8)
    line(1.52,25.5,6.6,24,8,21,8,19.1,6,19.1,2,21,0,24,0,25.5,1.5)
    line(.65,0,13,3.8,13);line(.66,1.9,13,1.9,9.4)
    line(.65,5.3,13.6,5.3,9.4);line(.64,5.3,11.4,6.3,12.1,7.6,11.8,7.6,9.4)
    line(.62,11.8,9.8,10.9,9.4,9.7,9.7,9.1,10.7,9.7,11.9,11.2,12.1,11.9,11.4,11.9,10.8,9.3,10.8)
  }
  draw(0x715645,0,.46,-.58);draw(ink,.008,0,0)
  b.rod(gold,[x+13*s,y+5.3*s,z+.015],[x+18.75*s,y-1.95*s,z+.015],s*.867,5)
}

// Stacked, sinuous green-glass cladding around the west wing. The windows
// are recessed behind the spandrels, whose return folds into the atrium.
function ribbons(b){
  const x0=-4.534,x1=-1.206,front=1.825
  const panel=wall(b,[x0,front],[x1,front])
  panel(glass,.777,1.623)
  for(let j=1;j<16;j++)panel(iron,.777,1.623,(x1-x0)*j/16,.023,.009)
  const count=32
  for(let row=0;row<4;row++){
    const lo=[],hi=[],step=[],rear=[]
    for(let i=0;i<=count;i++){
      const t=i/count,x=x0+(x1-x0)*t,u=t*tau*2.27+row*.37
      const depth=.257+.091*Math.cos(u)+.049*Math.sin(u*2)
      const z=front+depth*Math.sqrt(Math.min(1,(1-t)*9,t*11))
      const y=.786+row*.406+(row?.035*Math.cos(u+.5):0)
      const height=.403-(row<3?.164*(.5+.5*Math.sin(t*10+row*.71))*Math.min(1,5*(1-t)):0)
      lo.push([x,y,z]);hi.push([x,y+height,z]);step.push([x,y+.024,z+.007]);rear.push([x,y+height,front-.008])
    }
    for(let i=0;i<count;i++){
      const j=i+1
      b.quad(row%2?sage:mint,lo[i],lo[j],hi[j],hi[i])
      b.quad(iron,lo[i],lo[j],step[j],step[i])
      b.quad(steel,hi[i],hi[j],rear[j],rear[i])
      const [x,y,z]=step[i]
      b.quad(mint,[x,y,z],[x+.007,y,z],[x+.007,hi[i][1],z],[x,hi[i][1],z])
      const inner=q=>[lo[q][0],lo[q][1],front-.008]
      b.quad(slate,lo[j],lo[i],inner(i),inner(j))
    }
  }
}

function storefront(b,x,w,tone,index){
  const z=1.887
  b.box(tone,x,.402,z,w-.025,.77,.158)
  const panel=wall(b,[x-w/2,z+.082],[x+w/2,z+.082])
  panel(ink,.056,.033);panel(slate,.727,.027)
  for(const s of sides){
    const l=w*(s<0?.065:.526),width=w*.409
    panel(iron,.102,.479,l,width)
    panel(index%2?0x89654e:0x3e5866,.132,.412,l+.021,width-.042,.007)
    panel(light,.518,.016,l+.03,width-.06,.013)
    panel(clay,.157,.052,l+.063,width-.126,.014)
    panel(index%2?pale:gold,.21,.149,l+width*.358,width*.284,.015)
    panel(stone,.373,.01,l+.025,width-.05,.018)
    panel(alloy,.102,.48,l+width/2,.011,.021)
  }
  // Small illuminated shop lettering and a shaded lintel.
  for(let i=-3;i<=3;i++)panel(light,.624,.047+(i%2)*.011,w/2+.041*i-.012,.024,.012)
  b.box(iron,x,.777,z+.068,w,.039,.19)
}

function atrium(b){
  const x=-.38,{box}=b
  const curtain=wall(b,[-1.206,1.748],[.447,1.748])
  curtain(glass,.036,2.386)
  for(let i=0;i<=8;i++)curtain(iron,.036,2.386,.205*i,.014,.012)
  for(let i=1;i<12;i++)curtain(blue,.2*i,.019,0,1.65,.009)
  box(mint,x,1.628,1.875,1.17,1.876,.216)
  const fascia=wall(b,[-.965,1.983],[.205,1.983])
  for(let i=0;i<=6;i++)fascia(pearl,.69,1.876,i*.193,.012,.004)
  for(let i=0;i<13;i++){
    fascia(0x647c79,.69+.144*i,.018,0,1.17,.008)
    fascia(pearl,.718+.144*i,.009,0,1.17,.006)
  }
  box(alloy,x,2.574,1.88,1.188,.024,.252)
  logo(b,-.861,2.004,1.998,.037)
  box(iron,x,.398,1.822,1.107,.544,.09)
  for(let i=-2;i<=2;i++){
    const u=x+i*.209
    box(i===0?ink:glass,u,.38,1.886,.191,.449,.062)
    box(alloy,u+.098,.373,1.924,.013,.452,.018)
    box(steel,u,.457,1.923,.2,.017,.026)
    if(i!==0)box(light,u,.351,1.924,.181,.009,.021)
  }
  box(slate,x,.653,2.081,1.298,.041,.628)
  box(alloy,x,.652,2.389,1.314,.059,.042)
  for(let i=-3;i<=3;i++)box(light,x+i*.195,.628,2.084,.017,.019,.562)
  for(const s of sides){
    b.rod(steel,[x+s*.554,.898,1.986],[x+s*.554,.685,2.367],.01,4)
    box(steel,x+s*.554,.387,2.293,.035,.487,.036)
  }
  b.stairs(x,0,2.618,1.736,.144,.867,5,0xc1baaf)
}

function eastWing(b){
  const path=[[.447,1.792],[1.712,2.34],[2.531,2.043],[4.54,1.311],[4.54,-2.498],[.447,-2.498]]
  b.solid(stone,lift(path,.018),lift(path,2.398),slate)
  for(let i=0;i<4;i++){
    const a=path[i],e=path[i+1],w=Math.hypot(e[0]-a[0],e[1]-a[1]),wallPanel=wall(b,a,e)
    const n=Math.ceil(w/.45)
    for(let j=0;j<n;j++){
      const q=j*w/n,l=w/n
      wallPanel(j%2?0x7a655b:0x947761,.05,.683,q,l,.014)
      wallPanel(iron,.072,.635,q+.042,l-.084,.023)
      wallPanel(j%3===0?blue:0xb38d6d,.119,.56,q+.056,l-.112,.03)
      wallPanel(light,.558,.026,q+.072,l-.144,.033)
      wallPanel(slate,.126,.529,q+l*.50,.016,.034)
      wallPanel(clay,.756,1.638,q,.008,.008)
    }
    wallPanel(iron,.733,.037,0,w,.025)
    const corner=i===1
    if(corner){
      wallPanel(mint,.77,1.757,0,w,.049)
      for(let j=0;j<=8;j++)wallPanel(pearl,.77,1.757,j*(w-.015)/8,.015,.054)
      wallPanel(alloy,2.501,.035,0,w,.058)
      b.box(sage,2.111,2.455,2.103,.881,.123,.218,.348)
    }
    for(let j=1;j<=5;j++){
      const y=.759+j*.271
      wallPanel(corner?sage:clay,y,.024,0,w,corner?.056:.012)
      wallPanel(corner?pearl:pale,y+.023,.011,0,w,corner?.058:.013)
    }
  }
}

function terrace(b,x,z,w,d,n){
  function ring(y,scale){
    return Array.from({length:28},(_,i)=>{
      const a=tau*i/28,shape=v=>Math.sign(v)*Math.abs(v)**.76
      return [x+w*scale*shape(Math.sin(a)),y,z+d*scale*shape(Math.cos(a))]
    })
  }
  b.solid(glass,ring(2.378,.89),ring(2.799,.89))
  b.solid(iron,ring(2.796,1),ring(2.878,1),0xc4c1b6)
  b.belt(alloy,ring(2.861,1.004),ring(2.881,1.004))
  const lower=ring(2.384,.894),upper=ring(2.799,.894)
  for(let i=0;i<28;i++)b.rod(iron,lower[i],upper[i],.013)
  for(let k=0;k<n;k++){
    const cx=x+((k+.5)/n-.5)*w*1.626
    const p=(t,u)=>[cx+.188*Math.sin(t)+u*.147*Math.cos(t),2.887+(u===0?.122:0)*Math.cos(t),z+d*.62*Math.sin(t)]
    for(let i=0;i<8;i++){
      const t=Math.PI*(i/8-.5),r=t+Math.PI/8
      for(const s of sides){
        const q=[p(t,0),p(t,s),p(r,s),p(r,0)]
        if(s===1)q.reverse()
        b.quad(s===1?blue:alloy,...q)
      }
    }
  }
}
function bush(b,x,y,z,r){
  b.drum(iron,x,y+r*.25,z,r*.93,r*.5,8)
  b.ball(0x487341,x,y+.76*r,z,r,r*.65,r,7,4)
  b.ball(0x709150,x-r*.25,y+r,z,r*.67,r*.53,r*.65,6,3)
}

export function mixc(withPhoto=false){
  const b=atelier('mixc')
  b.box(0xbcb6ac,0,.023,0,9.272,.046,5.24)
  b.box(iron,-2.048,1.207,-.388,4.991,2.344,4.26)
  b.box(stone,-2.854,1.572,-.365,3.376,1.618,4.365)
  b.box(slate,-2.047,2.377,-.388,5,.048,4.274)
  for(const [a,e] of [[[-4.548,-2.552],[-4.548,1.817]],[[4.54,-2.557],[-4.548,-2.557]]]){
    const panel=wall(b,a,e),width=Math.hypot(a[0]-e[0],a[1]-e[1])
    panel(stone,.04,2.342)
    for(let j=0;j<3;j++){
      panel(glass,.182+.68*j,.361,0,width,.006)
      panel(clay,.596+.68*j,.029,0,width,.006)
    }
    for(let i=.16;i<width;i+=.376)panel(iron,.092,2.197,i,.034,.011)
  }
  for(let j=0;j<4;j++)storefront(b,-4.118+.832*j,.832,[0x573c34,0x72372e,0x26477b,0x67402e][j],j)
  ribbons(b);atrium(b);eastWing(b)
  // Only add the two photographic panels after decoding the local JPEG.
  if(withPhoto){
    wall(b,[-.965,2.067],[.205,2.067])(mint,.69,1.876)
    wall(b,[-2.87,1.994],[-1.206,1.994])(iron,.064,.68)
  }
  terrace(b,-2.704,.512,1.765,1.142,3)
  terrace(b,2.22,.563,2.297,1.209,4)
  for(const x of [-3.924,-3.387,-1.867,-1.46,.148,.569,1.033,2.722,3.166]){
    bush(b,x,2.397,x<0?1.744:1.668,.145)
  }
  for(const x of [-1.575,.806])bush(b,x,.046,2.271,.223)
  tower(b,-1.92,-1.666,28,1)
  tower(b,1.944,-1.688,32,-1)
  return b.model()
}
