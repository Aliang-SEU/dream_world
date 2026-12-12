import {atelier} from '../landmarks.js'

// Local street-view background. The scene applies vertical compression once
// to the entire street; all heights below are in the unscaled local frame.
const ink=0x35414c,steel=0x626e7a,grey=0x848d94,fog=0xa8b1b5
const ochre=0xb07b42,light=0xcf9a57,rust=0x8c5b39
const sides=[-1,1]

// Draw only the inward-facing detail on the distant buildings. Their solid
// volumes retain complete silhouettes when the camera turns around.
function face(b,x,z,axis){
  const point=(u,y,t)=>axis===0?[x+u,y,z+t]:axis===1?[x+t,y,z-u]:
    axis===2?[x-u,y,z-t]:[x-t,y,z+u]
  return (c,u,y,w,h,t=.014)=>{
    const l=u-w/2,r=u+w/2,d=y-h/2,a=y+h/2
    b.quad(c,point(l,d,t),point(r,d,t),point(r,a,t),point(l,a,t))
  }
}

function office(b){
  const {box}=b,x=-13.878,z=-10.433,w=14.267,d=4.866
  box(0x515c68,x,4.701,z,w,9.402,d)
  const front=face(b,x,-8,0),end=face(b,x+w/2,z,1)
  for(const [draw,span,n] of [[front,w,22],[end,d,7]]){
    for(let j=0;j<12;j++){
      const y=.72+.732*j
      draw(ink,0,y,span,.729)
      for(let i=0;i<n;i++){
        const pitch=span/n,u=pitch*(i+.5)-span/2
        const k=(i*17+j*7+i*j)%19
        const glass=j===11?0x424b55:k<3?0x556573:k<11?0x718292:0x8292a2
        draw(glass,u,y,pitch-.067,.545,.027)
        if(j<11&&k===2)draw(0xadb7bb,u,y+.176,pitch-.073,.172,.034)
        if(i%4===2)draw(ink,u,y,.028,.536,.042)
      }
      draw(0x82909c,0,y-.316,span,.082,.043)
      draw(0xabb2b5,0,y-.281,span,.026,.046)
      draw(0x384552,0,y+.287,span,.047,.038)
    }
    for(let i=0;i<=n;i+=4)draw(steel,span*(i/n-.5),4.849,.109,8.922,.052)
    draw(grey,0,9.33,span,.103,.062)
  }
  box(steel,x,9.358,z,w+.176,.097,d+.172)
  box(0x9da6ad,x,9.451,z,w+.122,.089,d+.127)
  box(0x89949a,x-1.615,9.652,z-1.074,4.6,.315,1.786)
  box(fog,x-1.615,9.833,z-1.074,4.708,.064,1.825)
  for(const s of sides){
    box(steel,x+s*(w*.5-.061),4.821,-7.983,.127,9.044,.133)
    box(grey,x+s*(w*.5-.069),4.839,-7.904,.061,9.027,.049)
    box(grey,x,9.696,z+s*(d*.5-.079),w,.034,.037)
    for(let j=0;j<=32;j++)box(steel,x+w*(j/32-.5),9.596,z+s*(d*.5-.079),.029,.207,.033)
  }
}

