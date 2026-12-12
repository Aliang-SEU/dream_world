import {scores} from './piano-scores.js'
import {esc} from '../icons.js'

// Local sheet music is independent of life saves. Store only the three
// editable fields and an identifier. Never deserialize model or audio data.
const KEY='dream_world.piano.compositions.v1'
const LIMIT=24
const pitches=[60,62,64,65,67,69,71,72]
const defaults={title:'',notation:'',tempo:90}
function parse(text){
  if(typeof text!=='string'||text.length>512)throw Error('简谱最多 512 个字符。')
  if(/[^1-8\s|\-]/u.test(text))throw Error('只能使用数字 1 到 8、空格、换行、竖线和短横线。')
  const notes=[]
  let beats=0
  for(const token of text.replace(/[\s|]/gu,'')){
    if(token==='-'){
      if(!notes.length)throw Error('请先写一个音，再用短横线延长。')
      const last=notes[notes.length-1]
      if(last.beats>=8)throw Error('单个音最多持续 8 拍。')
      last.beats++
    }else notes.push({midi:pitches[Number(token)-1],beats:1})
    if(notes.length>128)throw Error('每首最多 128 个音。')
    if(++beats>256)throw Error('每首最多 256 拍。')
  }
  if(!notes.length)throw Error('至少写一个音。')
  return {notes,beats}
}
function normalise(entry){
  if(!entry||typeof entry.id!=='string'||!/^own-[a-z0-9-]{1,60}$/.test(entry.id))throw Error('曲目编号无效。')
  if(typeof entry.title!=='string'||!entry.title.trim()||entry.title.length>24||
    /[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(entry.title))throw Error('请填写 1 到 24 个字符的纯文字曲名。')
  if(!Number.isInteger(entry.tempo)||entry.tempo<50||entry.tempo>160)throw Error('速度应为每分钟 50 到 160 拍的整数。')
  const {notes}=parse(entry.notation)
  return {id:entry.id,title:entry.title.trim(),tempo:entry.tempo,notation:entry.notation.trim(),
    credit:'我的创作',level:notes.length<=24?'入门':'进阶',notes,accompaniment:[]}
}
function read(text){
  if(text===null)return []
  if(typeof text!=='string'||text.length>48000)throw Error('曲库过大。')
  const records=JSON.parse(text)
  if(!Array.isArray(records)||records.length>LIMIT)throw Error('曲库格式无效。')
  const songs=records.map(normalise)
  if(new Set(songs.map(s=>s.id)).size!==songs.length)throw Error('曲目编号重复。')
  return songs
}
const btn=(id,text,cls='')=>`<button type="button" data-lib="${id}" class="${cls}">${text}</button>`
export function createLibrary(onChoose){
  const songs=scores.map(s=>({...s,notes:s.notes.map(n=>({...n})),accompaniment:s.accompaniment.map(n=>({...n}))}))
  const n=songs.length
  let storage,baseline,notice='',locked=false
  try{
    storage=window.localStorage
    baseline=storage.getItem(KEY)
  }catch{storage=null;notice='浏览器限制了本地存储，新曲仅本次演奏有效。'}
  if(storage)try{songs.push(...read(baseline))}catch{
    locked=true;notice='本机曲谱数据无法读取，已保留原文件。内置曲目仍可演奏。'
  }
  let active=0,screen='list',disposed=false,draft={...defaults}
  const root=document.createElement('dialog')
  root.className='piano-library'
  root.setAttribute('aria-label','杭州大剧院曲库')
  const find=sel=>root.querySelector(sel)
  const message=text=>{find('.pl-warning').textContent=text}
  function saveEdits(next){
    if(locked)return false
    if(storage){
      try{
        if(storage.getItem(KEY)!==baseline){
          message('本机曲库已在其他页面更改，请重新进入演奏页。')
          return false
        }
        const serialized=JSON.stringify(next.map(({id,title,notation,tempo})=>({id,title,notation,tempo})))
        storage.setItem(KEY,serialized)
        baseline=serialized
      }catch{
        message('本地存储已满或受限。尚未保存，请先复制简谱。')
        return false
      }
    }
    songs.splice(n,songs.length-n,...next)
    return true
  }
  function page(id,title,content,sub='杭州大剧院　/　钢琴'){
    screen=id
    root.innerHTML=`<header><div><small>${sub}</small><h2>${title}</h2></div>
      ${btn('close','×','pl-close')}</header>
      <div class="pl-body">${content}</div>
      <p class="pl-warning" role="status" aria-live="polite"></p>`
    find('[data-lib=close]').setAttribute('aria-label','关闭曲库')
    if(notice)message(notice)
    root.scrollTop=0
  }
  function list(){
    const items=songs.map((s,i)=>{
      const custom=i>=n
      return `<div class="pl-row">
        <button type="button" data-song="${i}" aria-pressed="${i===active}">
          <i>${String(i+1).padStart(2,'0')}</i>
          <span><b>${esc(s.title)}</b><small>${esc(s.credit)}</small></span>
          <span class="pl-meta">${esc(s.level)}<small>${s.notes.length} 音</small></span>
        </button>
        ${custom?`<button type="button" data-copy="${i}" aria-label="复制${esc(s.title)}的简谱">复制</button>
          <button type="button" data-delete="${i}" aria-label="删除${esc(s.title)}">删除</button>`:''}
      </div>`
    })
    page('list','曲库',`
      <div class="pl-group"><b>剧院选曲</b>${locked?'':btn('write','＋ 写简谱','pl-gold')}</div>
      <div class="pl-list">${items.slice(0,n).join('')}</div>
      <div class="pl-group"><b>我的曲谱</b><small>${songs.length-n} / ${LIMIT}</small></div>
      <div class="pl-list pl-custom">${items.slice(n).join('')||'<p>写下第一首旋律，保留在这个浏览器里。</p>'}</div>`)
    if(root.open)find('[data-song="'+active+'"]')?.focus({preventScroll:true})
  }
  function measure(){
    const note=find('[name=notation]').value
    try{
      const {notes,beats}=parse(note)
      find('.pl-measure').textContent=notes.length+' 音　'+beats+' 拍'
    }catch(e){find('.pl-measure').textContent=note.trim()?e.message:'每首最多 128 个音，256 拍。'}
  }
  function write(){
    page('write','写简谱',`<form>
      <div class="pl-fields">
        <label>曲名<input name="title" autocomplete="off" maxlength="24" placeholder="比如　湖上新雨"></label>
        <label>每分钟拍数<input name="tempo" type="number" inputmode="numeric" min="50" max="160" step="1"></label>
      </div>
      <label>旋律<textarea name="notation" spellcheck="false" maxlength="512" rows="4" placeholder="1 3 5 6 | 5 3 2 -"></textarea></label>
      <p class="pl-measure" aria-live="polite"></p>
      <div class="pl-pad">${'12345678|-'.split('').map(k=>btn('key',k)).join('')}</div>
      <p>1 到 8 从中央 C 弹到高八度 C，每个数字一拍。用 | 分小节，- 把前一个音延长一拍，最多延到 8 拍。空格和换行不占拍。</p>
      <div class="pl-actions">${btn('back','返回曲库')}${btn('save',storage?'保存并演奏':'本次演奏','pl-gold')}</div>
      </form>`, '我的曲谱　/　仅存本机')
    for(const key of Object.keys(draft))find('[name='+key+']').value=draft[key]
    measure()
    find('[name=title]').focus()
  }
  function readDraft(){
    draft={title:find('[name=title]').value,notation:find('[name=notation]').value,tempo:Number(find('[name=tempo]').value)}
  }
  function compose(){
    readDraft()
    if(songs.length-n>=LIMIT)return message('最多可保存 '+LIMIT+' 首自编曲，请先删除一首。')
    let newSong
    try{
      newSong=normalise({...draft,id:'own-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)})
    }catch(e){message(e.message);return}
    if(!saveEdits([...songs.slice(n),newSong]))return
    choose(songs.length-1)
    draft={...defaults}
  }
  function copy(i){
    page('copy','复制简谱',`<label>${esc(songs[i].title)}　·　${songs[i].tempo} BPM
      <textarea readonly rows="4" aria-label="简谱"></textarea></label>
      <p>可将简谱复制到自己的笔记里。</p>
      <div class="pl-actions">${btn('back','返回曲库')}${btn('clipboard','复制简谱','pl-gold')}</div>`)
    find('textarea').value=songs[i].notation
    find('textarea').select()
  }
  async function clipboard(){
    const box=find('textarea')
    box.select()
    try{
      await navigator.clipboard.writeText(box.value)
      if(box.isConnected)message('已复制简谱。')
    }catch{if(box.isConnected)message('已选中简谱，请长按或使用系统复制快捷键。')}
  }
  function remove(i){
    page('delete','删除这首曲子？',`<p>将从本机曲库删除《${esc(songs[i].title)}》。删除后无法恢复。</p>
      <div class="pl-actions">${btn('back','取消')}${btn('confirm','确认删除','pl-gold')}</div>`)
    find('[data-lib=confirm]').dataset.index=String(i)
    find('[data-lib=back]').focus()
  }
  function confirmDelete(i){
    if(i<n||!songs[i])return
    if(!saveEdits(songs.slice(n).filter((_,j)=>j+n!==i)))return
    if(i<=active)choose(i===active?0:active-1)
    else list()
  }
  function choose(i){
    if(!songs[i])return
    active=i
    close()
    onChoose(i)
  }
  function open(index){
    if(disposed||root.open)return
    active=Number.isInteger(index)&&songs[index]?index:0
    list()
    document.body.append(root)
    root.showModal()
    if(active>=n)find('[data-song="'+active+'"]').scrollIntoView({block:'nearest'})
  }
  function close(){
    if(!root.open)return
    if(screen==='write')readDraft()
    root.close()
    root.remove()
  }
  function dispose(){
    disposed=true
    close()
    root.replaceChildren()
  }
  root.onsubmit=e=>{e.preventDefault();if(screen==='write')compose()}
  root.oninput=e=>{if(e.target.name==='notation')measure()}
  root.oncancel=e=>{e.preventDefault();close()}
  root.onkeydown=root.onkeyup=root.onkeypress=e=>{e.stopPropagation()}
  root.onclick=e=>{
    e.stopPropagation()
    const b=e.target.closest('button')
    if(!b||!root.contains(b))return
    const a=b.dataset
    if(a.song!==undefined)return choose(+a.song)
    if(a.delete!==undefined)return remove(+a.delete)
    if(a.copy!==undefined)return copy(+a.copy)
    switch(a.lib){
      case 'close':close();break
      case 'back':if(screen==='write')readDraft();list();break
      case 'write':write();break
      case 'save':compose();break
      case 'confirm':confirmDelete(+a.index);break
      case 'clipboard':clipboard();break
      case 'key':{
        const box=find('[name=notation]')
        if(box.value.length-box.selectionEnd+box.selectionStart>=512)return message('简谱最多 512 个字符。')
        box.setRangeText(b.textContent,box.selectionStart,box.selectionEnd,'end')
        measure()
      }
    }
  }
  return {songs,open,close,dispose,get visible(){return root.open}}
}
