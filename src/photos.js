import photos from 'district:photos'
export const photosByKind=Object.fromEntries(photos.map(p=>[p.kind,p]))
export const album=['chenghuang','lake','in77','mixc','umbrella','hutang','gate','station','moon','sun','pier','city'].map(k=>photosByKind[k]).filter(Boolean)
export function picture(place){return place?.id==='hubin'?photosByKind.pier:photosByKind[place?.kind]}

// The same decoded photo is used for the terrace and its close-up. Keep
// only these four on-demand images. A failed download may be retried.
const views={hubin:'pier',wushan:'city',fengshan:'gate',sun:'sun'}
const ready=new Map()
export function outdoorPhoto(room){
  if(!Object.hasOwn(views,room))return
  if(!ready.has(room)){
    const img=new Image()
    img.alt=''
    img.src=photosByKind[views[room]].file
    ready.set(room,img.decode().then(()=>img).catch(err=>{
      ready.delete(room)
      throw err
    }))
  }
  return ready.get(room)
}
