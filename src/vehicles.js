import * as THREE from 'three'
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// One colored geometry per independently moving part. Wheels & trim need no textures.
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const half = Math.PI / 2,
  tau = 2 * Math.PI
const sides = [-1, 1],
  up = V(0, 1, 0),
  white = 0xf7f2e7,
  ivory = 0xe4d8bd
const dark = 0x273235,
  rubber = 0x293339,
  glass = 0x38505b,
  sky = 0x8eabb1
const red = 0xae3225,
  yellow = 0xc79545,
  jade = 0x406c6a,
  chrome = 0xafb9b5
const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness:.76 })
const cache = new Map()
const unit = new THREE.BoxGeometry(),
  ball = new THREE.SphereGeometry(1, 12, 9)
const dot = new THREE.SphereGeometry(1, 8, 6),
  tube = new THREE.CylinderGeometry(1, 1, 1, 8)
const east = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, half))
const front = new THREE.Quaternion().setFromEuler(new THREE.Euler(half, 0, 0))
const tilt = (x = 0, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z))
const neutral = new THREE.Quaternion()
class Batch {
  constructor() {
    this.xyz = []
    this.n = []
    this.color = []
    this.indices = []
  }
  add(geo, color, x, y, z, a = 1, b = 1, c = 1, q = neutral) {
    const m = new THREE.Matrix4().compose(V(x, y, z), q, V(a, b, c))
    const norm = new THREE.Matrix3().getNormalMatrix(m)
    const rgb = new THREE.Color(color),
      v = new THREE.Vector3()
    const { position, normal } = geo.attributes,
      base = this.xyz.length / 3
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(m)
      this.xyz.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyNormalMatrix(norm)
      this.n.push(v.x, v.y, v.z)
      this.color.push(rgb.r, rgb.g, rgb.b)
    }
    if (geo.index) for (const index of geo.index.array) this.indices.push(base + index)
    else for (let i = 0; i < position.count; i++) this.indices.push(base + i)
  }
  box(color, x, y, z, w, h, d, r = 0, q) {
    if (r) this.add(new RoundedBoxGeometry(w, h, d, 1, r), color, x, y, z, 1, 1, 1, q)
    else this.add(unit, color, x, y, z, w, h, d, q)
  }
  oval(color, x, y, z, w, h = w, d = w, q) {
    this.add(Math.max(w, h, d) < 0.17 ? dot : ball, color, x, y, z, w, h, d, q)
  }
  cyl(color, x, y, z, r, len, q, segments = 8) {
    this.add(segments === 8 ? tube : new THREE.CylinderGeometry(1, 1, 1, segments), color, x, y, z, r, len, r, q)
  }
  line(color, r, a, b) {
    const delta = V(...b).sub(V(...a)),
      l = delta.length()
    this.cyl(
      color,
      a[0] + delta.x / 2,
      a[1] + delta.y / 2,
      a[2] + delta.z / 2,
      r,
      l,
      new THREE.Quaternion().setFromUnitVectors(up, delta.normalize()),
    )
  }
  ring(color, x, y, z, r, t, q, segments = 18) {
    this.add(new THREE.TorusGeometry(r, t, 6, segments), color, x, y, z, 1, 1, 1, q)
  }
  finish(name, pivot = [0, 0, 0]) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3))
    geo.setIndex(this.indices)
    geo.translate(-pivot[0], -pivot[1], -pivot[2])
    geo.computeBoundingSphere()
    const mesh = new THREE.Mesh(geo, material)
    mesh.name = name
    mesh.position.set(...pivot)
    return mesh
  }
}

// A joint chain uses the measured crotch, shoulder, knee and ankle heights of a
// 2.70-unit adult. Rounded garment profiles keep the silhouette continuous as
// the knees fold. Hands and feet have their own targets on both kinds of bike.
const HIP = 1.325,
  KNEE = 0.71,
  ANKLE = 0.126,
  SHOULDER = 2.135,
  ELBOW = 1.715,
  WRIST = 1.346
const pedalY = 0.481,
  pedalZ = 0.044,
  crank = 0.223
const canvas = 0x33484a,
  leather = 0x70402c,
  stitch = 0xbe8763
const sand = 0xeddec0

// Elliptical sections, ordered from bottom to top. Radii and the centre may
// change at each level, for instance between the shoe, calf and knee.
function profile(b, c, x, rows, steps = 12) {
  const a = [],
    indices = []
  rows.forEach(([y, w, d, z = 0, dx = 0], j) => {
    for (let i = 0; i < steps; i++) {
      const u = (i * tau) / steps
      a.push(x + dx + w * Math.sin(u), y, z + d * Math.cos(u))
      if (j === 0) continue
      const r = (j - 1) * steps,
        l = r + i,
        n = r + ((i + 1) % steps)
      indices.push(l, n, l + steps, n, n + steps, l + steps)
    }
  })
  const last = (rows.length - 1) * steps
  for (let i = 1; i < steps - 1; i++) indices.push(0, i + 1, i, last, last + i, last + i + 1)
  const shape = new THREE.BufferGeometry()
  shape.setAttribute('position', new THREE.Float32BufferAttribute(a, 3))
  shape.setIndex(indices)
  shape.computeVertexNormals()
  b.add(shape, c, 0, 0, 0)
}

