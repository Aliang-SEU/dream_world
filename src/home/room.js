import * as T from 'three'
import { catalog, layouts } from './plans.js'
import { shell } from './shell.js'
import { furniture } from './furniture.js'

// Pre-baked ambient occlusion in local coordinates. Each foot has a narrow
// core and a softer penumbra, and the raised frame casts a wider, fainter
// shadow. All lobes for an item are drawn as one transparent mesh.
function contact(kind) {
  const positions = [], colors = [], indices = []
  const sides = [-1, 1]
  const y = kind === 'rug' ? .001 : .017
  const { w, d } = catalog[kind]
  function shade(x, z, width, depth, blur, opacity, corner = .025) {
    const a = width / 2, b = depth / 2, r = Math.min(corner, a, b)
    const center = positions.length / 3
    positions.push(x, y, z)
    colors.push(1, 1, 1, opacity)
    const count = 20
    for (const [spread, density] of [[0, .96], [.22, .68], [.54, .245], [1, 0]]) {
      const start = positions.length / 3
      const radius = r + spread * blur
      for (let i = 0; i < count; i++) {
        const section = Math.floor(i / 5), angle = (section + (i % 5) / 4) * Math.PI / 2
        const dx = (section < 2 ? 1 : -1) * (a-r) + radius * Math.sin(angle)
        const dz = (section === 1 || section === 2 ? -1 : 1) * (b-r) + radius * Math.cos(angle)
        positions.push(x+dx, y, z+dz)
        colors.push(1, 1, 1, density * opacity)
        const j = start+i, k = start+(i+1)%count
        if (!spread) indices.push(center, j, k)
        else indices.push(j-count, j, k, j-count, k, k-count)
      }
    }
  }
  function foot(x, z, radius = .023) {
    shade(x, z, radius*2, radius*2, radius*2.35, .53, radius)
  }
  function seat(x, z) {
    shade(x, z, .29, .28, .219, .119, .138)
    for (const sx of sides) for (const sz of sides) foot(x + .196*sx, z + .193*sz, .018)
  }
  switch (kind) {
    case 'rug':
      shade(0, 0, 2.402, 1.675, .046, .246)
      break
    case 'sofa':
      shade(0, -.009, w-.247, d-.157, .246, .273, .116)
      for (const sx of sides) for (const sz of sides) foot(sx*1.064, sz*.349, .036)
      break
    case 'table':
      shade(0, 0, 1.308, .567, .392, .095, .177)
      for (const sx of sides) for (const sz of sides) {
        seat(.369*sx, .464*sz)
        foot(.698*sx, .286*sz, .027)
      }
      break
    case 'desk':
      shade(0, -.209, 1.181, .385, .298, .104)
      shade(-.476, -.22, .351, .486, .139, .323)
      for (const s of sides) foot(.623, -.2 + .263*s, .019)
      seat(.13, .269)
      break
    case 'cabinet':
      shade(0, -.011, 1.382, .373, .188, .26)
      for (const sx of sides) for (const sz of sides) foot(.713*sx, .186*sz, .018)
      break
    case 'bed': case 'single':
      shade(0, 0, w-.179, 1.909, .265, .334, .069)
      shade(0, -.974, w-.023, .106, .093, .345)
      break
    case 'lamp': case 'plant': case 'coffee': {
      const diameter = {lamp:.318, plant:.273, coffee:.359}[kind]
      shade(0, 0, diameter, diameter, .105, .386, diameter/2)
      if (kind==='coffee') shade(0, 0, .779, .387, .225, .119, .189)
      break
    }
    case 'toilet':
      shade(0, -.049, .297, .519, .157, .345, .146)
      break
    default:
      shade(0, -.019, w-.097, d-.092, .177, .307, .034)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  geo.setIndex(indices)
  const mat = new T.MeshBasicMaterial({
    color: 0x2b211a, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false,
  })
  const obj = new T.Mesh(geo, mat)
  obj.name = 'contact-shadow'
  obj.userData.kind = 'contact-shadow'
  obj.renderOrder = -1
  obj.raycast = () => {}
  return obj
}

/** A ready-positioned editable item. A quarter turn is positive about +Y. */
export function furnishing(item) {
  const group = furniture(item.kind, item.finish)
  group.traverse(o => { o.userData.itemId = item.id })
  group.userData.kind = item.kind
  group.add(contact(item.kind))
  group.position.set(item.x, 0, item.z)
  group.rotation.y = (item.r ?? 0) * Math.PI / 2
  return group
}

/** The same northwest origin and metre scale as the editor and the save file. */
export function buildRoom(design) {
  const plan = layouts.find(l => l.id === design.layout)
  if (!plan) throw new RangeError('找不到这个户型')
  const root = new T.Group()
  root.name = 'home-' + plan.id
  root.userData.layout = plan.id
  root.add(shell(plan, design.finishes))
  for (const item of design.items ?? plan.items) root.add(furnishing(item))
  return root
}

/** Detach and release one editable item or a whole room, including shared maps. */
export function disposeRoom(group) {
  const resources = new Set()
  group.removeFromParent()
  group.traverse(o => {
    if (o.geometry) resources.add(o.geometry)
    const mats = Array.isArray(o.material) ? o.material : [o.material]
    for (const mat of mats) {
      if (!mat) continue
      resources.add(mat)
      for (const value of Object.values(mat)) if (value?.isTexture) resources.add(value)
    }
  })
  for (const res of resources) res.dispose()
}
