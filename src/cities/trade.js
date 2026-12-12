const trades={
  damanong:['大马弄菜场','配菜过秤','装袋交付',weigh],
  market:['四季青 · 布衣坊','沿线缝衣','剪线收针',sew],
  station:['杭州站 · 城站','帮旅客找车次','指给旅客',departures]
}

export function playTrade(kind,round,done,cancel){
  const [place,title,action,setup]=trades[kind]
  const dialog=document.createElement('dialog')
  dialog.className='trade'
  dialog.dataset.kind=kind
  dialog.setAttribute('aria-label',title)
  dialog.innerHTML=`<div class="trade-frame">
    <header><div><small>${place}　/　第 ${round+1} 回</small><h2>${title}</h2></div>
    <button type="button" data-exit>退出　×</button></header>
    <p class="trade-task"></p><div class="trade-work"></div>
    <div class="trade-tools"></div>
    <footer><span role="status"></span><button type="button" data-check>${action}</button></footer></div>`
  const get=s=>dialog.querySelector(s)
  let ended=false
  function finish(success){
    if(ended)return
    ended=true
    if(dialog.open)dialog.close()
    dialog.remove()
    if(success)done()
    else cancel()
  }
  const hint=text=>get('[role=status]').textContent=text
  const task=text=>get('.trade-task').textContent=text
  const check=setup(round,get('.trade-work'),get('.trade-tools'),task,hint)
  get('[data-exit]').onclick=()=>finish(false)
  get('[data-check]').onclick=()=>{if(check())finish(true)}
  dialog.onkeydown=dialog.onkeyup=e=>e.stopPropagation()
  dialog.oncancel=e=>{e.preventDefault();finish(false)}
  dialog.onclose=()=>finish(false)
  document.body.append(dialog)
  dialog.showModal()
}

const produce=[
  [200,'番茄','<circle cx="24" cy="28" r="17" fill="#d65c3c"/><path fill="#43683c" d="M21 12l5-9 2 8 10 1-9 4-2 5-6-6-10-1z"/><path d="M13 26q1-6 6-6" fill="none" stroke="#ffb67c" stroke-width="3"/>'],
  [100,'青菜','<path fill="#4b8452" d="M19 36Q-6 17 9 12Q19 -1 27 8Q49 1 41 26L30 37Z"/><path fill="#dbe5a5" d="M13 17Q27 31 24 10Q24 35 37 17L29 43H17Z"/>'],
  [50,'胡萝卜','<path fill="#e68931" d="M5 45Q8 30 20 13Q38 9 37 27Q22 40 5 45"/><path fill="#4b8452" d="M28 15L30 2L34 12L45 3L39 16L47 19L35 22Z"/><path stroke="#c56325" stroke-width="2" d="M16 22l7 4m-12 4l7 4"/>']
]
const veggie=art=>`<svg aria-hidden="true" viewBox="0 0 48 48">${art}</svg>`

function weigh(round,work,tools,task,hint){
  const target=[500,650,450,550,700,350][round%6]
  task(`客人要 ${target} 克配菜。点下方蔬菜放到秤上，凑够分量再装袋。`)
  work.innerHTML='<div class="trade-pan"></div><div class="trade-scale"><span>净重</span><strong></strong><span>克</span></div>'
  tools.innerHTML=produce.map(([g,name,art])=>`<button data-grams="${g}">${veggie(art)}<span>${name}<br>${g} 克</span></button>`).join('')+
    '<button data-undo>取回<br>一份</button>'
  const bag=[]
  let weight=0
  function update(){
    weight=bag.reduce((sum,i)=>sum+produce[i][0],0)
    work.querySelector('.trade-pan').innerHTML=bag.map(i=>veggie(produce[i][2])).join('')
    work.querySelector('strong').textContent=weight
    tools.querySelector('[data-undo]').disabled=!bag.length
    const diff=target-weight
    hint(diff===0?'分量正好，可以装袋了。':diff>0?`还差 ${diff} 克`:`多了 ${-diff} 克，取回一份试试。`)
  }
  tools.querySelectorAll('[data-grams]').forEach((button,i)=>{
    button.onclick=()=>{if(weight<target)bag.push(i);update()}
  })
  tools.querySelector('[data-undo]').onclick=()=>{bag.pop();update()}
  update()
  return ()=>{update();return weight===target}
}