function portrait(b, age, helmet, skin) {
  const senior = age >= 60,
    hair = senior ? 0x756d67 : 0x241d1c
  const start = b.xyz.length
  profile(
    b,
    skin,
    0,
    [
      [2.311, 0.038, 0.055, 0.087],
      [2.339, 0.08, 0.088, 0.06],
      [2.408, 0.119, 0.126, 0.028],
      [2.48, 0.136, 0.149, 0.011],
      [2.564, 0.128, 0.146, 0.002],
      [2.637, 0.104, 0.113, -0.008],
      [2.665, 0.066, 0.079],
    ],
    16,
  )
  b.oval(hair, 0, 2.523, -0.069, 0.142, 0.163, 0.119)
  profile(
    b,
    hair,
    0,
    [
      [2.565, 0.139, 0.149, -0.019],
      [2.61, 0.148, 0.156, -0.017],
      [2.662, 0.122, 0.131, -0.02, -0.011],
      [2.691, 0.086, 0.095, -0.023, -0.024],
      [2.7, 0.029, 0.029, -0.027, -0.028],
    ],
    16,
  )
  for (const s of sides) {
    b.oval(skin, s * 0.132, 2.439, -0.001, 0.022, 0.046, 0.029)
    b.oval(hair, s * 0.124, 2.526, -0.013, 0.022, 0.073, 0.075, tilt(0.17))
    b.oval(0x372823, s * 0.055, 2.473, 0.149, 0.019, 0.008, 0.007, tilt(0.082, s * 0.33))
    b.line(hair, 0.005, [s * 0.026, 2.5, 0.157], [s * 0.083, 2.505, 0.13])
    if (senior) {
      b.ring(0x4b4640, s * 0.055, 2.471, 0.157, 0.04, 0.004, tilt(0, s * 0.19), 14)
      b.line(0x4b4640, 0.004, [0, 2.474, 0.168], [s * 0.016, 2.474, 0.165])
      b.line(0x4b4640, 0.004, [s * 0.094, 2.477, 0.147], [s * 0.133, 2.472, -0.008])
    }
  }
  b.oval(skin, 0, 2.435, 0.156, 0.018, 0.04, 0.02, tilt(-0.36))
  b.oval(0xae6450, 0, 2.384, 0.155, 0.036, 0.006, 0.006)
  if (helmet) {
    // A half shell, visor, vents and a fastened chin strap.
    b.oval(0x263838, 0, 2.566, -0.032, 0.177, 0.147, 0.197)
    b.oval(0xdad9c8, 0, 2.596, -0.033, 0.186, 0.153, 0.199)
    b.oval(0x3c4e4f, 0, 2.556, 0.135, 0.166, 0.016, 0.105, tilt(0.118))
    for (const s of sides) {
      b.line(rubber, 0.009, [s * 0.146, 2.527, 0.044], [s * 0.088, 2.332, 0.084])
      b.line(rubber, 0.01, [s * 0.088, 2.332, 0.084], [0, 2.303, 0.089])
      b.line(rubber, 0.008, [s * 0.146, 2.527, -0.104], [s * 0.122, 2.441, 0.059])
      b.oval(0x465356, s * 0.073, 2.733, -0.063, 0.016, 0.008, 0.051, tilt(0.11, 0, -s * 0.32))
    }
  } else {
    for (let j = -2; j <= 2; j++) {
      b.oval(
        senior ? 0x888079 : 0x312826,
        j * 0.044,
        2.589 + 0.01 * j,
        0.106 - 0.009 * j * j,
        0.033,
        0.06,
        0.027,
        tilt(-0.36, 0.18, -0.49),
      )
    }
  }
  // Children's heads account for a greater fraction of their height.
  if (age < 13) {
    const k = age < 10 ? 1.265 : 1.13
    for (let i = start; i < b.xyz.length; i += 3) {
      b.xyz[i] *= k
      b.xyz[i + 1] = 2.7 + (b.xyz[i + 1] - 2.7) * k
      b.xyz[i + 2] *= k
    }
  }
}
const outfits=[0xbf552b,0x214653,0xa79b81,0x425365,0x734454,0x366259,0xc5bfc0,0xa57b45]
function person(group, age, mode,variant=0) {
  const jacket=outfits[variant%outfits.length]
  const seam=new THREE.Color(jacket).multiplyScalar(.52).getHex()
  const cuff=new THREE.Color(jacket).multiplyScalar(.76).getHex()
  const darkCloth=[0x253543,0x37363b,0x33445b,0x625644][variant%4]
  const b = new Batch(),
    ride = mode !== 'walk',
    skin = 0xdba480
  const bones = [],
    ids = [],
    weights = []
  function joint(name, parent, x, y, z) {
    const bone = new THREE.Bone()
    bone.name = name
    bone.position.set(x, y, z)
    if (parent) parent.add(bone)
    bones.push(bone)
    return bone
  }
  function attach(bone) {
    const index = bones.indexOf(bone)
    while (ids.length / 4 < b.xyz.length / 3) {
      ids.push(index, 0, 0, 0)
      weights.push(1, 0, 0, 0)
    }
  }
  const hip = joint('hip', null, 0, HIP, 0),
    coat = joint('coat', hip, 0, 0, 0)
  b.oval(0x27333e, 0, 1.34, -0.016, 0.262, 0.153, 0.168)
  attach(hip)
  // Zip-front canvas jacket, hood and zippered pockets.
  profile(
    b,
    jacket,
    0,
    [
      [1.266, 0.264, 0.169],
      [1.323, 0.278, 0.175],
      [1.458, 0.264, 0.168],
      [1.651, 0.238, 0.151],
      [1.852, 0.273, 0.179],
      [2.014, 0.295, 0.188],
      [2.12, 0.321, 0.145],
      [2.169, 0.26, 0.133],
      [2.221, 0.124, 0.105],
    ],
    16,
  )
  b.cyl(skin, 0, 2.278, 0.014, 0.086, 0.253, undefined, 12)
  b.oval(cuff, 0, 2.148, -0.102, 0.249, 0.116, 0.161)
  b.oval(jacket, 0, 2.173, -0.097, 0.246, 0.081, 0.143)
  b.cyl(sand, 0, 2.225, 0.011, 0.114, 0.076, undefined, 14)
  b.line(seam, 0.011, [0, 1.282, 0.168], [0, 1.685, 0.155])
  b.line(seam, 0.011, [0, 1.685, 0.155], [0, 2.035, 0.188])
  b.box(chrome, 0, 1.991, 0.197, 0.023, 0.055, 0.016)
  for (const s of sides) {
    b.line(seam, 0.012, [s * 0.117, 1.386, 0.155], [s * 0.195, 1.581, 0.102])
    b.line(cuff, 0.009, [s * 0.136, 1.408, 0.149], [s * 0.202, 1.579, 0.099])
    b.line(seam, 0.012, [0, 2.031, 0.18], [s * 0.125, 2.211, 0.089])
    b.line(sand, 0.026, [0, 2.063, 0.167], [s * 0.076, 2.185, 0.122])
    if(variant%3)continue
    b.line(canvas, 0.038, [s * 0.206, 2.165, -0.095], [s * 0.218, 2.114, 0.111])
    b.line(canvas, 0.037, [s * 0.218, 2.114, 0.111], [s * 0.179, 1.862, 0.138])
    b.line(canvas, 0.026, [s * 0.179, 1.862, 0.138], [s * 0.254, 1.592, -0.17])
    b.box(0x1f302d, s * 0.194, 1.918, 0.163, 0.078, 0.064, 0.022, 0.007)
  }
  if (!variant && !ride && age >= 13) {
    // Compact camera on a woven neck strap, tying the model to the old-photo story.
    for (const s of sides) b.line(0x483729, 0.011, [s * 0.154, 2.136, 0.136], [s * 0.112, 1.763, 0.212])
    b.box(0x353b3d, 0, 1.768, 0.216, 0.242, 0.147, 0.089, 0.016)
    b.box(0xaab0ab, 0, 1.823, 0.219, 0.248, 0.038, 0.096, 0.008)
    b.cyl(0x1d2f36, 0.017, 1.762, 0.279, 0.061, 0.062, front, 14)
    b.cyl(0x617270, 0.017, 1.762, 0.309, 0.046, 0.012, front, 14)
    b.cyl(0x152c34, 0.017, 1.762, 0.318, 0.035, 0.014, front, 12)
    b.box(dark, -0.073, 1.823, 0.272, 0.048, 0.023, 0.015)
  }
  if(variant%3===0){
  // Woven dark canvas backpack, side flask and leather toggles.
  b.box(canvas, 0, 1.831, -0.254, 0.457, 0.672, 0.276, 0.102)
  b.box(0x253a3e, 0, 1.678, -0.372, 0.371, 0.27, 0.128, 0.048)
  b.box(0x445c58, 0, 2.022, -0.318, 0.454, 0.248, 0.204, 0.067)
  b.box(0x657674, 0, 1.731, -0.438, 0.32, 0.024, 0.014)
  b.box(stitch, 0, 2.039, -0.426, 0.103, 0.063, 0.024, 0.009)
  for (const s of sides) {
    b.box(leather, s * 0.148, 1.917, -0.422, 0.041, 0.184, 0.018, 0.009)
    b.box(0xada075, s * 0.148, 1.925, -0.436, 0.046, 0.043, 0.015, 0.006)
  }
  b.cyl(0x8c9993, 0.235, 1.774, -0.245, 0.047, 0.243)
  b.cyl(dark, 0.235, 1.913, -0.245, 0.039, 0.047)
  b.cyl(canvas, 0.235, 1.692, -0.245, 0.055, 0.168)
  }
  attach(coat)
  const head = joint('head', coat, 0, 2.289 - HIP, 0.019)
  portrait(b, age, mode === 'ebike', skin)
  if(variant%3===1){
    b.oval(0x2a2422,0,2.453,-.122,.149,.191,.121)
    b.oval(0x2a2422,0,2.275,-.18,.064,.158,.068,tilt(.22))
  }else if(variant%3===2){
    b.oval(0xd9cbb1,0,2.63,0,.165,.115,.189)
    b.oval(0xcab998,0,2.585,.15,.176,.018,.129)
  }
  attach(head)
  for (const s of sides) {
    const x = s * 0.329
    const upper = joint('arm' + s, coat, x, SHOULDER - HIP, 0)
    profile(b, jacket, x, [
      [1.667, 0.087, 0.094, 0, 0.012 * s],
      [1.746, 0.09, 0.104, 0, 0.012 * s],
      [1.986, 0.106, 0.116],
      [2.091, 0.106, 0.115],
      [2.162, 0.082, 0.093, 0, -0.017 * s],
      [2.182, 0.031, 0.043, 0, -0.028 * s],
    ])
    b.oval(jacket, x + 0.011 * s, ELBOW, 0, 0.091, 0.096, 0.097)
    attach(upper)
    const lower = joint('forearm' + s, upper, 0, ELBOW - SHOULDER, 0)
    profile(b, jacket, x, [
      [1.39, 0.066, 0.068, 0, 0.014 * s],
      [1.445, 0.083, 0.082, 0, 0.012 * s],
      [1.581, 0.09, 0.089, 0, 0.011 * s],
      [1.652, 0.093, 0.094, 0, 0.012 * s],
      [1.735, 0.087, 0.094, 0, 0.012 * s],
    ])
    b.cyl(cuff, x + s * 0.014, 1.404, 0, 0.073, 0.086, undefined, 10)
    b.oval(skin, x + s * 0.016, WRIST - 0.027, 0.007, 0.049, ride ? 0.085 : 0.112, 0.052)
    b.oval(skin, x + s * 0.007, WRIST - 0.007, 0.048, 0.024, 0.058, 0.028, tilt(-0.24))
    attach(lower)
    const axis = s * (ride ? 0.194 : 0.132)
    const thigh = joint('thigh' + s, hip, axis, 0, 0)
    profile(b, darkCloth, axis, [
      [0.682, 0.095, 0.1],
      [0.734, 0.101, 0.109],
      [0.861, 0.11, 0.12],
      [1.101, 0.127, 0.142],
      [1.226, 0.134, 0.157],
      [1.347, 0.132, 0.145],
      [1.399, 0.112, 0.124],
    ])
    b.oval(darkCloth, axis, KNEE, 0, 0.102, 0.112, 0.11)
    attach(thigh)
    const shin = joint('shin' + s, thigh, 0, KNEE - HIP, 0)
    profile(b, darkCloth, axis, [
      [0.153, 0.084, 0.082],
      [0.196, 0.085, 0.088],
      [0.287, 0.08, 0.084],
      [0.492, 0.107, 0.114, -0.016],
      [0.599, 0.098, 0.099, -0.014],
      [0.723, 0.096, 0.104],
    ])
    b.cyl(0x1f2d34, axis, 0.195, 0, 0.09, 0.043, undefined, 10)
    attach(shin)
    const boot = joint('foot' + s, shin, 0, ANKLE - KNEE, 0)
    b.box(0x505752, axis, 0.022, 0.077, 0.169, 0.044, 0.385, 0.021)
    b.box(0xeee5d0, axis, 0.059, 0.077, 0.167, 0.055, 0.392, 0.026)
    b.box(0xb6b09b, axis, 0.112, 0.079, 0.165, 0.091, 0.37, 0.044)
    b.box(0x89765d, axis, 0.144, -0.008, 0.17, 0.118, 0.198, 0.044)
    b.line(ivory, 0.012, [axis, 0.178, 0.047], [axis, 0.141, 0.177])
    for (let j = 0; j < 3; j++) b.box(white, axis, 0.179 - j * 0.011, 0.076 + 0.044 * j, 0.095, 0.011, 0.012)
    if (ride && mode === 'bike') b.box(dark, axis, -0.028, 0.111, 0.129, 0.051, 0.142, 0.011)
    attach(boot)
  }
  const geo = b.finish('body').geometry
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ids, 4))
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4))
  const mesh = new THREE.SkinnedMesh(geo, material)
  mesh.name = 'traveller'
  mesh.add(hip)
  mesh.bind(new THREE.Skeleton(bones))
  // A fixed local envelope avoids per-frame CPU skinning for bounds tests.
  mesh.boundingSphere = new THREE.Sphere(V(0, 1.37, 0), 1.89)
  group.add(mesh)
}

