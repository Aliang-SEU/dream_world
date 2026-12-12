import {Euler, Quaternion} from 'three'

const tau=Math.PI*2
const turn=(x=0,y=0,z=0)=>new Quaternion().setFromEuler(new Euler(x,y,z))
const flat=turn(Math.PI/2)
const blue=0x185478,navy=0x162f44,teal=0x287889,mist=0xd5eff2,snow=0xfffdf6
const silver=0x9bafb7,timber=0xaa6948,brass=0xe8b76d

// A cutaway of the rink and its two service counters. The entire front
// aisle (including the walk-to positions) is kept free of raised objects.
export function rink(b){
  b.box(0xc0c8c7,0,.005,0,13.83,.009,8.11)
  for(let i=-7;i<=7;i++)b.box(silver,i*.93,.011,0,.012,.003,8.1)
  for(let i=-4;i<=4;i++)b.box(silver,0,.011,i*.91,13.8,.003,.012)
  b.box(navy,0,2.72,-3.76,13.7,5.45,.14)
  // Glazed mezzanine, warm shop windows and a suspended ribbon sign.
  for(let i=-7;i<=7;i++){
    const x=.885*i
    b.box(i%3?0x4e8192:0x5a90a5,x,2.23,-3.624,.844,2.95,.096)
    b.box(0x9fc9cf,x+.25,2.43,-3.569,.045,2.01,.01,0,turn(0,0,-.08))
    b.box(i%3?0xffe2ab:0xeeaf72,x,4.42,-3.614,.847,1.17,.114)
    b.box(0x966341,x-.18,4.36,-3.552,.048,1.04,.018)
    b.box(silver,x+.435,2.85,-3.5,.043,4.61,.1)
  }
  for(const y of [3.45,3.79,5.19]){
    b.box(blue,0,y,-3.39,13.6,.143,.526)
    b.box(snow,0,y+.036,-3.116,13.61,.055,.044)
  }
  b.box(navy,0,4.57,-3.1,6.48,1.29,.23,.09)
  b.paint(0,4.57,-2.978,6.37,1.22,(c,w,h)=>{
    const bg=c.createLinearGradient(0,0,w,0)
    bg.addColorStop(0,'#12566b');bg.addColorStop(1,'#102e42')
    c.fillStyle=bg;c.fillRect(0,0,w,h)
    c.fillStyle='#f2faf8';c.textAlign='center';c.font='600 58px sans-serif'
    c.fillText('杭州万象城  ·  冰场',w/2,h*.56)
    c.fillStyle='#97d6de';c.font='500 20px sans-serif'
    c.fillText('H A N G Z H O U       /       I C E    R I N K',w/2,h*.83)
    for(const x of [81,w-81]){
      c.strokeStyle='#ddf8ff';c.lineWidth=3
      for(let i=0;i<6;i++){
        c.save();c.translate(x,h/2);c.rotate(i*tau/6)
        c.beginPath();c.moveTo(0,0);c.lineTo(0,38);c.moveTo(-11,29)
        c.lineTo(0,18);c.lineTo(11,29);c.stroke();c.restore()
      }
    }
  })
  for(const s of [-1,1]){
    b.box(blue,s*6.85,2.64,0,.069,5.21,7.96)
    for(let j=0;j<7;j++)b.box(0x68959e,s*6.8,2.64,-3.38+j*1.12,.05,4.94,1.062)
    for(const x of [3.62,5.41]){
      b.cyl(silver,s*x,5.12,-1.83,.023,1.14)
      b.cyl(teal,s*x,4.54,-1.83,.106,.2,undefined,12,.263)
      b.oval(snow,s*x,4.43,-1.83,.218,.062,.218)
    }
  }
  // Ice markings sit just above the slab. Leave a gate in the near boards.
  b.box(0xdaf5fc,0,.043,-1.746,8.43,.058,3.63)
  for(const x of [-2.57,0,2.57])b.box(x?0x589bb8:0xcb6d69,x,.076,-1.75,.04,.006,3.58)
  for(const x of [-2.03,0,2.03]){
    const shade=x?0xb77e75:0x6593ae
    b.torus(shade,x,.081,-1.75,x?.426:.743,.012,flat,42)
    b.cyl(shade,x,.079,-1.75,.067,.011)
  }
  for(const s of [-1,1]){
    b.box(snow,2.442*s,.395,-.026,3.51,.658,.146)
    b.box(teal,2.442*s,.747,-.026,3.58,.093,.176,.03)
    b.box(brass,2.442*s,.156,.052,3.51,.119,.034)
    b.box(snow,4.149*s,.386,-1.805,.113,.712,3.57)
    b.box(teal,4.149*s,.746,-1.805,.142,.102,3.57)
    for(let j=0;j<4;j++){
      const z=-.17-j*1.07
      b.cyl(silver,4.147*s,1.077,z,.023,.723)
    }
    b.box(silver,4.147*s,1.44,-1.775,.046,.044,3.26)
  }
  b.box(snow,0,.487,-3.438,8.3,.914,.113)
  b.box(teal,0,.971,-3.438,8.3,.092,.149)
  // Rental boots with cuffs, laces, heels and individual steel runners.
  function skate(x,y,z,c){
    b.box(silver,x,y+.032,z,.516,.035,.034,.012)
    for(const s of [-1,1])b.box(navy,x+s*.129,y+.081,z,.043,.083,.04)
    b.box(c,x,y+.181,z,.483,.166,.218,.058)
    b.box(c,x-.118,y+.334,z,.233,.278,.212,.047)
    b.box(blue,x-.118,y+.449,z,.248,.047,.223,.012)
    for(let j=0;j<3;j++)b.box(snow,x+.002+j*.025,y+.345-j*.045,z,.056,.018,.245)
  }
  b.box(navy,-5.45,1.576,-3.187,2.31,3.12,.44)
  for(let j=0;j<4;j++){
    const y=.56+j*.665
    b.box(silver,-5.45,y,-2.888,2.31,.056,.583)
    for(let i=-1;i<=1;i++)skate(-5.44+i*.698,y+.032,-2.834,[mist,0x477496,0xd39478][(i+j+1)%3])
  }
  b.plaque('冰鞋租借',-5.464,3.486,-2.918,2.18,.537,blue,snow,mist)
  b.box(teal,-5.276,.427,-.586,2.013,.816,.71,.051)
  b.box(timber,-5.276,.887,-.586,2.13,.122,.795,.045)
  for(const x of [-5.674,-5.005])skate(x,.949,-.586,snow)
  // Hot drinks, cup stacks, an espresso machine and the menu board.
  b.plaque('热巧克力',5.462,3.485,-2.918,2.18,.537,0x693c32,snow,brass)
  b.box(0x422c2d,5.45,1.75,-3.21,2.278,2.97,.34)
  for(let i=0;i<3;i++){
    b.box(timber,5.454,1.036+i*.637,-2.883,2.295,.083,.51)
    for(let j=0;j<5;j++){
      const x=4.68+j*.383,y=1.079+i*.637
      b.cyl((i+j)%2?brass:0xf5d1a1,x,y+.214,-2.844,.141,.42)
      b.cyl(timber,x,y+.436,-2.844,.147,.043)
    }
  }
  b.box(timber,5.398,.56,-.737,2.31,1.09,1.09)
  for(let i=0;i<14;i++)b.box(0xcf9467,4.34+i*.162,.56,-.179,.124,1.032,.03)
  b.box(0xffeccf,5.394,1.172,-.737,2.405,.141,1.164,.046)
  b.box(navy,5.945,1.57,-.967,.901,.634,.603,.074)
  b.box(silver,5.945,1.709,-.665,.86,.256,.11,.021)
  for(const x of [4.618,5.067]){
    b.cyl(snow,x,1.389,-.578,.169,.29,undefined,16,.12)
    b.cyl(0x6a3520,x,1.536,-.578,.145,.014)
    b.torus(snow,x+.168,1.407,-.578,.078,.027)
    b.oval(mist,x-.027,1.551,-.567,.071,.021,.049)
  }
  return [{label:'试穿冰鞋',x:-5.28,y:1.43,z:-.56},{label:'滑冰',x:0,y:.32,z:-1.73},{label:'喝热巧克力',x:4.92,y:1.56,z:-.57}]
}

