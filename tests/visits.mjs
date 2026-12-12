import {test} from 'node:test'
import assert from 'node:assert/strict'
import {district} from './district.mjs'
import {createLife,validLife,reason,act,sleep} from '../src/life.js'
import {createLocalStore} from '../src/local.js'
import {mainSpot,rooms,mementos,outing,validVisits} from '../src/cities/visits.js'
import {furnitureAction} from '../src/home/activities.js'
import {designFor} from '../src/home/design.js'

const world=district(2026)
const person=(age=26,family=age<18?'与家人同住':'独自生活')=>createLife({name:'荷叶',age,year:2026,family},world)
const store=()=>createLocalStore(s=>validLife(s,world),null)
const task=(s,id,index=1)=>outing(s,world.places[id],index)
const resume=s=>store().parseJSON(store().exportJSON(s))
const kitchens=(s,where)=>designFor(s,where).items.filter(i=>i.kind==='kitchen')
const places=['mixc','in77','hefang','hutang','damanong','market','station','theatre','hubin','wushan','fengshan','sun']
const firstPay={market:115,station:101,damanong:96,hefang:106,in77:126}
const prize={market:'silk',damanong:'veg',hefang:'umbrella'}

function blocked(s,a,why=/.+/){
  const before=structuredClone(s)
  assert.match(reason(s,a),why)
  assert.throws(()=>act(s,a),why)
  assert.deepEqual(s,before,'拒绝活动不能改变时间、进度、余额或物品')
}

test('上城 12 处常设体验都有主活动与两个独立的次要互动',()=>{
  assert.deepEqual(new Set(Object.keys(rooms)),new Set(places))
  assert.deepEqual(new Set(Object.keys(mainSpot)),new Set(places))
  assert.deepEqual(new Set(Object.keys(mementos)),new Set(Object.values(prize)))
  for(const id of places){
    assert.equal(world.places[id].room,id)
    const s=person()
    s.energy=60
    const actions=[0,1,2].map(i=>task(s,id,i))
    assert.equal(new Set(actions.map(a=>a.label)).size,3)
    for(const a of actions){
      assert.equal(a.visit,id)
      assert.ok(a.label&&a.note)
    }
    for(const a of [actions[0],actions[2]])act(s,a)
    assert.equal(s.minute,480)
    assert.equal(s.energy,66)
    assert.equal(s.mood,80)
    assert.equal(s.money,560)
    assert.deepEqual(s.visited,[id])
    assert.deepEqual(s.rounds??{},{})
    assert.deepEqual(s.bag??{},{})
  }
})

for(const id of places)test(rooms[id]+' 每次完成结算一次，重新进入可再玩',()=>{
  const s=person(),before=structuredClone(s)
  const a=task(s,id)
  assert.deepEqual(s,before,'查看任务、未完成退出都不能结算')
  assert.equal(a.label,mainSpot[id])
  assert.equal(a.round,id)
  assert.equal(a.roundIndex,0)
  assert.equal(!!a.sail,id==='hubin')
  const paid=Object.hasOwn(firstPay,id)
  const amount=paid?firstPay[id]:id==='hubin'?-35:0
  assert.equal(!!a.job,paid)
  assert.equal(reason(s,a),'')
  act(s,a)
  assert.equal(s.money,before.money+amount)
  assert.equal(s.earned,Math.max(0,amount))
  assert.equal(s.skill,paid?1:0)
  assert.equal(s.minute,before.minute+(paid?90:25))
  assert.equal(s.energy,before.energy-(paid?12:3))
  assert.equal(s.mood,before.mood+(paid?3:10))
  assert.deepEqual(s.visited,[id])
  assert.deepEqual(s.rounds,{[id]:1})
  assert.deepEqual(s.bag??{},prize[id]?{[prize[id]]:1}:{})
  assert.ok(s.journal[0].includes(a.note))
  const restored=resume(s)
  assert.deepEqual(restored,s)
  blocked(restored,a,/本轮已结算/)
  const again=task(restored,id)
  assert.equal(again.roundIndex,1)
  act(restored,again)
  assert.equal(restored.money,before.money+2*amount+(paid?6:0))
  assert.deepEqual(restored.rounds,{[id]:2})
  assert.deepEqual(restored.visited,[id])
  assert.deepEqual(restored.finished,[])
  if(prize[id])assert.equal(restored.bag[prize[id]],2)
  assert.ok(validLife(restored,world))
})

test('四季青取绸料，隔天河坊街绘伞，读档后在湖滨橱窗交付，物品用尽后恢复普通任务',()=>{
  const s=person()
  act(s,task(s,'market'))
  sleep(s,world)
  assert.deepEqual(s.bag,{silk:1})
  const paint=task(s,'hefang')
  assert.equal(paint.use,'silk')
  assert.equal(paint.gain,'umbrella')
  assert.equal(paint.mood,11)
  act(s,paint)
  assert.deepEqual(s.bag,{silk:0,umbrella:1})
  assert.equal(task(s,'hefang').use,undefined)
  const next=resume(s)
  const window=task(next,'in77')
  assert.equal(window.use,'umbrella')
  assert.equal(window.money,126+12+36)
  assert.equal(window.mood,13)
  act(next,window)
  assert.equal(next.bag.umbrella,0)
  assert.equal(next.earned,115+106+6+126+12+36)
  assert.deepEqual(next.rounds,{market:1,hefang:1,in77:1})
  assert.equal(task(next,'in77').use,undefined)
  assert.equal(task(next,'in77').money,126+18)
  blocked(next,window)
  assert.equal(s.bag.umbrella,1,'导入后消费不应改动原存档')
})