// Planar two-link IK. The elbows point back and the knees point forward.
function bend(upper, lower, y, z, a, b, direction) {
  const d = Math.max(0.001, Math.min(Math.hypot(y, z), a + b))
  const theta = Math.atan2(z, y) + direction * Math.acos(THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1))
  const k = direction * Math.acos(THREE.MathUtils.clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1))
  upper.rotation.x = -theta
  lower.rotation.x = k
  return theta - k
}

function pose(parts, mode, age, time, moving) {
  const riding = mode !== 'walk',
    bike = mode === 'bike'
  const t = time * (riding ? 5.16 : age >= 60 ? 7.24 : age < 13 ? 10.1 : 8.98)
  const phase = moving ? Math.sin(t) : 0
  const hip = parts.hip
  hip.position.y = riding ? 1.428 : HIP - (moving ? 0.048 * phase * phase + 0.01 : 0)
  hip.position.z = riding ? -0.189 : 0
  const lean = riding ? (bike ? 0.259 : 0.169) : age >= 60 ? 0.071 : 0.025
  parts.coat.rotation.set(lean, phase * (riding ? 0.009 : 0.091), phase * (riding ? 0.011 : 0.024))
  parts.head.rotation.x = -lean * 0.86 + 0.01 * Math.sin(time * 2.2)
  parts.head.rotation.y = 0.04 * Math.sin(time * 1.27)
  const theta = bike ? (moving ? t : 1.24) : 0
  if (bike) parts.crank.rotation.x = theta
  for (const s of sides) {
    const arm = parts['arm' + s],
      forearm = parts['forearm' + s]
    if (riding) {
      // The handlebar stays fixed while the traveller leans forwards.
      const dy = hip.position.y - 1.65,
        dz = 0.508 - hip.position.z
      const y = SHOULDER - HIP + dy * Math.cos(lean) - dz * Math.sin(lean)
      const z = dz * Math.cos(lean) + dy * Math.sin(lean)
      bend(arm, forearm, y, z, SHOULDER - ELBOW, ELBOW - WRIST + 0.027, -1)
      if (moving) parts['wheel' + s].rotation.x = time * (bike ? 9.87 : 12.24)
    } else {
      arm.rotation.x = 0.109 + s * phase * 0.358
      forearm.rotation.x = -0.241 - Math.max(0, -s * phase) * 0.121
    }
    const lift = moving ? Math.max(0, s * Math.cos(t)) : 0
    const footY = riding ? (bike ? pedalY + s * crank * Math.cos(theta) : 0.371) : lift * 0.139
    const footZ = riding
      ? bike
        ? pedalZ + s * crank * Math.sin(theta) - 0.111
        : 0.25
      : s * phase * (age >= 60 ? 0.244 : 0.339)
    const angle = bend(
      parts['thigh' + s],
      parts['shin' + s],
      hip.position.y - ANKLE - footY,
      footZ - hip.position.z,
      HIP - KNEE,
      KNEE - ANKLE,
      1,
    )
    parts['foot' + s].rotation.x = angle + (riding ? 0 : lift * 0.176)
  }
}
export function parkedCycle(electric=true) {
  const group=new THREE.Group()
  cycle(group,electric)
  return group
}
function cycle(group, electric) {
  const b = new Batch(),
    frame = electric ? jade : 0xa24131,
    xAxis = tilt(0, half)
  const radius = electric ? 0.435 : 0.522,
    z = electric ? 0.857 : 0.904
  for (const s of sides) {
    const wheel = new Batch()
    wheel.ring(rubber, 0, 0, 0, radius - 0.048, 0.048, xAxis, 24)
    wheel.ring(ivory, 0, 0, 0, radius - 0.089, 0.017, xAxis, 24)
    wheel.cyl(chrome, 0, 0, 0, 0.092, 0.179, east)
    if (electric) wheel.cyl(dark, 0, 0, 0, 0.172, 0.113, east, 12)
    for (let i = 0; i < (electric ? 8 : 16); i++) {
      const t = (tau * i) / (electric ? 8 : 16)
      wheel.line(
        chrome,
        electric ? 0.021 : 0.006,
        [0, 0, 0],
        [0, Math.cos(t) * (radius - 0.09), Math.sin(t) * (radius - 0.09)],
      )
    }
    wheel.box(yellow, 0, 0.277, 0, 0.06, 0.071, 0.051)
    const part = wheel.finish('wheel' + s)
    part.position.set(0, radius, z * s)
    group.add(part)
    // Partial mudguard follows the wheel.
    b.add(new THREE.TorusGeometry(radius + 0.028, 0.03, 5, 12, 2.38), frame, 0, radius, z * s, 1, 1, 1, tilt(0, half, 0.38))
  }
  for (const d of sides) {
    b.line(frame, 0.037, [d * 0.103, radius, -z], [d * 0.101, 0.482, 0.044])
    b.line(frame, 0.033, [d * 0.103, radius, -z], [d * 0.075, 1.05, -0.194])
    b.line(chrome, 0.039, [d * 0.098, radius, z], [d * 0.093, 1.138, 0.689])
  }
  b.line(frame, 0.061, [0, 0.482, 0.044], [0, 1.15, -0.193])
  b.line(frame, 0.058, [0, 0.482, 0.044], [0, 1.102, 0.71])
  b.line(frame, 0.05, [0, 0.827, -0.084], [0, 1.137, 0.698])
  b.line(chrome, 0.052, [0, 1.097, 0.718], [0, 1.651, 0.586])
  b.cyl(dark, 0, 0.481, 0.044, 0.148, 0.162, east, 12)
  b.cyl(chrome, 0, 1.17, -0.197, 0.042, 0.191)
  b.oval(0x392a20, 0, 1.223, -0.19, 0.201, 0.067, 0.261)
  b.line(chrome, 0.037, [0, 1.603, 0.599], [0, 1.65, 0.508])
  b.cyl(dark, 0, 1.65, 0.508, 0.046, 0.951, east)
  for (const s of sides) b.cyl(0x78442c, 0.369 * s, 1.65, 0.508, 0.043, 0.202, east)
  if (electric) {
    b.box(frame, 0, 0.676, -0.314, 0.325, 0.544, 0.634, 0.133)
    b.box(dark, 0, 0.327, 0.28, 0.541, 0.083, 0.873, 0.033)
    for (const s of sides) {
      b.line(chrome, 0.014, [s * 0.245, 1.638, 0.537], [s * 0.373, 1.894, 0.699])
      b.oval(dark, s * 0.373, 1.916, 0.703, 0.084, 0.059, 0.033)
      b.oval(chrome, s * 0.373, 1.916, 0.679, 0.074, 0.049, 0.018)
    }
    b.box(white, 0, 0.662, -0.354, 0.338, 0.089, 0.573, 0.04)
    b.box(frame, 0, 0.888, 0.721, 0.382, 0.725, 0.21, 0.083, tilt(-0.26))
    b.box(0x334842, 0, 0.973, -0.733, 0.329, 0.154, 0.623, 0.058)
    b.box(0x3d3731, 0, 1.065, -0.735, 0.438, 0.145, 0.588, 0.067)
    b.box(red, 0, 1.022, -1.043, 0.237, 0.106, 0.057, 0.02)
    b.oval(jade, 0, 1.503, 0.738, 0.251, 0.179, 0.201)
    b.cyl(white, 0, 1.5, 0.895, 0.126, 0.098, front, 12)
  } else {
    const axle = new Batch()
    for (const s of sides) {
      axle.line(chrome, 0.021, [s * 0.124, 0, 0], [s * 0.154, crank * s, 0])
      axle.cyl(dark, 0.181 * s, crank * s, 0, 0.016, 0.089, east)
      b.line(chrome, 0.019, [s * 0.098, radius, -z], [s * 0.137, 1.125, -1.048])
      b.line(chrome, 0.018, [s * 0.121, 1.118, -0.544], [s * 0.108, 1.121, -1.192])
    }
    const spindle = axle.finish('crank')
    spindle.position.set(0, pedalY, pedalZ)
    group.add(spindle)
    b.line(dark, 0.016, [0.113, 0.631, 0.044], [0.113, 0.599, -z])
    b.line(dark, 0.016, [0.113, 0.335, 0.044], [0.113, 0.444, -z])
    // Wicker front basket and a tied roll on the rear rack.
    for (const d of sides) {
      b.line(chrome, 0.019, [d * 0.081, 1.293, 0.69], [d * 0.174, 1.241, 0.909])
      b.line(chrome, 0.017, [d * 0.085, 0.707, 0.856], [d * 0.154, 1.194, 1.035])
      b.line(chrome, 0.017, [d * 0.085, 1.058, -0.193], [d * 0.114, 1.124, -0.643])
    }
    b.box(0x987553, 0, 1.366, 1.03, 0.508, 0.34, 0.424, 0.05)
    for (let i = 0; i < 4; i++) b.box(0xb89c71, 0, 1.229 + i * 0.096, 1.03, 0.532, 0.034, 0.446, 0.015)
    for (const s of sides) {
      b.box(0x674433, s * 0.147, 1.351, 1.256, 0.041, 0.314, 0.025)
      b.oval(0x6d8757, s * 0.118, 1.568, 1.016, 0.091, 0.162, 0.086, tilt(0, 0, -0.6 * s))
    }
    b.box(chrome, 0, 1.129, -0.855, 0.29, 0.047, 0.745)
    b.cyl(jade, 0, 1.273, -0.899, 0.138, 0.545, east, 12)
    for (const s of sides) b.cyl(ivory, s * 0.154, 1.273, -0.899, 0.143, 0.043, east, 12)
  }
  group.add(b.finish('frame'))
}