// The active rink uses a fixed, elevated view. Cache the architecture and
// etched ice; the skater, its two blade traces and the light ring move.
function arena(g,w,h){
  const fill=(c,x,y,a,b)=>{g.fillStyle=c;g.fillRect(x,y,a,b)}
  const grad=(y,d,colors)=>{
    const p=g.createLinearGradient(0,y,0,y+d)
    colors.forEach((c,i)=>p.addColorStop(i/(colors.length-1),c))
    return p
  }
  const horizon=h*.194
  fill(grad(0,horizon,['#0b2c40','#31566a','#547c89']),0,0,w,horizon)
  const bays=Math.max(8,Math.round(w/81))
  for(let i=0;i<bays;i++){
    const x=w*i/bays,d=w/bays
    fill(grad(0,h*.11,['#15364a',i%3?'#76949d':'#577c89']),x+2,0,d-5,h*.119)
    fill('#b5e6ee78',x+d*.68,0,d*.093,h*.12)
    fill('#d9fafe',x+5,h*.105,d-12,2)
    fill('#25495d',x,h*.119,d,h*.017)
    fill('#9db6bc',x,h*.117,d,1)
    for(let j=0;j<3;j++)fill(j===1?'#26434e':'#172d41',x+j*d/3+3,h*.143,d/3-5,h*.051)
  }
  fill('#225476',0,horizon,w,h*.05)
  fill('#b1d1dc',0,horizon+2,w,h*.046)
  fill('#e0a35c',0,h*.24,w,h*.009)
  for(let x=0;x<w;x+=57)fill('#728fa6',x,horizon+2,1,h*.045)
  const bw=Math.min(w*.62,h*.78)
  fill('#102e41',w*.5-bw/2,h*.04,bw,h*.138)
  fill('#dfb374',w*.5-bw/2,h*.174,bw,2)
  g.fillStyle='#f6f6e9';g.textAlign='center'
  g.font='600 '+Math.min(h*.043,w*.036)+'px sans-serif'
  g.fillText('杭州万象城   ·   冰场',w*.5,h*.123)
  fill(grad(h*.248,h*.752,['#80b5cc','#c3e4ef','#e9f6fa','#b2dce9']),0,h*.248,w,h)
  // Reflections of the light strips in the polished surface.
  for(let i=0;i<bays;i++){
    const x=w*(i+.5)/bays
    g.fillStyle=grad(h*.25,h*.68,['#f6ffff75','#e3f6ff08'])
    g.beginPath();g.moveTo(x-12,h*.25);g.lineTo(x+12,h*.25)
    g.lineTo(x+(x-w/2)*.37+37,h*.94);g.lineTo(x+(x-w/2)*.37-37,h*.94);g.fill()
  }
  g.lineWidth=Math.max(1.5,w*.0026)
  for(const d of [-1,0,1]){
    g.strokeStyle=d?'#447f9b45':'#bd66683f'
    g.beginPath();g.moveTo(w*(.5+d*.24),h*.249);g.lineTo(w*(.5+d*.337),h);g.stroke()
    const r=Math.min(w,h)*(d?.087:.169)
    g.beginPath();g.ellipse(w*(.5+d*.286),h*.61,r,r*.58,0,0,tau);g.stroke()
  }
  let seed=293
  const random=()=>((seed=seed*48271%2147483647)/2147483647)
  g.save();g.beginPath();g.rect(0,h*.25,w,h*.75);g.clip()
  for(let j=0;j<650;j++){
    const a=random()*tau,r=h*(.12+.69*random())
    g.lineWidth=random()*.88+.21;g.strokeStyle=j%5?'#ffffff3b':'#3975991c'
    g.beginPath();g.ellipse(w*random(),h*(.24+.82*random()),r,r*.58,random()*.6-.3,a,a+.25+random()*1.46);g.stroke()
  }
  g.restore()
}

