// This layer knows about neighbourhood data and transport, not WebGL or UI.
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
export const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
export function makeDistrict(data,year,patches=[]){
  if(!data.years.includes(year)) throw Error('未知开局年份')
  const nodes=data.nodes,places={},edges=[],links={},overrides=new Map()
  for(const p of patches){
    if(p.district!==data.id || !p.years.includes(year))continue
    if(overrides.has(p.slot))throw Error('同一年代建筑覆盖冲突 '+p.slot)
    if(!data.places.some(o=>o.id===p.slot))throw Error('建筑编号无效 '+p.slot)
    overrides.set(p.slot,p.changes)
  }
  for(const raw of data.places){
    if(year<(raw.since||0))continue
    const p={...raw,...raw.eras?.[year],...overrides.get(raw.id)}
    if(places[p.id] || (!p.door&&!nodes[p.node||p.id]) || p.id!==raw.id)throw Error('无效地点 '+raw.id)
    p.point=nodes[p.node||p.id]
    places[p.id]=p
  }
  for(const id of Object.keys(nodes)) links[id]=[]
  for(const [streets,path] of [[data.roads,false],[data.paths,true]]){
    for(const [index,line] of streets.entries())for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i],u=nodes[a],v=nodes[b],len=dist(u,v)
      links[a].push([b,len,path]);links[b].push([a,len,path])
      const name=data.streetNames?.[index+(path?data.roads.length:0)]||''
      edges.push({a,b,u,v,len,path,name})
    }
  }
  // Street queries run on each steering step. Check nearby edges first,
  // falling back to the full district for points far from the network.
  const cells=new Map(),cell=x=>Math.floor(x/8)
  for(const edge of edges){
    const {u,v}=edge
    for(let x=cell(Math.min(u[0],v[0])-4);x<=cell(Math.max(u[0],v[0])+4);x++)
    for(let z=cell(Math.min(u[1],v[1])-4);z<=cell(Math.max(u[1],v[1])+4);z++){
      const id=x*65536+z
      if(!cells.has(id))cells.set(id,[])
      cells.get(id).push(edge)
    }
  }
  function nearest(pos,bus,subset){
    const [x,z]=pos
    let best=Infinity,edge,px,pz
    for(const e of subset){
      if(bus&&e.path)continue
      const {u,v,len}=e,dx=v[0]-u[0],dz=v[1]-u[1]
      const t=clamp(((x-u[0])*dx+(z-u[1])*dz)/(len*len),0,1)
      const tx=u[0]+t*dx,tz=u[1]+t*dz,d=(x-tx)**2+(z-tz)**2
      if(d<best){best=d;edge=e;px=tx;pz=tz}
    }
    return edge&&{...edge,point:[px,pz],d:Math.sqrt(best)}
  }
  function project(pos,bus=false){
    const subset=cells.get(cell(pos[0])*65536+cell(pos[1]))
    const local=subset&&nearest(pos,bus,subset)
    return local&&local.d<4?local:nearest(pos,bus,edges)
  }
  function route(start,dest,bus=false){
    const s=project(start,bus),t=project(dest,bus)
    if(s.a===t.a&&s.b===t.b)return [s.point,t.point]
    const costs={},prev={},left=new Set(Object.keys(nodes))
    for(const id of [s.a,s.b])costs[id]=dist(nodes[id],s.point)
    while(left.size){
      let here
      for(const id of left)if(id in costs&&(!here||costs[id]<costs[here]))here=id
      if(!here)break
      left.delete(here)
      for(const [next,w,path] of links[here]){
        if(path&&bus)continue
        if(costs[here]+w<(costs[next]??Infinity)){
          costs[next]=costs[here]+w;prev[next]=here
        }
      }
    }
    const to=id=>(costs[id]??Infinity)+dist(nodes[id],t.point)
    let cur=to(t.a)<to(t.b)?t.a:t.b
    if(!Number.isFinite(to(cur)))throw Error('无法通行')
    const pts=[t.point]
    while(cur){pts.unshift(nodes[cur]);cur=prev[cur]}
    return [s.point,...pts]
  }
  for(const p of Object.values(places)){
    if(p.door){
      const door=project(p.at)
      if(door.d>9||Object.values(places).some(q=>q!==p&&q.point&&dist(q.point,door.point)<3.5))throw Error('请另选临街地块 '+p.id)
      p.point=door.point
    }
    // Keep pathfinding nodes at the junction, but arrive on the pavement.
    p.curb=p.curb||p.point
    if(dist(p.curb,p.point)>=3.5||project(p.curb).d>=2.5)throw Error('入口不在临街范围内 '+p.id)
  }
  const stops=data.bus.filter(id=>places[id])
  return {id:data.id,version:data.version||1,circuits:data.circuits,lots:data.lots||[],year,places,nodes,links,edges,project,route,stops}
}
export const lengthOf=path=>path.slice(1).reduce((n,p,i)=>n+dist(p,path[i]),0)