function axle(b, side, outside, y, z, r) {
  const x = (d) => side * (outside + d)
  b.cyl(rubber, x(-0.101), y, z, r, 0.197, east, 16)
  b.cyl(0x4f5c5b, x(-0.006), y, z, r * 0.695, 0.05, east, 16)
  b.cyl(chrome, x(0.011), y, z, r * 0.526, 0.048, east, 12)
  b.cyl(dark, x(0.031), y, z, r * 0.202, 0.059, east, 10)
  for (let j = 0; j < 6; j++) {
    const a = (j * tau) / 6
    b.cyl(0x4e5c60, x(0.039), y + Math.cos(a) * r * 0.397, z + Math.sin(a) * r * 0.397, r * 0.063, 0.019, east, 6)
  }
}
function bus(year) {
  const b = new Batch(),
    old = year < 2000,
    mid = year >= 2000 && year < 2015
  const paint = old ? 0x993d34 : mid ? 0x38788a : 0x147362
  const accent = old ? 0xc8a467 : mid ? 0x75a9b0 : 0x80b182
  const shell = old ? 0xe3d3b2 : mid ? 0xe2e3db : 0xe5eeea
  const pane = old ? 0x486368 : mid ? glass : 0x293d48
  b.box(dark, 0, 0.409, 0, 1.747, 0.287, 5.158, 0.085)
  b.box(shell, 0, 1.188, 0, 2.022, 1.759, 5.311, old ? 0.159 : 0.189)
  b.box(paint, 0, 0.638, 0, 2.038, 0.623, 5.315, 0.09)
  b.box(old ? shell : dark, 0, 1.542, 0, 2.049, 1.003, 5.335, 0.125)
  b.box(shell, 0, 2.002, 0, 2.057, 0.163, 5.315, 0.08)
  for (const s of sides) {
    b.box(accent, s * 1.023, 0.908, 0, 0.021, 0.078, 5.146)
    b.box(paint, s * 1.011, 1.011, 0, 0.038, 0.036, 5.173)
    for (let i = 0; i < 6; i++) {
      const z = (i - 2.5) * 0.839
      const door = s === -1 && (i === 5 || i === 2)
      if (door) {
        b.box(dark, s * 1.036, 1.181, z, 0.042, 1.534, 0.784, 0.019)
        for (const d of sides) {
          b.box(pane, s * 1.064, 1.389, z + d * 0.185, 0.027, 0.942, 0.309, 0.011)
          b.box(paint, s * 1.061, 0.661, z + d * 0.186, 0.024, 0.402, 0.314)
          b.box(sky, s * 1.083, 1.776, z + d * 0.184, 0.014, 0.051, 0.284)
        }
        b.box(yellow, s * 1.068, 0.443, z, 0.036, 0.055, 0.726)
      } else {
        b.box(dark, s * 1.03, 1.489, z, 0.032, 0.818, 0.779, 0.014)
        b.box(pane, s * 1.05, 1.489, z, 0.034, 0.746, 0.707, 0.016)
        b.box(old ? sky : 0x536976, s * 1.072, 1.756, z, 0.021, 0.15, 0.686)
        if (old) b.box(dark, s * 1.078, 1.665, z, 0.023, 0.033, 0.724)
        else b.box(0x4b6470, s * 1.074, 1.499, z - 0.176, 0.011, 0.522, 0.076, 0, tilt(0.32))
      }
    }
    for (const z of [-1.718, 1.642]) {
      b.box(dark, s * 1.026, 0.465, z, 0.04, 0.333, 0.762, 0.018)
      axle(b, s, 1.04, 0.333, z, 0.333)
    }
    for (let i = 0; i < 4; i++) b.box(dark, s * 1.035, 0.489 + 0.071 * i, -2.323, 0.023, 0.024, 0.438)
    // Front lights and rear lamps.
    const x = s * 0.777
    b.box(dark, x, 0.693, 2.664, 0.367, 0.219, 0.076, 0.035)
    if (old) b.cyl(white, x, 0.692, 2.697, 0.09, 0.046, front, 12)
    else b.box(white, x, 0.704, 2.712, 0.284, 0.114, 0.049, 0.024)
    b.box(yellow, x, 0.876, 2.668, 0.244, 0.066, 0.058, 0.023)
    b.box(red, x, 0.71, -2.664, 0.207, 0.294, 0.073, 0.025)
    b.box(yellow, x, 0.756, -2.708, 0.193, 0.065, 0.04)
    b.box(dark, 0, 0.419, s * 2.659, 2.003, 0.146, 0.169, 0.056)
    b.box(!old && !mid ? 0x7ab59b : yellow, 0, 0.48, s * 2.729, 0.403, 0.121, 0.034)
    b.box(pane, 0, 1.447, s * 2.665, 1.828, 0.793, 0.056, 0.028)
    b.box(0x577680, 0, 1.667, s * 2.697, 1.78, 0.172, 0.012)
    b.box(dark, 0, 1.854, s * 2.683, 1.3, 0.222, 0.054, 0.023)
    const panel = old ? ivory : 0xffb241
    for (const [j, width] of [0.086, 0.113, 0.075, 0.105, 0.091, 0.083].entries()) {
      b.box(panel, (j - 2.5) * 0.141, 1.877, s * 2.719, width, 0.029, 0.018)
      b.box(panel, (j - 2.5) * 0.141, 1.823, s * 2.719, width * 0.81, 0.025, 0.018)
    }
    // Stalk mirror and integrated front indicator, side lights and lower body seams.
    b.line(dark, 0.023, [s * 0.871, 1.889, 2.633], [s * 1.026, 1.819, 2.692])
    b.box(dark, 1.031 * s, 1.701, 2.663, 0.128, 0.294, 0.115, 0.054)
    b.box(0x87a2a5, 1.031 * s, 1.705, 2.597, 0.099, 0.238, 0.019)
    b.box(0xe4a044, 1.031 * s, 1.605, 2.713, 0.104, 0.036, 0.019)
    b.box(dark, s * 1.028, 0.405, 0, 0.021, 0.039, 4.985)
    for (const q of [-2.398, -1.083, 0.867, 2.42]) {
      b.box(0xe89d36, s * 1.062, 0.469, q, 0.057, 0.042, 0.093)
      b.box(0x324a4b, s * 1.027, 0.636, q + 0.059, 0.021, 0.364, 0.011)
    }
    if (!old) {
      for (let j = 0; j < 3; j++) b.box(accent, s * 1.031, 0.65, 0.697 + j * 0.157, 0.034, 0.366, 0.073, 0, tilt(0.38))
      for (let j = 0; j < 3; j++) b.box(0x7c9098, s * 1.083, 1.304, 0.971 + j * 0.128, 0.021, 0.187, 0.026, 0, tilt(0.43))
      b.box(0x19282c, 0, 0.918, s * 2.654, 1.543, 0.028, 0.034)
    }
    b.line(dark, 0.014, [s * 0.751, 1.083, 2.708], [s * 0.303, 1.258, 2.708])
  }
  if (old) {
    b.box(ivory, 0, 1.407, 2.704, 0.046, 0.664, 0.033)
    for (let i = 0; i < 5; i++) b.box(dark, 0, 0.576 + 0.061 * i, 2.668, 0.801, 0.024, 0.024)
    b.box(paint, 0, 1.978, 0, 2.065, 0.048, 4.887)
    for (const z of [-1.341, 1.341]) b.box(0xc4c9b4, 0, 2.127, z, 0.858, 0.118, 0.702, 0.048)
  } else {
    b.box(paint, 0, 0.759, 2.657, 0.92, 0.215, 0.066, 0.026)
    b.oval(chrome, 0, 0.766, 2.709, 0.142, 0.059, 0.028)
    b.box(0xd1dacc, 0, 2.119, -0.5, 1.428, 0.152, mid ? 1.974 : 2.499, 0.075)
    if (!mid) {
      b.box(0xe3eae1, 0, 2.117, 1.49, 1.45, 0.14, 1.117, 0.065)
      b.box(paint, 0, 2.19, 1.49, 0.89, 0.013, 0.072)
      b.box(paint, -0.43, 2.19, 1.49, 0.052, 0.013, 0.323)
      for (let i = 0; i < 3; i++) b.box(accent, 0.424 - i * 0.145, 2.19, 1.49, 0.069, 0.015, 0.27)
    }
    for (const s of sides) {
      b.cyl(0x709491, s * 0.373, 2.198, -1.066, 0.272, 0.013, undefined, 14)
      b.cyl(chrome, s * 0.373, 2.201, -1.066, 0.101, 0.013)
      for (let j = 0; j < 3; j++) b.box(0x5c6d70, s * 0.373, 2.199, -1.066, 0.496, 0.011, 0.026, 0, tilt(0, j * 1.0472))
      for (let i = 0; i < (mid ? 4 : 5); i++) b.box(0x879e94, s * 0.345, 2.195, -0.354 + i * 0.165, 0.552, 0.024, 0.047)
    }
  }
  return b.finish('bus')
}