function crane(b,x,z,h,yaw){
  const {box,rod}=b,cs=Math.cos(yaw),sn=Math.sin(yaw)
  const p=(u,y,v)=>[x+u*cs+v*sn,y,z-u*sn+v*cs]
  const beam=(color,a,c,r=.014)=>rod(color,p(...a),p(...c),r,4)
  const block=(color,u,y,v,w,high,d)=>box(color,...p(u,y,v),w,high,d,yaw)
  const r=.151,step=(h-.47)/17
  block(steel,0,.152,0,.626,.304,.627)
  for(const s of sides){
    for(const t of sides)block(ochre,r*s,h*.5,r*t,.048,h,.048)
    for(let j=0;j<17;j++){
      const y=.244+j*step,q=j%2?r:-r
      beam(light,[q,y,s*r],[-q,y+step,s*r],.023)
      beam(ochre,[s*r,y,-q],[s*r,y+step,q],.023)
      block(rust,0,y,s*r,.325,.027,.027)
      if(j%4===1)block(steel,0,y+.017,0,.496,.042,.513)
    }
  }
  // Slew ring, glazed cab, raised A-frame, and the folded truss cross-section.
  block(ochre,0,h-.254,0,.621,.141,.626)
  block(steel,0,h-.116,0,.469,.115,.486)
  block(ochre,.309,h+.034,.26,.288,.461,.379)
  block(0x435762,.309,h+.076,.275,.301,.248,.387)
  block(0xd3a05a,.309,h+.269,.261,.336,.063,.447)
  for(const s of sides){
    beam(ochre,[s*.205,h-.166,-.19],[0,h+1.029,0],.039)
    beam(ochre,[s*.167,h+.031,.491],[0,h+1.029,0],.037)
    block(rust,s*.117,h+.046,2.709,.034,.043,9.796)
    beam(steel,[0,h+1.048,0],[s*.108,h+.198,6.095],.012)
    beam(steel,[0,h+1.033,0],[s*.116,h+.186,-1.892],.013)
  }
  block(light,0,h+.251,2.708,.027,.034,9.788)
  for(let i=0;i<32;i++){
    const v=-2.179+i*.305
    for(const s of sides){
      beam(light,[s*.115,h+.046,v],[0,h+.25,v+.152],.014)
      beam(ochre,[0,h+.25,v+.152],[s*.115,h+.046,v+.305],.014)
    }
  }
  for(let j=0;j<4;j++)block(0x807765,0,h-.044,-2.054+.144*j,.331,.472,.128)
  block(light,0,h+.026,4.964,.359,.151,.24)
  for(const s of sides)beam(ink,[s*.078,h,4.966],[s*.023,h-1.536,4.966],.009)
  block(ochre,0,h-1.609,4.966,.155,.183,.125)
}

// The only two legible rooftop characters in the reference are 杭州.
// Extruded red strokes are supported individually on an open steel frame.
function rooftop(b){
  const chars=[
    [[1,3.4,4.5,3.4],[2.8,1,2.8,9.2],[2.8,3.4,.6,7.4],[2.8,4.6,4.4,6.3],
     [6.1,.8,7.2,2.3],[4.5,2.8,9.5,2.8],[5.7,4.4,5.7,6.8,5.1,8.3,4,9.1],
     [5.7,4.4,8,4.4,8,8.8,9.6,8.8,9.6,7.4]],
    [[1.2,3.1,.5,5.4],[2.7,1,2.7,5.6,2.2,7.7,1.2,9.2],[3.6,3.2,4.3,5.5],
     [5.6,1.3,5.6,8.9],[6.5,3.1,7.5,5.4],[8.9,.9,8.9,9.4]]
  ]
  for(const [j,glyph] of chars.entries()){
    const z=8.074-j*.604
    const p=(line,i)=>[-5.374,4.043+(5-line[i+1])*.048,z-(line[i]-5)*.061]
    for(const line of glyph)for(let i=2;i<line.length;i+=2){
      const a=p(line,i-2),c=p(line,i)
      b.rod(0x9a3731,a,c,.034,6)
    }
    for(const s of sides){
      b.box(ink,-5.44,3.867,z+s*.151,.019,.621,.016)
      b.rod(steel,[-5.452,4.073,z+s*.151],[-5.75,3.562,z+s*.151],.013)
    }
  }
  b.box(steel,-5.437,3.616,7.77,.054,.047,1.428)
}

