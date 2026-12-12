import {outdoorPhoto} from '../photos.js'

const scenes={
  hubin:['湖滨码头','解开缆绳'],
  wushan:['吴山 · 城隍阁','调焦望远镜'],
  fengshan:['凤山水城门','砌起石拱桥'],
  sun:['钱江新城','捕捉金色日轮']
}

export async function playOuting(kind,round,done,cancel){
  const photo=await outdoorPhoto(kind)
  const [place,name]=scenes[kind],n=Math.max(0,Math.floor(round)||0)
  const el=document.createElement('dialog')
  el.className='outing '+kind
  el.setAttribute('aria-label',name)
  el.innerHTML=`<div class="oveil"></div>
    <header><div><span>${place}　·　第 ${n+1} 回</span><h2>${name}</h2></div>
    <button data-leave>退出</button></header>
    <section></section>
    <footer><p role="status"></p><div class="otools"></div></footer>`
  const $=s=>el.querySelector(s),area=$('section'),tools=$('.otools')
  const say=text=>$('p').textContent=text
  photo.className='oview'
  photo.style.filter=''
  el.prepend(photo)
  let frame,closed=false
  function finish(win){
    if(closed)return
    closed=true
    cancelAnimationFrame(frame)
    el.close()
    photo.remove()
    el.remove()
    if(win)done()
    else cancel()
  }
  el.oncancel=e=>{e.preventDefault();finish(false)}
  el.onclose=()=>finish(false)
  el.onkeydown=el.onkeyup=e=>e.stopPropagation()
  $('[data-leave]').onclick=()=>finish(false)
  document.body.append(el)
  el.showModal()
  if(kind==='hubin'){
    const path=[[0,1,2],[2,0,1],[1,2,0]][n%3],anchors=[[18,60],[50,14],[82,60]]
    area.innerHTML=`<div class="oknot"><svg viewBox="0 0 400 260" preserveAspectRatio="none">
      <ellipse cx="200" cy="199" rx="81" ry="24" fill="#132722"/>
      <rect x="154" y="95" width="92" height="104" fill="#324d4d"/>
      <ellipse cx="200" cy="95" rx="65" ry="20" fill="#82948c" stroke="#1a3b3a" stroke-width="9"/>
      <g stroke="#e6bd7e" stroke-width="11" stroke-linecap="round" fill="none">
      ${[139,155,171].map(y=>`<path class="owrap" d="M149 ${y} q51 23 102 0"/>`).join('')}
      <path class="olead" d="M149 139 Q115 174 200 228"/></g></svg>
      ${anchors.map(([x,y],i)=>`<button data-pull="${i}" style="left:${x}%;top:${y}%">${['↖','↑','↗'][i]}</button>`).join('')}
      <button class="ogrip" aria-label="缆绳末端">拉</button></div>`
    let step=0
    const grip=$('.ogrip'),knot=$('.oknot')
    const cue=()=>{
      const target=path[step]
      el.querySelectorAll('[data-pull]').forEach(b=>b.classList.toggle('hot',+b.dataset.pull===target))
      say(`第 ${step+1} 圈　拖动绳头到金色箭头，也可轻点箭头`)
    }
    const move=(x,y)=>{
      grip.style.left=x+'%';grip.style.top=y+'%'
      $('.olead').setAttribute('d',`M149 ${139+16*step} Q118 197 ${x*4} ${y*2.6}`)
    }
    function pull(i){
      if(i===path[step]){
        el.querySelectorAll('.owrap')[step].style.opacity=0
        if(++step===3)return finish(true)
        cue()
      }else say('绳圈还卡着，沿金色箭头的方向拉。')
      move(50,87)
    }
    el.querySelectorAll('[data-pull]').forEach(b=>b.onclick=()=>pull(+b.dataset.pull))
    grip.onpointerdown=e=>grip.setPointerCapture(e.pointerId)
    grip.onlostpointercapture=()=>move(50,87)
    grip.onpointermove=grip.onpointerup=e=>{
      if(!grip.hasPointerCapture(e.pointerId))return
      const r=knot.getBoundingClientRect()
      const x=100*(e.clientX-r.left)/r.width,y=100*(e.clientY-r.top)/r.height
      if(e.type==='pointerup')return pull(anchors.findIndex(([a,b])=>Math.hypot(a-x,b-y)<17))
      move(Math.max(5,Math.min(95,x)),Math.max(7,Math.min(92,y)))
    }
    cue()
  }else if(kind==='fengshan'){
    const order=n%2?[2,0,1]:[0,2,1],names=['左拱石','合龙石','右拱石']
    area.innerHTML=`<svg class="obridge" viewBox="0 0 420 245">
      <path d="M0 217 H420" stroke="#87b8b9" stroke-width="28"/>
      <path d="M5 142H79V210H5ZM341 142H415V210H341Z" fill="#7f918c"/>
      ${[0,1,2].map(i=>`<path data-slot="${i}" transform="rotate(${(i-1)*60} 210 210)" d="M112.5 41.125 A195 195 0 0 1 307.5 41.125 L276 95.685 A132 132 0 0 0 144 95.685 Z" fill="#153a3899" stroke="#f9edd6" stroke-width="3" stroke-dasharray="7 5"/>`).join('')}</svg>`
    let step=0
    const next=()=>say('先两侧，再合龙　·　请放入'+names[order[step]])
    tools.innerHTML=[1,2,0].map(i=>`<button data-stone="${i}">${names[i]}</button>`).join('')
    tools.querySelectorAll('button').forEach(b=>b.onclick=()=>{
      const i=+b.dataset.stone
      if(order[step]!==i)return say('这块还放不稳，先放'+names[order[step]]+'。')
      const slot=$(`[data-slot="${i}"]`)
      slot.setAttribute('fill',i===1?'#edbf79':'#c8beb0')
      slot.removeAttribute('stroke-dasharray')
      b.disabled=true
      if(++step===3)return finish(true)
      next()
    })
    next()
  }else{
    const focus=kind==='wushan'
    area.innerHTML='<div class="olens"><i></i></div>'
    tools.innerHTML=(focus?'<input type="range" data-focus min="0" max="100" value="8" aria-label="焦距">':'')+'<button data-shoot>按下快门</button>'
    const shoot=$('[data-shoot]')
    let ready=false
    const aim=ok=>{
      ready=ok
      shoot.dataset.ready=ok?'1':'0'
      $('.olens').classList.toggle('hit',ok)
    }
    if(focus){
      const slider=$('[data-focus]'),goal=[64,36,82,47][n%4]
      slider.oninput=()=>{
        const d=goal-Number(slider.value)
        aim(Math.abs(d)<=4)
        photo.style.filter='blur('+(ready?0:Math.abs(d)*.23)+'px)'
        say(ready?'轮廓清晰，按下快门记录吴山风光。':(d>0?'向右调焦 →':'← 向左调焦')+'　让远处的轮廓清晰起来')
      }
      slider.oninput()
      shoot.onclick=()=>ready?finish(true):slider.oninput()
    }else{
      const start=performance.now(),lens=$('.olens')
      lens.insertAdjacentHTML('beforeend','<b></b>')
      const sun=$('.olens b')
      say('等金色日轮进入中央圆环，再按下快门。')
      function tick(t){
        if(closed)return
        const d=Math.cos((t-start)*(.00082+.00011*(n%4)))*(n%2?-1:1)
        sun.style.left=50+39*d+'%'
        if(ready!==(Math.abs(d)<.34))aim(!ready)
        frame=requestAnimationFrame(tick)
      }
      frame=requestAnimationFrame(tick)
      shoot.onclick=()=>ready?finish(true):say('错过了，再等日轮靠近，快门变金色时拍摄。')
    }
  }
}
