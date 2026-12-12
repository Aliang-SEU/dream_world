import {icon as I} from '../icons.js'
import {layouts,catalog,roomAt,firstFit,canPlace,quarterTurn} from './plans.js'
import {designFor,planFor,homeNames,quote,finishes,template,layoutFees,MAX_ITEMS} from './design.js'
import {createStage} from './stage.js'

const tabs={plans:'户型',surfaces:'墙面与地板',goods:'家具'}
const colors={
  wall:['#f2eee5','#dfcdb5','#9daa98','#8b9fa7','#c08670','#515955'],
  floor:['#cda979','#7a533d','#dbd9d2','#aaa59c','#708988'],
  furniture:['#d9c7aa','#544c49','#365b50']
}
const area=l=>Math.round(l.width*l.depth)+' ㎡'
const button=(id,html,css='',attr='')=>'<button type="button" data-edit="'+id+'" class="'+css+'" '+attr+'>'+html+'</button>'
const choice=(id,html,css,on)=>button(id,html,css,'aria-pressed="'+!!on+'"')
const control=(id,icon,text)=>button(id,I(icon),'','aria-label="'+text+'" title="'+text+'"')
const clone=obj=>JSON.parse(JSON.stringify(obj))
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const plansText={studio:'独立餐厅',couple:'双卧室',family:'带阳台'}
function planMap(l){
  const rooms=l.rooms.map(r=>'<rect x="'+r.x+'" y="'+r.z+'" width="'+r.w+'" height="'+r.d+'" fill="'+(r.id==='living'?'#d9c8a4':r.id==='bath'?'#adc5be':'#f2eedf')+'"/>').join('')
  let doors=''
  for(const r of l.rooms)for(const d of r.doors){
    const ns=d.side==='N'||d.side==='S',x=r.x+(ns?d.at-d.width/2:d.side==='W'?0:r.w)
    const z=r.z+(!ns?d.at-d.width/2:d.side==='N'?0:r.d)
    doors+='<path stroke="#f9f7f0" d="M'+x+' '+z+(ns?'h':'v')+d.width+'"/>'
  }
  return '<svg class="plan-map" viewBox="-.2 -.2 '+(l.width+.4)+' '+(l.depth+.4)+'" stroke="currentColor" stroke-width=".17" aria-hidden="true">'+rooms+doors+'</svg>'
}
function swatches(kind,value){
  return '<div class="swatches '+kind+'">'+finishes[kind].map((name,i)=>choice(kind+':'+i,
    '<i style="--sample:'+colors[kind][i]+'">'+(value===i?I('check'):'')+'</i>'+name,'swatch',value===i)).join('')+'</div>'
}
function frame(where,s){
  return '<div class="design-stage">'+
    '<header><div class="design-heading">'+control('exit','back','返回生活')+'<div><small>杭州　/　上城</small><h2>'+homeNames[where]+'</h2></div></div>'+
    '<div class="design-tools">'+control('undo','undo','撤销')+control('redo','redo','重做')+'</div></header>'+
    '<canvas aria-label="立体户型，点击房间或拖动家具"></canvas>'+
    '<div class="stage-bottom"><div class="design-info"></div><div class="design-tools">'+button('flat',I('eye')+'俯视')+control('turn','rotate','转动视角')+
    control('out','minus','缩小')+control('in','plus','放大')+control('reset','target','视角复位')+'</div></div>'+
    '<div class="design-toast" role="status" hidden></div></div>'+
    '<aside><div class="design-caption"><span>住宅设计</span><small>'+I('cash')+' ¥'+s.money+'</small></div>'+
    '<nav>'+Object.entries(tabs).map(([id,n])=>button('tab:'+id,n)).join('')+'</nav>'+
    '<section class="design-scroll"></section><footer><div><small>本次花费</small><strong></strong></div>'+
    button('save','确认装修'+I('next'),'apply')+'</footer></aside>'+
    '<div class="design-overlay" hidden><div role="alertdialog" aria-modal="true"></div></div>'
}

