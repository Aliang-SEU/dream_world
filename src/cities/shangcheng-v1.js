// Frozen projection data from the original 2026 release. Only its roads,
// paths and place nodes are needed. No artwork, economy or stories live here.
import {dist,lengthOf,makeDistrict,mix} from '../world.js'

const nodes={
  a:[-33,-32], b:[-17,-32], c:[0,-32], d:[17,-32], plot:[34,-32], f:[51,-32],
  hubin:[-33,-16], in77:[-17,-16], g:[0,-16], home:[17,-16], h:[34,-16], i:[51,-16],
  j:[-33,0], hefang:[-25,0], hutang:[-13,0], k:[0,0], market:[17,0], theatre:[34,0],
  wushan:[-33,16], damanong:[-17,16], station:[0,16], l:[17,16], m:[-33,32], fengshan:[-17,32],
  n:[-1,27], o:[46,-7], p:[-40,9], q:[-36,-6], r:[-37,-22], s:[-38,-32],
  t:[-33,42], u:[-9,34]
}
const roads=[
  ["a","b","c","d","plot","f"],
  ["hubin","in77","g","home","h","i"],
  ["j","hefang","hutang","k","market","theatre"],
  ["wushan","damanong","station","l"],
  ["m","fengshan","n","l","theatre","o","i"],
  ["a","hubin","j","wushan","m","t","u","fengshan"],
  ["b","in77","hutang","damanong","fengshan"],
  ["c","g","k","station","n"],
  ["d","home","market","l"],
  ["plot","h","theatre"],
  ["f","i"]
]
const paths=[["s","r","hubin","q","j","p","wushan"]]
const places=["home","hubin","in77","hefang","hutang","damanong","wushan","station","market","fengshan","theatre","sun","plot"]
  .map(id=>id==='sun'?{id,node:'o'}:{id})
let original
export function shangchengV1(){
  if(!original)original=makeDistrict({
    id:'hangzhou.shangcheng',version:1,years:[2026],nodes,roads,paths,places,bus:[]
  },2026)
  return original
}

// On a named stretch prefer its own endpoints, even when a cross street
// offers a slightly shorter path to some other landmark.
function anchors(old,edge){
  const line=(edge.path?paths:roads).find(row=>row.some((a,i)=>a===edge.a&&row[i+1]===edge.b))
  const i=line.indexOf(edge.a), left=line.slice(0,i+1).reverse(), right=line.slice(i+1)
  const onLine=ids=>{
    let distance=0
    for(let i=0;i<ids.length;i++){
      if(i)distance+=dist(nodes[ids[i-1]],nodes[ids[i]])
      const place=old.places[ids[i]==='o'?'sun':ids[i]]
      if(place)return {id:place.id,distance}
    }
  }
  const a=onLine(left),b=onLine(right)
  if(a&&b)return [a,b]

  // On the outskirts, take the closest landmark reached from each end.
  // On a dead end there may be only one such landmark.
  let start,end
  for(const {id,point} of Object.values(old.places)){
    const u=lengthOf(old.route(edge.u,point)),v=lengthOf(old.route(edge.v,point))
    if(u<=v&&(!start||u<start.distance))start={id,distance:u}
    if(v<u&&(!end||v<end.distance))end={id,distance:v}
  }
  return [start,end]
}

function along(route,fraction){
  let remaining=lengthOf(route)*fraction
  for(let i=1;i<route.length;i++){
    const length=dist(route[i-1],route[i])
    if(length>0&&remaining<=length)return mix(route[i-1],route[i],remaining/length)
    remaining-=length
  }
  return [...route.at(-1)]
}

export function relocateV1(pos,world){
  const old=shangchengV1()
  const arrival=id=>[...(world.places[id].curb??world.places[id].point)]
  // Match the old interaction radius. Check both centre-line arrivals
  // and the curb arrivals introduced in the later v1 releases.
  const nearby=Object.values(old.places).find(p=>dist(p.point,pos)<3.5)
  if(nearby)return arrival(nearby.id)
  const edge=old.project(pos)
  const [a,b]=anchors(old,edge)
  if(!a||!b)return arrival((a||b).id)
  const progress=(a.distance+dist(edge.u,edge.point))/(a.distance+edge.len+b.distance)
  const path=world.route(world.places[a.id].point,world.places[b.id].point)
  return along(path,progress)
}
