import {createPianoAudio} from './piano-audio.js'
import {createLibrary} from './piano-library.js'
import {photosByKind} from '../photos.js'
import {icon} from '../icons.js'

const paths={
  play:'M7 4v16l13-8Z',pause:'M8 5v14M16 5v14',prev:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',
  reset:'M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6',
  library:'M3 5h12M3 10h9M3 15h6m10 2V6l3-1m-3 12c0 4-7 5-7 1 0-3 7-5 7-1Z',
  sustain:'M4 17 9 6c1-3 7-3 8 0l3 11c1 4-17 4-16 0ZM10 8h5M9 12h7',
  sound:'M3 9h4l5-5v16l-5-5H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  muted:'M3 9h4l5-5v16l-5-5H3Zm13 0 6 6m0-6-6 6',
  speed:'M3 18a10 10 0 1 1 18 0M12 15l4-6M5 12h1m12 0h1M12 5v1',
  key:'M2 5h20v14H2zM8 5v14m8-14v14M6 5v8h4V5m4 0v8h4V5'
}
const svg=k=>paths[k]?'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>':icon(k)
const btn=(id,k,text,attr='')=>'<button type="button" data-piano="'+id+'" '+attr+'>'+svg(k)+'<span>'+text+'</span></button>'
const keyboard='ZXCVBNMASDFGHJQWERTYUI'
const names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']
const noteName=m=>names[m%12]+(Math.floor(m/12)-1)
const scale=[60,62,64,65,67,69,71,72]
const notes=Array.from({length:37},(_,i)=>i+48)
const white=notes.filter(m=>!names[m%12].includes('♯'))
const degree=m=>scale.indexOf(m)+1
const keys=notes.map(m=>{
  const whiteIndex=white.indexOf(m),black=whiteIndex<0,col=black?white.indexOf(m-1):whiteIndex
  const letter=keyboard[col]
  const hint=(black?'Shift + ':'')+letter
  return '<button type="button" class="pk '+(black?'ebony':'ivory')+'" data-midi="'+m+'" aria-label="'+noteName(m)+'" title="'+noteName(m)+' · '+hint+'" style="--col:'+col+'">'+
    '<span>'+(black?'':degree(m)||noteName(m))+'</span><kbd>'+(black?'':letter)+'</kbd></button>'
}).join('')
const mark='<svg width="44" height="36" viewBox="0 0 52 42" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 32Q26 -14 50 32M4 32Q26 1 48 32M9 32Q26 11 43 32M1 37H51M17 32v-5m6 5v-9m6 9v-9m6 9v-5"/></svg>'

