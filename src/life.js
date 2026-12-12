import {validVisits,settleVisit} from './cities/visits.js'
import {validHomes} from "./home/design.js"
import {clamp} from './world.js'
import {shangchengV1,relocateV1} from './cities/shangcheng-v1.js'
export const familyOptions=['独自生活','与家人同住','二人世界','有儿女']
export const ageOK=(age,family)=>Number.isInteger(age)&&age>=6&&age<=90&&familyOptions.includes(family)&&(age>=18||family===familyOptions[1])&&(age>=22||family!==familyOptions[3])
export const rides=s=>['walk',...(s.age>=12?['bike']:[]),...(s.year>=2006&&s.age>=16?['ebike']:[])]
export const funds=(year,base)=>Math.sign(base)*Math.max(base?1:0,Math.round(Math.abs(base)*({1986:.035,2006:.42,2026:1}[year])))
export const clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
export function createLife({name,year,age,family},world){
  if(!ageOK(age,family)||typeof name!=="string"||name.trim().length>24||!name.trim()||year!==world.year)throw Error('请检查人物资料')
  return {name:name.trim(),year,age,family,area:world.id,mapVersion:world.version??1,pos:[...world.places.home.curb],day:1,minute:450,
    money:funds(year,560),mood:72,energy:100,mode:'walk',earned:0,bond:30,skill:0,
    visited:[],finished:[],journal:['在采荷安顿下来。'],house:'',yard:false,trips:0,photo:false}
}
export function validLife(s,world){
  const int=(v,m,n=1e9)=>Number.isSafeInteger(v)&&v>=m&&v<=n
  const text=(v,n)=>typeof v==='string'&&v.length>0&&v.length<=n
  const ids=(v,n)=>Array.isArray(v)&&v.length<=n&&v.every(x=>text(x,80)&&/^[a-z][a-z0-9_.-]*$/.test(x))
  return !!s&&text(s.name,24)&&ageOK(s.age,s.family)&&s.area===world.id&&s.year===world.year&&
  (s.mapVersion===undefined?1:s.mapVersion)===(world.version??1)&&
  Array.isArray(s.pos)&&s.pos.length===2&&s.pos.every(Number.isFinite)&&world.project(s.pos)?.d<2.5&&
  int(s.day,1)&&int(s.minute,0,1440)&&int(s.money,0)&&int(s.earned,0)&&int(s.mood,0,100)&&
  int(s.energy,0,100)&&int(s.bond,0,100)&&int(s.skill,0)&&int(s.trips,0)&&rides(s).includes(s.mode)&&
  ids(s.visited,2000)&&ids(s.finished,4000)&&Array.isArray(s.journal)&&s.journal.length<=80&&s.journal.every(x=>text(x,500))&&
  ['','flat','villa','house'].includes(s.house)&&(!s.house||s.age>=18)&&(!s.yard||!!s.house)&&typeof s.yard==='boolean'&&typeof s.photo==='boolean'&&validHomes(s)&&validVisits(s)
}
// A missing mapVersion identifies the original grid, even if a position
// happens to coincide with a street on the replacement map. The store
// validates the returned data against the current map before exposing it.
export function migrateLife(s,world){
  const version=s?.mapVersion===undefined?1:s.mapVersion
  if(version===(world.version??1))return s
  if(version!==1||world.version!==2||world.id!=='hangzhou.shangcheng'||world.year!==2026)return null
  const old=shangchengV1()
  if(!validLife(s,old))return null
  return {...s,mapVersion:2,pos:relocateV1(s.pos,world)}
}
export function record(s,note){
  s.journal.unshift('第'+s.day+'天 '+clock(s.minute)+'　'+note)
  s.journal.length=Math.min(s.journal.length,80)
}
export function reason(s,a) {
  if(a.round&&a.roundIndex!==(s.rounds?.[a.round]||0))return '本轮已结算'
  if(a.round&&a.roundIndex>=1e9||a.gain&&s.bag?.[a.gain]>=1e9)return '已达到上限'
  if(s.minute+a.minutes>1350)return '时间不足，先回家休息'
  if(s.money+(a.money||0)<0)return '余额不足'
  if(s.energy+(a.energy||0)<0)return '体力不足，先歇一歇'
  if(a.use&&!s.bag?.[a.use])return '随身物品不足'
  if(a.story&&s.finished.includes(a.story))return '已经经历过这个故事'
  if((a.buy||a.sell||a.yard)&&s.age<18)return '成年后才能办理'
  if(a.buy&&s.house)return '先出售现有住房'
  if(a.yard&&(!s.house||s.yard))return '暂时不能加建'
  if(a.sell&&!s.house)return '没有可出售的住房'
  return ''
}
export function act(s,a){
  const error=reason(s,a);if(error)throw Error(error)
  s.minute+=a.minutes
  s.money+=a.money||0
  s.earned+=Math.max(0,a.sell?0:a.money||0)
  for(const key of ['energy','mood','bond'])s[key]=clamp(s[key]+(a[key]||0),0,100)
  if(a.story)s.finished.push(a.story)
  if(a.job)s.skill++
  settleVisit(s,a)
  if(a.photo)s.photo=true
  if(a.visit&&!s.visited.includes(a.visit))s.visited.push(a.visit)
  if(a.buy)s.house=a.buy
  if(a.yard)s.yard=true
  if(a.sell){s.house='';s.yard=false;if(s.homes)delete s.homes.plot}
  record(s,a.note)
}
export function sleep(s,world){
  const cost=Math.min(s.money,funds(s.year,s.family==='独自生活'?22:32))
  s.money-=cost;s.day++;s.minute=420;s.energy=100;s.mood=clamp(s.mood+6,0,100)
  s.pos=[...world.places.home.curb];s.mode='walk'
  record(s,'在采荷醒来，昨天的日用开销 ¥'+cost+'。')
}
export function choices(s,p){
  const money=n=>funds(s.year,n),adult=s.age>=18,acts=[]
  if(p.job)acts.push({label:adult?p.job:'完成街坊观察手记',job:true,money:money(adult?p.pay+Math.min(72,s.skill*12):60),minutes:adult?180:90,energy:adult?-24:-10,mood:-3,note:adult?p.job+'，领到了工钱。':'写完观察手记，领到了家里的零用钱。'})
  const alone=s.family===familyOptions[0]
  acts.push({label:p.id==='home'&&alone?'煮碗片儿川':p.visit,minutes:45,energy:p.id==='home'?25:-5,mood:14,bond:p.id==='home'&&!alone?12:0,visit:p.id,note:p.note})
  if(p.id==='home')acts.push({label:alone?'邀邻居来喝茶':'陪家人翻相册',minutes:60,energy:10,mood:10,bond:14,note:alone?'邻居说，湖滨码头旁有个拍合影的好位置。':'相册的最后一页，还缺一张新的湖边合影。'})
  if(p.id==='hubin')acts.push({label:alone?'坐一趟游船':'带家人乘游船',sail:true,money:-money(alone?35:65),minutes:75,mood:28,bond:12,visit:p.id,note:'船过三潭，远山慢慢挪到了身后。'})
  if(p.id==='plot'&&adult){
    if(!s.house){
      for(const [type,label,cost] of [['house','造一间粉墙瓦舍',820],['villa','造一座江南小院',1160],['flat','买下社区现房',990]])acts.unshift({label,buy:type,money:-money(cost),minutes:type==='flat'?45:160,energy:-10,mood:16,note:label+'，领到了新钥匙。'})
    }else{
      if(!s.yard)acts.unshift({label:'加建花园和凉亭',yard:true,money:-money(160),minutes:80,energy:-8,mood:18,note:'新栽的花树慢慢有了影子。'})
      acts.push({label:'出售这处新居',sell:true,money:money(({house:740,villa:1050,flat:900})[s.house]+(s.yard?110:0)),minutes:40,note:'签好了转让单，采荷的家还在。'})
    }
  }
  return acts
}