function district(b){
  let seed=5781
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const facades=[0xc4bfb4,0x9fa8ac,0xb9b4ae,0xd3cbbf,0x929da5,0x869299]
  function tower(x,z,w,d,h,side,front,style){
    const color=facades[Math.floor(rand()*facades.length)],dark=style===1?0x4b5b69:0x657481
    b.box(color,x,h*.5,z,w,h,d)
    b.box(grey,x,h-.036,z,w+.134,.157,d+.137)
    b.box(0xaaaeb0,x-.17,h+.324,z+.163,w*.51,.513,d*.53)
    const levels=Math.max(3,Math.floor(h/(style===2?1.2:.894)))
    for(const [draw,span] of [[face(b,x,z+front*d*.5,front>0?0:2),w],[face(b,x+side*w*.5,z,side>0?1:3),d]]){
      for(let j=0;j<levels;j++){
        const pitch=h/levels,y=pitch*(j+.524)
        draw(dark,0,y,span-.287,pitch*(style===2?.46:.729))
        if(style!==2)draw(0x8396a2,0,y+pitch*.193,span-.31,pitch*.262,.031)
        if(style===0&&j%2===0)draw(fog,0,y-pitch*.41,span-.151,.099,.037)
      }
      const n=Math.max(3,Math.round(span/(style===1?.71:1.06)))
      for(let i=1;i<n;i++)draw(style===1?ink:color,span*(i/n-.5),h*.5,style===2?.286:.087,h-.21,.046)
    }
    if(style===0){
      b.box(steel,x+w*.377,h*.524,z+front*d*.502,.308,h*.94,.127)
      b.box(0x989697,x-side*w*.414,h*.511,z+front*d*.521,.607,h*1.022,.37)
    }
    if(style===2){
      b.box(fog,x,h+.792,z,.042,1.179,.041)
      b.box(steel,x,h+1.151,z,.446,.033,.046)
      b.box(grey,x,h+1.294,z,.338,.034,.049)
    }
  }
  for(const s of sides){
    // The street remains open beyond both vanishing points.
    for(let i=0;i<5;i++){
      const z=-17.764-i*6.16,w=4.607+rand()*2.081
      tower(s*(3.119+.5*w+rand()),z,w,5.627,3.132+i*.42+rand()*1.431,-s,1,i%3)
    }
    for(let i=0;i<4;i++){
      const z=18.645+i*6.667,w=4.856+rand()*1.6
      tower(s*(3.31+w*.5),z,w,5.932,5.6+rand()*6.7,-s,-1,(i+1)%3)
    }
    for(let i=0;i<8;i++){
      const z=-35.575+i*9.656
      if(i===3||i===4||s<0&&i===2)continue
      const h=z<0?4.05+.093*(-z)+rand():10.581+rand()*7.17
      tower(s*(16.551+rand()*2.588),z,6.736,7.721,h,-s,z<13?1:-1,i%3)
    }
  }
  // The slim gridded tower and light residential blocks above the
  // rust-coloured wall are visible from the side of the A entrance.
  tower(16.56,7.07,3.61,3.26,10.14,-1,-1,1)
  for(let j=0;j<19;j++)b.box(0xd4d4ca,14.72,5.06,5.49+j*.177,.068,10.118,.044)
  for(let j=0;j<3;j++){
    const x=18.8+j*2.45,z=12.17+j*5.12,y=9.21+j*1.6
    tower(x,z,4.19,3.62,y,-1,-1,2)
    for(let n=0;n<13;n++){
      b.box(0xc5b59f,x-2.22,y*(n+.5)/13,z+1.196,.28,.13,1.08)
    }
  }
  tower(7.514,-9.021,6.23,6.6,4.545,-1,1,2)
  tower(-1.903,-46.311,5.264,3.815,4.981,1,1,1)
  tower(2.309,-46.734,2.694,2.671,3.169,-1,1,2)
  tower(3.454,46.709,6.222,4.687,7.46,-1,-1,0)
}

export function backdrop(){
  const b=atelier('wujiang-skyline')
  office(b)
  crane(b,-17.08,-5.711,10.672,.136)
  crane(b,-7.873,-5.483,10.259,Math.PI+.412)
  rooftop(b)
  district(b)
  return b.model()
}