// Project a jointed figure onto the ice. Skate blades stay level during
// the glide; alternating kicks extend outwards and lift on the recovery.
function skater(g,x,y,scale,angle,phase,speed,lean){
  const c=Math.cos(angle),s=Math.sin(angle),beat=Math.sin(phase)*speed
  const point=(u,h,v)=>[x+scale*(u*c+v*s),y+scale*((v*c-u*s)*.53-h*.85)]
  const line=(a,b,r,color)=>{
    g.lineWidth=r*scale;g.strokeStyle=color
    g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()
  }
  const oval=(a,rx,ry,col)=>{
    g.fillStyle=col;g.beginPath();g.ellipse(...a,rx*scale,ry*scale,0,0,tau);g.fill()
  }
  g.lineCap='round'
  const support=[-1,1].sort((a,b)=>(b-a)*s)
  const hips=1.24-.1*speed-.03*beat*beat
  const center=point(lean*.28,hips,0),chest=point(lean*.7,hips+.709,.23*speed)
  const tracks=[]
  oval([x,y],.63,.139,'#17496028')
  for(const side of support){
    const push=Math.max(0,side*beat),lift=Math.max(0,side*Math.cos(phase))*speed*.128
    const out=side*(.157+push*.397)+lean*.11
    const foot=point(out,.153+lift,.061-push*.454),blade=point(out,lift,.058-push*.454)
    const shin=point(side*(.156+.197*push)+lean*.19,.669+lift,.292*speed-.3*push)
    const toe=point(out+side*.074,lift,.316-push*.454),heel=point(out,lift,-.1-push*.454)
    tracks.push([blade,lift])
    line(heel,toe,.042,'#2d5867')
    line(foot,blade,.057,'#5b7580')
    line(point(side*.102+lean*.28,hips,0),shin,.231,'#152e44')
    line(shin,foot,.168,'#21364e')
    line(foot,point(out+side*.053,.131+lift,.226-push*.454),.149,'#fffaf0')
  }
  function arm(side){
    const shoulder=point(side*.24+lean*.7,hips+.676,.212*speed)
    const elbow=point(side*(.624+.041*beat)+lean*.71,hips+.49+speed*.141,.173*side*beat)
    const hand=point(side*.968+lean*.71,hips+.381+speed*.252+side*lean*.29,.211+side*.308*beat)
    line(shoulder,elbow,.205,'#8e363d');line(elbow,hand,.16,'#b54446')
    oval(hand,.084,.091,'#142f40')
  }
  arm(support[0])
  line(center,chest,.474,'#9b2335')
  line([center[0]-scale*.044,center[1]-scale*.02],[chest[0]-scale*.043,chest[1]],.366,'#d34d44')
  arm(support[1])
  const head=point(lean*.68,hips+1.094,.287*speed)
  oval(point(lean*.68,hips+.88,.25*speed),.227,.102,'#f5d4a7')
  oval(head,.2,.238,'#202736')
  if(c>-.15){
    oval(point(lean*.68,hips+1.051,.287*speed+.095),.16,.16,'#eeb591')
    for(const side of [-1,1])if(side*s<.75)oval(point(lean*.68+side*.063,hips+1.104,.287*speed+.171),.014,.021,'#272533')
  }
  oval(point(lean*.68,hips+1.206,.287*speed-.02),.205,.145,'#272533')
  oval(point(lean*.68,hips+1.269,.287*speed-.18),.131,.123,'#312a35')
  return tracks
}

