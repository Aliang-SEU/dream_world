import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box2,Box3,Vector2} from 'three'
import {base,district,json,lots,overlays} from './district.mjs'
import {extendDistrict} from '../src/sites.js'
import {makeDistrict,mix} from '../src/world.js'
import {block} from '../src/blocks.js'
import {landmark} from '../src/landmarks.js'
import {garden} from '../src/garden.js'
import {rng} from '../src/ground.js'
import {pier,in77,umbrella} from '../src/cities/lakeside.js'
import {mixc} from '../src/cities/mixc.js'
import {nearWater} from '../src/cities/waters.js'

const world=district(2026)
const patch=await json('../../../examples/open-a-shop.json')
function bounds(model,[x,z],scale=1,angle=0){
  model.position.set(x,0,z)
  model.rotation.y=angle
  if(Array.isArray(scale))model.scale.set(...scale)
  else model.scale.setScalar(scale)
  const {min,max}=new Box3().setFromObject(model,true)
  return new Box2(new Vector2(min.x,min.z),new Vector2(max.x,max.z))
}
const footprints=new Map()
for(const l of world.lots){
  const box=bounds(block(l.kind,world.year,l.seed+59),[l.x,l.z],l.scale)
  // Include the paving in ground.js and the full-size example shop.
  for(const [x,z] of [[-4.108,-3.077],[4.108,3.506]])
    box.expandByPoint(new Vector2(l.x+x*l.scale[0],l.z+z*l.scale[2]))
  if(l.slot===patch.slot)box.union(bounds(landmark(patch.changes.kind,world.year),[l.x,l.z]))
  footprints.set(l.slot,box)
}

test('外观楼和茶馆的完整占地避开车道、人行道、步道及水系',()=>{
  const point=new Vector2()
  for(const {u,v,len,path,name} of world.edges){
    // Every point on the line is within .1 of a sample.
    const steps=Math.ceil(len/.2)
    for(let i=0;i<=steps;i++){
      point.set(...mix(u,v,i/steps))
      for(const [slot,box] of footprints)
        if(box.distanceToPoint(point)<(path?1.05:2.196)+.1)assert.fail(slot+' 压到 '+name)
    }
  }
  for(const [slot,box] of footprints){
    const {min,max}=box
    // A .4 grid with a .29 search radius covers the entire parcel.
    const nx=Math.ceil((max.x-min.x)/.4),nz=Math.ceil((max.y-min.y)/.4)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const x=min.x+(max.x-min.x)*i/nx,z=min.y+(max.y-min.y)*j/nz
      if(nearWater(x,z,.29))assert.fail(slot+' 压到河岸 '+[x,z])
    }
  }
})

test('街区楼房彼此分开，给地标、车站、玩家庭院和婺江路口留空',()=>{
  const fixed=new Map(),street=world.places.wujiang
  for(const p of Object.values(world.places)){
    if(p.street)continue
    if(p.id==='plot'){
      const [x,z]=p.at
      fixed.set(p.id,new Box2(new Vector2(x-6.5,z-4),new Vector2(x+6.5,z+4)))
      continue
    }
    const k=p.kind,model=({pier,in77,umbrella,mixc})[k]?.()??
      (['flat','villa','shop','office','lane'].includes(k)?block(k,world.year,59):landmark(k,world.year))
    fixed.set(p.id,bounds(model,p.at,p.scale,p.angle))
    if(world.stops.includes(p.id)){
      const [x,z]=p.point
      fixed.set(p.id+'站',p.id==='mixc'?bounds(garden('stop',rng(112)),[x-3.55,z-4.31],.52,-.51):bounds(garden('stop',rng(112)),[x+(p.id==='hefang'?2.9:-2.8),z-1.89],.65))
    }
  }
  const origin=new Vector2(...world.nodes.wujiang)
  const reserved=new Box2(new Vector2(-7,-3),new Vector2(7,10))
  for(const [slot,box] of footprints){
    for(const [id,other] of fixed)assert.ok(!box.intersectsBox(other),slot+' 与 '+id+' 重叠')
    fixed.set(slot,box)
    const local=new Box2()
    for(const x of [box.min.x,box.max.x])for(const z of [box.min.y,box.max.y])
      local.expandByPoint(new Vector2(x,z).sub(origin).rotateAround(new Vector2(),street.angle))
    assert.ok(!local.intersectsBox(reserved),slot+' 侵入婺江路站')
  }
})

test('采荷示例茶馆保留原地块编号，开门后可从家出发到达',()=>{
  const {data,replacements}=extendDistrict(base,lots,[...overlays,patch])
  const opened=makeDistrict(data,2026,replacements)
  const shop=opened.places[patch.id]
  assert.equal(opened.lots.length,world.lots.length-1)
  assert.equal(opened.project(shop.at).name,'庆春东路')
  assert.ok(opened.route(opened.places.home.point,shop.point).length>1)
})
