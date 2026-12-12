import { atelier } from '../landmarks.js'
import * as THREE from 'three'

// The opaque stone drum projects over a two-storey recessed corner entrance.
// Only quads explicitly tagged here receive samples from the 1280 × 960 street
// photograph. The back of the building and rooftop are architectural infill.
let mallUV
export function in77() {
  const b = atelier('in77'),
    { box, drum, ball, rod, quad, solid } = b
  const shell = 0xd2c9bb,
    reveal = 0x92887a,
    graphite = 0x343739,
    ebony = 0x1b1e23,
    silver = 0x97958d
  const tile = 0xd7d1c7,
    granite = 0x484b4e,
    pane = 0x253039,
    silk = 0x654350,
    poster = 0x767a80,
    shop = 0x352e32
  const radius = 2.884,
    cx = -3.01,
    cz = 0.289,
    end = 5.893,
    rear = -3.363,
    top = 5.808,
    ledge = 2.884
  const sides = [-1, 1],
    N = 24
  const arc = (t, y = 0, r = radius) => [cx - r * Math.cos((t * Math.PI) / 2), y, cz + r * Math.sin((t * Math.PI) / 2)]
  const outline = (y, p = 0) => [
    ...Array.from({ length: N + 1 }, (_, i) => arc(i / N, y, radius + p)),
    [end + p, y, cz + radius + p],
    [end + p, y, rear - p],
    [cx - radius - p, y, rear - p],
  ]
  const band = (c, lo, hi, p = 0, roof = c) => solid(c, outline(lo, p), outline(hi, p), roof)
  // Keep UVs alongside atelier's per-colour triangle lists. baked() preserves
  // the exact traversal order and positions but intentionally omits UVs.
  const atlas = new Map()
  function patch(c, a, d, y0, y1, src) {
    const [x, z] = a,
      [X, Z] = d
    quad(c, [x, y0, z], [X, y0, Z], [X, y1, Z], [x, y1, z])
    let uv = atlas.get(c)
    if (!uv) {
      uv = []
      atlas.set(c, uv)
    }
    const [tl, tr, br, bl] = src
    for (const [u, v] of [bl, br, tr, bl, tr, tl]) uv.push(u / 1280, 1 - v / 960)
  }
  function front(c, x0, x1, y0, y1, z, src) {
    patch(c, [x0, z], [x1, z], y0, y1, src)
  }
  function crop(x, y, X, Y) {
    return [
      [x, y],
      [X, y],
      [X, Y],
      [x, Y],
    ]
  }
  const fillet = (t) => {
    const [x, , z] = arc(t, 0, radius + 0.006)
    return [x, z]
  }
  const mural = [
    [558, 232],
    [684, 235],
    [684, 429],
    [558, 431],
  ]
  const line = (a, d, t) => a.map((x, i) => x + (d[i] - x) * t)
  const region = (corners, s, t) => [
    line(corners[0], corners[1], s),
    line(corners[0], corners[1], t),
    line(corners[3], corners[2], t),
    line(corners[3], corners[2], s),
  ]
  band(shell, ledge, top)
  band(graphite, ledge - 0.083, ledge, 0.013)
  band(ebony, ledge - 0.114, ledge - 0.084, -0.028)
  // Four repeats of the clean ceramic grid to wrap the curved corner. Exclude
  // the photographed lettering: the brushed-metal letters are raised geometry.
  for (let j = 0; j < N; j++)
    patch(tile, fillet(j / N), fillet((j + 1) / N), ledge + 0.002, top, region(mural, (j % 6) / 6, ((j % 6) + 1) / 6))
  const z = cz + radius
  for (let i = 0; i < 5; i++) {
    const a = cx + ((end - cx) * i) / 5,
      d = cx + ((end - cx) * (i + 1)) / 5
    front(tile, a, d, ledge, top, z + 0.006, mural)
  }
  for (const s of sides) {
    const x = s === 1 ? end + 0.008 : cx - radius - 0.008
    const frontZ = s === 1 ? z : cz
    const count = s === 1 ? 4 : 2
    for (let j = 0; j < count; j++) {
      const a = rear + ((frontZ - rear) * j) / count,
        d = rear + ((frontZ - rear) * (j + 1)) / count
      patch(tile, [x, s > 0 ? d : a], [x, s > 0 ? a : d], ledge, top, mural)
    }
  }
  // Perforated mechanical screen. Individual rails follow the same curve as
  // the pale stone below, revealing a darker service void behind them.
  band(ebony, top, top + 0.065, 0.018)
  band(0x575955, top + 0.066, 6.405, -0.174, 0x9c9b90)
  for (let i = 0; i < 11; i++) {
    const y = top + 0.079 + i * 0.055
    const p = outline(y, -0.022)
    b.belt(i % 3 ? 0xb2aea3 : 0x9a978e, p, outline(y + 0.025, -0.022))
  }
  for (let i = 0; i <= 6; i++) {
    const [x, , Z] = arc(i / 6, 0, radius - 0.041)
    drum(0x666560, x, 6.149, Z, 0.027, 0.615, 6)
  }
  for (let i = 0; i < 9; i++) box(0x666560, cx + 0.957 + i * 0.956, 6.153, z - 0.044, 0.03, 0.617, 0.036)
  band(0x7d7d75, 6.411, 6.456, 0.006, 0x706e67)
  band(0xa7a193, 6.456, 6.469, -0.069, 0x99988e)
  // The metallic in77 logotype follows the drum, including its small raised 77.
  function mark(c, u, v, U, V, size = 0.028, offset = 0.058) {
    const a = arc(0.583 + u / 4.55, 3.745 + v, radius + offset),
      d = arc(0.583 + U / 4.55, 3.745 + V, radius + offset)
    rod(c, a, d, size, 6)
  }
  for (const relief of [false, true]) {
    const stroke = (u, v, U, V) =>
      mark(relief ? 0x282a2b : 0x736d63, u, v, U, V, relief ? 0.026 : 0.047, relief ? 0.078 : 0.044)
    stroke(-0.824, 0.002, -0.824, 0.659)
    stroke(-0.836, 0.124, -0.821, 0.013)
    stroke(-0.824, 0.829, -0.824, 0.923)
    stroke(-0.632, 0, -0.632, 0.657)
    for (let j = 0; j < 12; j++) {
      const a = (Math.PI * j) / 12,
        d = (Math.PI * (j + 1)) / 12
      stroke(
        -0.369 - 0.263 * Math.cos(a),
        0.372 + 0.286 * Math.sin(a),
        -0.369 - 0.263 * Math.cos(d),
        0.372 + 0.286 * Math.sin(d),
      )
    }
    stroke(-0.106, 0.372, -0.106, 0.002)
    for (const x of [0.017, 0.403]) {
      stroke(x, 0.732, x + 0.308, 0.732)
      stroke(x + 0.308, 0.732, x + 0.121, 0.299)
    }
  }

  // A deep shadow line, narrow bronze rails and several sets of recessed doors.
  box(0x22262a, 0.041, 1.439, -1.673, 11.68, 2.878, 3.306)
  box(0x303133, 2.323, 1.437, 1.486, 7.077, 2.864, 3.181)
  box(0x38383b, -2.887, 1.391, 0.116, 3.706, 2.761, 0.58)
  for (let i = 0; i < 4; i++) {
    const x = -4.701 + i * 0.865
    box(ebony, x + 0.416, 1.152, 0.468, 0.804, 2.229, 0.104)
    box(0x364247, x + 0.416, 1.129, 0.534, 0.728, 2.041, 0.037)
    for (const t of [0.031, 0.811]) box(silver, x + t, 1.096, 0.577, 0.025, 2.153, 0.049)
    box(0x807260, x + 0.519, 1.17, 0.585, 0.04, 0.437, 0.044)
  }
  box(0x171b1d, -2.934, 1.437, 1.004, 3.594, 0.168, 1.27)
  box(0x51463d, -2.934, 1.345, 1.619, 3.612, 0.054, 0.087)
  front(shop, -3.97, -2.022, 1.363, 1.509, 1.646, [
    [529, 625],
    [667, 623],
    [667, 638],
    [529, 640],
  ])
  front(shop, -3.668, -2.668, 0.137, 1.273, 0.619, [
    [567, 648],
    [639, 647],
    [639, 711],
    [567, 711],
  ])
  for (let j = 0; j < 8; j++) box(0xc4ab77, -4.613 + j * 0.478, 1.341, 1.296, 0.061, 0.017, 0.061)
  for (let i = 0; i < 3; i++)
    box(i === 2 ? 0x73716d : 0x9f9d91, -3.008, 0.026 + i * 0.025, 1.274 + i * 0.175, 3.606, 0.058, 1.629 - i * 0.522)
  box(0x3c3936, -1.364, 1.4, 1.74, 0.337, 2.776, 2.776)
  for (let i = 0; i < 4; i++) {
    const x = -4.054 + i * 0.803
    rod(0x2d3032, [x, 1.493, 1.49], [x, 1.894, 0.496], 0.018, 5)
    drum(0xf3d3a0, x, 2.756, 1.768, 0.056, 0.018, 8)
  }
  for (let i = 0; i < 7; i++) {
    const x = -4.682 + 0.423 * i
    box(0xaca89d, x, 1.376, 0.596, 0.017, 1.443, 0.022)
    if (i % 2 === 0) box(0xb29868, x + 0.094, 0.743, 0.641, 0.023, 0.415, 0.032)
  }
  for (let j = 0; j < 6; j++) box(0x1c1f22, -1.537, 1.595 + j * 0.197, 1.979, 0.026, 0.02, 1.502)
  // The display wall is separated from the shop glazing by a continuous black
  // awning. Sample curtain panels above pedestrians and below the lintel only.
  front(silk, -1.415, 2.871, 0.114, 1.25, 3.132, [
    [710, 631],
    [891, 630],
    [891, 674],
    [710, 674],
  ])
  front(silk, 4.341, 5.823, 0.114, 1.25, 3.132, crop(708, 629, 786, 679))
  box(ebony, 2.216, 1.348, 3.161, 7.347, 0.189, 0.545)
  box(0x615949, 2.216, 1.426, 3.419, 7.347, 0.026, 0.042)
  box(ebony, 2.205, 0.077, 3.123, 7.364, 0.113, 0.126)
  for (let j = 0; j < 12; j++) box(0x241f27, -1.418 + 0.388 * j, 0.672, 3.151, 0.021, 1.111, 0.032)
  for (let j = 0; j < 3; j++) {
    box(ebony, 3.128 + j * 0.47, 0.672, 3.11, 0.442, 1.127, 0.084)
    box(0x283039, 3.128 + j * 0.47, 0.648, 3.161, 0.394, 1.066, 0.023)
    box(0x8c8070, 3.016 + j * 0.47, 0.621, 3.186, 0.023, 0.244, 0.017)
  }
  for (const i of [0, 1, 2]) {
    const x = -0.417 + i * 1.355
    box(0x312c2c, x, 0.668, 3.182, 0.582, 0.819, 0.062)
    box(i === 1 ? 0x917967 : 0x624538, x, 0.671, 3.224, 0.51, 0.719, 0.047)
    box(0xb49e81, x, 0.847, 3.252, 0.298, 0.018, 0.014)
    box(0xc2aa8e, x, 0.792, 3.252, 0.21, 0.016, 0.014)
  }
  // Independent stone fins, inset graphite glazing, transoms and a single
  // photographed fashion panel. The clean crops avoid the street-light column.
  const stone = [
    [724, 321],
    [741, 323],
    [750, 584],
    [734, 584],
  ]
  const glassA = [
    [855, 386],
    [913, 393],
    [929, 530],
    [866, 528],
  ]
  const glassB = [
    [1022, 392],
    [1075, 397],
    [1092, 530],
    [1039, 529],
  ]
  function windows(x0, w, n) {
    const pitch = (w - 0.231) / n
    box(ebony, x0 + w / 2, 3.113, 3.204, w, 3.37, 0.204)
    for (let j = 0; j <= n; j++) {
      const x = x0 + 0.116 + pitch * j
      box(0x373638, x, 3.129, 3.317, 0.238, 3.397, 0.33)
      front(granite, x - 0.118, x + 0.118, 1.441, 4.82, 3.486, stone)
      if (j === n) continue
      const l = x + 0.116,
        r = x + pitch - 0.116
      for (const [lo, hi] of [
        [1.435, 2.146],
        [2.163, 4.107],
        [4.127, 4.792],
      ]) {
        if (hi === 4.107 && j === 0 && n === 4) {
          // The original advertising panel is visible behind a street lamp.
          // Break at the lamp and reuse only a thin unoccluded strip of cloth.
          const mid = l + 0.172 * (r - l)
          front(poster, l, r, 3.342, hi, 3.316, [
            [753, 371],
            [818, 378],
            [822, 438],
            [757, 432],
          ])
          front(poster, mid, r, 2.544, 3.342, 3.316, [
            [769, 434],
            [822, 438],
            [825, 496],
            [771, 494],
          ])
          front(poster, l, mid, 2.544, 3.342, 3.316, crop(769, 435, 774, 493))
          front(poster, l, r, lo, 2.544, 3.316, [
            [761, 495],
            [825, 496],
            [827, 527],
            [762, 525],
          ])
        } else front(pane, l, r, lo, hi, 3.316, j % 2 ? glassB : glassA)
        box(0x565657, (l + r) / 2, hi, 3.33, r - l, 0.023, 0.049)
      }
    }
  }
  windows(-1.46, 4.786, 4)
  windows(3.957, 1.948, 2)
  box(shell, 3.64, 2.153, 3.135, 0.672, 1.454, 0.074)
  front(tile, 3.31, 3.97, 1.433, ledge, z + 0.006, crop(558, 327, 602, 429))
  // Secondary façades carry the same vertical spacing but no borrowed signs.
  for (const s of sides) {
    const x = s * 5.811
    const count = s === 1 ? 6 : 3
    box(0x2c3032, x, 2.315, rear + 0.505 * count, 0.209, 4.617, 1.01 * count)
    for (let j = 0; j < count; j++) {
      const zz = rear + j * 1.009
      box(0x444349, x + 0.095 * s, 3.031, zz + 0.104, 0.167, 3.276, 0.19)
      patch(pane, [s * 5.927, zz + (s > 0 ? 1.003 : 0.213)], [s * 5.927, zz + (s > 0 ? 0.213 : 1.003)], 1.438, 4.633, glassA)
      box(0x232227, x, 0.658, zz + 0.563, 0.232, 1.182, 0.839)
      box(0x545254, x + s * 0.118, 1.286, zz + 0.554, 0.119, 0.067, 1.011)
    }
  }
  box(0x434342, 0, 2.251, -3.294, 11.815, 4.5, 0.163)
  for (let j = 0; j < 13; j++) {
    box(0x33383b, -5.476 + j * 0.902, 2.741, -3.397, 0.145, 4.198, 0.146)
    if (j < 12) box(0x536068, -5.039 + j * 0.902, 2.991, -3.385, 0.629, 2.999, 0.098)
  }
  // Roof paving, a glazed skylight, vent equipment and planted court.
  for (let j = 0; j < 9; j++) box(0x807f76, -5.31 + 1.287 * j, 6.473, -0.766, 0.012, 0.009, 4.735)
  for (let j = 0; j < 6; j++) box(0x827e74, 0.683, 6.474, -2.997 + j * 1.021, 10.07, 0.011, 0.011)
  box(0x655f56, 0.149, 6.517, -0.417, 4.916, 0.096, 2.143)
  box(0x58686a, 0.149, 6.58, -0.417, 4.836, 0.116, 2.06)
  for (let j = 0; j <= 10; j++) box(0x94958e, -2.279 + j * 0.485, 6.651, -0.417, 0.036, 0.045, 2.072)
  for (let j = 0; j <= 3; j++) box(0xa3a39a, 0.146, 6.655, -1.447 + j * 0.687, 4.886, 0.032, 0.032)
  for (let i = 0; i < 3; i++) {
    box(0xbab6a9, 3.547 + i * 0.738, 6.579, -1.584, 0.61, 0.221, 1.611)
    for (const t of [-1, 1]) {
      drum(0x666762, 3.547 + i * 0.738, 6.701, -1.584 + t * 0.394, 0.238, 0.032, 12)
      drum(0x9e9e95, 3.547 + i * 0.738, 6.722, -1.584 + t * 0.394, 0.076, 0.027, 8)
    }
  }
  for (let i = 0; i < 2; i++) {
    const x = i === 0 ? -3.889 : 3.853
    box(0x55574c, x, 6.514, 1.231, 1.961, 0.094, 1.408)
    for (let j = 0; j < 7; j++)
      ball(
        j % 3 ? 0x565d38 : 0x626e49,
        x + 0.687 * Math.cos(j * 2.6),
        6.604,
        1.23 + 0.474 * Math.sin(j * 2.6),
        0.347,
        0.196,
        0.379,
        7,
        4,
      )
  }
  const model = b.model()
  const uv = []
  model.traverse((o) => {
    if (!o.isMesh) return
    const source = atlas.get(o.material.color.getHex())
    const size = o.geometry.attributes.position.count * 2
    if (source && source.length !== size) throw Error('in77 投影与立面顶点不匹配')
    if (source) uv.push(...source)
    else for (let k = 0; k < size; k++) uv.push(-1)
  })
  mallUV = new Float32Array(uv)
  return model
}