function sew(round,work,tools,task,hint){
  const patterns=[[53,35,58,41,65,46],[34,51,68,68,51,34],[68,37,65,52,29,51],[48,67,46,29,48,67]]
  const path=patterns[round%patterns.length].map((y,i)=>[9+i*16.4,y])
  task('按数字顺序缝合布边。沿虚线拖动，或逐个点针脚。')
  work.innerHTML=`<div class="trade-fabric">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <polyline points="${path.join(' ')}" stroke="#fff5db88" stroke-dasharray="5 6"/>
    <polyline stroke="#ffcd76"/></svg>
    ${path.map(([x,y],i)=>`<button data-stitch="${i}" style="left:${x}%;top:${y}%">${i+1}</button>`).join('')}
    <svg class="trade-needle" aria-hidden="true" viewBox="0 0 48 72">
      <path d="M15 0h18v18l-4 5v19H19V23l-4-5z" fill="#d1dfdf"/>
      <path d="M19 1h4v40h-4z" fill="#f7fcfc"/>
      <path d="M14 27h20v12H14z" fill="#b58448"/>
      <circle cx="30" cy="33" r="3.5" fill="#ffe5aa"/>
      <path d="M22 40h4l-1 26-1 5-1-5z" fill="#f9e9c5"/>
      <path d="M1 2q21 8 22 62" stroke="#ffcd76" stroke-width="1.8" fill="none"/>
    </svg></div>`
  tools.innerHTML='<button data-undo>拆回一针</button>'
  const cloth=work.firstElementChild
  const points=[...cloth.querySelectorAll('button')]
  let count=0
  function update(){
    points.forEach((button,i)=>button.className=i<count?'sewn':i===count?'active':'')
    const needle=cloth.querySelector('.trade-needle')
    needle.style.display=count<points.length?'block':'none'
    if(count<points.length){
      needle.style.left=points[count].style.left
      needle.style.top=points[count].style.top
    }
    cloth.querySelector('polyline:last-child').setAttribute('points',path.slice(0,count).join(' '))
    tools.firstElementChild.disabled=!count
    hint(count===points.length?'针脚齐了，可以收针。':`已缝 ${count} / ${points.length} 针，下一针是 ${count+1}。`)
  }
  function stitch(i){
    if(i===count)count++
    update()
  }
  points.forEach((button,i)=>button.onclick=()=>stitch(i))
  cloth.onpointerdown=e=>{
    if(e.button!==0)return
    cloth.setPointerCapture(e.pointerId)
    const index=points.indexOf(e.target)
    if(index>=0)stitch(index)
  }
  cloth.onpointermove=e=>{
    if(!cloth.hasPointerCapture(e.pointerId)||count>=points.length)return
    const box=points[count].getBoundingClientRect()
    if(Math.hypot(e.clientX-box.left-box.width/2,e.clientY-box.top-box.height/2)<26)stitch(count)
  }
  tools.firstElementChild.onclick=()=>{if(count)count--;update()}
  update()
  return ()=>{update();return count===points.length}
}

function departures(round,work,tools,task,hint){
  const rows=[['G 02','上海虹桥','09:15'],['D 11','南京南','09:35'],['K 36','宁波','10:05'],['D 28','南京南','10:40'],['G 56','上海虹桥','11:20']]
  const goal=[2,1,4,3,0][round%5]
  const [,city,time]=rows[goal]
  task(`旅客要坐 ${time} 开往${city}的车。上下拖动金框，对准对应车次。`)
  work.innerHTML=`<div class="trade-board"><div><span>模拟车次</span><span>终到站</span><span>开车时间</span></div>
    ${rows.map(row=>`<button>${row.map(value=>`<span>${value}</span>`).join('')}</button>`).join('')}</div>`
  tools.innerHTML='<button data-prev>↑ 上一班</button><button data-next>↓ 下一班</button>'
  const list=[...work.querySelectorAll('button')]
  let current=0
  function select(index){
    current=(index+rows.length)%rows.length
    list.forEach((button,i)=>button.setAttribute('aria-pressed',i===current))
    hint('当前选中　'+rows[current][0])
  }
  list.forEach((button,i)=>button.onclick=()=>select(i))
  const board=work.firstElementChild
  function read(e){
    const box=list[0].getBoundingClientRect()
    select(Math.min(rows.length-1,Math.max(0,Math.floor((e.clientY-box.top)/box.height))))
  }
  board.onpointerdown=e=>{
    if(e.button!==0||!e.target.closest('button'))return
    board.setPointerCapture(e.pointerId)
    read(e)
  }
  board.onpointermove=e=>{if(board.hasPointerCapture(e.pointerId))read(e)}
  tools.firstElementChild.onclick=()=>select(current-1)
  tools.lastElementChild.onclick=()=>select(current+1)
  work.parentElement.onkeydown=e=>{
    if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();select(current+(e.key==='ArrowUp'?-1:1))}
  }
  select(0)
  return ()=>{
    if(current===goal)return true
    hint(rows[current][1]===city?'终点对了，再看看开车时间。':'终点不对，再看一眼车票。')
    return false
  }
}