// One staff, read from left to right. Middle C occupies the first ledger line.
function notation(sequence,current,width){
  const count=width<520?7:10
  const start=Math.floor(Math.min(sequence.length-1,current)/count)*count
  const row=sequence.slice(start,start+count)
  const w=width<520?420:Math.max(625,Math.min(width,890)),x0=width<520?54:85
  const lines=[30,44,58,72,86].map(y=>'<path d="M0 '+y+'H'+w+'"/>').join('')
  const clef='<path fill="currentColor" fill-rule="evenodd" d="M35 118c-8 1-11-10-4-13 6-2 9 6 4 9 5 1 7-5 6-10L28 37C24 20 31 7 37 4c9 8 10 23 1 35C29 51 16 58 16 72c0 27 36 26 36 6 0-17-25-15-25 0 0 4 2 7 5 9-13-4-12-23 1-28 13-5 24 4 24 17 0 27-47 30-47-4 0-16 14-27 24-39 7-8 9-16 6-21-7 4-11 14-9 25l13 67c2 9-2 14-9 14Z"/>'
  const symbols=row.map(({midi,beats},i)=>{
    const x=x0+(i+.5)*(w-x0-8)/row.length
    const d=degree(midi),y=100-(d-1)*7,idx=start+i
    const status=idx===current?'now':idx<current?'played':''
    const head=beats>=2?'fill="none" stroke="currentColor" stroke-width="3.7"':'fill="currentColor"'
    const stem=beats>=4?'':d>=7?'<path d="M-7 0v37" stroke="currentColor" stroke-width="2"/>':'<path d="M7 0v-37" stroke="currentColor" stroke-width="2"/>'
    const held=beats>4?'<text y="21" fill="currentColor" text-anchor="middle" style="font-size:15px">'+beats+' 拍</text>':''
    return `<g transform="translate(${x} 0)" class="${status}">
      ${status==='now'?'<rect x="-21" y="10" width="42" height="144" rx="20" fill="currentColor" opacity=".13"/>':''}
      ${held}<g transform="translate(0 ${y})">
        ${d===1?'<path d="M-14 0h28" stroke="currentColor" opacity=".8"/>':''}
        <ellipse rx="8" ry="5.8" transform="rotate(-21)" ${head}/>${stem}
        ${[1.5,3].includes(beats)?'<circle cx="14" r="2.5" fill="currentColor"/>':''}
        ${beats===.5?'<path d="M7 -37q16 11 9 21q1-9-9-12Z" '+(d>=7?'transform="rotate(180)"':'')+' fill="currentColor"/>':''}
      </g><text y="144" fill="currentColor" text-anchor="middle">${d}</text>
    </g>`
  }).join('')
  return `<svg viewBox="0 0 ${w} 161" role="img" aria-label="简谱 ${row.map(n=>degree(n.midi)).join(' ')}"><g stroke="currentColor" opacity=".55">${lines}<path d="M${w-5} 30v56M${w-1} 30v56"/></g>${clef}${symbols}</svg>`
}