export function openEditor({s,where,save,exit}){
  const saved=s.homes?.[where]
  const start=designFor(s,where)
  const root=document.createElement('dialog')
  root.className='design'
  root.setAttribute('aria-label',homeNames[where]+' · 住宅设计')
  root.innerHTML=frame(where,s)
  document.body.append(root);root.showModal()
  const find=selector=>root.querySelector(selector)
  const get=id=>find('[data-edit="'+id+'"]')
  const section=find('.design-scroll'),overlay=find('.design-overlay'),toast=find('.design-toast')
  let draft=clone(start),tab='plans',active='living',selected='',timer,stage
  let seq=1000
  const undo=[],redo=[]
  const current=()=>draft.items.find(i=>i.id===selected)
  const tell=text=>{
    toast.hidden=false;toast.textContent=text;clearTimeout(timer)
    timer=setTimeout(()=>toast.hidden=true,2800)
  }
  function select(item,roomId){
    tab=item?'goods':'surfaces'
    selected=item?.id||''
    active=item?roomAt(planFor(draft),item.x,item.z).id:roomId
    refresh()
  }
  function layoutsPanel(){
    return '<h3>选择户型<small>'+(saved?'更换含样板家具':'首次选户型免费')+'</small></h3><div class="plan-list">'+
      layouts.map(l=>choice('plan:'+l.id,planMap(l)+'<span><b>'+l.name+'</b><small>'+area(l)+'　'+plansText[l.id]+'</small></span>'+
        (draft.layout===l.id?I('check'):saved&&saved.layout!==l.id?'<em>¥'+layoutFees[l.id]+'</em>':''),'plan-row',draft.layout===l.id)).join('')+'</div>'+
      '<div class="design-pair">'+button('clear','清空家具')+button('restore','恢复样板')+'</div>'+
      '<p>换户型会重新布置房间，可以撤销。点地板换材质，拖动家具调整位置。</p>'
  }
  function roomsPanel(l){
    return '<div class="room-list">'+l.rooms.map(r=>choice('room:'+r.id,r.name,'',active===r.id)).join('')+'</div>'
  }
  function surfacesPanel(l){
    const f=draft.finishes[active]
    return roomsPanel(l)+'<h3>地板<small>每间 ¥24</small></h3>'+swatches('floor',f.floor)+
      '<h3>墙面<small>每间 ¥12</small></h3>'+swatches('wall',f.wall)+
      '<p>点击上方房间名称或图中的地板，逐间选材。改回原样免收费用。</p>'
  }
  function goodsPanel(l){
    const item=current()
    const room=l.rooms.find(r=>r.id===active)
    const list=draft.items.filter(i=>roomAt(l,i.x,i.z).id===active)
    let body=roomsPanel(l)
    if(item){
      const c=catalog[item.kind]
      body+='<div class="selected-piece"><h3>'+c.name+'<small>'+c.w+' × '+c.d+' m　'+item.r*90+'°</small></h3>'+
        '<div class="design-pair">'+button('rotate',I('rotate')+'旋转 90°')+button('remove',I('close')+'移除')+'</div>'+
        swatches('furniture',item.finish)+'</div>'
    }
    return body+'<h3>添置到'+room.name+'<small>点选后可拖动</small></h3><div class="good-list">'+
      Object.entries(catalog).map(([kind,c])=>button('add:'+kind,c.name+'<small>¥'+c.price+'</small>')).join('')+'</div>'+
      (list.length?'<h3>房间内的家具<small>'+list.length+' 件</small></h3><div class="room-list">'+
      list.map((i,k)=>choice('piece:'+i.id,(k+1)+' · '+catalog[i.kind].name,'',selected===i.id)).join('')+'</div>':'')+
      '<p>移动、旋转、换色免费。移除旧家具不返现。地毯可以铺在家具下。</p>'
  }
  function refresh(keep=false){
    const l=planFor(draft),top=section.scrollTop
    const total=quote(saved,draft).total
    stage.display(draft,selected,tab==='plans'?'':active)
    find('.design-info').innerHTML='<b>'+l.name+'　'+area(l)+'</b><small>拖动转向　·　放大后可平移</small>'
    for(const key in tabs)get('tab:'+key).setAttribute('aria-pressed',String(key===tab))
    get('undo').disabled=!undo.length;get('redo').disabled=!redo.length
    section.innerHTML=tab==='plans'?layoutsPanel():tab==='surfaces'?surfacesPanel(l):goodsPanel(l)
    section.scrollTop=keep?top:0
    const cost=find('footer strong')
    cost.textContent='¥'+total;cost.classList.toggle('over',total>s.money)
    get('save').disabled=!!saved&&same(draft,saved)
    get('save').innerHTML=get('save').disabled?'已保存':('确认装修'+I('next'))
  }
  const snapshot=()=>({draft,active,selected,tab})
  function restore(snapshot){
    ;({draft,active,selected,tab}=snapshot)
    refresh()
  }
  function edit(next,context={},keep=false){
    if(!same(next,draft)){
      undo.push(snapshot());if(undo.length>60)undo.shift()
      redo.length=0
    }
    draft=next
    if(context.active)active=context.active
    if(context.tab)tab=context.tab
    if(context.selected!==undefined)selected=context.selected
    refresh(keep)
  }
  function move(item){
    const l=planFor(draft)
    if(!canPlace(l,draft.items,item))return tell('这里空间不足，先移到开阔处再试。')
    edit({...draft,items:draft.items.map(i=>i.id===item.id?item:i)},
      {tab:'goods',active:roomAt(l,item.x,item.z).id,selected:item.id})
  }
  function add(kind){
    if(draft.items.length>=MAX_ITEMS)return tell('每套房最多摆放 '+MAX_ITEMS+' 件家具')
    const pos=firstFit(planFor(draft),draft.items,kind,active)
    if(!pos)return tell('这个房间放不下，试试移开其他家具或换个房间。')
    const used=new Set([...start.items,...draft.items].map(i=>i.id))
    while(used.has('f'+seq))seq++
    const id='f'+seq++
    edit({...draft,items:[...draft.items,{id,kind,...pos,finish:0}]},{selected:id})
  }
  function ask(discard){
    const q=quote(saved,draft),l=planFor(draft)
    const pending=q.total>s.money
    const rows=[['更换户型',q.layout],['地板',q.floor],['墙面',q.wall],['新增家具',q.items]]
    const content=discard?'<h2>放弃这次修改？</h2><p>之前确认过的装修会保留。</p>':
      '<h2>'+homeNames[where]+'</h2><p>'+l.name+'　'+area(l)+'　'+draft.items.length+' 件家具</p>'+
      rows.map(([label,n])=>'<div class="bill"><span>'+label+'</span><b>¥'+n+'</b></div>').join('')+
      '<h3>合计 ¥'+q.total+'<span>'+(pending?'还差 ¥'+(q.total-s.money):'剩余 ¥'+(s.money-q.total))+'</span></h3>'+
      '<p>'+(pending?'余额不足，调整布置后再试。':'确认后从游戏余额扣款，并更新本机进度。')+'</p>'
    find('aside').inert=true;find('.design-stage').inert=true
    overlay.firstElementChild.innerHTML=content+'<div class="design-pair">'+button('cancel','继续设计')+
      (discard?button('discard','放弃修改','apply'):pending?'':button('pay','确认保存','apply'))+'</div>'
    overlay.hidden=false;get('cancel').focus()
  }
  function close(result){
    window.removeEventListener('keydown',shortcuts);clearTimeout(timer);stage.dispose();root.close();root.remove();exit(result)
  }
  function action(code){
    if(stage.busy)return
    const [id,key]=code.split(':')
    if(!overlay.hidden){
      if(id==='cancel'||id==='exit'){overlay.hidden=true;find('aside').inert=false;find('.design-stage').inert=false;get('exit').focus()}
      if(id==='discard')close(false)
      if(id==='pay'&&get('pay')){
        try{save(draft);close(true)}catch(e){action('cancel');tell(e.message)}
      }
      return
    }
    if(id==='exit')return same(draft,start)?close(false):ask(true)
    if(id==='save'&&!get('save').disabled)return ask(false)
    if(id==='undo'||id==='redo'){
      const [from,to]=id==='undo'?[undo,redo]:[redo,undo]
      if(from.length){to.push(snapshot());restore(from.pop())}
      return
    }
    if(['flat','turn','in','out','reset'].includes(id)){
      const flat=stage.controls(id)
      get('flat').innerHTML=I('eye')+(flat?'立体':'俯视')
      return
    }
    if(id==='tab'||id==='room'){
      if(id==='tab')tab=key
      else active=key
      selected='';return refresh()
    }
    if(id==='plan'&&key!==draft.layout){
      const next=key===start.layout?clone(start):template(key)
      return edit(next,{selected:'',active:'living'})
    }
    if(id==='restore')return edit(template(draft.layout),{selected:''})
    if(id==='clear')return edit({...draft,items:[]},{selected:''})
    if(id==='floor'||id==='wall'){
      const f=draft.finishes
      return edit({...draft,finishes:{...f,[active]:{...f[active],[id]:Number(key)}}},{},true)
    }
    if(id==='add')return add(key)
    if(id==='piece')return select(draft.items.find(i=>i.id===key))
    const item=current()
    if(!item)return
    if(id==='rotate')move(quarterTurn(planFor(draft),item))
    if(id==='furniture')move({...item,finish:Number(key)})
    if(id==='remove')edit({...draft,items:draft.items.filter(i=>i.id!==selected)},{selected:''})
  }
  root.onclick=e=>{
    const b=e.target.closest('button[data-edit]')
    if(b&&!b.disabled)action(b.dataset.edit)
    else if(e.target===overlay)action('cancel')
  }
  root.oncancel=e=>{e.preventDefault();action('exit')}
  function shortcuts(e){
    if(!overlay.hidden)return
    const key=e.key.toLowerCase()
    if((e.ctrlKey||e.metaKey)&&key==='z'){e.preventDefault();action(e.shiftKey?'redo':'undo')}
    if(e.metaKey||e.ctrlKey||stage.busy||!current())return
    if(key==='r')action('rotate')
    if(key==='delete'||key==='backspace'){e.preventDefault();action('remove')}
    const vector={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[key]
    if(vector){
      e.preventDefault()
      const item=current()
      move({...item,x:+(item.x+vector[0]*.05).toFixed(4),z:+(item.z+vector[1]*.05).toFixed(4)})
    }
  }
  try{
    stage=createStage(find('canvas'),{select,move,notify:tell})
    refresh()
    window.addEventListener('keydown',shortcuts)
  }catch(e){stage?.dispose();root.close();root.remove();throw e}
}