const courses=[
  [[.19,.68],[.36,.211],[.788,.305],[.822,.784],[.485,.517]],
  [[.76,.731],[.59,.26],[.21,.401],[.364,.801],[.811,.26]],
  [[.25,.25],[.19,.736],[.692,.544],[.827,.218],[.419,.623]]
]

export function playRink(round,done,cancel){
  const n=Math.max(0,Math.floor(round)||0),course=courses[n%courses.length]
  const el=document.createElement('dialog')
  el.className='mixc-rink'
  el.setAttribute('aria-label','杭州万象城冰上追光')
  el.innerHTML=`<header>
    <div><span>杭州万象城　·　第 ${n+1} 场</span><h2>冰上追光</h2></div>
    <div class="ice-progress" aria-label="滑过的光圈"><strong>0</strong> / ${course.length}</div>
    <button type="button" data-skate="leave">退出</button></header>
    <section><canvas aria-label="拖动或轻点冰面滑行"></canvas>
      <button type="button" data-skate="target" autofocus></button>
    </section>
    <footer><p role="status"></p><span>拖动冰面自由滑行<span class="ice-pc">　·　方向键移动，空格滑向光圈</span></span></footer>`
  const target=el.querySelector('[data-skate=target]'),canvas=el.querySelector('canvas')
  const g=canvas.getContext('2d'),background=document.createElement('canvas')
  const status=el.querySelector('p'),count=el.querySelector('strong')
  const keys=new Set(),trail=[]
  const clip=(v,a,b)=>Math.max(a,Math.min(b,v))
  const pos=[.509,.799],velocity=[0,0]
  let w,h,goal,angle=-.77,phase=0,step=0,frame,prev,closed=false,win=0,celebrate=0
  const screen=([x,y])=>[w*(.5+(x-.5)*(.833+.17*y)),h*(.265+y*.709)]
  function aim(){
    count.textContent=step
    el.dataset.progress=step
    if(step===course.length){
      target.hidden=true;status.textContent='漂亮！五个光圈全部点亮。';return
    }
    const [x,y]=screen(course[step])
    target.style.left=x+'px';target.style.top=y+'px'
    target.setAttribute('aria-label','滑向第 '+(step+1)+' 个光圈')
    target.textContent=step+1
    status.textContent='轻点金色光圈，滑过第 '+(step+1)+' 个标记'
  }
  function resize(){
    const r=canvas.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1)
    w=r.width;h=r.height
    if(!w||!h)return
    background.width=canvas.width=Math.ceil(w*dpr)
    background.height=canvas.height=Math.ceil(h*dpr)
    const bg=background.getContext('2d')
    for(const ctx of [g,bg])ctx.setTransform(dpr,0,0,dpr,0,0)
    arena(bg,w,h);trail.length=0;aim()
  }
  const observer=new ResizeObserver(resize)
  function finish(ok){
    if(closed)return
    closed=true;cancelAnimationFrame(frame);observer.disconnect()
    window.removeEventListener('blur',release)
    el.close();el.remove()
    canvas.width=background.width=0
    if(ok)done()
    else cancel()
  }
  function release(){keys.clear()}
  function steer(p){
    if(win)return
    goal=p
    target.disabled=p===course[step]
    if(target.disabled)status.textContent='向第 '+(step+1)+' 个光圈滑行中'
    else status.textContent='滑入金色光圈，点亮冰面'
  }
  function point(e){
    const b=canvas.getBoundingClientRect()
    const y=clip(((e.clientY-b.top)/h-.265)/.709,.081,.929)
    const x=clip(.5+((e.clientX-b.left)/w-.5)/(.833+.17*y),.065,.935)
    steer([x,y])
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);point(e)}
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))point(e)}
  target.onclick=()=>steer(course[step])
  el.querySelector('[data-skate=leave]').onclick=()=>finish(false)
  el.oncancel=e=>{e.preventDefault();finish(false)}
  el.onclose=()=>finish(false)
  el.onkeydown=e=>{
    e.stopPropagation()
    const k=e.key.toLowerCase()
    if(k==='escape'){e.preventDefault();finish(false);return}
    if(e.target.dataset.skate==='leave'&&(k===' '||k==='enter'))return
    if(k===' '||k==='enter'){
      e.preventDefault()
      if(!e.repeat)steer(course[step])
    }
    if(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright'].includes(k)){
      e.preventDefault();keys.add(k);steer(null)
    }
  }
  el.onkeyup=e=>{e.stopPropagation();keys.delete(e.key.toLowerCase())}
  const pressed=(a,b)=>Number(keys.has(a)||keys.has(b))

  function tick(now){
    if(closed)return
    const dt=prev===undefined?0:clip((now-prev)/1000,0,.09)
    prev=now
    if(win&&now-win>850)return finish(true)
    let dx=pressed('d','arrowright')-pressed('a','arrowleft')
    let dy=pressed('s','arrowdown')-pressed('w','arrowup')
    if(goal){dx=goal[0]-pos[0];dy=goal[1]-pos[1]}
    if(win)dx=dy=0
    const d=Math.hypot(dx,dy),speed=goal?Math.min(.93,d*5):.668
    const decay=1-Math.exp(-dt*(d?10:4))
    for(let i=0;i<2;i++){
      const wanted=d?(i?dy:dx)*speed/d:0
      velocity[i]+=(wanted-velocity[i])*decay
      pos[i]=clip(pos[i]+velocity[i]*dt,i?.081:.065,i?.929:.935)
    }
    if(goal&&d<.014)goal=null
    const pace=Math.min(1,Math.hypot(...velocity)*1.64)
    const bearing=Math.atan2(velocity[0]*w,velocity[1]*h*1.24)
    const diff=Math.atan2(Math.sin(bearing-angle),Math.cos(bearing-angle))
    if(pace>.054)angle+=diff*(1-Math.exp(-dt*11))
    phase+=dt*pace*7.35
    if(!win&&Math.hypot(course[step][0]-pos[0],course[step][1]-pos[1])<.057){
      step++;celebrate=now;goal=null;target.disabled=false
      if(step===course.length)win=now
      aim()
    }
    g.drawImage(background,0,0,w,h)
    const [x,y]=screen(pos),size=Math.min(h*.107,w*.092,67)
    // Draw both edges in the ice, breaking each track as its blade lifts.
    for(let j=1;j<trail.length;j++){
      const [a,time]=trail[j-1],[b]=trail[j],alpha=clip(1-(now-time)/4400,0,1)
      for(let i=0;i<2;i++){
        if(a[i][1]>.105||b[i][1]>.105)continue
        g.beginPath();g.moveTo(...a[i][0]);g.lineTo(...b[i][0])
        g.strokeStyle='rgba(46,128,161,'+(.56*alpha)+')';g.lineWidth=3.1;g.stroke()
        g.strokeStyle='rgba(255,255,255,'+(.96*alpha)+')';g.lineWidth=1.7;g.stroke()
      }
    }
    if(celebrate&&now-celebrate<780){
      const t=(now-celebrate)/780,[ax,ay]=screen(course[step-1])
      for(let i=0;i<22;i++){
        const a=i*tau/22,r=(.5+t)*(i%2?37:57)
        g.fillStyle=i%2?'#fffdfa':'#e09725'
        g.beginPath();g.arc(ax+Math.cos(a)*r,ay+Math.sin(a)*r*.65-t*14,3.7*(1-t),0,tau);g.fill()
      }
    }
    const feet=skater(g,x,y,size,angle,phase,pace,clip(-diff*.31,-.36,.36)*pace)
    if(pace>.04)trail.push([feet,now])
    while(trail.length>280||trail.length&&trail[0][1]<now-4400)trail.shift()
    frame=requestAnimationFrame(tick)
  }
  document.body.append(el)
  el.showModal();resize();observer.observe(canvas)
  window.addEventListener('blur',release)
  frame=requestAnimationFrame(tick)
}