function car(year,variant) {
  const b = new Batch(),
    old = year < 2000,
    mid = year >= 2000 && year < 2015
  const paint = old ? 0x35474b : mid ? 0x2a796c : [0xd9dedb,0x386175,0x273035,0x843b36,0x9bacae,0xe3ded1,0x284d48][variant%7]
  const accent = old ? 0x677172 : mid ? 0xe0dcb3 : 0x899a9f,
    rim = old ? chrome : 0x3a4349
  b.box(rubber, 0, 0.324, 0, 1.254, 0.271, 2.814, 0.082)
  b.box(paint, 0, 0.486, 0.006, 1.407, 0.457, 3.063, 0.112)
  b.box(paint, 0, 0.679, 0.037, 1.376, 0.134, 2.913, 0.056)
  b.box(paint, 0, 0.727, 1.162, 1.316, 0.122, 0.672, 0.058, tilt(0.084))
  // A raked windscreen, quarter lights and tapered roof follow one continuous cabin.
  const roofFront = old ? 0.547 : 0.401
  const shell = [
    [-1.285, 0.595, 0.761],
    [-1.062, 0.617, 0.864],
    [-0.672, 0.568, 1.193],
    [-0.489, 0.573, 1.254],
    [roofFront, 0.564, 1.241],
    [0.821, 0.612, 0.913],
    [1.021, 0.61, 0.742],
  ]
  const sections = shell.map(([z, w, y]) => [
    [-w + 0.041, y, z],
    [w - 0.041, y, z],
    [w, y - 0.044, z],
    [0.638, 0.731, z],
    [-0.638, 0.731, z],
    [-w, y - 0.044, z],
  ])
  skiff(b, sections, [glass, 0x506774, 0x324752, rubber, 0x324752, 0x506774])
  b.box(paint, 0, 1.228, (roofFront - 0.582) / 2, 1.131, 0.094, 0.652 + roofFront, 0.055)
  if (!old && !mid) b.box(0x364b55, 0, 1.279, -0.079, 0.916, 0.019, 0.793, 0.008)
  if (mid) {
    b.box(0xecdfab, 0, 1.337, -0.081, 0.399, 0.141, 0.187, 0.038)
    b.box(0x347a61, 0, 1.343, 0.012, 0.317, 0.069, 0.022)
  }
  for (const s of sides) {
    for (const [a, d] of [
      [1, 2],
      [2, 3],
      [4, 5],
      [5, 6],
    ]) {
      const [za, wa, ya] = shell[a],
        [zd, wd, yd] = shell[d]
      b.line(paint, 0.036, [s * (wa - 0.027), ya - 0.016, za], [s * (wd - 0.026), yd - 0.015, zd])
    }
    b.line(rim, 0.031, [s * 0.563, 1.216, -0.107], [s * 0.644, 0.732, -0.12])
    b.line(accent, 0.015, [s * 0.646, 0.766, -1.052], [s * 0.646, 0.77, 0.933])
    b.box(mid ? accent : paint, s * 0.699, 0.583, -0.001, 0.029, 0.083, 2.823)
    b.box(rim, s * 0.717, 0.674, 0.036, 0.023, 0.028, 0.144)
    b.box(rim, s * 0.717, 0.674, -0.753, 0.023, 0.028, 0.144)
    b.box(paint, s * 0.709, 0.853, 0.648, 0.192, 0.087, 0.138, 0.039)
    b.box(glass, s * 0.723, 0.854, 0.591, 0.144, 0.058, 0.036, 0.016)
    for (const z of [-0.947, 0.964]) {
      b.cyl(rubber, s * 0.697, 0.281, z, 0.267, 0.057, east, 18)
      axle(b, s, 0.713, 0.266, z, 0.266)
    }
    b.box(rim, 0, 0.322, s * 1.523, 1.378, 0.109, 0.116, 0.053)
    if (old) {
      b.cyl(chrome, s * 0.481, 0.554, 1.518, 0.113, 0.089, front, 12)
      b.cyl(white, s * 0.481, 0.554, 1.57, 0.088, 0.047, front, 12)
    } else {
      b.box(0x526975, s * 0.472, 0.583, 1.528, 0.351, 0.127, 0.088, 0.039)
      b.box(white, s * 0.472, 0.616, 1.564, 0.324, 0.058, 0.049, 0.024)
      b.cyl(0xd8e6e2, s * 0.413, 0.557, 1.574, 0.04, 0.032, front, 12)
    }
    b.box(red, s * 0.465, 0.604, -1.514, 0.364, 0.106, 0.073, 0.031)
    b.box(0xe2aa59, s * 0.551, 0.628, -1.556, 0.121, 0.029, 0.02)
    b.box(old ? ivory : mid ? 0x295899 : 0x7fc5a8, 0, 0.377, s * 1.584, 0.342, 0.097, 0.033)
  }
  b.box(dark, 0, 0.545, 1.534, 0.559, 0.136, 0.048, 0.021)
  for (let i = -1; i <= 1; i++) b.box(chrome, 0, 0.538 + 0.042 * i, 1.568, 0.525, 0.011, 0.023)
  b.oval(chrome, 0, 0.584, 1.574, 0.044, 0.039, 0.018)
  const model=b.finish('car')
  model.material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.31,metalness:.16})
  if(variant%3===1)model.scale.set(.97,1.12,1.04)
  return model
}
// Stack corresponding rings along the keel. Cross-sections wind clockwise from +Z.
function skiff(b, rows, colors) {
  const v = [],
    c = []
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1],
      z = rows[i]
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length,
        color = new THREE.Color(colors[j % colors.length])
      for (const pt of [a[j], z[j], a[k], z[j], z[k], a[k]]) {
        v.push(...pt)
        c.push(color.r, color.g, color.b)
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  geo.computeVertexNormals()
  const start = b.color.length
  b.add(geo, white, 0, 0, 0)
  for (let i = 0; i < c.length; i++) b.color[start + i] = c[i]
}

