import * as T from 'three'

// Convert colour groups to one geometry per prototype. All repeated street
// furniture, trees and building types share geometry and instance buffers.
export function baked(group){
  group.updateMatrixWorld()
  const meshes=[]
  let count=0
  group.traverse(o=>{if(o.isMesh){meshes.push(o);count+=o.geometry.attributes.position.count}})
  const pos=new Float32Array(count*3),normal=new Float32Array(count*3),color=new Uint8Array(count*3)
  let offset=0
  for(const m of meshes){
    const geo=m.geometry
    if(geo.index)throw Error('模型需要非索引顶点')
    geo.applyMatrix4(m.matrixWorld)
    const {position:p,normal:n}=geo.attributes,c=m.material.color
    pos.set(p.array,offset);normal.set(n.array,offset)
    for(let j=0;j<p.count;j++){
      color[offset++]=Math.round(c.r*255);color[offset++]=Math.round(c.g*255);color[offset++]=Math.round(c.b*255)
    }
    geo.dispose()
  }
  const geom=new T.BufferGeometry()
  for(const [key,a] of Object.entries({position:pos,normal,color}))geom.setAttribute(key,new T.BufferAttribute(a,3,key==='color'))
  return geom
}