test('大马弄的菜可以带到采荷和新居做饭，每次消耗一份，吃完后恢复原菜谱',()=>{
  const s=person(29,'与家人同住')
  s.house='villa'
  for(const where of ['home','plot']){
    const [kitchen]=kitchens(s,where)
    assert.ok(kitchen)
    assert.equal(furnitureAction(s,where,kitchen.id).money,-8)
    act(s,task(s,'damanong'))
    const meal=furnitureAction(s,where,kitchen.id)
    assert.match(meal.label,/时蔬/)
    assert.equal(meal.use,'veg')
    const before=structuredClone(s)
    act(s,meal)
    assert.equal(s.bag.veg,0)
    assert.equal(s.minute,before.minute+25)
    assert.equal(s.money,before.money)
    assert.equal(s.energy,Math.min(100,before.energy+25))
    assert.equal(s.bond,before.bond+5)
    assert.equal(s.rounds.damanong,before.rounds.damanong)
    blocked(s,meal,/物品/)
    const fallback=furnitureAction(s,where,kitchen.id)
    assert.equal(fallback.money,-8)
    assert.equal(fallback.use,undefined)
  }
  assert.deepEqual(resume(s),s)
})

test('6 岁和 17 岁可体验并传递物品，不领取工资和花伞奖金，18 岁可工作',()=>{
  for(const age of [6,17]){
    const s=person(age)
    for(const id of ['market','hefang','in77',...places.filter(k=>!['market','hefang','in77'].includes(k))]){
      const a=task(s,id)
      assert.equal(a.job,false)
      assert.equal(a.minutes,25)
      assert.equal(a.money,id==='hubin'?-65:0)
      act(s,a)
    }
    assert.deepEqual(s.bag,{silk:0,umbrella:0,veg:1})
    assert.equal(s.money,560-65)
    assert.equal(s.earned,0)
    assert.equal(s.skill,0)
    assert.equal(s.visited.length,places.length)
    assert.deepEqual(s.rounds,Object.fromEntries(places.map(id=>[id,1])))
    assert.deepEqual(resume(s),s)
  }
  const adult=person(18)
  adult.skill=50
  assert.equal(task(adult,'market').money,115+36)
  assert.equal(task(adult,'theatre').job,false)
})

test('缺钱、缺体力、超时和缺少原料都不能提前消耗物品、计次或发工资',()=>{
  for(const [family,cost] of [['独自生活',35],['二人世界',65]]){
    const s=person(26,family)
    s.money=cost-1
    const cruise=task(s,'hubin')
    blocked(s,cruise,/余额/)
    s.money=cost;act(s,cruise)
    assert.equal(s.money,0)
    assert.equal(s.rounds.hubin,1)
  }
  const s=person()
  s.bag={silk:1}
  const paint=task(s,'hefang')
  blocked({...s,energy:11},paint,/体力/)
  blocked({...s,minute:1261},paint,/时间/)
  blocked({...s,bag:{}},paint,/物品/)
  s.energy=12;s.minute=1260
  act(s,paint)
  assert.equal(s.minute,1350)
  assert.equal(s.energy,0)
  assert.deepEqual(s.bag,{silk:0,umbrella:1})
})

test('不带 rounds 和 bag 的旧档可以继续生活，单次故事与重复活动互不覆盖',()=>{
  const legacy=person()
  delete legacy.rounds;delete legacy.bag
  legacy.pos=[...world.nodes.home]
  const s=resume(legacy)
  assert.deepEqual(s,legacy)
  const story={story:'hangzhou.window',visit:'in77',minutes:15,money:18,note:'布置好橱窗。'}
  act(s,story);act(s,task(s,'in77'))
  const restored=resume(s)
  blocked(restored,story,/已经经历/)
  act(restored,task(restored,'in77'))
  assert.deepEqual(restored.finished,['hangzhou.window'])
  assert.deepEqual(restored.rounds,{in77:2})
  assert.deepEqual(restored.visited,['in77'])
})

test('非法地点、物品和计数被拒绝，损坏的导入不会覆盖完好存档',()=>{
  const saved=person(),db=store()
  act(saved,task(saved,'market'))
  assert.ok(db.save('auto',saved))
  const record=JSON.parse(db.exportJSON(saved))
  for(const [key,id] of [['rounds','market'],['bag','silk']]){
    for(const value of [null,0,[],true,'1',{unknown:1},{[key==='bag'?'market':'silk']:1},
      ...[-1,.1,1e9+1,false,{},'1',null,NaN,Infinity].map(n=>({[id]:n}))]){
      const malformed={...saved,[key]:value}
      assert.equal(validVisits(malformed),false)
      assert.equal(validLife(malformed,world),false)
      assert.equal(db.save('auto',malformed),false)
      assert.throws(()=>db.parseJSON(JSON.stringify({...record,data:malformed})))
      assert.deepEqual(db.read('auto'),saved)
    }
  }
})

test('合法上限的存档不会因下一次领取物品或增加计数而损坏',()=>{
  for(const edge of [{rounds:{market:1e9}},{bag:{silk:1e9}}]){
    const s=resume({...person(),...edge})
    const a=task(s,'market')
    blocked(s,a,/上限/)
    assert.deepEqual(resume(s),s)
  }
})