function vessel() {
  const b = new Batch(),
    wood = 0x653923,
    light = 0x9a623d,
    eave = 0x284443
  const stations = [
    [-2.49, 0.25, 0.224],
    [-2.18, 0.59, 0.095],
    [-1.225, 0.814, 0.028],
    [0, 0.853, 0],
    [1.33, 0.804, 0.04],
    [2.107, 0.552, 0.125],
    [2.502, 0.053, 0.279],
  ]
  const rows = stations.map(([z, w, h]) => [
    [-w, 0.491 + h, z],
    [w, 0.491 + h, z],
    [w, 0.399 + h, z],
    [w * 0.728, 0.126 + h, z],
    [w * 0.629, h, z],
    [-w * 0.629, h, z],
    [-w * 0.728, 0.126 + h, z],
    [-w, 0.399 + h, z],
  ])
  skiff(b, rows, [light, ivory, wood, jade, eave, jade, wood, ivory])
  for (const s of sides) {
    for (let i = 1; i < stations.length; i++) {
      const [z, w, h] = stations[i],
        [a, d, c] = stations[i - 1]
      b.line(wood, 0.047, [s * w, 0.508 + h, z], [s * d, 0.508 + c, a])
      b.line(yellow, 0.018, [s * w, 0.547 + h, z], [s * d, 0.547 + c, a])
    }
    b.box(0x7a3a26, s * 0.572, 0.729, 0, 0.224, 0.16, 2.184, 0.06)
    b.box(wood, s * 0.71, 0.941, 0, 0.083, 0.075, 2.485)
    for (const z of [-1.152, 0, 1.152]) {
      b.cyl(wood, s * 0.712, 1.186, z, 0.059, 1.288)
      b.cyl(yellow, s * 0.712, 0.989, z, 0.068, 0.078)
    }
    for (const z of [-1.15, 1.15]) {
      b.box(wood, 0, 1.778, z, 1.796, 0.104, 0.091)
      b.cyl(yellow, s * 0.71, 1.687, z, 0.075, 0.067)
      b.line(wood, 0.041, [s * 0.702, 1.45, z], [s * 0.446, 1.771, z])
      b.cyl(0xe3992c, s * 0.689, 1.567, z * 1.255, 0.023, 0.473)
      b.oval(red, s * 0.689, 1.536, z * 1.255, 0.131, 0.174, 0.129)
      b.cyl(yellow, s * 0.689, 1.521, z * 1.255, 0.134, 0.036, undefined, 10)
    }
  }
  for (let i = -5; i <= 5; i++) b.box(0xb88655, 0, 0.536, i * 0.208, 0.876, 0.098, 0.193)
  // Mooring coils, rubber fenders and the oar are part of the hull mesh.
  for (const s of sides) {
    for (const z of [-0.862, 0.795]) {
      b.line(0xb39c76, 0.014, [s * 0.731, 0.951, z], [s * 0.891, 0.538, z])
      b.ring(0x373e40, s * 0.871, 0.457, z, 0.094, 0.033, tilt(0, half), 14)
    }
    for (let i = -4; i <= 4; i++) b.cyl(wood, s * 0.714, 0.759, 0.236 * i, 0.023, 0.34)
    b.box(0x855130, s * 0.714, 1.044, 0, 0.072, 0.057, 2.214)
    b.line(wood, 0.036, [s * 0.187, 0.622, 1.986], [s * 0.189, 0.704, 1.997])
  }
  b.ring(0xcab38a, 0.112, 0.629, 1.788, 0.139, 0.018, front, 16)
  b.ring(0xcab38a, 0.112, 0.658, 1.788, 0.137, 0.018, front, 16)
  b.ring(0xc65b32, -0.26, 0.644, -1.92, 0.206, 0.059, front, 18)
  b.line(wood, 0.031, [0.302, 1.301, -1.396], [0.926, 0.197, -2.331])
  b.oval(wood, 0.929, 0.198, -2.33, 0.055, 0.176, 0.056, tilt(0.643, 0, 0.461))
  // Green glazed barrel roof with gold seams and flared end caps.
  const roof = []
  for (let i = -6; i <= 6; i++) {
    const z = i * 0.243,
      y = 1.798 + 0.104 * Math.pow(i / 6, 4)
    const top = Array.from({ length: 9 }, (_, j) => {
      const x = (j - 4) * 0.244
      return [x, y + 0.351 * (1 - x * x), z]
    })
    roof.push([
      ...top,
      ...top
        .slice()
        .reverse()
        .map(([x, y, z]) => [x, y - 0.087, z]),
    ])
    if (i % 2 === 0)
      for (let j = 1; j < top.length; j++) b.line(Math.abs(i) === 6 ? yellow : 0x5a7968, 0.025, top[j - 1], top[j])
  }
  skiff(b, roof, [
    eave,
    0x2f5951,
    0x3a6058,
    0x466e62,
    0x466e62,
    0x3a6058,
    0x2f5951,
    eave,
    wood,
    wood,
    wood,
    wood,
    wood,
    wood,
    wood,
    wood,
    wood,
    wood,
  ])
  for (const s of sides) {
    b.box(wood, s * 0.925, 1.803, 0, 0.119, 0.087, 3.02)
    b.box(0xad8149, s * 0.958, 1.842, 0, 0.065, 0.061, 3.027)
    b.oval(wood, 0, 2.231, s * 1.468, 0.082, 0.099, 0.119)
  }
  b.box(ivory, 0, 0.656, -2.451, 0.473, 0.12, 0.077)
  b.box(wood, 0, 0.456, -2.455, 0.374, 0.254, 0.06)
  b.box(wood, 0, 0.539, 0.095, 0.33, 0.138, 0.691, 0.061)
  b.box(light, 0, 0.682, 0.095, 0.474, 0.156, 0.794, 0.064)
  b.oval(white, -0.076, 0.79, -0.123, 0.047, 0.054, 0.047)
  b.oval(white, 0.084, 0.79, 0.18, 0.047, 0.051, 0.047)
  return b.finish('boat')
}