export function dressMall(mesh, photoURL) {
  if (!photoURL || !mesh?.geometry || typeof document === 'undefined') return
  const geometry = mesh.geometry
  if (!mallUV || mallUV.length !== geometry.attributes.position.count * 2) return
  geometry.setAttribute('uv', new THREE.BufferAttribute(mallUV, 2))
  const night = mesh.material.userData.night ?? { value: 0 }
  const loaded = { value: 0 }
  const texture = new THREE.TextureLoader().load(photoURL, () => {
    loaded.value = 1
  })
  texture.colorSpace = THREE.SRGBColorSpace
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: texture })
  m.userData.night = night
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = night
    shader.uniforms.uPhotoReady = loaded
    shader.fragmentShader =
      'uniform float uNight;\nuniform float uPhotoReady;\n' +
      shader.fragmentShader
        .replace('#include <map_fragment>', '')
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        float facade=step(0.,vMapUv.x)*uPhotoReady;
        // Limit mip footprint so oblique views never average across the
        // boundary into other parts of the photograph (sky, people or road).
        vec2 bound=vec2(.0024,.0032);
        vec3 sampleWall=textureGrad(map,vMapUv,clamp(dFdx(vMapUv),-bound,bound),clamp(dFdy(vMapUv),-bound,bound)).rgb;
        float limestone=step(.52,diffuseColor.r);
        float shopLight=facade*(step(.028,diffuseColor.r)*step(diffuseColor.r,.14)+step(.17,diffuseColor.r)*step(diffuseColor.r,.19));
        vec3 corrected=sampleWall*mix(vec3(1.28,1.26,1.22),vec3(1.55,1.42,1.29),limestone);
        diffuseColor.rgb=mix(diffuseColor.rgb,corrected,facade*mix(.92,.64,limestone));
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        outgoingLight+=uNight*(shopLight*(.09+sampleWall.r)*vec3(1.15,.72,.43)
          +limestone*vec3(.057,.043,.026));
        #include <opaque_fragment>
      `,
        )
  }
  mesh.material = m
}

export function pier(){
  const a=atelier('pier')
  for(let j=0;j<25;j++){
    const x=-.34*j
    a.box(j%3?0xbc8152:0xcb925c,x,.12,0,.323,.21,2.95)
    if(j%4===0)for(const z of [-1.37,1.37]){
      a.drum(0x7b5136,x,.46,z,.092,.96)
      if(j!==24)a.box(0xb78057,x-.68,.81,z,1.36,.093,.09)
    }
  }
  return a.model()
}
export function umbrella(){
  const a=atelier('umbrella')
  a.box(0xf1ead2,0,1.68,0,7.2,3.36,4.5)
  a.roof(0,3.37,0,8.35,5.85,1.8)
  for(let i=-2;i<=2;i++){
    a.windowBay(i*1.34,1.52,2.28,1.3,2.9,0x764137,i?0xf4ba74:0x463e34,3)
    a.drum(0x914233,i*1.34-.67,1.62,2.55,.12,3.24)
    a.lamp(i*1.34,2.58,2.78,.23)
  }
  for(let j=0;j<3;j++){
    const x=j===2?2.6:-3+j*1.38,z=j===2?3.25:3.3
    a.drum(0x734c30,x,.85,z,.055,1.7);a.drum([0xd84e31,0xeeb64b,0x5d948a][j],1*x,1.7,z,.87,.4,12,.05)
  }
  return a.model()
}
