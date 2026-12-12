import photos from 'district:photos'
export const photosByKind=Object.fromEntries(photos.map(p=>[p.kind,p]))
export const album=['chenghuang','lake','in77','umbrella','hutang','gate','station','moon','sun','pier','city'].map(k=>photosByKind[k]).filter(Boolean)
export function picture(place){return place?.id==='hubin'?photosByKind.pier:photosByKind[place?.kind]}