export function openPiano({onExit,inGame=false}){
  const audio=createPianoAudio()
  const root=document.createElement('dialog')
  root.className='piano'
  root.tabIndex=-1
  root.setAttribute('aria-label','杭州大剧院 · 钢琴厅')
  root.innerHTML=`
    <div class="pn-view"><img alt=""><div></div></div>
    <header class="pn-head">
      <div class="pn-brand">${mark}<div>杭州大剧院<small>HANGZHOU GRAND THEATRE</small></div></div>
      <nav>${btn('practice','library','跟谱练习')}${btn('free','key','自由弹奏')}</nav>
      <div class="pn-end">${btn('volume','sound','','aria-label="静音"')}<input type="range" min="0" max="100" aria-label="音量" value="78">${btn('exit','close',inGame?'返回舞台':'返回游戏','aria-label="离开钢琴"')}</div>
    </header>
    <section class="pn-music">
      <div class="pn-work">
        <div class="pn-title">${btn('prev','prev','','aria-label="上一曲"')}<h2></h2>${btn('next','next','','aria-label="下一曲"')}</div>
        <div class="pn-credit"></div>
      </div>
      <div class="pn-staff"></div>
      <div class="pn-prompt" role="status"></div>
    </section>
    <section class="pn-deck">
      <div class="pn-controls">
        <div>${btn('library','library','曲库')}${btn('speed','speed','1.0×','title="示范速度"')}</div>
        <div class="pn-transport">${btn('demo','play','听示范')}${btn('reset','reset','重来')}</div>
        <div>${btn('sustain','sustain','延音','aria-pressed="false" title="按住空格也可以延音"')}${btn('labels','key','键标','aria-pressed="true"')}</div>
      </div>
      <div class="pn-case">
        <div class="pn-board" aria-label="钢琴键盘">${keys}</div>
      </div>
      <footer><div class="pn-shift">${btn('lower','minus','','aria-label="降低八度"')}<b></b>${btn('higher','plus','','aria-label="升高八度"')}</div>
        <span class="pn-tip"></span><span class="pn-count"></span>
      </footer>
    </section>`
  const $=s=>root.querySelector(s),control=id=>$('[data-piano="'+id+'"]')
  const key=m=>$('[data-midi="'+m+'"]')
  const board=$('.pn-board'),staff=$('.pn-staff'),message=$('.pn-prompt'),volume=$('input')
  const library=createLibrary(select),songs=library.songs
  const listeners=new AbortController(),held=new Map(),downKeys=new Set()
  const speeds=[.5,.75,1,1.25,1.5]
  let index=0,progress=0,mode='practice',state='idle',speed=2,pedal=false,space=false,labels=true,volumeBefore=78
  let disposed=false,performed='',freeCount=0,offset=1,frame,beat=0,lastFrame=0,events=[],eventIndex=0,demoIndex=0,duration=0
  const song=()=>songs[index],demoing=()=>state==='playing'||state==='paused'
  const listen=(target,type,fn)=>target.addEventListener(type,fn,{signal:listeners.signal})
  $('.pn-view img').src=photosByKind.city.file
  $('.pn-view img').alt='西湖东岸全景 · Wanderingchina · CC BY 4.0'
  for(const [id,name] of Object.entries({reset:'重来',speed:'调节示范速度',labels:'切换琴键标注',sustain:'延音踏板'})){
    control(id).setAttribute('aria-label',name)
  }
  audio.volume(.78)
  function paint(){
    root.dataset.mode=mode
    root.dataset.state=state
    root.dataset.songIndex=index
    root.dataset.progress=progress
    const free=mode==='free',piece=song(),pos=demoing()?demoIndex:progress
    for(const m of ['practice','free'])control(m).setAttribute('aria-pressed',String(mode===m))
    $('h2').textContent=free?'自由弹奏':piece.title
    $('.pn-credit').textContent=free?'杭州大剧院　·　钢琴独奏':piece.credit+'　·　'+piece.level+'　·　♩ '+Math.round(piece.tempo*speeds[speed])
    const current=free||state==='won'?null:piece.notes[pos]?.midi
    root.querySelectorAll('.pk.target').forEach(el=>el.classList.remove('target'))
    if(current)key(current).classList.add('target')
    if(!free)staff.innerHTML=notation(piece.notes,pos,staff.clientWidth)
    else freeDisplay()
    $('.pn-count').textContent=free?'已弹 '+freeCount+' 音':(demoing()?'示范 ':state==='won'?'已完成 ':'练习 ')+(demoing()?demoIndex+1:progress)+' / '+piece.notes.length
    const play=control('demo')
    play.innerHTML=svg(state==='playing'?'pause':'play')+'<span>'+({playing:'暂停',paused:'继续听'}[state]||'听示范')+'</span>'
    control('speed').querySelector('span').textContent=speeds[speed].toFixed(speed%2?2:1)+'×'
    message.textContent=free?'轻触琴键试音，按住多个键可以弹和弦':state==='won'?'一曲奏毕　·　可以重弹，也可以换一首':state==='playing'?'正在示范　·　跟着亮键听旋律':state==='paused'?'示范已暂停':('跟着金色琴键弹　·　下一音 '+degree(current)+'  '+noteName(current))
    $('.pn-tip').textContent=innerWidth<740||matchMedia('(pointer:coarse)').matches?'支持多指和弦与滑奏':'数字 1 – 8 弹旋律　·　Shift + 字母弹黑键　·　按住空格延音'
    if(inGame&&performed)control('exit').querySelector('span').textContent='完成演奏'
  }
  function freeDisplay(){
    const names=[...new Set(held.values())].map(noteName)
    staff.replaceChildren()
    const visual=document.createElement('div')
    visual.className='pn-chord'
    visual.textContent=names.slice(0,6).join('　')||'♪'
    const bars=document.createElement('div')
    bars.className='pn-bars'
    for(let i=0;i<55;i++){
      const b=document.createElement('i')
      const level=Math.abs(Math.sin((i-27)*.31))*(1-Math.abs(i-27)/32)
      b.style.height=(3+level*(names.length?55:18))+'px'
      b.style.animationDelay=-i*.09+'s'
      bars.append(b)
    }
    staff.append(visual,bars)
  }
  function windowKeys(){
    const visible=innerWidth<600?8:innerWidth<960?15:22
    offset=visible===22?0:Math.min(offset,visible===8?2:1)
    board.style.setProperty('--count',visible)
    board.style.setProperty('--start',offset*7)
    const start=white[offset*7],end=white[offset*7+visible-1]
    for(const m of notes)key(m).hidden=m<start||m>end
    $('.pn-shift b').textContent=noteName(start)+' – '+noteName(end)
    control('lower').disabled=offset===0
    control('higher').disabled=end===84
    root.dataset.full=String(visible===22)
  }
  function applyPedal(){
    audio.sustain(pedal||space)
    control('sustain').setAttribute('aria-pressed',String(pedal||space))
  }
  function allUp(){
    held.clear();downKeys.clear()
    root.querySelectorAll('.pressed').forEach(el=>el.classList.remove('pressed'))
    audio.stop();space=false;applyPedal()
    if(mode==='free')freeDisplay()
  }
  function reset(){
    cancelAnimationFrame(frame)
    state='idle';progress=0;demoIndex=0;beat=0;freeCount=0
    allUp();paint()
  }
  function select(i){
    index=(i+songs.length)%songs.length
    mode='practice';offset=1
    windowKeys();reset()
  }
  function up(id){
    const m=held.get(id)
    if(m===undefined)return
    held.delete(id)
    if(![...held.values()].includes(m)){
      audio.up(m);key(m).classList.remove('pressed')
    }
    if(mode==='free')freeDisplay()
  }
  function press(id,m,v=.8){
    if(held.get(id)===m||disposed||demoing()||library.visible)return
    up(id)
    if(m==null)return
    const sound=audio.unlock()
    held.set(id,m)
    audio.down(m,v)
    key(m).classList.add('pressed')
    if(mode==='free'){
      freeCount++
      if(freeCount>=7&&!performed){
        performed='自由弹奏'
        if(inGame){
          control('exit').querySelector('span').textContent='完成演奏'
          message.textContent='随时可以返回舞台，演奏将记入手记'
        }
      }
      freeDisplay()
      $('.pn-count').textContent='已弹 '+freeCount+' 音'
    }else if(state!=='won'){
      if(m===song().notes[progress].midi){
        progress++
        if(progress===song().notes.length){state='won';performed=song().title}
        paint()
      }else message.textContent='再试一次　·　下一音 '+degree(song().notes[progress].midi)+'  '+noteName(song().notes[progress].midi)
    }
    if(!sound)message.textContent='设备暂不支持声音，仍可看谱练习'
  }
  function prepare(){
    eventIndex=0;events=[];duration=0
    function add(midi,at,length,i){
      events.push({at,midi,i,on:true},{at:at+length*.88,midi,i,on:false})
    }
    song().notes.forEach(({midi,beats},i)=>{add(midi,duration,beats,i);duration+=beats})
    for(const {midi,at,beats} of song().accompaniment) add(midi,at,beats,-1)
    events.sort((a,b)=>a.at-b.at||Number(a.on)-Number(b.on))
  }
  function tick(t){
    if(state!=='playing'||disposed)return
    beat+=Math.max(0,t-lastFrame)*song().tempo*speeds[speed]/60000
    lastFrame=t
    while(eventIndex<events.length&&events[eventIndex].at<=beat){
      const {midi,on,i}=events[eventIndex++]
      if(on){
        if(i>=0){demoIndex=i;paint()}
        audio.down(midi,i<0?.53:.85)
      }else audio.up(midi)
      key(midi).classList.toggle('pressed',on)
    }
    if(beat>=duration){
      state='idle';allUp();paint();message.textContent='轮到你了　·　跟着金色琴键弹'
    }else frame=requestAnimationFrame(tick)
  }
  function pause(){
    if(state!=='playing')return
    cancelAnimationFrame(frame);state='paused';allUp();paint()
  }
  function demo(){
    if(state==='playing')return pause()
    if(!audio.unlock()){message.textContent='设备暂不支持声音';return}
    if(state!=='paused'){
      reset();prepare()
    }else{
      eventIndex=events.findIndex(e=>e.on&&e.i===demoIndex)
      beat=events[eventIndex].at
      while(eventIndex>0&&events[eventIndex-1].at===beat)eventIndex--
    }
    state='playing';paint()
    lastFrame=performance.now();tick(lastFrame)
  }
  function setVolume(level){
    volume.value=level
    audio.volume(level/100)
    control('volume').innerHTML=svg(level?'sound':'muted')
    control('volume').setAttribute('aria-label',level?'静音':'恢复声音')
    if(level)volumeBefore=level
  }
  function close(){
    if(disposed)return
    disposed=true;listeners.abort();cancelAnimationFrame(frame)
    library.dispose();audio.dispose();root.close();root.remove()
    onExit(performed)
  }
  const actions={
    exit:close,reset,demo,practice:()=>select(index),prev:()=>select(index-1),next:()=>select(index+1),
    free:()=>{mode='free';offset=1;windowKeys();reset()},
    library:()=>{pause();allUp();library.open(index)},
    speed:()=>{speed=(speed+1)%speeds.length;paint()},
    sustain:()=>{pedal=!pedal;applyPedal()},
    labels:()=>{labels=!labels;board.classList.toggle('no-labels',!labels);control('labels').setAttribute('aria-pressed',String(labels))},
    volume:()=>setVolume(+volume.value?0:volumeBefore),
    lower:()=>{offset--;allUp();windowKeys()},higher:()=>{offset++;allUp();windowKeys()}
  }
  root.addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(!button)return
    if(button.dataset.piano)actions[button.dataset.piano]()
    if(button.dataset.midi&&e.detail===0){
      // A new activation may repeat the same note before the previous tap ends.
      const id=Symbol()
      press(id,+button.dataset.midi);setTimeout(()=>up(id),240)
    }
  })
  volume.oninput=()=>setVolume(+volume.value)
  const point=(e)=>document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-midi]')
  board.onpointerdown=e=>{
    if(e.button!==0)return
    e.preventDefault();board.setPointerCapture(e.pointerId)
    const el=point(e)
    if(el)press(e.pointerId,+el.dataset.midi,e.pointerType==='pen'?Math.max(.28,e.pressure):.83)
  }
  board.onpointermove=e=>{
    if(!board.hasPointerCapture(e.pointerId))return
    const el=point(e)
    if(el)press(e.pointerId,+el.dataset.midi)
    else up(e.pointerId)
  }
  board.onpointerup=board.onpointercancel=board.onlostpointercapture=e=>up(e.pointerId)
  root.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.metaKey||e.altKey||e.ctrlKey)return
    if(e.key==='Escape'){e.preventDefault();close();return}
    if(e.code==='Space'){e.preventDefault();space=true;applyPedal();return}
    const i=/^Key[A-Z]$/.test(e.code)?keyboard.indexOf(e.code.slice(3)):-1
    let m=/^[1-8]$/.test(e.key)?scale[Number(e.key)-1]:white[i]
    if(m===undefined)return
    if(e.shiftKey){if(white.includes(m+1)||m>=84)return;m++}
    e.preventDefault()
    if(e.repeat||downKeys.has(e.code))return
    downKeys.add(e.code);press(e.code,m)
  })
  root.onkeyup=e=>{
    e.stopPropagation()
    if(e.code==='Space'){space=false;applyPedal();return}
    downKeys.delete(e.code);up(e.code)
  }
  root.oncancel=e=>{e.preventDefault();close()}
  listen(window,'blur',()=>{pause();allUp()})
  listen(document,'visibilitychange',()=>{if(document.hidden){pause();allUp()}})
  listen(window,'resize',()=>{offset=1;windowKeys();paint()})
  document.body.append(root);root.showModal()
  windowKeys();paint();root.focus({preventScroll:true})
  return close
}
