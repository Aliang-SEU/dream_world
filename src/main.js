import {cruise} from './cities/waters.js'
import {rooms,outing,play,mementos} from './cities/visits.js'
import {streetRoute,advanceTrip,travelMode} from './traffic.js'
import {album,picture,photosByKind,outdoorPhoto} from './photos.js'
import {icon as I,esc as E} from './icons.js'
import {createLocalStore} from './local.js'
import {ageOK,familyOptions,createLife,validLife,migrateLife,choices,act,reason,sleep,clock,funds,rides,record} from './life.js'
import {clamp,dist,mix,lengthOf} from './world.js'
import {applyDesign,planFor,homeNames,designFor} from './home/design.js'
import {catalog} from './home/plans.js'
import {furnitureAction} from './home/activities.js'
import {entryPosition,stepInside,walkTo} from './home/walk.js'
import {parsePack} from './contributions.js'

const $=s=>document.querySelector(s),canvas=$('#scene'),hud=$('#hud'),float=$('#float'),pins=$('#pins'),panel=$('#panel'),shade=$('#shade'),stick=$('#stick'),file=$('#file')
const btn=(id,svg,label='',cls='soft',attr='')=>'<button class="'+cls+'" data-do="'+id+'" '+attr+'>'+(svg?I(svg):'')+label+'</button>'
const round=(id,svg,title)=>btn(id,svg,'','round','title="'+title+'" aria-label="'+title+'"')
const pill=(id,svg,title)=>btn(id,svg,title,'pill','aria-label="'+title+'"')
const entry=(id,svg,label,note='',tail='next',attr='')=>'<button class="entry" data-do="'+id+'" '+attr+'>'+I(svg)+'<span class="grow"><b>'+E(label)+'</b>'+(note?'<small>'+E(note)+'</small>':'')+'</span>'+(tail?I(tail):'')+'</button>'
const price=n=>(n>=0?'+':'−')+'¥'+Math.abs(n)
const modes={walk:['步行',6.8],bike:['单车',12.5],ebike:['电瓶车',17.5],bus:['公交',20],boat:['游船',8]}
const roomNames={...homeNames,...rooms}
let approaching=null,venue=null
const spotLayer=document.createElement('div')
spotLayer.id='spots'
document.body.append(spotLayer)
const stay='日常开销会在次日清晨结算。'
let editing=false,residence=null
let view,district,years,ids,builtin,custom=[],store,world,s,front=true,family=familyOptions[0],year=2026
let overview=false,zoom=1,room='',inside=[0,2.3],angle=0,joy=[0,0],keys={},trip=null,timer,notice='',snap=true,pointer=null,menu='',currentActions=[],confirmAction=null,loadingRoom=false
let peek=null,found='',currentTitle='',fileHandler=null,dirty=false,lastSave=0
const points=()=>Object.values(world.places)
const adventures=()=>[...builtin,...custom].filter(x=>x.years.includes(s.year))
const nearby=()=>points().filter(p=>dist(p.point,s.pos)<3.5).sort((a,b)=>dist(a.point,s.pos)-dist(b.point,s.pos))[0]
const available=p=>adventures().filter(a=>a.place===p.id&&!s.finished.includes(a.id))
const placesById=id=>world.places[id]
const isSmall=()=>innerWidth<720
const peekStory=p=>available(p).length>0
function toast(text,ms=2700){
  const t=$('#toast');t.textContent=text;t.hidden=false
  clearTimeout(timer);timer=setTimeout(()=>t.hidden=true,ms)
}
function modal(title,content,id='info'){
  if(id!=='detail')peek=null
  hud.classList.toggle('previewing',id==='detail')
  shade.dataset.menu=id
  keys={};joy=[0,0];resetStick()
  approaching=null;menu=id;shade.hidden=false
  panel.innerHTML='<div class="head"><h2>'+E(title)+'</h2>'+round('close','close','关闭')+'</div>'+content
  panel.setAttribute('aria-label',title);panel.scrollTop=0
}
function close(){
  if(location.hash==='#mixc')location.hash=''
  menu='';shade.hidden=true;peek=null;currentActions=[];hud.classList.remove('previewing')
}
function remember(){
  if(front||!s)return
  dirty=false;lastSave=performance.now()
  const before=store.persistent
  if(!store.save('auto',s))toast('自动存档失败，请导出备份')
  else if(before&&!store.persistent)toast('浏览器无法保存，请在退出前导出进度',5000)
}
function setup(y=year){
  year=y;world=district(y)
  s=createLife({name:'小满',age:26,family:familyOptions[0],year},world)
  snap=true
}
function setPins(){
  pins.hidden=false; pins.innerHTML=points().sort((a,b)=>a.priority-b.priority).map(p=>btn('place:'+p.id,p.featured?'bag':p.id==='home'?'home':p.room?'enter':'pin',E(p.name),p.featured?'marker featured':'marker','data-id="'+p.id+'"')).join('')
  for(const el of pins.children)el._w=el.offsetWidth
}
const emblem='<svg viewBox="0 0 64 42" width="53" height="35" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M5 29A27 27 0 0 1 59 29M0 30H64M6 35H37M42 35H57M15 40H47M4 30L20 18 30 27 43 13 61 30M24 30L32 23"/><circle cx="27" cy="13" r="4" fill="currentColor" stroke="none"/></svg>'
let pageIndex=0,albumIndex=0,photoScale=1,panX=0,panY=0,drag=null
const photoLayer=$('#photoLayer')
function welcome(){
  front=true;overview=false;room='';trip=null;zoom=1;peek=null;angle=0
  document.body.className='';hud.className='front';float.innerHTML='';pins.hidden=true
  const old=store.read('auto')
  hud.innerHTML='<div class="coverphoto"></div><div class="wordmark">'+emblem+'<span>DREAM WORLD</span></div>'+
    '<div class="top">'+pill('piano','piano','大剧院钢琴')+pill('guide','map','上城图鉴')+pill('saves','save','本地存档')+round('help','help','游玩指南')+'</div>'+
    '<section class="opening"><div class="chapter">第一城<span></span>杭州 · 上城</div><h1>人间漫游<i>杭<br>州</i></h1>'+
    '<div class="openmenu">'+(old?btn('load:auto',null,'继续生活'+I('next'),'mainChoice'):'')+btn('create',null,(old?'开启新人生':'开始新生活')+I('next'),old?'secondChoice':'mainChoice')+
    btn('street',null,'婺江路街景'+I('walk'),'secondChoice')+btn('album',null,'实景漫游'+I('photo'),'secondChoice')+'</div></section>'+
    '<div class="byline">'+btn('credits',null,'影像来源','plain')+'<span>·</span><span>进度仅存本机</span></div>'+
    '<div class="slides">'+round('prev','back','上一张实景')+'<button data-do="full" id="frameTitle"></button>'+round('next','next','下一张实景')+'</div>'
  changeBackdrop(0)
}
function changeBackdrop(step){
  const covers=['chenghuang','lake','in77','city']
  pageIndex=(pageIndex+step+covers.length)%covers.length
  const a=photosByKind[covers[pageIndex]]
  $('.coverphoto').style.backgroundImage='url("'+a.file+'")'
  $('.coverphoto').style.backgroundPosition=a.kind==='chenghuang'?'69% 42%':'center'
  $('#frameTitle').innerHTML='<em>0'+(pageIndex+1)+'</em><span>'+E(a.title)+'</span>'
  $('#frameTitle').dataset.do='photo:'+a.kind
}
function profile(){
  modal('你想怎样生活？','<p class="note">杭州上城　·　当代　/　从采荷的家出发</p>'+
    '<div class="fields"><label>名字<input id="name" maxlength="12" value="小满" autocomplete="off"></label><label>年龄<input id="age" type="number" inputmode="numeric" min="6" max="90" value="26"></label></div>'+
    '<span class="caption">和谁一起生活</span><div class="family"></div>'+
    btn('new',null,'走进上城　'+I('next'),'primary')+
    '<div class="localnote">'+I('save')+(store.persistent?'进度仅保存在本机':'存储受限，请及时导出存档')+'</div>','create')
  $('#age').oninput=families;families()
}
function credits(){
  modal('影像来源','<p class="note">照片来自 Wikimedia Commons。画面按屏幕比例取景，部分建筑采用实拍局部投影。署名相同方式共享的纹理沿用原图许可。点击来源或许可才会打开外部网页。</p>'+
    album.map(a=>'<div class="credit"><b>'+E(a.title)+'</b><small>'+E(a.author)+(a.year?' · '+a.year:'')+'</small><a target="_blank" rel="noreferrer" href="'+E(a.source)+'">查看来源</a>　<a target="_blank" rel="noreferrer" href="'+E(a.licenseUrl)+'">'+E(a.license)+'</a></div>').join(''),'credits')
}
const photoButton=p=>{const a=picture(p);return a?'<button class="localphoto" data-do="photo:'+a.kind+'"><img src="'+a.file+'" alt="'+E(a.title)+'"><span>'+I('photo')+'实景 · '+E(a.title)+'</span></button>':''}
function openPhoto(index){
  albumIndex=(index+album.length)%album.length
  const a=album[albumIndex]
  const target=points().find(p=>p.kind===a.kind)||world.places.hubin
  photoLayer.innerHTML='<img class="fullpic" draggable="false" alt="'+E(a.title)+'" src="'+a.file+'">'+
   '<div class="photobar"><div><small>上城实景　/　'+String(albumIndex+1).padStart(2,'0')+'　·　'+album.length+'</small><h2>'+E(a.title)+'</h2><small>'+E(a.author)+'　'+(a.year?a.year+'　':'')+E(a.license)+'</small></div>'+
   '<div class="row">'+round('pPrev','back','上一张')+round('pNext','next','下一张')+'</div></div>'+
   '<div class="top">'+btn('fromPhoto:'+target.id,'pin',front?'查看地点':'去这里','pill')+round('pMinus','minus','缩小')+round('pPlus','plus','放大')+round('pClose','close','关闭实景')+'</div>'
  photoLayer.hidden=false
  photoScale=1;panX=panY=0;drag=null;keys={}
  const img=$('.fullpic')
  img.onpointerdown=e=>{drag={x:e.clientX-panX,y:e.clientY-panY};img.setPointerCapture(e.pointerId)}
  img.onpointermove=e=>{if(drag){panX=e.clientX-drag.x;panY=e.clientY-drag.y;applyZoom(1)}}
  img.onlostpointercapture=()=>drag=null;img.ondblclick=()=>applyZoom(photoScale>1?1/photoScale:2)
  img.onwheel=e=>{e.preventDefault();applyZoom(e.deltaY<0?1.14:1/1.14)}
}
function applyZoom(scale){
  const img=$('.fullpic')
  photoScale=clamp(photoScale*scale,1,4)
  const x=Math.max(0,(img.offsetWidth*photoScale-innerWidth)/2),y=Math.max(0,(img.offsetHeight*photoScale-innerHeight)/2)
  panX=clamp(panX,-x,x);panY=clamp(panY,-y,y)
  img.style.transform='translate('+panX+'px,'+panY+'px) scale('+photoScale+')'
}
function closePhoto(){photoLayer.hidden=true;photoLayer.replaceChildren()}
function families(){
  const age=Number($('#age').value)
  if(!ageOK(age,family))family=familyOptions[1]
  $('.family').innerHTML=familyOptions.map((f,i)=>btn('family:'+i,f===family?'check':'',f,f===family?'chosen':'option',(ageOK(age,f)?'':'disabled')+' aria-pressed="'+(family===f)+'"')).join('')
}
function start(newS){
  close();view.enter(null);room='';venue=null;approaching=null;residence=null;trip=null;overview=false;angle=0;zoom=1;front=false;dirty=false;s=newS
  view.line(s.pos,[]);world=district(s.year);view.load(world,s);setPins();snap=true
  document.body.className='playing';hud.className='';drawHUD();remember()
  toast(store.persistent?'点地点出发，或用方向键、摇杆自由走动':'本机存储受限，结束前请导出存档',3300)
}
function status(){
  const target=$('#numbers');if(!target)return
  target.innerHTML='<div class="row between"><span>'+I(s.minute<1080?'sun':'moon')+'第 '+s.day+' 天　'+clock(s.minute)+'</span><small>'+E(s.name)+' · '+s.age+'岁</small></div>'+
    '<div class="row meter"><span>'+I('cash')+'¥'+s.money+'</span><span>'+I('bolt')+s.energy+'</span><span>'+I('heart')+s.mood+'</span></div>'
}
function drawHUD(){
  if(front||street)return
  buildSpots()
  hud.classList.toggle('survey',overview&&!room)
  hud.innerHTML='<button id="numbers" class="status" data-do="journal" title="人生手记"></button>'+
    '<div class="top">'+pill('design','design','装修')+pill('saves','save','存档')+round('help','help','帮助')+round('menu','menu','选项')+'</div>'+
    (room?'<div class="mode">'+btn('leave','back','出门','on')+'</div>':'<div class="mode">'+rides(s).map(k=>btn('ride:'+k,k,modes[k][0],s.mode===k?'on':'')).join('')+btn('bus','bus','公交','')+'</div>')+
    '<div class="dock">'+btn('guide','map','地点','')+btn('work','work','赚钱','')+btn('journal','book','手记','')+btn('home','home','回家','')+'</div>'+
    (room?'':'<div class="zoom">'+round('zoomIn','plus','放大')+round('overview',overview?'target':'eye',overview?'跟随人物':'全区俯瞰')+round('zoomOut','minus','缩小')+'</div>')
  status();currentTitle='';floater()
}
function buildSpots(){
  spotLayer.replaceChildren()
  spotLayer._layout=''
  if(!room||residence||!venue||!rooms[room])return
  const n=s.rounds?.[room]||0
  spotLayer.innerHTML=view.spots.map((pt,i)=>{
    const task=outing(s,venue,i)
    const cost=task.money?' '+price(task.money):''
    const label='<kbd>'+(i+1)+'</kbd>'+E(task.label)+(cost?'<em>'+E(cost)+'</em>':'')+'<i aria-hidden="true"></i>'
    return btn('spot:'+i,'',label,'touchpoint'+(i===1?' focal':''),
      'aria-keyshortcuts="'+(i+1)+'" aria-label="'+E(pt.label+' · '+task.label+cost)+'" title="'+E(pt.label)+'"')
  }).join('')+'<div class="place-caption">'+E(roomNames[room])+'<small>'+(n?'已完成 '+n+' 回':'点物件走近')+'</small></div>'
}
function projectSpots(){
  const hide=!room||!!residence||!!menu||editing||!photoLayer.hidden||front
  if(spotLayer.hidden!==hide)spotLayer.hidden=hide
  if(spotLayer.hidden||!spotLayer.children.length)return
  for(const [i,pt] of view.spots.entries()){
    spotLayer.children[i].classList.toggle('near',Math.abs(inside[0]-pt.x)<1.05&&inside[1]<1.8)
  }
  // The venue camera is fixed. Reflow once per viewport, reading all button
  // sizes together before writing any coordinates. Store order can differ
  // from screen order (the in77 window is to the left of the escalator).
  const size=innerWidth+'x'+innerHeight
  if(spotLayer._layout===size)return
  spotLayer._layout=size
  const gap=innerWidth<500?7:11
  const labels=view.spots.map((pt,i)=>{
    const el=spotLayer.children[i],w=el.offsetWidth,h=el.offsetHeight
    const [x,y]=view.screen(pt.x,pt.y,pt.z)
    return {el,x,y,w,h,left:x-w/2,bottom:y-(innerHeight<500?12:19)}
  }).sort((a,b)=>a.x-b.x)
  let edge=gap
  for(const p of labels){
    p.left=Math.max(edge,p.left)
    edge=p.left+p.w+gap
  }
  edge=innerWidth-gap
  for(let i=labels.length-1;i>=0;i--){
    const p=labels[i]
    p.left=Math.max(gap,Math.min(edge-p.w,p.left))
    edge=p.left-gap
    for(const q of labels.slice(i+1)){
      if(p.left+p.w+gap>q.left+.01)p.bottom=Math.min(p.bottom,q.bottom-q.h-gap)
    }
  }
  for(const {el,x,y,w,left,bottom} of labels){
    const dx=x-left-w/2,dy=y-bottom
    el.style.left=left+'px'
    el.style.top=bottom+'px'
    el.style.setProperty('--stem',Math.hypot(dx,dy)+'px')
    el.style.setProperty('--turn',Math.atan2(-dx,dy)+'rad')
  }
}
function approach(index){
  const pt=view.spots[index]
  if(!pt||menu||!room||!venue||editing)return
  const task=outing(s,venue,index)
  const problem=reason(s,task)
  if(problem)return toast(problem)
  approaching={index,goal:[clamp(pt.x,-3.94,3.94),clamp(pt.z+1.55,.5,2.15)]}
  keys={};resetStick();currentTitle=''
}
async function atSpot(index){
  const task=outing(s,venue,index)
  if(reason(s,task))return toast(reason(s,task))
  const complete=title=>{
    editing=false
    if(room==='theatre'&&title)task.note='在杭州大剧院演奏了《'+title+'》，台下有人轻轻鼓掌。'
    if(task.sail){leave();execute(task);return}
    act(s,task)
    if(!task.round)checkAudio(task.label)
    remember();drawHUD()
    toast(task.note+(task.money?'　'+price(task.money):'')+'　'+task.minutes+' 分钟',4200)
  }
  if(index!==1)return complete()
  editing=true;keys={};resetStick()
  try{await play(room,s.rounds?.[room]||0,complete,()=>{editing=false;drawHUD()})}
  catch(e){editing=false;console.error(e);toast('场景加载失败，请重试')}
}
function floater(){
  if(front)return
  const near=nearby(),hint='<div class="hint">'+(room&&!residence?'点物件走近　·　1 / 2 / 3 体验　·　Esc 出门':residence?'点家具使用　·　WASD 移动　·　Esc 出门':'WASD 移动　·　E 互动　·　M 地图　·　滚轮缩放')+'</div>'
  const label=trip?(trip.mode==='boat'?'西湖游船':(trip.mode==='bus'?'乘车前往':'前往')+' · '+(trip.place?.name||'路口')):room?roomNames[room]:near?.name||''
  const t=[label,!!room,!!trip,overview,s.minute>=1290].join(',')
  if(t===currentTitle)return;currentTitle=t
  float.innerHTML=(trip?btn('stop','close',label+'　停止','action'):room?btn('interact','star',label+(residence?' · 互动':' · 更多'),'action hot'):near?btn('interact',near.room?'enter':'pin',label+' · '+(near.street?'走进街景':near.room?'进门':'看看'),'action hot'):btn('guide','sign','想去哪里？','action'))+hint
}
function updatePins(){
  projectSpots()
  pins.hidden=front||!!room||!!peek
  if(pins.hidden)return
  const rects=[]

  for(const el of pins.children){
    const p=world.places[el.dataset.id],[ax,az]=p.at
    const [x,y]=view.screen(ax,view.heights[p.id]+.42,az)
    const w=el._w||95
    let X=x-w*.5,Y=y-46
    if(p.featured&&(overview||dist(p.point,s.pos)<11)){
      // Keep the shopping centre selectable above the tower cluster even
      // on a narrow screen, without covering the controls.
      X=clamp(X,8,innerWidth-w-8);Y=clamp(Y,92,innerHeight-145)
    }
    const show=(overview||dist(p.point,s.pos)<(p.featured?39:26))&&(!front||['hubin','in77','wushan','hefang','home','theatre','mixc'].includes(p.id))&&X>4&&X+w<innerWidth-4&&Y>(front?20:85)&&Y<innerHeight-92&&
      !rects.some(([l,t,r,b])=>X<r&&X+w>l&&Y+40>t&&Y<b)
    if(show){
      rects.push([X-5,Y-4,X+w+5,Y+45])
      el.style.transform='translate3d('+Math.floor(X)+'px,'+Math.floor(Y)+'px,0)'
      el.classList.toggle('here',!front&&dist(p.point,s.pos)<3.5)
    }
    el.hidden=!show
  }
}
function mapList(filter='all'){
  const items=points().filter(p=>filter==='work'?p.job:filter==='rooms'?p.room||p.street:filter==='stories'?peekStory(p):true)
  items.sort((a,b)=>a.priority-b.priority)
  modal(front?'杭州 · 上城':filter==='work'?'今天去哪赚钱':'想去哪里？',
    '<div class="chips">'+[['all','全部'],['rooms','可进入'],['work','有工作'],['stories','有故事']].map(([k,n])=>btn('filter:'+k,null,n,'chip '+(k===filter?'chosen':''))).join('')+'</div>'+
    '<div class="buttons">'+(items.length?items.map(p=>entry('place:'+p.id,p.featured?'bag':p.id==='home'?'home':p.room?'enter':p.job?'work':'pin',p.name,
      filter==='work'?(s.age>=18?p.job+' · ¥'+funds(s.year,p.pay+Math.min(72,s.skill*12)):'街坊观察手记'):[p.zone,p.featured?'冰场':p.street?'三维街景':p.room?'可进入':'户外',peekStory(p)?'有故事':'',world.stops.includes(p.id)?'公交站':''].filter(Boolean).join(' · '),'next',p.featured?'data-featured="true"':'')).join(''):'<p>这一带的故事你都经历过了。</p>')+'</div>','guide')
}
function describe(id,force=false){
  const p=placesById(id);if(!p)return
  if(!front&&dist(p.point,s.pos)<3.5&&!force){if(p.street)enterStreet();else if(p.room&&!room)goInside(p);else placeActions(p);return}
  if(front&&p.street)return enterStreet()
  const path=world.route(s.pos,p.point)
  peek=p
  if(front){view.load(world,s);snap=true}
  modal(p.name,photoButton(p)+'<small>'+E(p.zone)+'　'+(p.room?'可进入':'户外体验')+'</small><p>'+E(p.hint)+'</p>'+
    (p.job?'<div class="stats">'+I('work')+E(p.job)+' · ¥'+funds(s.year,p.pay+Math.min(72,s.skill*12))+'</div>':'')+
    (front?(id==='mixc'?btn('tryRink','star','去冰场试滑','primary'):btn('close','back','返回开局','primary')):btn('go:'+id,s.mode,modes[s.mode][0]+'前往 · 约 '+Math.max(1,Math.ceil(lengthOf(path)/modes[s.mode][1]))+' 秒','primary'))+
    '<div class="buttons">'+btn('guide','map','查看其他地点')+'</div>','detail')
}
function checkAudio(label){
  if(!label.includes('钢琴'))return
  try{
    const ctx=new AudioContext()
    ;[392,523.25,587.33,659.25,587.33,523.25,440,392].forEach((freq,i)=>{
      const t=ctx.currentTime+i*.33,o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=freq
      o.connect(g);g.connect(ctx.destination);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.085,t+.014);g.gain.exponentialRampToValueAtTime(.001,t+1.2);o.start(t);o.stop(t+1.3)
    })
    setTimeout(()=>ctx.close(),4500)
  }catch{}
}
const costs=a=>[a.money?price(a.money):'',a.minutes+' 分钟',a.energy?'体力 '+(a.energy>0?'+':'')+a.energy:'',a.mood?'心情 '+(a.mood>0?'+':'')+a.mood:''].filter(Boolean).join(' · ')
function listActions(actions){
  currentActions=actions
  return '<div class="buttons">'+actions.map((a,i)=>entry('act:'+i,a.job?'work':a.buy||a.sell?'home':a.sail?'sun':'star',a.label,costs(a)+(reason(s,a)?'　'+reason(s,a):''),'next',reason(s,a)?'disabled':'')).join('')+'</div>'
}
function placeActions(p){
  const actions=choices(s,p),extra=available(p)
  modal(room?roomNames[room]:p.name,photoButton(p)+'<small>'+clock(s.minute)+'　¥'+s.money+'　体力 '+s.energy+'</small><p>'+E(p.hint)+'</p>'+
    (extra.length?'<h3>街巷故事</h3><div class="buttons">'+extra.map(a=>entry('story:'+a.id,'book',a.title,'选一个做法，留下你的故事')).join('')+'</div>':'')+
    (p.id==='home'||(p.id==='plot'&&s.house)?'<div class="buttons">'+
      entry('design:'+p.id,'design','装修'+homeNames[p.id],planFor(designFor(s,p.id)).name+' · 选户型、换墙地材料、摆家具')+
      (p.id==='plot'&&!room?entry('visitPlot','enter','走进新居'):'')+'</div>':'')+
    (p.street?btn('interact','walk','走进街景','primary'):'<h3>在这里可以做</h3>'+listActions(actions))+
    (p.id==='home'?btn('sleep','moon','睡到明早','primary'):'')+
    (p.id==='plot'&&s.age<18?'<p class="note">成年后可以购买和建造房屋。</p>':'')+
    '<div class="buttons">'+(world.stops.includes(p.id)?btn('bus','bus','查看本站公交'):'')+(room?btn('leave','back','出门'):'')+'</div>','actions')
}
function useFurniture(id){
  const item=residence?.items.find(i=>i.id===id)
  if(!item)return false
  const action=furnitureAction(s,room,id)
  if(!action)return false
  const label=catalog[item.kind].name
  modal(label,'<p class="note">'+homeNames[room]+'　'+clock(s.minute)+'　体力 '+s.energy+'</p>'+
    listActions([action])+'<div class="buttons">'+btn('design:'+room,'design','调整家具布置')+'</div>','furniture')
  return true
}
function openStory(id){
  const a=adventures().find(v=>v.id===id);if(!a||s.finished.includes(id))return
  const list=a.choices.map((c,i)=>({...c,note:c.result,money:funds(s.year,c.money),story:id,photo:id==='hangzhou.lake'&&i===0,visit:a.place}))
  modal(a.title,'<p class="quote">'+E(a.text)+'</p>'+listActions(list)+'<p class="note">选定后会写进手记，每段故事只发生一次。</p>','story')
}
function confirm(title,info,task){
  confirmAction=task;modal(title,'<p>'+E(info)+'</p><div class="row">'+btn('close','','取消')+btn('yes','check','确认','primary')+'</div>','confirm')
}
function execute(a){
  act(s,a);checkAudio(a.label);close()
  if(a.sell&&room==='plot')leave()
  if(a.buy||a.yard||a.sell)view.load(world,s)
  if(a.sail){
    travel([...cruise,world.nodes.hubin],world.places.hubin,'boat',false)
  }else modal(a.label,'<p class="quote">'+E(a.note)+'</p><div class="stats">'+E(costs(a))+'</div>'+
    (a.buy?btn('design:plot','design','挑选户型与装修','primary'):'')+btn('again','star','继续在这里活动','primary')+'<div class="buttons">'+btn('close','check','知道了')+'</div>','result')
  remember();drawHUD()
}
async function decorate(where){
  if(!where&&s.house){
    modal('选择住处','<div class="buttons">'+Object.keys(homeNames).map(id=>
      entry('design:'+id,'design',homeNames[id],planFor(designFor(s,id)).name+(s.homes?.[id]?' · 已装修':' · 可免费选户型'))).join('')+'</div>')
    return
  }
  where=where||'home'
  editing=true;keys={};pointer=null;resetStick();close();remember()
  try{
    const {openEditor}=await import('./home/editor.js')
    openEditor({s,where,save(draft){
      const fee=applyDesign(s,where,draft)
      record(s,'装修了'+homeNames[where]+'，'+planFor(draft).name+'，花费 ¥'+fee+'。')
      remember()
    },async exit(applied){
      editing=false
      if(!applied)return
      drawHUD()
      if(room===where||(!room&&!trip&&nearby()?.id===where))await goInside(placesById(where))
      toast(store.persistent?'装修已保存 · '+homeNames[where]:'装修只在本次会话有效，请导出备份',3200)
    }})
  }catch(error){editing=false;throw error}
}
async function goInside(p){
  if(loadingRoom)return
  stopTrip();close();loadingRoom=true
  const loading=setTimeout(()=>toast('正在前往'+p.name+'…',8000),380)
  try{
    const kind=p.id==='plot'?'plot':p.room
    const design=kind==='home'||kind==='plot'?designFor(s,kind):null
    if(!await view.enter(kind,design))return
    approaching=null;venue=p;residence=design;room=kind;inside=design?entryPosition(design):[0,2.3]
    angle=design?Math.PI:0;snap=true;overview=false;drawHUD()
    if(!design)$('#toast').hidden=true
    if(design)toast('已进入'+roomNames[room]+'，点家具体验生活')
  }catch(e){console.error(e);toast('场景加载失败，请检查网络后重试')}
  finally{clearTimeout(loading);loadingRoom=false}
}
function leave(){
  if(!room&&!loadingRoom)return
  room='';venue=null;approaching=null;residence=null;view.enter(null);angle=0;snap=true;close();drawHUD()
}
function travel(path,place,mode=s.mode,interact=true){
  leave();close();overview=false
  // Fetch during the trip. If interrupted, entering the venue retries.
  outdoorPhoto(place?.room)?.catch(()=>{})
  path=streetRoute(world,path,mode,s.pos,place)
  trip={path:[...path],place,mode,interact,point:[...s.pos]}
  view.line(s.pos,path);drawHUD()
}
function go(p){travel(world.route(s.pos,p.point),p)}
function stopTrip(){
  if(!trip)return
  if(trip.mode==='boat')s.pos=[...world.places.hubin.curb]
  trip=null;view.line(s.pos,[]);dirty=true;drawHUD()
}
function bus(){
  const at=nearby(),stops=world.stops.map(placesById)
  let here=at&&world.stops.includes(at.id)?at:null
  const fare=funds(s.year,2)
  if(!here){
    const nearest=stops.sort((a,b)=>dist(a.point,s.pos)-dist(b.point,s.pos))[0]
    modal('乘坐公交','<p>先到附近的公交站，再选择下车地点。游戏专线票价 ¥'+fare+'。</p>'+btn('go:'+nearest.id,s.mode,'前往'+nearest.name+'站','primary')+'<div class="buttons">'+stops.filter(p=>p!==nearest).map(p=>entry('go:'+p.id,'bus',p.name+'站')).join('')+'</div>','bus');return
  }
  modal('上城漫游线','<p>'+E(here.name)+'站出发 · ¥'+fare+' · 25 分钟</p><div class="buttons">'+stops.filter(p=>p!==here).map(p=>entry('ticket:'+p.id,'bus',p.name+'站','乘车到这里')).join('')+'</div><p class="note">游戏内的直达专线，线路与票价均为虚构。</p>','bus')
}
function board(p){
  const a={minutes:25,money:-funds(s.year,2),note:'乘坐上城漫游线前往'+p.name+'。'}
  if(reason(s,a)){toast(reason(s,a));return}
  act(s,a);s.trips++;remember()
  travel(world.route(s.pos,p.point,true),p,'bus',false)
}
function journal(){
  const goals=[[s.earned>0,'靠自己挣到第一笔钱'],[s.trips>0,'坐一次公交'],[s.photo,'在湖滨重拍老相片'],[s.visited.length>=4,'记住四处风景'],[!!s.house,'拥有自己的房子'],[!!(s.homes?.home||s.homes?.plot),'亲手布置一个家']]
  const keeps=Object.entries(mementos).filter(([k])=>s.bag?.[k]).map(([k,label])=>label+' × '+s.bag[k])
  const done=Object.entries(s.rounds||{}).map(([k,n])=>rooms[k]+'　'+n+' 回')
  modal('人生手记','<p>'+E(s.name)+' · '+s.age+' 岁 · '+E(s.family)+'<br>杭州上城　第 '+s.day+' 天　'+clock(s.minute)+'</p><div class="stats"><b>收入 ¥'+s.earned+'</b><b>熟练度 '+s.skill+'</b><b>亲友关系 '+s.bond+'</b></div>'+(keeps.length?'<h3>随身物品</h3><p>'+keeps.join('　')+'</p>':'')+(done.length?'<h3>街巷足迹</h3><p>'+done.join('<br>')+'</p>':'')+'<h3>最近的心愿</h3>'+goals.map(([done,title])=>'<p style="margin:5px 0">'+I(done?'check':'star')+'　'+title+'</p>').join('')+'<h3>我的日子</h3>'+s.journal.map(n=>'<p class="quote">'+E(n)+'</p>').join(''),'journal')
}
function saves(){
  modal('本地存档','<p class="note">'+(store.persistent?'本机自动保存。换浏览器、移动文件或清除数据前请导出备份。':'当前只能保留本次会话的进度，请务必先导出备份。')+'</p>'+
    store.list().map(({slot,data,savedAt})=>'<h3>'+(slot==='auto'?'自动存档':'手动存档 '+slot)+'</h3><div class="row">'+(data?'<div style="flex:2">'+E(data.name)+' · 第 '+data.day+' 天<br><small>'+new Date(savedAt).toLocaleString()+'</small></div>'+btn('load:'+slot,null,'读取'):'<small style="flex:2">空闲</small>')+(!front&&slot!=='auto'?btn('save:'+slot,null,'存入'):'')+'</div>').join('')+
    '<h3>文件备份</h3><div class="row">'+(!front||store.read('auto')?btn('export','save','导出'):'')+btn('import','enter','导入')+'</div><p class="note">存档不会上传。导入与手动读档只更新自动档。</p>','saves')
}
function pickFile(fn){
  file.value='';fileHandler=fn;file.click()
}
file.onchange=async()=>{
  try{if(file.files[0]){if(file.files[0].size>2097152)throw Error('文件过大');fileHandler(await file.files[0].text())}}
  catch(e){toast(e.message,4300)}
}
function download(content,name){
  const url=URL.createObjectURL(new Blob([content],{type:'application/json'})),link=document.createElement('a')
  link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
}
function more(){
  modal('漫游选项','<div class="buttons">'+entry('album','photo','实景漫游')+entry('credits','book','影像来源')+entry('saves','save','本地存档','手动存档、读取和迁移进度')+entry('workshop','book','街巷共创','导入一段你写的故事')+entry('help','help','游玩指南')+entry('sleep','moon','回家，睡到明早',stay)+entry('welcome','back','返回开局','保留当前自动存档')+'</div>','menu')
}
function workshop(){
  modal('街巷共创','<p>从一个小选择开始，给杭州写一段故事。下载河坊街的示例，修改编号、地点、情节和结果，再导入自己的 JSON。导入仅在这台设备生效。</p>'+
    '<div class="buttons">'+btn('sample','book','下载故事示例')+btn('add','plus','导入本地故事')+'</div>'+
    '<h3>可用地点</h3><p class="note">'+points().map(p=>p.id+' · '+p.name).join('<br>')+'</p>'+
    '<h3>本地导入 · '+custom.length+'</h3>'+custom.map(a=>entry('drop:'+a.id,'close',a.title,'从本机移除')).join(''),'workshop')
}
function saveCustom(next){
  const text=JSON.stringify(next)
  if(next.length)parsePack(text,ids)
  try{localStorage.setItem('dream_world.stories',text)}catch{toast('浏览器存储受限，故事仅本次有效')}
  custom=next;workshop()
}
function help(){
  modal('在上城过一天','<h3>出门</h3><p>点地标，或者在「地点」里挑选目的地，人物会沿路前往。也能用 WASD、方向键或左侧摇杆移动，点击路面走到那里。拖动画面环视，滚轮或右侧按钮调远近。</p><h3>走进建筑</h3><p>来到入口，点屏幕下方提示或按 E 进门，进门后点场景中的物件，或按 1、2、3 走近互动。金色标记是可反复体验的手作或游览，完成后会写入手记。试着在四季青缝衣，带上绸料去河坊街画伞，再去 in77 布置橱窗。婺江路站可走进三维街景，用 1 至 4 切换视角，走到 A 口按 E 等朋友。其他场景再按 E 可看故事和活动。打开地图按 M，关闭面板或出门按 Esc。</p><h3>装修你的家</h3><p>点右上角的户型图标，或进家门后点互动。首次选户型免费。点房间铺地板、刷墙，拖动家具，或选中后按方向键微调、按 R 旋转。确认装修后才结算。采荷和新居分别保存。进门后可以点床小睡、点书桌接活。</p><h3>生活由你安排</h3><p>在「赚钱」里找活干，去「新居地块」买房或建房。工作越多报酬越高。去湖滨码头拍照、坐船，或者在河坊街修一把伞。最迟 22:30 回家休息，散步不扣时间。</p><p>12 岁起可骑单车，16 岁起可骑电瓶车。未成年人可以写观察手记拿零用钱。角色的钱、家庭与故事只存在本机。</p><p class="note">地图压缩了实际距离。特色地点有室内或露天近景。人物、票价、收入和交易均为游戏设定。</p>'+btn('close','check','知道了','primary'),'help')
}
let street=null
async function enterStreet(){
  if(street||loadingRoom||editing)return
  loadingRoom=true
  try{
    const walk=await view.street()
    close();stopTrip()
    street=walk
    keys={};pointer=null;resetStick();tapped=false
    pins.hidden=true;spotLayer.hidden=true;$('#toast').hidden=true
    document.body.className='playing walking';hud.className='walking'
    hud.innerHTML='<div class="street-head">'+round('exitStreet','back',front?'返回首页':'回到上城')+
      '<div><small>杭州　/　上城</small><h2>婺江路</h2></div></div>'+
      '<div class="street-tools">'+(!front&&peekStory(world.places.wujiang)?round('streetStory','book','街巷故事'):'')+round('streetZoomIn','plus','拉近')+round('streetZoomOut','minus','拉远')+'</div>'+
      '<div class="street-nav"><div>拖动环视　·　<span>WASD 移动</span><em>摇杆移动</em></div><nav>'+
      ['路口','地铁 A 口','桥下','玻璃侧廊'].map((v,i)=>btn('streetAt:'+i,null,v,'','aria-pressed="'+(i===0)+'"')).join('')+
      '</nav></div>'
    float.replaceChildren()
  }catch(e){console.error(e);toast('婺江路街景加载失败，请重试')}
  finally{loadingRoom=false}
}
function exitStreet(){
  street.dispose();street=null
  keys={};pointer=null;resetStick();tapped=false
  if(location.hash==='#wujiang')location.hash=''
  if(front)welcome()
  else{
    document.body.className='playing';hud.className='';drawHUD();snap=true
  }
}
function streetCommand(id,v){
  if(id==='exitStreet')return exitStreet()
  if(id==='streetStory'&&!front){
    exitStreet()
    return placeActions(world.places.wujiang)
  }
  if(id==='streetAt'){
    if(!street.go(+v))return toast('前方有车，稍等再试')
    for(const item of hud.querySelectorAll('nav button'))item.setAttribute('aria-pressed',item.dataset.do===id+':'+v)
  }
  if(id==='streetZoomIn'||id==='streetZoomOut')street.zoom(id==='streetZoomIn'?.82:1.22)
  if(id==='streetVisit'&&!front&&street.atGate&&!street.meeting){
    const task=choices(s,world.places.wujiang).find(a=>a.visit==='wujiang')
    const problem=reason(s,task)
    if(problem)return toast(problem)
    streetCommand('streetAt','1')
    street.meet(()=>{
      act(s,task);remember()
      toast('朋友从 A 口出来，向你挥了挥手。已写进手记。',3200)
    })
  }
}
async function command(code){
  const [id,v]=code.split(':')
  if(street)return streetCommand(id,v)
  if(loadingRoom)return
  if(id==='street'&&front)return enterStreet()
  if(id==='fromPhoto'){
    closePhoto();close()
    if(!front){stopTrip();leave()}
    return describe(v)
  }
  if(id==='tryRink'&&front&&!editing&&peek?.id==='mixc'){
    editing=true
    const finish=()=>{editing=false}
    try{await play('mixc',0,()=>{finish();toast('试滑完成。开始新生活后，可以来这里记录每一次滑行。')},finish)}
    catch(e){finish();console.error(e);toast('冰场加载失败，请重试')}
    return
  }
  if(id==='piano'&&front&&!editing)return soloPiano(false)
  if(id==='album')return openPhoto(0)
  if(id==='photo')return openPhoto(album.findIndex(a=>a.kind===v))
  if(id==='pClose')return closePhoto()
  if(id==='pPlus'||id==='pMinus')return applyZoom(id==='pPlus'?1.4:1/1.4)
  if(id==='pPrev'||id==='pNext')return openPhoto(albumIndex+(id==='pPrev'?-1:1))
  if(id==='prev'||id==='next')return changeBackdrop(id==='prev'?-1:1)
  if(id==='create')return profile()
  if(id==='credits')return credits()
  if(id==='yes'){const cb=confirmAction;confirmAction=null;close();return cb?.()}
  if(id==='close'){close();return}
  if(id==='family'){family=familyOptions[Number(v)];families();return}
  if(id==='new'){
    const name=$('#name').value.trim(),age=Number($('#age').value)
    if(!name||!ageOK(age,family)){toast('请填写名字，年龄可选 6 到 90 岁的整数');return}
    const begin=()=>start(createLife({name,age,year,family},world))
    if(store.read('auto'))confirm('开启新生活','新人物将更新自动存档，已存入手动槽的进度会保留。',begin)
    else begin()
    return
  }
  if(editing)return
  if(id==='help')return help()
  if(id==='saves')return saves()
  if(id==='guide'||id==='filter')return mapList(v)
  if(id==='place'){
    if(trip)stopTrip()
    if(room&&room!==placesById(v)?.room)leave()
    return describe(v)
  }
  if(id==='save'){
    const now=()=>{const ok=store.save(v,s);saves();toast(!ok?'存档失败':store.persistent?'进度已保存':'存档仅本次会话有效，请导出')}
    if(store.read(v))confirm('覆盖手动档 '+v,'将用此刻的进度替换该槽原有存档。',now);else now()
    return
  }
  if(id==='load'){
    const data=store.read(v)
    if(data){
      if(v==='auto'&&front)start(data)
      else confirm('读取进度','将读取 '+data.name+' 第 '+data.day+' 天的进度并更新自动档。',()=>start(data))
    }return
  }
  if(id==='export')return download(store.exportJSON(front?store.read('auto'):s),'人间漫游-上城.save.json')
  if(id==='import')return pickFile(t=>{
    const data=store.parseJSON(t)
    confirm('导入本地存档','将使用 '+data.name+' 第 '+data.day+' 天的进度更新自动档，保留手动存档。',()=>start(data))
  })
  if(front)return
  if(id==='design')return decorate(v)
  if(id==='visitPlot'&&s.house&&nearby()?.id==='plot')return goInside(placesById('plot'))
  if(id==='menu')return more()
  if(id==='welcome'){remember();close();leave();stopTrip();view.line(s.pos,[]);setup();welcome();return}
  if(id==='workshop')return workshop()
  if(id==='sample')return download(JSON.stringify(builtin[0],null,2),'umbrella.json')
  if(id==='add')return pickFile(t=>{
    const list=parsePack(t,ids)
    if(list.some(a=>[...builtin,...custom].some(b=>a.id===b.id)))throw Error('故事编号已存在，请改用新的 id')
    saveCustom([...custom,...list])
  })
  if(id==='drop')return confirm('移除故事','只移除本机的故事文本，已写入手记的经历保留。',()=>saveCustom(custom.filter(a=>a.id!==v)))
  if(id==='zoomIn'||id==='zoomOut'||id==='overview'){
    if(id==='overview'){overview=!overview;drawHUD()}
    else{overview=false;zoom=clamp(zoom*(id==='zoomIn'?.77:1.29),.44,1.95);drawHUD()}
    return
  }
  if(id==='spot')return approach(+v)
  if(id==='work')return mapList('work')
  if(id==='journal')return journal()
  if(id==='ride'){
    if(!rides(s).includes(v))return
    stopTrip();s.mode=v;drawHUD();remember();toast('已切换为'+modes[v][0]);return
  }
  if(id==='go')return go(placesById(v))
  if(id==='stop')return stopTrip()
  if(id==='home'){
    if(room==='home')return placeActions(placesById('home'))
    stopTrip();return go(placesById('home'))
  }
  if(id==='leave')return leave()
  if(id==='interact'||id==='again'){
    const p=venue||nearby()
    if(!p)return mapList()
    if(p.street)return enterStreet()
    if(!room&&p.room)return goInside(p)
    return placeActions(p)
  }
  if(id==='sleep')return confirm('结束今天','回到采荷休息，恢复全部体力。日用开销最多 ¥'+funds(s.year,s.family===familyOptions[0]?22:32)+'。',()=>{
    stopTrip();leave();sleep(s,world);remember();drawHUD();snap=true;toast('早安，今天是第 '+s.day+' 天')
  })
  if(id==='bus'){stopTrip();return bus()}
  if(id==='ticket')return board(placesById(v))
  if(id==='story')return openStory(v)
  if(id==='act'){
    const a=currentActions[+v];if(!a)return
    if(a.sell||a.buy||a.yard)return confirm(a.label,costs(a)+(a.sell?'。新居装修会随房出售，采荷的家保留。':'。操作确认后更新房屋和余额。'),()=>execute(a))
    execute(a)
  }
}
document.addEventListener('click',ev=>{
  const b=ev.target.closest('button[data-do]')
  if(b&&!b.disabled)command(b.dataset.do).catch(e=>{console.error(e);toast(e.message)})
  else if(ev.target===shade)close()
})
function resetStick(){
  joy=[0,0];stick.firstChild.style.transform=''
}
function moveStick(ev){
  const r=stick.getBoundingClientRect(),x=ev.clientX-r.left-r.width/2,y=ev.clientY-r.top-r.height/2
  const n=Math.max(32,Math.hypot(x,y));joy=[x/n,y/n]
  stick.firstChild.style.transform='translate('+joy[0]*26+'px,'+joy[1]*26+'px)'
}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);moveStick(e);if(trip)stopTrip()}
stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))moveStick(e)}
stick.onlostpointercapture=resetStick
window.onblur=()=>{keys={};resetStick();remember()}
window.addEventListener('pagehide',remember)
document.addEventListener('visibilitychange',()=>{if(document.hidden)remember()})
window.onkeydown=e=>{
  if(editing)return
  if(!photoLayer.hidden){
    if(e.key==='Escape')closePhoto()
    if(e.key==='ArrowRight')openPhoto(albumIndex+1)
    if(e.key==='ArrowLeft')openPhoto(albumIndex-1)
    return
  }
  if(street){
    if(e.metaKey||e.ctrlKey||e.altKey)return
    const key=e.key.toLowerCase()
    if(key==='escape')return exitStreet()
    if(['1','2','3','4'].includes(key))return streetCommand('streetAt',String(+key-1))
    if(key==='e'&&!front&&street.atGate)return streetCommand('streetVisit')
    if(/^(w|a|s|d|arrow(up|down|left|right))$/.test(key)){e.preventDefault();keys[key]=true}
    return
  }
  if(e.key==='Escape'){if(menu)close();else if(room)leave();else if(trip)stopTrip();else if(overview){overview=false;drawHUD()}return}
  if(front||menu||loadingRoom||e.metaKey||e.ctrlKey||e.altKey)return
  const k=e.key.toLowerCase()
  if(e.repeat)return
  if(['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].includes(k)){
    e.preventDefault();keys[k]=true;stopTrip()
  }
  if(room&&!residence&&['1','2','3'].includes(k))approach(+k-1)
  if(k==='e')command('interact')
  if(k==='m')command('guide')
  if(k==='b')command('bus')
}
window.onkeyup=e=>delete keys[e.key.toLowerCase()]
canvas.onpointerdown=e=>{
  if((front&&!street)||menu||loadingRoom)return
  canvas.setPointerCapture(e.pointerId);pointer={x:e.clientX,y:e.clientY,yaw:cameraAngle,pitch:cameraPitch}
}
let cameraAngle=-.27,cameraPitch=.688
canvas.onpointermove=e=>{
  if(!pointer||!canvas.hasPointerCapture(e.pointerId))return
  if(street){
    street.turn(e.clientX-pointer.x,e.clientY-pointer.y)
    pointer.x=e.clientX;pointer.y=e.clientY
    return
  }
  if(front||room)return
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y
  if(Math.hypot(dx,dy)<6)return
  cameraAngle=pointer.yaw-dx*.006;cameraPitch=clamp(pointer.pitch+dy*.004,.43,1.33)
}
// Touch browsers synthesize a click after pointerup. Opening a modal on
// pointerup would send that click to the new backdrop or to a menu action.
let tapped=false
canvas.onpointerup=e=>{
  tapped=!!pointer&&Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)<7
  pointer=null
}
canvas.onclick=e=>{
  if(street||!tapped||front||menu||editing||loadingRoom)return
  tapped=false
  const dest=view.pick(e.clientX,e.clientY)
  if(residence){
    if(!useFurniture(view.homeItem(e.clientX,e.clientY)))inside=walkTo(residence,inside,dest)
    return
  }
  if(room){
    const i=view.spots.findIndex(pt=>dist(view.screen(pt.x,pt.y,pt.z),[e.clientX,e.clientY])<Math.max(29,innerWidth*.046))
    if(i>=0)return approach(i)
    approaching={index:-1,goal:[clamp(dest[0],-4,4),clamp(dest[1],.2,3)]}
    return
  }
  const building=points().find(p=>dist(dest,p.at)<4.3)
  if(building){command('place:'+building.id);return}
  const proj=world.project(dest)
  if(proj.d>5.4){toast('点街道或有名字的地标出发');return}
  stopTrip();travel(world.route(s.pos,proj.point),null,s.mode,false)
}
canvas.onpointercancel=()=>{pointer=null;tapped=false}
canvas.onwheel=e=>{
  if(street){e.preventDefault();street.zoom(Math.exp(e.deltaY*.001));return}
  if(front||menu||room)return
  e.preventDefault();overview=false;zoom=clamp(zoom*Math.exp(e.deltaY*.0016),.44,1.95);drawHUD()
}
function advance(dt){
  if(menu||front||loadingRoom)return false
  const x=(keys.a||keys.arrowleft?-1:0)+(keys.d||keys.arrowright?1:0)+joy[0]
  const z=(keys.w||keys.arrowup?-1:0)+(keys.s||keys.arrowdown?1:0)+joy[1]
  if(Math.hypot(x,z)>.14){
    approaching=null
    if(trip)stopTrip()
    const v=dt*(room?3.1:modes[s.mode][1])/Math.max(1,Math.hypot(x,z)),a=room?0:cameraAngle
    const dx=v*(x*Math.cos(a)+z*Math.sin(a)),dz=v*(z*Math.cos(a)-x*Math.sin(a))
    angle=Math.atan2(dx,dz)
    if(residence)inside=stepInside(residence,inside,dx,dz)
    else if(room)inside=[clamp(inside[0]+dx,-4,4),clamp(inside[1]+dz,.2,3)]
    else{
      const p=[s.pos[0]+dx,s.pos[1]+dz],q=world.project(p)
      const dest=q.d>2.1?mix(q.point,p,2.1/q.d):p
      const next=view.move(s.pos,dest,Math.hypot(dx,dz),s.mode,false)
      if(dist(s.pos,next)<.001)return false
      s.pos=next;dirty=true
    }
    return true
  }
  if(room&&approaching){
    const {goal,index}=approaching
    const d=dist(inside,goal)
    angle=Math.atan2(goal[0]-inside[0],goal[1]-inside[1])
    if(d<=dt*3.45+.01){
      inside=goal;approaching=null;angle=Math.PI
      if(index>=0)atSpot(index)
    }else inside=mix(inside,goal,dt*3.45/d)
    return true
  }
  if(!trip)return false
  const {moving,heading}=advanceTrip(trip,view.move,dt,modes)
  if(heading!==undefined)angle=heading
  if(trip.mode!=='boat'&&moving){s.pos=[...trip.point];dirty=true}
  if(!trip.path.length){
    const {place,interact}=trip
    stopTrip();remember()
    if(place){
      if(interact&&place.street)enterStreet()
      else if(interact&&!place.room)placeActions(place)
      else toast('到了，'+place.name)
    }
  }
  return moving
}
let prev=0
function frame(ms){
  const dt=Math.min(.12,(ms-prev)/1000);prev=ms
  if(street){
    street.draw(dt,keys,joy,view.ratio)
    const show=!front&&street.atGate&&!street.meeting
    if(show!==!!float.firstChild){
      float.innerHTML=show?btn('streetVisit','walk','等朋友　45 分钟 · 体力 −5','action hot'):''
    }
    requestAnimationFrame(frame);return
  }
  if(editing||(front&&!peek)||!photoLayer.hidden){requestAnimationFrame(frame);return}
  const moving=advance(dt),ratio=view.ratio
  const pos=room?inside:trip?.point||s.pos
  if(residence){
    const l=planFor(residence)
    const span=Math.max(l.width*1.14,ratio*(l.depth+3.1)*1.23)
    view.focus([l.width/2,l.depth/2+.12],span,true,0,1.01,dt)
  }else if(room)view.focus([0,0],Math.max(15.9,ratio*12.2),true,0,.53,dt)
  else if(peek?.featured){
    const stacked=innerWidth<=720
    const freeW=stacked?innerWidth:innerWidth-panel.offsetWidth-20
    const freeH=stacked?innerHeight-panel.offsetHeight:innerHeight
    const size=innerWidth*Math.max(11/freeW,(view.heights[peek.id]+3.2)/Math.max(1,freeH))
    const frame={dx:(innerWidth-freeW)/2,dy:(innerHeight-freeH)/2,height:view.heights[peek.id]*.47}
    view.focus(peek.at,size,true,peek.angle+(stacked?.215:.145),stacked?.32:.206,dt,frame)
  }else if(peek){
    const size=isSmall()?27:Math.max(26,ratio*19)
    const a=-.24,offset=isSmall()?0:size*.15
    view.focus([peek.at[0]+offset*Math.cos(a),peek.at[1]-offset*Math.sin(a)+(isSmall()?size*.33:-2)],size,snap,a,.535,dt)
  }else if(overview){
    view.focus([-7,-4],Math.max(ratio<.83?165:196,ratio*133),snap,0,1.32,dt)
  }else{
    const width=Math.max(isSmall()?22:32,ratio*21)*zoom
    view.focus(pos,width,snap,cameraAngle,cameraPitch,dt)
  }
  snap=false
  view.draw(ms/1000,s,room?'walk':trip?travelMode(trip):s.mode,pos,angle,moving,front,!!peek)
  updatePins();floater()
  if(dirty&&ms-lastSave>1800)remember()
  requestAnimationFrame(frame)
}
async function boot(){
  const [pack,mod]=await Promise.all([import('./cities/shangcheng.js'),import('./view.js')])
  ;({district,years,ids,stories:builtin}=pack)
  store=createLocalStore(data=>years.includes(data?.year)&&validLife(data,district(data.year)),undefined,
    data=>years.includes(data?.year)?migrateLife(data,district(data.year)):null)
  try{const t=localStorage.getItem('dream_world.stories');if(t&&t!=='[]')custom=parsePack(t,ids).filter(st=>!builtin.some(b=>b.id===st.id))}catch{}
  view=mod.createView(canvas);setup();welcome()
  window.addEventListener('resize',()=>{view.resize();snap=true})
  frame(performance.now());$('#loading').hidden=true
  window.dreamStats=()=>({...view.stats(),street:street?.stats()})
  if(location.hash==='#wujiang')await enterStreet()
  else if(location.hash==='#mixc')describe('mixc')
}
async function soloPiano(direct){
  editing=true
  try{
    const {openPiano}=await import('./cities/piano.js')
    openPiano({onExit:()=>{
      editing=false
      if(direct){
        location.hash=''
        $('#loading').hidden=false
        startGame()
      }
    }})
    $('#loading').hidden=true
  }catch(e){
    editing=false
    if(direct)throw e
    toast('钢琴加载失败，请检查网络后重试')
  }
}
function startGame(){
  const direct=location.hash==='#piano'
  return (direct?soloPiano(true):boot()).catch(e=>{
    console.error(e)
    const hint=direct?'钢琴加载失败，请刷新后再试':'请使用支持 WebGL 2 的浏览器打开离线版，或通过静态网站访问。'
    $('#loading').innerHTML='<div>人间漫游</div><p>'+hint+'</p><small>'+E(e.message)+'</small>'
  })
}
startGame()