function build(mode, year, age,variant) {
  const group = new THREE.Group()
  if (mode === 'bus') group.add(bus(year))
  else if (mode === 'car') group.add(car(year,variant))
  else if (mode === 'boat') group.add(vessel())
  else {
    person(group, age, mode,variant)
    if (mode !== 'walk') {
      cycle(group, mode === 'ebike')
    }
  }
  return group
}

export function traveller(mode = 'walk', year = 2026, age = 26,variant=0) {
  if (!['walk', 'bike', 'ebike', 'bus', 'car', 'boat'].includes(mode)) mode = 'walk'
  const era = year < 2000 ? 'old' : year < 2015 ? 'mid' : 'new'

  const human = mode === 'walk' || mode === 'bike' || mode === 'ebike'
  const key =
    mode + variant + (human ? (age < 10 ? 'small' : age < 13 ? 'child' : age >= 60 ? 'senior' : 'adult') : mode === 'boat' ? '' : era)
  if (!cache.has(key)) cache.set(key, build(mode, year, age,variant))
  const model = human ? cloneRig(cache.get(key)) : cache.get(key).clone()
  const group = new THREE.Group()
  group.name = 'traveller-' + mode
  group.add(model)
  if(mode!=='boat'){
    const length=mode==='bus'?3.35:mode==='car'?2.1:mode==='walk'?.55:1.59
    const width=mode==='bus'?1.41:mode==='car'?1.05:.5
    const shadow=new THREE.Mesh(new THREE.PlaneGeometry(width*2,length*2),new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:'varying vec2 p; void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 p; void main(){gl_FragColor=vec4(.045,.04,.035,.51*(1.-smoothstep(.04,1.,dot(p,p))));}'
    }))
    shadow.position.y=.012;shadow.rotation.x=-half
    group.add(shadow)
  }
  if(mode==='car'||mode==='bus'){
    const stop=new THREE.MeshBasicMaterial({color:0xff3623})
    for(const s of sides){
      const tail=new THREE.Mesh(new THREE.BoxGeometry(mode==='car'?.305:.26,.093,.05),stop)
      tail.position.set(s*(mode==='car'?.47:.8),mode==='car'?.6:.72,mode==='car'?-1.56:-2.7)
      model.add(tail)
    }
    group.userData.brake=on=>{stop.color.setHex(on?0xff4122:0x80221e)}
  }
  // Independent of the outer display scale used indoors and for street traffic.
  if (human) model.scale.setScalar(THREE.MathUtils.clamp(0.662 + Math.max(0, age - 6) * 0.0307, 0.662, 1))
  const parts = {}
  model.traverse((p) => {
    if (p.name) parts[p.name] = p
  })
  if (human) {
    // The shared geometry outlives a traveller; the skeleton's GPU texture does not.
    const release = () => parts.traveller.skeleton.dispose()
    group.addEventListener('removed', release)
    group.addEventListener('added', () => {
      const parent = group.parent
      if (parent?.isGroup) {
        parent.addEventListener('removed', release)
        const detach = () => {
          parent.removeEventListener('removed', release)
          group.removeEventListener('removed', detach)
        }
        group.addEventListener('removed', detach)
      }
    })
  }
  group.userData.tick = (time, moving) => {
    if (mode === 'boat') {
      parts.boat.position.y = 0.021 * Math.sin(time * 1.67)
      parts.boat.rotation.z = 0.015 * Math.sin(time * 1.51)
      parts.boat.rotation.x = 0.012 * Math.cos(time * 1.7)
    } else if (human) pose(parts, mode, age, time, moving)
  }
  group.userData.tick(0, false)
  return group
}
