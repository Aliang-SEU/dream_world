const place = {
  in77:['湖滨银泰 in77','橱窗换季'],
  hefang:['河坊街 · 伞铺','一伞春色'],
  hutang:['胡庆余堂','百子柜寻字'],
  theatre:['杭州大剧院','钱塘夜曲']
}
const row=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const pick=(list,r)=>list[r%list.length]
const colors=[['松绿','#32675d'],['陶红','#b25842'],['月白','#eee2cc'],['靛青','#414e6d'],['桂黄','#dca04e']]
const button=(id,text,extra='')=>`<button type="button" data-craft="${id}" ${extra}>${text}</button>`

export function playCraft(kind,round,done,cancel){
  const [address,title]=place[kind]
  const dialog=document.createElement('dialog')
  dialog.className='craft'
  dialog.dataset.kind=kind
  dialog.setAttribute('aria-label',title)
  dialog.innerHTML=`<div class="craft-frame">
    <header><div><small>${address}　/　第 ${round+1} 回</small><h2>${title}</h2></div>
      ${button('exit','退出　×','aria-label="退出体验"')}</header>
    <div class="craft-task" aria-live="polite"></div>
    <div class="craft-stage"></div>
    <div class="craft-tools"></div>
    <footer><span role="status"></span><b></b></footer></div>`
  const get=s=>dialog.querySelector(s)
  const stage=get('.craft-stage'),tools=get('.craft-tools')
  const task=text=>get('.craft-task').innerHTML=text
  const hint=text=>get('footer span').textContent=text
  const score=(n,max)=>get('footer b').textContent=n+' / '+max
  const timers=new Set()
  let disposed=false,won=false,audio
  const later=(fn,ms)=>{
    const id=setTimeout(()=>{timers.delete(id);if(!disposed)fn()},ms)
    timers.add(id)
  }
  function close(callback){
    if(disposed)return
    disposed=true
    timers.forEach(clearTimeout)
    audio?.close().catch(()=>{})
    dialog.close()
    dialog.remove()
    callback?.()
  }
  function finish(text){
    if(won)return
    won=true
    hint(text)
    dialog.classList.add('craft-won')
    const leave=get('[data-craft=exit]')
    leave.textContent='完成　✓'
    leave.setAttribute('aria-label','完成')
    later(()=>close(done),1050)
  }
  const exit=()=>close(won?done:cancel)
  let act,key
  function activate(target){
    const id=target?.dataset.craft
    if(id==='exit')exit()
    else if(!won&&id)act(...id.split(':'))
  }
  dialog.addEventListener('click',e=>activate(e.target.closest('[data-craft]')))
  dialog.addEventListener('cancel',e=>{e.preventDefault();exit()})
  dialog.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.key==='Escape'){e.preventDefault();exit();return}
    if(won||e.metaKey||e.ctrlKey||e.altKey)return
    if(e.target.matches('svg [data-craft]')&&['Enter',' '].includes(e.key)){
      e.preventDefault();activate(e.target)
    }else if(key&&key(e.key.toLowerCase(),e.repeat))e.preventDefault()
  })
  function palette(){
    tools.innerHTML='<div class="craft-colors">'+colors.map(([name,hex],i)=>
      button('color:'+i,`<i style="background:${hex}"></i>${name}`)).join('')+'</div>'
  }
  function choose(color){
    for(const el of tools.querySelectorAll('[data-craft^="color:"]'))el.setAttribute('aria-pressed',el.dataset.craft==='color:'+color)
  }

  if(kind==='in77'){
    const parts=['外套','长裤','手袋']
    const [theme,...wanted]=pick([
      ['春日湖畔',0,2,4],['落日余晖',1,3,2],['雨后龙井',2,0,1],
      ['钱塘夜色',3,2,0],['满城桂香',4,3,1],['雪后断桥',2,3,4]
    ],round)
    const outfit=wanted.map((n,i)=>(n+1+i)%colors.length)
    let active=0
    stage.innerHTML=`<svg class="craft-window" viewBox="0 0 640 420">
      <defs>
        <linearGradient id="cw-room"><stop stop-color="#94806c"/><stop offset=".33" stop-color="#e8d7ba"/><stop offset=".63" stop-color="#c6ae91"/><stop offset="1" stop-color="#846650"/></linearGradient>
        <linearGradient id="cw-shade"><stop stop-opacity=".28"/><stop offset=".3" stop-color="white" stop-opacity=".08"/><stop offset=".63" stop-opacity=".12"/><stop offset="1" stop-opacity=".35"/></linearGradient>
      </defs>
      <rect fill="url(#cw-room)" width="640" height="420"/>
      <path fill="#47382b" opacity=".22" d="M0 0H90L34 375H0ZM640 0H540L609 375H640Z"/>
      <path stroke="#765838" opacity=".32" fill="none" d="M121 374V139A196 167 0 0 1 513 139V374M128 374V139A189 160 0 0 1 506 139V374"/>
      <path fill="#b79d7b" d="M0 375H640V420H0Z"/>
      <ellipse cx="318" cy="391" rx="235" ry="16" fill="#44372f" opacity=".24"/>
      <rect x="138" y="383" width="210" height="12" rx="2" fill="#e3cbaa"/>
      <rect x="358" y="289" width="151" height="103" fill="#e3d7bb"/>
      <path fill="#b59e81" d="M358 289H395V392H358Z"/>
      <g fill="#b99570"><ellipse cx="243" cy="52" rx="24" ry="34"/><rect x="232" y="73" width="22" height="35"/></g>
      <path stroke="#312924" stroke-width="14" stroke-linecap="round" d="M217 377H198M268 377H288"/>
      <g data-craft="piece:1" role="button" tabindex="0" aria-label="长裤">
        <path id="cw-pants" d="M197 189H289L294 365L250 368L243 246L236 368L192 365Z"/>
        <use href="#cw-pants" fill="url(#cw-shade)"/><path d="M219 224L213 359M267 224L273 359" stroke="#0003" fill="none"/>
      </g>
      <g data-craft="piece:0" role="button" tabindex="0" aria-label="外套">
        <path id="cw-coat" d="M220 86L179 103Q167 107 164 135L148 219L174 224L192 148L191 226L236 222L243 196L253 222L295 226L294 148L312 224L338 219L322 135Q319 107 307 103L266 86Z"/>
        <use href="#cw-coat" fill="url(#cw-shade)"/>
        <path fill="#fff3de" d="M220 86Q243 106 266 86L243 164Z"/>
        <path fill="#0002" stroke="#0003" d="M220 86L201 112L218 116L208 124L242 165ZM266 86L285 112L268 116L278 124L244 165Z"/>
        <path stroke="#0004" stroke-width="4" d="M201 189L223 185M263 185L285 189"/>
        <g fill="#d5b16f"><circle cx="243" cy="171" r="3"/><circle cx="243" cy="187" r="3"/></g>
      </g>
      <g data-craft="piece:2" role="button" tabindex="0" aria-label="手袋">
        <path d="M408 221Q409 158 453 190Q462 198 462 221" stroke="#493327" stroke-width="8" fill="none"/>
        <path id="cw-bag" d="M389 215H481L491 287H379Z"/>
        <use href="#cw-bag" fill="url(#cw-shade)"/><path fill="#0003" d="M389 215L435 250L481 215Z"/><rect x="428" y="240" width="14" height="13" rx="2" fill="#e5c688"/>
      </g>
      <text x="435" y="126" font-family="Georgia,serif" text-anchor="middle" letter-spacing="4" font-size="28" fill="#514234">in77</text>
    </svg>`
    palette()
    function refresh(){
      const total=outfit.filter((n,i)=>n===wanted[i]).length
      score(total,3)
      task(`<strong>${theme}</strong>　`+parts.map((p,i)=>`<span class="${outfit[i]===wanted[i]?'craft-ok':''}">${p} · ${colors[wanted[i]][0]}${outfit[i]===wanted[i]?' ✓':''}</span>`).join('　'))
      ;['coat','pants','bag'].forEach((name,i)=>{
        get('#cw-'+name).setAttribute('fill',colors[outfit[i]][1])
        get('[data-craft="piece:'+i+'"]').classList.toggle('selected',i===active)
      })
      choose(outfit[active])
      hint('正在搭配'+parts[active]+'，点色样换色。点画面可切换单品。')
      if(total===3)finish('色调正合心意，橱窗布置好了。')
    }
    act=(op,id)=>{
      if(op==='piece')active=+id
      if(op==='color'){
        outfit[active]=+id
        if(+id===wanted[active])active=outfit.findIndex((n,i)=>n!==wanted[i])
        if(active<0)active=0
      }
      refresh()
    }
    refresh()
  }

  if(kind==='hefang'){
    const [flower,accent]=pick([['红梅','#b72c36'],['金桂','#da851d'],['白梨花','#fffbea'],['粉樱','#ffb7bd']],round)
    const sectors=new Set()
    let color=round%colors.length,count=0
    const point=a=>[210+189*Math.sin(a*Math.PI/4),210-189*Math.cos(a*Math.PI/4)]
    stage.innerHTML=`<svg class="craft-umbrella" viewBox="0 0 420 420">
      <defs>
        <radialGradient id="cu-veil"><stop stop-color="#513314" stop-opacity=".4"/><stop offset=".25" stop-color="#f9e7c9" stop-opacity=".09"/><stop offset=".88" stop-color="#edca84" stop-opacity=".15"/><stop offset="1" stop-color="#563619" stop-opacity=".34"/></radialGradient>
        <g id="cu-blossom">${row(5,i=>`<ellipse fill="${accent}" rx="6" ry="9" cy="-8" transform="rotate(${72*i})" stroke="#73352355"/>`)}<circle r="4" fill="#f3c152"/></g>
      </defs>
      ${row(8,i=>`<path tabindex="0" role="button" aria-label="伞面第${i+1}格" data-craft="sector:${i}" fill="#efe1c1" stroke="#926a43" stroke-width="2" d="M210 210L${point(i)}A189 189 0 0 1 ${point(i+1)}Z"/>`)}
      <g pointer-events="none">
        <circle cx="210" cy="210" r="189" fill="url(#cu-veil)"/>
        ${row(32,i=>`<path d="M210 201V21" transform="rotate(${i*11.25} 210 210)" stroke="#6035114d" stroke-width="1.2"/>`)}
        <circle cx="210" cy="210" r="185" fill="none" stroke="#684322" stroke-width="7"/>
        <circle cx="210" cy="210" r="175" fill="none" stroke="#fff0bb" stroke-width="1"/>
        <circle cx="210" cy="210" r="14" fill="#6d3820" stroke="#d39e53" stroke-width="4"/>
      </g>
      <g class="craft-print" pointer-events="none"></g>
    </svg>`
    palette();choose(color)
    task('给八片伞面着色，再印上三朵'+flower+'。')
    hint('点选颜料，轻触每片伞面。可以混搭颜色。')
    score(0,11)
    act=(op,id)=>{
      if(op==='color'){color=+id;choose(color);return}
      if(op!=='sector')return
      if(sectors.size<8){
        get('[data-craft="sector:'+id+'"]').setAttribute('fill',colors[color][1])
        sectors.add(id)
        if(sectors.size===8){
          task('轻触三片不同的伞面，印上'+flower+'。')
          tools.innerHTML='<div class="craft-stamp"><i style="background:'+accent+'"></i>'+flower+'花印</div>'
          hint('花印已经蘸好，挑三个位置吧。')
        }
      }else{
        const sector=get('[data-craft="sector:'+id+'"]')
        if(sector.dataset.printed)return hint('这片已有花印，换个位置试试。')
        sector.dataset.printed='yes'
        get('.craft-print').insertAdjacentHTML('beforeend',`<g transform="rotate(${+id*45+22.5} 210 210)"><path d="M177 48Q184 112 220 126M189 91L210 81" stroke="#4b332a" stroke-width="3" fill="none"/><use href="#cu-blossom" x="210" y="81"/><use href="#cu-blossom" transform="translate(220 126) scale(.7)"/></g>`)
        count++
        hint('再印'+(3-count)+'处。')
        if(count===3)finish('收笔，伞面上的花开了。')
      }
      score(sectors.size+count,11)
    }
  }

  if(kind==='hutang'){
    const cards=[
      ['陈皮','陈年柑橘的果皮'],['菊花','重阳赏菊，秋日盛放'],['茯苓','名字里有两个草字头'],['莲子','莲蓬里的种子'],
      ['山楂','裹上糖衣，常串成糖葫芦'],['薄荷','揉开叶片，有清凉香气'],['百合','名字寓意百年好合'],['桂圆','龙眼的别名'],
      ['桑叶','蚕宝宝爱吃的叶子'],['枸杞','小小的红果，常和菊花一同入茶'],['乌梅','颜色乌黑的梅子'],['荷叶','小荷才露尖尖角'],
      ['紫苏','带紫色的芳香叶片'],['麦冬','名字里有一种谷物和一个季节'],['金银花','花开初白，后转金黄'],['红枣','端午常包进粽子']
    ]
    let order=cards.map((_,i)=>i),n=0
    let seed=761+round
    for(let i=15;i>0;i--){
      seed=seed*16807%2147483647
      const j=seed%(i+1)
      ;[order[i],order[j]]=[order[j],order[i]]
    }
    const wanted=[0,7,12,3].map(i=>(i+round*3)%16)
    stage.innerHTML='<div class="craft-cabinet">'+order.map(i=>button('drawer:'+i,'<span>'+cards[i][0]+'</span><i></i>')).join('')+'</div>'
    tools.innerHTML='<div class="craft-slip">'+wanted.map(i=>'<span>'+cards[i][0]+'</span>').join('')+'</div>'
    function next(){
      score(n,4)
      if(n===4)return finish('四枚签条都找齐了。')
      task('找出「<strong>'+cards[wanted[n]][0]+'</strong>」　'+cards[wanted[n]][1])
      get('.craft-slip').children[n].classList.add('current')
    }
    hint('按纸签顺序，轻触柜面对应的名字。')
    act=(op,id)=>{
      if(op!=='drawer')return
      const node=get('[data-craft="drawer:'+id+'"]')
      if(+id!==wanted[n]){
        hint('这里写着「'+cards[id][0]+'」，再看看别处。')
        node.classList.add('miss')
        later(()=>node.classList.remove('miss'),350)
        return
      }
      node.classList.add('found')
      node.disabled=true
      get('.craft-slip').children[n].className='found'
      hint('找到了「'+cards[id][0]+'」。')
      n++;next()
    }
    next()
  }

  if(kind==='theatre'){
    const melody=pick(['1356532','2358213','5532165','3568523','8653212','1235651'],round)
    const notes=['Do','Re','Mi','Fa','Sol','La','Si','Do']
    const freq=[261.63,293.66,329.63,349.23,392,440,493.88,523.25]
    let index=0,demo=false
    stage.innerHTML=`<div class="craft-piano">
      <div class="craft-score">${[...melody].map(n=>'<span>'+n+'</span>').join('')}</div>
      <div class="craft-keys">${notes.map((name,i)=>button('key:'+(i+1),'<b>'+(i+1)+'</b><span>'+name+'</span>')).join('')}
      ${[1,2,4,5,6].map(i=>'<i style="left:'+12.5*i+'%"></i>').join('')}</div>
    </div>`
    tools.innerHTML=button('demo','▷　听一遍')+button('reset','从头弹起')
    task('依次弹出亮起的音符。')
    hint('点琴键或按数字键 1 到 8，自由掌握节奏。')
    function tone(n){
      const k=get('[data-craft="key:'+n+'"]')
      k.classList.add('playing')
      later(()=>k.classList.remove('playing'),175)
      try{
        audio??=new AudioContext()
        if(audio.state==='suspended')audio.resume().catch(()=>{})
        const t=audio.currentTime
        ;[1,2,3.005].forEach((partial,i)=>{
          const osc=audio.createOscillator(),g=audio.createGain()
          osc.frequency.value=freq[n-1]*partial
          g.gain.setValueAtTime(0,t)
          g.gain.linearRampToValueAtTime([.15,.045,.016][i],t+.008)
          g.gain.exponentialRampToValueAtTime(.0001,t+.94/(i+1))
          osc.connect(g);g.connect(audio.destination);osc.start(t);osc.stop(t+1)
        })
      }catch{hint('当前设备未开启声音，可以跟随亮键弹奏。')}
    }
    function refresh(){
      score(index,melody.length)
      ;[...get('.craft-score').children].forEach((el,i)=>el.className=i<index?'played':i===index?'current':'')
      dialog.querySelectorAll('.craft-keys button').forEach((el,i)=>el.classList.toggle('current',!demo&&i+1===Number(melody[index])))
      get('[data-craft=demo]').disabled=demo
      get('[data-craft=reset]').disabled=demo
    }
    act=(op,id)=>{
      if(demo)return
      if(op==='demo'){
        demo=true;refresh();hint('示范演奏中，请听旋律。')
        tone(+melody[0])
        ;[...melody].forEach((n,i)=>{if(i)later(()=>tone(+n),400*i)})
        later(()=>{demo=false;refresh();hint('轮到你了。')},melody.length*400)
      }else if(op==='reset'){index=0;refresh();hint('从头开始。')}
      else if(op==='key'){
        tone(+id)
        if(id!==melody[index])return hint('再试一次，下一音是 '+melody[index]+'。')
        index++;refresh()
        if(index===melody.length)finish('最后一个音，落在钱塘江面。')
        else hint('接下来弹 '+melody[index]+'。')
      }
    }
    key=(k,repeat)=>{
      if(/^[1-8]$/.test(k)){if(!repeat)act('key',k);return true}
      return false
    }
    refresh()
  }
  document.body.append(dialog)
  dialog.showModal()
  return ()=>close()
}
