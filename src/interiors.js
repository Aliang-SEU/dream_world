import {rink} from './cities/mixc-rink.js'
import {halls} from './cities/halls.js'
import {terraces} from './cities/terraces.js'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// An open-front, 14 × 8 metre cutaway. Only floor inlays enter the playable aisle.
// Geometry is baked to one vertex-colour mesh, with a second atlas for painted details.
const PI = Math.PI,
  T = 2 * PI,
  H = PI / 2,
  S = [-1, 1],
  up = new THREE.Vector3(0, 1, 0)
const v = (...p) => new THREE.Vector3(...p)
const rot = (x = 0, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z))
const straight = rot(),
  face = rot(H),
  side = rot(0, 0, H)
const wood = 0x8b4c31,
  chestnut = 0x673722,
  dark = 0x442728,
  pine = 0xcc8449,
  gold = 0xf5bb4f,
  ivory = 0xffefce
const white = 0xfffaf0,
  jade = 0x218877,
  red = 0xd64432,
  ink = 0x1d3440,
  black = 0x17222f,
  terracotta = 0xe26939
const cube = new THREE.BoxGeometry(),
  sphere = new THREE.SphereGeometry(1, 10, 7)
const tiny = new THREE.SphereGeometry(1, 7, 5),
  tube = new THREE.CylinderGeometry(1, 1, 1, 10)
const albedo = new THREE.MeshLambertMaterial({ vertexColors: true })
const css = (c) => '#' + c.toString(16).padStart(6, '0')
class SetBuilder {
  constructor(kind) {
    this.p = []
    this.n = []
    this.c = []
    this.i = []
    this.raster = []
    this.uv = []
    this.x = 2
    this.y = 2
    this.h = 0
    if (typeof document !== 'undefined') {
      this.canvas = document.createElement('canvas')
      this.canvas.width = 2048
      this.canvas.height = 1024
      this.ctx = this.canvas.getContext('2d')
    }
  }
  add(geometry, color, x, y, z, sx = 1, sy = 1, sz = 1, q = straight) {
    const m = new THREE.Matrix4().compose(v(x, y, z), q, v(sx, sy, sz)),
      norm = new THREE.Matrix3().getNormalMatrix(m)
    const { position, normal } = geometry.attributes,
      base = this.p.length / 3,
      rgb = new THREE.Color(color),
      vec = new THREE.Vector3()
    for (let j = 0; j < position.count; j++) {
      vec.fromBufferAttribute(position, j).applyMatrix4(m)
      this.p.push(vec.x, vec.y, vec.z)
      vec.fromBufferAttribute(normal, j).applyNormalMatrix(norm)
      this.n.push(vec.x, vec.y, vec.z)
      this.c.push(rgb.r, rgb.g, rgb.b)
    }
    if (geometry.index) for (const i of geometry.index.array) this.i.push(i + base)
    else for (let j = 0; j < position.count; j++) this.i.push(j + base)
  }
  box(c, x, y, z, w, h, d, r = 0, q) {
    if (r) this.add(new RoundedBoxGeometry(w, h, d, 1, r), c, x, y, z, 1, 1, 1, q)
    else this.add(cube, c, x, y, z, w, h, d, q)
  }
  oval(c, x, y, z, w, h = w, d = w, q) {
    this.add(Math.max(w, h, d) < 0.18 ? tiny : sphere, c, x, y, z, w, h, d, q)
  }
  cyl(c, x, y, z, r, h, q, n = 10, bottom = r) {
    if (n === 10 && bottom === r) this.add(tube, c, x, y, z, r, h, r, q)
    else this.add(new THREE.CylinderGeometry(r, bottom, h, n), c, x, y, z, 1, 1, 1, q)
  }
  line(c, r, a, b) {
    const d = v(...b).sub(v(...a)),
      l = d.length(),
      m = v(...a).addScaledVector(d, 0.5)
    this.cyl(c, m.x, m.y, m.z, r, l, new THREE.Quaternion().setFromUnitVectors(up, d.normalize()))
  }
  torus(c, x, y, z, r, t, q = straight, steps = 22) {
    this.add(new THREE.TorusGeometry(r, t, 6, steps), c, x, y, z, 1, 1, 1, q)
  }
  paint(x, y, z, w, h, draw) {
    if (!this.ctx) return
    const W = Math.ceil(w * 124),
      L = Math.ceil(h * 124)
    if (this.x + W + 3 > 2048) {
      this.x = 2
      this.y += this.h + 4
      this.h = 0
    }
    if (this.y + L + 4 > this.canvas.height) throw new Error('interior art atlas full')
    const a = this.x,
      b = this.y
    this.x += W + 4
    this.h = Math.max(this.h, L)
    const g = this.ctx
    g.save()
    g.translate(a, b)
    g.beginPath()
    g.rect(0, 0, W, L)
    g.clip()
    draw(g, W, L)
    g.restore()
    const l = x - w * 0.5,
      r = x + w * 0.5,
      t = y + h * 0.5,
      d = y - h * 0.5
    const u = (a + 1) / 2048,
      U = (a + W - 1) / 2048,
      V = 1 - (b + 1) / this.canvas.height,
      f = 1 - (b + L - 1) / this.canvas.height
    this.raster.push(l, d, z, r, d, z, r, t, z, l, d, z, r, t, z, l, t, z)
    this.uv.push(u, f, U, f, U, V, u, f, U, V, u, V)
  }
  plaque(text, x, y, z, w, h, bg = dark, fg = gold, edge = gold) {
    this.box(edge, x, y, z, w + 0.12, h + 0.12, 0.16, 0.035)
    this.box(bg, x, y, z + 0.08, w, h, 0.058)
    this.paint(x, y, z + 0.112, w, h, (g, W, L) => {
      g.fillStyle = css(bg)
      g.fillRect(0, 0, W, L)
      g.lineWidth = Math.max(1, L * 0.019)
      g.strokeStyle = css(edge)
      g.strokeRect(5, 5, W - 10, L - 10)
      g.font = '700 ' + Math.floor(Math.min(W / (text.length + 1), L * 0.76)) + 'px "STKaiti","Kaiti SC","Songti SC",serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = css(fg)
      const step = Math.min((W - 12) / text.length, L * 1.1)
      Array.from(text).forEach((c, j) => g.fillText(c, W * 0.5 + step * (j - (text.length - 1) * 0.5), L * 0.544))
    })
  }
  done(kind) {
    const group = new THREE.Group(),
      g = new THREE.BufferGeometry()
    group.name = 'interior-' + kind
    for (const [name, arr] of [
      ['position', this.p],
      ['normal', this.n],
      ['color', this.c],
    ])
      g.setAttribute(name, new THREE.Float32BufferAttribute(arr, 3))
    g.setIndex(this.i)
    const furniture = new THREE.Mesh(g, albedo)
    furniture.name = 'furniture'
    group.add(furniture)
    if (this.raster.length) {
      const atlas = new THREE.CanvasTexture(this.canvas)
      atlas.colorSpace = THREE.SRGBColorSpace
      atlas.anisotropy = 4
      const art = new THREE.BufferGeometry()
      art.setAttribute('position', new THREE.Float32BufferAttribute(this.raster, 3))
      art.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
      const mesh = new THREE.Mesh(art, new THREE.MeshBasicMaterial({ map: atlas }))
      mesh.name = 'painted-details'
      group.add(mesh)
    }
    return group
  }
}

function room(b, kind) {
  const live = kind === 'home',
    show = kind === 'theatre',
    shop = kind === 'hutang'
  const trim = live ? wood : show ? 0x182443 : dark,
    base = live ? 0xe4b779 : show ? 0x571f37 : shop ? 0x995e42 : 0xc07f4d
  const panel = live ? 0x81b3a4 : show ? 0x2c3a5a : shop ? 0x86462a : 0x377f78
  b.box(trim, 0, -0.299, 0, 14.62, 0.5, 8.52, 0.09)
  b.box(base, 0, -0.054, 0, 14.56, 0.102, 8.39)
  if (!show)
    for (let j = 0; j < 16; j++) {
      const z = -3.75 + j * 0.5
      const planks = live
        ? [0xe8bb80, 0xeabe82, 0xe0ae70, 0xf1c387]
        : shop
          ? [0xb76d43, 0xba7d55, 0x9d6444, 0xba7851]
          : [0xe0a566, 0xd79956, 0xca8c4e, 0xe1ad6e]
      b.box(planks[j % 4], 0, -0.022, z, 14, 0.044, 0.49)
      for (let i = -1; i <= 1; i++) b.box(base, 4.2 * i + ((j % 3) - 1) * 1.37, -0.002, z, 0.018, 0.005, 0.49)
    }
  b.box(trim, 0, -0.081, 4.111, 14.6, 0.173, 0.249)
  b.box(live ? pine : gold, 0, -0.144, 4.255, 14.18, 0.045, 0.042)
  b.box(show ? 0x233354 : ivory, 0, 2.9, -4.135, 14.54, 5.8, 0.27)
  b.box(panel, 0, 0.87, -3.967, 14, 1.74, 0.091)
  b.box(trim, 0, 1.759, -3.907, 14.09, 0.132, 0.144)
  b.box(trim, 0, 5.683, -3.997, 14.53, 0.255, 0.413)
  b.box(live ? pine : gold, 0, 5.476, -3.809, 14.26, 0.087, 0.088)
  for (const s of S) {
    b.box(show ? 0x394a6a : live ? 0xffdfb2 : 0xeab979, 7.135 * s, 2.9, 0, 0.27, 5.8, 8.238)
    b.box(panel, 6.97 * s, 0.859, 0, 0.08, 1.72, 8.12)
    for (let j = 0; j < 11; j++) b.box(trim, 6.911 * s, 0.832, -3.818 + j * 0.758, 0.086, 1.661, 0.051)
    b.box(trim, 6.933 * s, 1.741, 0, 0.147, 0.119, 8.127)
    b.box(trim, s * 7.102, 5.698, 0, 0.391, 0.234, 8.239)
    b.box(trim, 7.085 * s, 2.9, 4.04, 0.407, 5.8, 0.348, 0.043)
    b.box(live ? pine : gold, 7.085 * s, 0.658, 4.046, 0.418, 0.114, 0.362)
    b.box(trim, 6.79 * s, 2.864, -3.812, 0.317, 5.728, 0.331)
  }
}

function stool(b, x, z, h = 0.75, t = pine) {
  for (const i of S) for (const k of S) b.box(wood, x + 0.228 * i, h * 0.45, z + 0.213 * k, 0.095, h * 0.93, 0.097)
  b.box(t, x, h - 0.074, z, 0.691, 0.148, 0.651, 0.056)
}
function table(b, x, z, w, d, h, paint = wood, top = pine) {
  for (const i of S)
    for (const j of S) {
      const px = x + i * (w / 2 - 0.155),
        pz = z + j * (d / 2 - 0.149)
      b.box(paint, px, h * 0.48, pz, 0.168, h * 0.959, 0.168)
      b.box(dark, px, 0.139, pz, 0.183, 0.278, 0.18)
    }
  b.box(paint, x, h - 0.285, z, w - 0.208, 0.298, d - 0.242)
  b.box(top, x, h - 0.103, z, w, 0.206, d, 0.048)
}
function plant(b, x, y, z, k = 1, paint = terracotta) {
  b.cyl(paint, x, y + 0.288 * k, z, 0.371 * k, 0.57 * k, undefined, 12, 0.274 * k)
  b.cyl(ivory, x, y + 0.514 * k, z, 0.399 * k, 0.101 * k, undefined, 12)
  b.cyl(0x533224, x, y + 0.568 * k, z, 0.337 * k, 0.034 * k)
  for (let i = 0; i < 8; i++) {
    const a = (i * T) / 8,
      len = i % 3 === 0 ? 0.627 : 0.439,
      dy = i % 3 === 0 ? 0.537 : 0.904
    const dx = Math.cos(a) * len,
      dz = Math.sin(a) * len
    const q = new THREE.Quaternion().setFromUnitVectors(up, v(dx, dy, dz).normalize())
    b.oval(
      [0x36916b, 0x6ab34c, 0x227a5b, 0x8ebe47][i % 4],
      x + dx * k * 0.566,
      y + (0.53 + dy * 0.566) * k,
      z + dz * k * 0.566,
      0.172 * k,
      0.58 * k,
      0.084 * k,
      q,
    )
  }
}
function pendant(b, x, z, h, shade) {
  b.cyl(dark, x, (5.74 + h) / 2, z, 0.026, 5.74 - h)
  b.cyl(gold, x, h + 0.079, z, 0.105, 0.159)
  b.cyl(shade, x, h - 0.107, z, 0.14, 0.243, undefined, 16, 0.431)
  b.oval(0xffed99, x, h - 0.234, z, 0.221, 0.159, 0.22)
}
function bowl(b, x, y, z, c, content) {
  b.cyl(c, x, y + 0.099, z, 0.225, 0.189, undefined, 14, 0.119)
  b.cyl(content, x, y + 0.194, z, 0.195, 0.021, undefined, 12)
  b.cyl(c, x, y + 0.028, z, 0.137, 0.055)
}
function books(b, x, y, z, n) {
  const colors = [red, ivory, 0x316c78, 0xffb83b, jade, 0xa97365, 0x609bbc]
  for (let i = 0; i < n; i++) {
    const h = 0.461 + 0.092 * (i % 3)
    b.box(colors[i % 7], x + 0.16 * i, y + h / 2, z, 0.15, h, 0.398)
    b.box(ivory, x + 0.16 * i, y + h * 0.744, z + 0.201, 0.102, 0.042, 0.023)
  }
}
function art(b, x, y, z, w, h, draw, border = wood) {
  b.box(border, x, y, z, w + 0.15, h + 0.15, 0.115, 0.024)
  b.box(ivory, x, y, z + 0.059, w + 0.03, h + 0.03, 0.021)
  b.paint(x, y, z + 0.073, w, h, draw)
}
function skyView(g, W, L, night = false, city = false, tower = true) {
  const grad = g.createLinearGradient(0, 0, 0, L)
  grad.addColorStop(0, night ? '#103064' : '#69c5dc')
  grad.addColorStop(0.68, night ? '#408ab9' : '#ffe3a4')
  grad.addColorStop(0.681, night ? '#133964' : '#56b6bd')
  grad.addColorStop(1, night ? '#2474a1' : '#a9ddd7')
  g.fillStyle = grad
  g.fillRect(0, 0, W, L)
  g.fillStyle = night ? '#fff2b5' : '#fff6c0'
  g.beginPath()
  g.arc(0.681 * W, 0.308 * L, L * 0.149, 0, T)
  g.fill()
  if (night) for (let i = 0; i < 61; i++) g.fillRect((W * ((i * 43.64) % 59)) / 59, (L * ((i * 51.18) % 53)) / 97, 2.2, 2.2)
  for (let i = 0; i < 3; i++) {
    g.fillStyle = (night ? ['#33547c', '#264a70', '#152f58'] : ['#7fb4ac', '#4c978c', '#35786d'])[i]
    g.beginPath()
    g.moveTo(0, L * 0.687)
    for (let j = 0; j <= 100; j++) {
      const t = j / 100
      g.lineTo(W * t, L * (0.46 + i * 0.074 + 0.067 * Math.sin(15 * t + i * 3) + 0.026 * Math.sin(45 * t + i * 4)))
    }
    g.lineTo(W, L * 0.688)
    g.fill()
  }
  if (city)
    for (let i = 0; i < 10; i++) {
      const h = (0.19 + ((i * 17) % 11) * 0.019) * L
      g.fillStyle = i % 2 ? '#72a1a9' : '#4f8d9c'
      g.fillRect(i * W * 0.044, L * 0.676 - h, 0.041 * W, h)
      g.fillStyle = '#ecdc9c'
      for (let j = 0; j < 3; j++) g.fillRect((i * 0.044 + 0.004) * W, L * 0.701 - h + j * 0.05 * L, 0.028 * W, 0.012 * L)
    }
  if (tower) {
    const tx = W * 0.278
    g.fillStyle = night ? '#172140' : '#454846'
    for (let j = 0; j < 5; j++) {
      const y = L * (0.583 - 0.065 * j),
        w = L * (0.108 - 0.01 * j)
      g.fillRect(tx - w * 0.527, y, w * 1.054, L * 0.081)
      g.beginPath()
      g.moveTo(tx - w, y + 0.007 * L)
      g.lineTo(tx, y - L * 0.054)
      g.lineTo(tx + w, y + 0.007 * L)
      g.fill()
      g.fillStyle = night ? '#f5bc5d' : '#f9dda3'
      g.fillRect(tx - w * 0.36, y + 0.022 * L, w * 0.72, 0.013 * L)
      g.fillStyle = night ? '#172140' : '#454846'
    }
    g.fillRect(tx - 1, L * 0.192, 2, L * 0.12)
  }
  g.fillStyle = night ? '#f9ca75' : '#fffae5'
  for (let i = 0; i < 34; i++) {
    const w = W * (0.032 + 0.068 * (1 - i / 35))
    g.fillRect(0.681 * W - w * 0.5 + Math.sin(i * 13.9) * W * 0.036, L * (0.7 + i * 0.008), w, L * 0.005)
  }
}
// A residential view for Caihe. The lake is visible on the television, not from the flat.
function courtyard(g, W, L, year) {
  const sky = g.createLinearGradient(0, 0, 0, L)
  sky.addColorStop(0, '#72c7d9')
  sky.addColorStop(1, '#fff1b0')
  g.fillStyle = sky
  g.fillRect(0, 0, W, L)
  const circle = (x, y, r, c) => {
    g.fillStyle = c
    g.beginPath()
    g.arc(x, y, r, 0, T)
    g.fill()
  }
  circle(W * 0.756, L * 0.208, L * 0.117, '#fff8ca')
  for (let j = 0; j < 3; j++) circle(W * (0.211 + j * 0.077), L * (0.17 + 0.063 * (j % 2)), L * 0.057, '#fcedcd')
  if (year >= 2000)
    for (let j = 0; j < 5; j++) {
      const h = L * ((j % 3) * 0.093 + 0.457 + (year >= 2015 ? 0.101 : 0))
      g.fillStyle = ['#73a5ae', '#98bab6', '#6aa1a7'][j % 3]
      g.fillRect(W * (0.103 + j * 0.211), L - h, 0.136 * W, h)
      g.fillStyle = '#d1e4cc'
      for (let k = 0; k < 4; k++) g.fillRect(W * (0.11 + j * 0.211), L - h + 0.061 * L * (k + 1), 0.117 * W, L * 0.02)
    }
  for (let j = 0; j < 2; j++) {
    const x = W * (j * 0.539 - 0.042),
      y = L * (0.414 + j * 0.103)
    g.fillStyle = j ? '#ead6a9' : '#deb78c'
    g.fillRect(x, y, W * 0.498, L)
    g.fillStyle = '#944e38'
    g.fillRect(x, y, W * 0.498, L * 0.037)
    for (let i = 0; i < 6; i++)
      for (let k = 0; k < 2; k++) {
        g.fillStyle = '#3f7580'
        g.fillRect(x + W * (0.02 + i * 0.08), y + L * (0.087 + 0.167 * k), W * 0.057, L * 0.103)
        g.fillStyle = '#ffecd2'
        g.fillRect(x + W * (0.044 + i * 0.08), y + L * (0.087 + 0.167 * k), W * 0.008, L * 0.103)
      }
  }
  for (let i = 0; i < 14; i++)
    circle(
      W * i * 0.079,
      L * (0.922 + 0.081 * Math.cos(i * 2.676)),
      L * (0.163 + 0.05 * Math.sin(i)),
      ['#357e58', '#6bac4b', '#82b757'][i % 3],
    )
}
function home(b, year) {
  const old = year < 2000,
    now = year >= 2015,
    sage = 0x477e70,
    couch = old ? 0x588f76 : now ? 0xe97b4d : 0x528fab
  art(b, -0.66, 3.66, -3.796, 4.06, 2.424, (g, W, L) => courtyard(g, W, L, year))
  for (let j = -1; j <= 1; j++) {
    b.box(white, -0.66 + j * 1.91, 3.65, -3.659, 0.089, 2.386, 0.071)
    b.box(white, -0.66, 3.66 + j * 1.128, -3.64, 4.04, 0.064, 0.088)
  }
  b.box(wood, -0.66, 2.393, -3.597, 4.63, 0.146, 0.617, 0.028)
  b.line(wood, 0.044, [-3.17, 5.121, -3.475], [1.879, 5.121, -3.475])
  for (const s of S)
    for (let n = 0; n < 4; n++) {
      const c = old ? [0xd5704c, 0xe6895e] : [0x168874, 0x39b6a2]
      b.cyl(c[n % 2], -0.66 + s * (1.74 + n * 0.161), 3.843, -3.444, 0.138, 2.55, undefined, 8, 0.102)
    }
  plant(b, -1.927, 2.456, -3.391, 0.511, sage)
  // An enamel kitchen cabinet gives way to a two-door refrigerator.
  const finish = old ? 0x5da4a1 : now ? 0xc3d5d4 : 0xe6e2d4
  b.box(finish, -5.835, 1.594, -3.109, 1.483, 3.188, 1.283, 0.117)
  for (const [y, h] of [
    [1.079, 1.987],
    [2.642, 1.073],
  ]) {
    b.box(finish, -5.835, y, -2.421, 1.424, h, 0.113, 0.056)
    b.box(old ? gold : ink, -5.328, y, -2.317, 0.066, 0.466, 0.091, 0.021)
  }
  b.box(ink, -5.835, 2.09, -2.406, 1.359, 0.035, 0.103)
  b.box(old ? pine : ivory, -5.94, 2.744, -2.34, 0.51, 0.327, 0.062, 0.018, rot(0, 0, 0.133))
  b.oval(red, -5.99, 2.886, -2.274, 0.062)
  b.box(pine, -4.133, 0.708, -3.298, 1.683, 1.412, 1.101, 0.047)
  b.box(ivory, -4.133, 1.443, -3.302, 1.769, 0.137, 1.193, 0.034)
  for (const s of S) {
    b.box(wood, -4.123 + s * 0.401, 0.706, -2.727, 0.728, 1.164, 0.066)
    b.oval(gold, -4.134 + s * 0.174, 0.76, -2.65, 0.052)
  }
  b.oval(sage, -4.36, 1.816, -3.161, 0.372, 0.343, 0.366)
  b.cyl(ink, -4.36, 2.061, -3.161, 0.228, 0.091)
  b.torus(ink, -4.36, 2.021, -3.161, 0.292, 0.037)
  b.line(sage, 0.081, [-4.12, 1.835, -3.161], [-3.872, 2.043, -3.161])
  b.box(pine, -4.189, 3.456, -3.618, 1.69, 0.137, 0.526)
  books(b, -4.908, 3.528, -3.582, 5)
  plant(b, -3.711, 3.524, -3.558, 0.614)
  // Family table with rice, two pairs of chopsticks, soup and fruit.
  table(b, -0.311, -1.733, 3.167, 1.877, 1.202, wood, old ? pine : 0xf6ca86)
  b.box(old ? 0xd64639 : 0x52a08a, -0.343, 1.213, -1.733, 0.733, 0.029, 1.914)
  for (const s of S) {
    stool(b, -0.33 + s * 2.023, -1.465, 0.689, old ? wood : 0xc55c38)
    bowl(b, -0.331 + s * 1.049, 1.206, -1.49, white, ivory)
    for (const d of S)
      b.line(wood, 0.014, [-0.311 + s * 1.382, 1.234, -1.749 + d * 0.051], [-0.311 + s * 0.645, 1.233, -1.887 + d * 0.044])
  }
  // A spare print left on the table, copied from the framed family photograph.
  b.box(ivory, 0.563, 1.234, -2.228, 0.753, 0.037, 0.512, 0.011)
  b.box(0x956548, 0.563, 1.255, -2.228, 0.676, 0.015, 0.404)
  for (const s of S) {
    b.box(0xe5c28f, 0.563 + s * 0.111, 1.267, -2.179, 0.151, 0.014, 0.157)
    b.oval(0xe7ae73, 0.563 + s * 0.111, 1.281, -2.31, 0.063, 0.013, 0.062)
  }
  bowl(b, -0.31, 1.24, -1.258, ivory, 0xf2aa32)
  b.oval(white, -0.351, 1.275, -2.066, 0.531, 0.069, 0.358)
  for (let i = 0; i < 6; i++)
    b.oval(i % 2 ? red : 0xffad22, -0.371 + 0.213 * Math.cos(i), 1.397, -2.055 + 0.176 * Math.sin(i), 0.121)
  b.box(0x874831, 3.952, 0.65, -3.143, 4.72, 1.261, 1.328, 0.092)
  b.box(pine, 3.952, 1.286, -3.143, 4.819, 0.141, 1.429, 0.053)
  for (let i = 0; i < 4; i++) {
    b.box(pine, 2.203 + i * 1.177, 0.68, -2.462, 1.081, 0.91, 0.076)
    b.box(dark, 2.203 + i * 1.177, 0.834, -2.384, 0.297, 0.066, 0.065)
  }
  const tx = 3.487,
    tw = old ? 1.61 : now ? 3.352 : 2.174,
    th = old ? 1.239 : now ? 1.788 : 1.495
  b.box(black, tx, 1.429, -3.121, tw * 0.726, 0.156, 0.607, 0.054)
  b.box(old ? wood : now ? black : 0x677174, tx, 1.583 + th / 2, -3.135, tw + 0.214, th + 0.24, now ? 0.185 : 1.084, 0.071)
  art(b, tx, 1.573 + th / 2, now ? -3.003 : -2.571, tw, th, (g, W, L) => skyView(g, W, L, true, false, !old), ink)
  if (old) {
    for (const s of S) b.line(ink, 0.023, [tx, 2.92, -3.164], [tx + s * 0.616, 3.752, -3.164])
    b.box(0x4c493b, 5.347, 1.747, -3.037, 1.11, 0.772, 0.698, 0.063)
    b.cyl(black, 5.099, 1.748, -2.683, 0.267, 0.048, face, 14)
    for (let j = 0; j < 4; j++) b.box(gold, 5.596, 1.577 + 0.106 * j, -2.668, 0.336, 0.041, 0.05)
  } else {
    books(b, 5.376, 1.36, -2.966, 5)
    b.box(0x257281, 5.618, 2.094, -3.049, 0.429, 0.081, 0.282)
  }
  b.cyl(wood, 5.608, 4.303, -3.73, 0.559, 0.204, face, 24)
  b.cyl(ivory, 5.608, 4.303, -3.604, 0.485, 0.068, face, 24)
  b.line(ink, 0.029, [5.608, 4.303, -3.532], [5.552, 4.638, -3.532])
  b.line(ink, 0.029, [5.608, 4.303, -3.532], [5.856, 4.167, -3.532])
  b.oval(red, 5.608, 4.303, -3.5, 0.059)
  // Little framed photograph above the television, with two figures at sunset.
  art(b, 3.434, 4.338, -3.774, 1.643, 1.039, (g, W, L) => {
    g.fillStyle = '#f5d796'
    g.fillRect(0, 0, W, L)
    g.fillStyle = '#b78458'
    g.fillRect(0, L * 0.408, W, L * 0.416)
    for (let j = 0; j < 8; j++) {
      const x = (W * (j + 0.5)) / 8
      g.fillStyle = '#704b39'
      g.fillRect(x - 0.026 * W, 0.362 * L, 0.052 * W, 0.303 * L)
      g.beginPath()
      g.arc(x, L * 0.336, L * 0.061, 0, T)
      g.fill()
      g.strokeStyle = '#fdf1c6'
      g.lineWidth = L * 0.022
      g.beginPath()
      g.moveTo(x, 0.718 * L)
      g.quadraticCurveTo(x - W * 0.021, L * 0.157, x - W * 0.067, 0.785 * L)
      g.stroke()
    }
    g.fillStyle = '#618983'
    g.fillRect(0, L * 0.74, W, L * 0.26)
    for (let j = 0; j < 2; j++) {
      const x = W * (0.52 + 0.21 * j),
        y = L * (0.6 + j * 0.096)
      g.fillStyle = j ? '#fc9532' : '#b54032'
      g.fillRect(x - W * 0.077, y, W * 0.154, L * 0.41)
      g.fillStyle = '#49271e'
      g.beginPath()
      g.arc(x, y, L * 0.158, 0, T)
      g.fill()
      g.fillStyle = '#ffc48a'
      g.beginPath()
      g.arc(x, y + L * 0.042, L * 0.113, 0, T)
      g.fill()
    }
  })
  // Sofa faces the dining table. A folded blanket and slippers are left out.
  b.box(couch, -5.777, 0.513, 0.519, 1.598, 0.854, 3.947, 0.194)
  b.box(couch, -6.392, 1.212, 0.519, 0.476, 1.606, 3.949, 0.158)
  for (const s of S) {
    b.box(couch, -5.808, 0.905, 0.519 + s * 1.813, 1.69, 1.123, 0.325, 0.146)
    b.box(s === 1 ? ivory : 0xf5ad26, -5.944, 1.302, 0.519 + 1.054 * s, 0.52, 0.828, 0.832, 0.168, rot(0.115 * s, 0, -0.184))
    b.box(0x327a8b, -4.603, 0.087, 0.657 + s * 0.198, 0.597, 0.128, 0.327, 0.052)
  }
  b.box(0xf9ca63, -5.371, 0.976, 0.57, 0.871, 0.147, 1.007, 0.05)
  for (const i of [-1, 0, 1]) b.box(ivory, -5.371, 1.049, 0.57 + i * 0.344, 0.871, 0.021, 0.061)
  b.box(0x4e9a88, 5.597, 0.648, -0.256, 1.66, 1.296, 1.774, 0.056)
  b.box(pine, 5.597, 1.334, -0.256, 1.754, 0.151, 1.886, 0.048)
  plant(b, 5.609, 1.408, -0.381, 0.997)
  b.box(0xe9ab52, 5.609, 0.91, 0.664, 1.299, 0.364, 0.049, 0.014)
  b.box(wood, 5.609, 0.911, 0.705, 0.31, 0.072, 0.042)
  b.box(0xf8de9e, -0.074, 0.009, 1.618, 5.893, 0.018, 2.025)
  for (const s of S) b.box(couch, -0.074, 0.021, 1.62 + s * 0.849, 5.792, 0.012, 0.085)
  pendant(b, -0.155, -1.261, 4.952, terracotta)
  plant(b, 5.917, 0, 2.657, 1.341, jade)
}

function lantern(b, x, y, z) {
  b.line(dark, 0.023, [x, 5.663, z], [x, y + 0.514, z])
  b.oval(red, x, y, z, 0.44, 0.529, 0.44)
  for (const d of S) {
    b.cyl(gold, x, y + d * 0.476, z, 0.241, 0.11, undefined, 12)
    b.cyl(0xff9a3f, x, y + d * 0.349, z, 0.35, 0.039, undefined, 12)
  }
  b.cyl(gold, x, y - 0.744, z, 0.056, 0.45)
  b.cyl(red, x, y - 0.974, z, 0.1, 0.273, undefined, 10, 0.136)
}
function umbrella(b, x, y, z, r, paint, q, showHandle = false) {
  const local = (a, h, d) =>
    v(a, h, d)
      .applyQuaternion(q)
      .add(v(x, y, z))
      .toArray()
  const n = 18
  b.cyl(paint, ...local(0, 0, 0), 0.018 * r, 0.458 * r, q, n, r)
  for (let i = 0; i < n; i++) {
    const a = (T * i) / n,
      co = Math.cos(a),
      si = Math.sin(a),
      p = local(co * r, -0.229 * r, si * r)
    b.line(ivory, 0.011 * r, local(0, 0.243 * r, 0), p)
    b.oval(gold, ...p, 0.028 * r)
    if (i % 3 === 0) {
      const m = a + PI / n
      for (let j = 0; j < 5; j++) {
        const t = m + 0.083 * Math.cos((T * j) / 5),
          k = 0.641 + 0.052 * Math.sin((T * j) / 5)
        b.oval(ivory, ...local(Math.cos(t) * r * k, (0.265 - 0.458 * k) * r, Math.sin(t) * r * k), 0.039 * r)
      }
      b.oval(gold, ...local(Math.cos(m) * r * 0.642, -0.011 * r, Math.sin(m) * r * 0.642), 0.048 * r)
    }
  }
  b.cyl(wood, ...local(0, 0.264 * r, 0), 0.064 * r, 0.147 * r, q)
  if (showHandle) b.line(wood, 0.041 * r, local(0, 0.196 * r, 0), local(0, -1.623 * r, 0))
}
function hefang(b) {
  b.box(0xb1512f, 0, 3.638, -3.826, 12.976, 3.652, 0.184)
  for (let i = 0; i < 33; i++) b.box(wood, -6.4 + i * 0.4, 3.518, -3.705, 0.065, 3.695, 0.111)
  b.plaque('江南伞作', 0, 4.83, -3.428, 3.55, 0.87, 0x145754, ivory, gold)
  for (const s of S) {
    b.box(dark, s * 5.219, 3.061, -3.51, 0.203, 4.896, 0.283)
    lantern(b, s * 5.894, 4.134, -2.048)
    lantern(b, s * 6.389, 4.314, 1.919)
  }
  const wall = rot(1.387)
  umbrella(b, -3.513, 3.788, -3.071, 1.356, 0xf59a37, wall)
  umbrella(b, -1.796, 2.865, -2.917, 0.885, 0x2c928c, wall)
  umbrella(b, 0.116, 3.091, -2.936, 1.064, 0xe4403b, wall)
  umbrella(b, 2.133, 2.943, -3.021, 0.953, 0xf8c864, wall)
  umbrella(b, 3.677, 3.874, -3.042, 1.289, 0x427f93, wall)
  table(b, 0, -1.333, 6.381, 1.991, 1.352, wood, 0xc07b41)
  b.box(terracotta, 0, 0.731, -0.553, 5.979, 1.092, 0.17)
  b.box(ivory, 0, 1.377, -1.322, 2.689, 0.039, 1.586)
  for (let j = 0; j < 11; j++) {
    const a = j * 0.278
    b.line(wood, 0.018, [0.081, 1.404, -0.84], [0.081 + 1.12 * Math.cos(a), 1.406, -0.84 - 1.12 * Math.sin(a)])
  }
  for (let j = 0; j < 5; j++)
    b.cyl([red, jade, 0xe99f32, 0xd05c52, 0xf1d387][j], -2.66 + j * 0.243, 1.489, -1.369, 0.12, 1.26, face)
  b.cyl(0x286f71, 1.93, 1.595, -1.571, 0.222, 0.444)
  for (let i = 0; i < 6; i++) {
    const x = 1.733 + 0.08 * i
    b.line(wood, 0.025, [1.923, 1.595, -1.571], [x, 2.248 + 0.033 * (i % 2), -1.591])
    b.oval(ink, x, 2.28 + 0.033 * (i % 2), -1.591, 0.036, 0.097, 0.037)
  }
  bowl(b, 2.494, 1.351, -1.02, ivory, red)
  bowl(b, 1.846, 1.351, -0.871, ivory, jade)
  b.plaque('手作', 0, 0.75, -0.428, 1.618, 0.696, 0xb13e2c, ivory, 0xffda78)
  for (const s of S) {
    b.box(wood, 5.145 * s, 1.177, -2.828, 2.534, 2.354, 1.419, 0.065)
    for (let j = 0; j < 3; j++) {
      b.box(dark, 5.145 * s, 0.487 + 0.731 * j, -2.094, 2.279, 0.609, 0.074)
      for (let i = 0; i < 7; i++) {
        const color = [0xf2c994, 0xe98344, ivory, jade, 0xd84c37][(i + j * 3) % 5]
        b.cyl(color, 5.145 * s + 0.309 * (i - 3), 0.437 + 0.731 * j, -2.103, 0.136, 0.237, face)
      }
    }
    const bx = s * 5.587
    b.cyl(wood, bx, 0.776, 1.373, 0.703, 1.552, undefined, 14, 0.536)
    for (const y of [0.219, 1.395]) b.cyl(gold, bx, y, 1.373, 0.546 + 0.102 * y, 0.079, undefined, 14)
    for (let j = 0; j < 6; j++) {
      const angle = (j * T) / 6,
        x = bx + 0.423 * Math.cos(angle),
        z = 1.373 + 0.42 * Math.sin(angle),
        h = 2.016 + 0.178 * (j % 3)
      b.cyl([0xe44d35, 0xf6b43d, 0x109483][j % 3], x, h, z, 0.069, 0.979, undefined, 10, 0.213)
      b.cyl(wood, x, h + 0.597, z, 0.052, 0.343)
      b.cyl(ivory, x, h + 0.104, z, 0.15, 0.085)
    }
  }
  umbrella(b, -4.874, 3.239, -1.869, 0.913, 0xdb4642, rot(0.677, 0, 0.217), true)
  plant(b, 5.014, 2.361, -2.692, 0.964, jade)
  stool(b, -4.333, -0.324)
  stool(b, 4.521, -0.608)
}

function jar(b, x, y, z, k) {
  b.oval(white, x, y + 0.339 * k, z, 0.309 * k, 0.343 * k, 0.309 * k)
  for (const h of [0.237, 0.411]) b.cyl(0x245b80, x, y + h * k, z, 0.309 * k, 0.036 * k, undefined, 12)
  b.cyl(white, x, y + 0.566 * k, z, 0.24 * k, 0.188 * k)
  b.cyl(0x25688b, x, y + 0.692 * k, z, 0.273 * k, 0.083 * k)
  b.oval(gold, x, y + 0.776 * k, z, 0.071 * k)
}
function pharmacy(b) {
  b.box(dark, 0, 2.744, -3.477, 13.071, 5.48, 0.881, 0.07)
  b.box(gold, 0, 4.54, -3.008, 13.014, 0.094, 0.11)
  b.plaque('胡庆余堂', 0, 5.027, -2.943, 4.211, 0.837, 0x3f2021, 0xffd367)
  b.plaque('戒欺', 0, 3.497, -2.887, 1.932, 1.037, 0x42191c, 0xffcb54)
  const names = [
    '陈皮',
    '茯苓',
    '白芷',
    '甘草',
    '当归',
    '玉竹',
    '黄芪',
    '山楂',
    '丁香',
    '薄荷',
    '桂枝',
    '桔梗',
    '白术',
    '杏仁',
    '麦冬',
    '百合',
    '莲子',
    '山药',
    '贝母',
    '桂圆',
  ]
  for (const s of S) {
    lantern(b, 5.707 * s, 4.402, -1.894)
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 6; i++) {
        const x = s * (1.684 + i * 0.778),
          y = 1.288 + j * 0.701
        b.box((i + j) % 2 === 0 ? wood : 0x98502b, x, y, -2.983, 0.733, 0.656, 0.211)
        b.box(0x6d3925, x, y, -2.858, 0.594, 0.556, 0.064)
        b.box(0xdca760, x, y + 0.118, -2.818, 0.349, 0.186, 0.039)
        b.paint(x, y + 0.118, -2.795, 0.33, 0.174, (g, W, L) => {
          g.fillStyle = '#eec788'
          g.fillRect(0, 0, W, L)
          g.fillStyle = '#42190c'
          g.font = 'bold 16px "Songti SC",serif'
          g.textAlign = 'center'
          g.textBaseline = 'middle'
          g.fillText(names[(i + j * 6 + (s > 0 ? 7 : 0)) % names.length], W / 2, L * 0.53)
        })
        b.oval(gold, x, y - 0.106, -2.777, 0.074, 0.058, 0.069)
      }
    for (const j of [1.194, 6.364]) {
      b.cyl(chestnut, s * j, 2.338, -2.782, 0.116, 4.291)
      for (const y of [1.112, 3.994, 4.214]) b.cyl(gold, s * j, y, -2.782, 0.125, 0.076)
    }
    for (let i = 0; i < 4; i++) jar(b, s * (2.869 + i * 0.726), 4.61, -2.993, 0.793)
    // Medicine packets, porcelain and old wooden storage bins.
    b.box(wood, 5.928 * s, 0.774, 0.474, 1.369, 1.548, 3.526, 0.056)
    b.box(pine, 5.928 * s, 1.59, 0.474, 1.486, 0.133, 3.586, 0.039)
    for (let i = 0; i < 3; i++) jar(b, 5.881 * s, 1.662, -0.625 + i * 1.115, i % 2 === 0 ? 1.176 : 1.641)
    for (let j = 0; j < 2; j++) {
      b.box(chestnut, 5.934 * s, 0.464 + 0.677 * j, 2.262, 1.213, 0.593, 0.077)
      b.oval(gold, 5.934 * s, 0.456 + 0.678 * j, 2.343, 0.086)
    }
  }
  table(b, 0, -1.062, 9.45, 1.878, 1.456, chestnut, 0xa0562d)
  b.box(wood, 0, 0.675, -0.277, 9.247, 1.298, 0.22)
  for (let j = -3; j <= 3; j++) {
    b.box(dark, j * 1.301, 0.717, -0.152, 1.249, 1.064, 0.072)
    b.box(0x8e4829, j * 1.301, 0.717, -0.093, 1.08, 0.881, 0.064)
    b.box(0xa6542e, j * 1.301, 0.71, -0.049, 0.536, 0.536, 0.027, 0, rot(0, 0, PI / 4))
    b.oval(gold, j * 1.301, 0.715, -0.022, 0.071)
  }
  for (let k = 0; k < 3; k++) {
    const x = -3.87 + 1.089 * k
    b.box(pine, x, 1.571, -0.979, 0.963, 0.233, 1.162, 0.051)
    b.box(chestnut, x, 1.683, -0.979, 0.859, 0.047, 1.04)
    for (let i = 0; i < 15; i++) {
      const col = [0xa8301d, 0xedb348, 0x9cbd6b][k]
      b.oval(
        col,
        x + ((i % 4) - 1.5) * 0.193,
        1.751 + 0.032 * (i % 3),
        -0.978 + (Math.floor(i / 4) - 1.5) * 0.217,
        0.113,
        0.073,
        0.129,
        rot(0, i, 0),
      )
    }
  }
  // Freestanding brass balance with two suspended pans.
  b.cyl(dark, 0.395, 1.563, -1.105, 0.364, 0.208, undefined, 14)
  b.cyl(gold, 0.395, 2.152, -1.105, 0.044, 1.331)
  b.oval(gold, 0.395, 2.847, -1.105, 0.105)
  b.line(gold, 0.035, [-0.526, 2.671, -1.105], [1.316, 2.77, -1.105])
  for (const s of S) {
    const x = 0.395 + s * 0.811
    for (let j = 0; j < 3; j++)
      b.line(
        gold,
        0.013,
        [x, 2.721 + s * 0.047, -1.105],
        [x + 0.303 * Math.cos((T * j) / 3), 2.098 + s * 0.058, -1.105 + 0.303 * Math.sin((T * j) / 3)],
      )
    b.cyl(0xebaf3f, x, 2.044 + s * 0.058, -1.105, 0.322, 0.103, undefined, 14, 0.203)
  }
  for (let i = 0; i < 3; i++) {
    const x = 2.161 + i * 0.792,
      y = 1.693 + 0.292 * (i % 2)
    b.box(0xdba965, x, y, -1.161, 0.654, 0.468 + 0.58 * (i % 2), 0.733, 0.049)
    b.box(red, x, y, -1.161, 0.098, 0.483 + 0.586 * (i % 2), 0.758)
    b.box(red, x, y, -1.161, 0.669, 0.483 + 0.586 * (i % 2), 0.082)
  }
  plant(b, -5.835, 0, 3.109, 1.105)
  plant(b, 5.835, 0, 3.109, 1.105)
}

function theatre(b) {
  b.box(0x631c31, 0, 0.007, 1.77, 13.9, 0.018, 4.231)
  b.box(0xb42338, 0, 0.018, 1.77, 4.118, 0.012, 4.143)
  for (const s of S) b.box(gold, 1.927 * s, 0.027, 1.781, 0.044, 0.009, 4.21)
  b.box(0x482035, 0, 0.318, -1.986, 12.75, 0.646, 3.732, 0.054)
  b.box(pine, 0, 0.7, -1.928, 12.886, 0.119, 3.689, 0.043)
  b.box(gold, 0, 0.52, -0.105, 12.618, 0.064, 0.041)
  art(b, 0, 3.122, -3.667, 9.18, 4.321, (g, W, L) => skyView(g, W, L, true, false), black)
  for (const s of S) {
    for (let i = 0; i < 8; i++) {
      const x = s * (4.36 + i * 0.268)
      b.cyl([0xac1e3f, 0xdb2743, 0x8f2036][i % 3], x, 3.132, -2.84 + (i % 2) * 0.107, 0.239, 4.726, undefined, 9, 0.277)
      b.cyl(gold, x, 2.207, -2.833 + (i % 2) * 0.107, 0.279, 0.127)
      b.cyl(0x841836, s * (4.073 + i * 0.303), 4.991, -2.917, 0.287, 0.73, undefined, 9, 0.353)
    }
    for (let i = 0; i < 3; i++) {
      b.box(0xf8c486, s * 6.822, 3.368, -1.077 + i * 1.932, 0.168, 2.484, 0.182, 0.047)
      b.box(gold, s * 6.809, 4.766, -1.078 + i * 1.932, 0.194, 0.124, 0.246)
    }
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 3; i++) {
        const x = s * (4.563 + i * 0.846),
          z = 0.347 + row * 1.248,
          y = 0.108 * row
        b.box(ink, x, y * 0.518 + 0.11, z, 0.675, 0.218 + y, 0.695, 0.048)
        b.box(0xcd2340, x, y + 0.44, z, 0.716, 0.231, 0.743, 0.089)
        b.box(0xb11e36, x, y + 0.828, z + 0.352, 0.777, 1.087, 0.222, 0.108, rot(0.101))
        b.box(0xe54145, x, y + 1.254, z + 0.382, 0.743, 0.24, 0.224, 0.103)
        b.box(gold, x, y + 1.053, z + 0.493, 0.207, 0.066, 0.027)
        for (const j of S) b.box(ink, x + j * 0.381, y + 0.718, z, 0.112, 0.225, 0.832, 0.044)
      }
  }
  for (let i = -2; i <= 2; i++) {
    b.oval(0x9d1e35, i * 2.39, 5.359, -2.85, 1.664, 0.477, 0.246)
    b.oval(gold, i * 2.39, 5.231, -2.935, 1.607, 0.432, 0.146)
    b.cyl(0x3c4050, i * 2.414, 5.063, -1.067, 0.161, 0.349, rot(0.441))
    b.cyl(0xffe8a5, i * 2.414, 4.869, -1.16, 0.145, 0.076, rot(0.441))
  }
  // Baby grand with lifted lid, fallboard, keys and a matching stool.
  for (const j of [-1.937, 0.162]) for (const k of [-2.738, -1.536]) b.cyl(black, j, 1.22, k, 0.087, 0.913)
  b.box(black, -0.876, 1.808, -2.038, 2.469, 0.495, 1.524, 0.144)
  b.oval(black, -1.383, 1.796, -2.686, 0.748, 0.269, 0.714)
  b.box(0xd59645, -0.876, 2.055, -2.096, 2.24, 0.059, 1.251, 0.026)
  b.box(black, -0.873, 2.486, -2.127, 2.421, 0.105, 1.726, 0.051, rot(0.515))
  b.line(gold, 0.031, [0.146, 1.906, -2.678], [0.17, 2.84, -2.816])
  b.box(black, -0.89, 1.636, -1.163, 2.401, 0.153, 0.459, 0.041)
  for (let i = 0; i < 24; i++) {
    const x = -1.997 + i * 0.096
    b.box(ivory, x, 1.749, -1.14, 0.09, 0.101, 0.351)
    if (i % 7 !== 2 && i % 7 !== 6) b.box(black, x + 0.048, 1.821, -1.211, 0.053, 0.081, 0.204)
  }
  table(b, -0.864, -0.516, 1.083, 0.476, 1.301, black, 0x382532)
  b.cyl(ink, 2.516, 0.839, -1.903, 0.325, 0.155)
  b.cyl(chromeTone, 2.516, 1.701, -1.903, 0.036, 1.707)
  b.cyl(black, 2.546, 2.533, -1.898, 0.095, 0.411, rot(0, 0, 1.111))
  b.oval(chromeTone, 2.35, 2.648, -1.896, 0.106)
}
const chromeTone = 0xc0cab9

function shopping(b) {
  const blue = 0x427082,
    teal = 0x0c766f,
    cream = 0xffecd0,
    salmon = 0xf5805c
  for (let i = 0; i < 14; i++)
    for (let j = 0; j < 8; j++) b.box((i + j) % 2 ? 0xefe4d4 : 0xfff7e6, i - 6.5, -0.016, j - 3.5, 0.991, 0.042, 0.991)
  for (const s of S) {
    b.box(blue, 6.874 * s, 3.406, -0.128, 0.189, 4.692, 7.365)
    for (let j = 0; j < 7; j++) b.box(0xffefc9, 6.728 * s, 3.34, -3.19 + j, 0.069, 4.426, 0.074)
    b.box(cream, 6.656 * s, 2.897, -0.092, 0.477, 0.307, 7.477)
    b.box(cream, 6.662 * s, 0.348, -0.073, 0.401, 0.69, 7.394)
  }
  // The central atrium looks out towards the lakeside through a bank of tall windows.
  art(b, 0, 2.845, -3.792, 13.37, 5.225, (g, W, L) => skyView(g, W, L, false, true), blue)
  for (let i = -5; i <= 5; i++) b.box(blue, i * 1.266, 2.871, -3.563, 0.089, 5.264, 0.12)
  for (const y of [0.467, 2.991, 5.282]) b.box(blue, 0, y, -3.493, 13.6, 0.102, 0.155)
  b.box(cream, 3.747, 2.837, -2.924, 5.588, 0.288, 1.392, 0.058)
  b.box(0xedd49f, 3.731, 2.81, -2.203, 5.641, 0.107, 0.095)
  for (let i = 0; i < 6; i++) b.cyl(chromeTone, 1.086 + i * 1.024, 3.391, -2.366, 0.036, 0.878)
  b.box(0xb6e0de, 3.697, 3.294, -2.378, 5.255, 0.584, 0.058)
  b.box(chromeTone, 3.717, 3.777, -2.369, 5.359, 0.087, 0.102)
  b.plaque('2F', 5.634, 3.397, -2.265, 1.016, 0.574, teal, white, white)
  // Brand and directional lettering are painted into the local atlas.
  b.plaque('湖滨银泰', -2.37, 4.638, -3.126, 3.737, 0.854, 0x254459, white, 0xd5bd81)
  b.plaque('in77', 1.119, 4.658, -3.106, 2.354, 0.925, 0xba362f, white, white)
  for (const s of S) {
    const x = 5.547 * s
    b.box(s < 0 ? 0x94c8b8 : salmon, x, 1.472, 1.712, 1.923, 2.971, 1.497, 0.088)
    b.box(cream, x, 1.566, 2.451, 1.787, 2.337, 0.087)
    b.box(cream, x, 3.068, 1.718, 2.034, 0.261, 1.627, 0.051)
    for (let j = 0; j < 3; j++) {
      const y = 0.826 + j * 0.697
      b.box(0x996641, x, y, 2.646, 1.728, 0.076, 0.603, 0.032)
      for (const k of S) {
        b.box([teal, red, gold, 0xd87848][j + (k > 0 ? 1 : 0)], x + 0.384 * k, y + 0.211, 2.636, 0.482, 0.336, 0.237, 0.036)
        b.torus(dark, x + 0.384 * k, y + 0.386, 2.651, 0.104, 0.022)
        b.box(gold, x + 0.384 * k, y + 0.24, 2.792, 0.11, 0.065, 0.038)
      }
    }
    b.plaque(s === -1 ? '1F' : '礼物', x, 2.828, 2.473, 1.458, 0.416, 0x344957, white, cream)
    const cx = s * 5.587
    for (let j = 0; j < 2; j++) {
      const cy = 5.144 - j * 0.493
      b.torus(j === 0 ? 0xffc35d : white, cx, cy, -1.178, j === 0 ? 0.926 : 0.709, 0.077, face, 28)
      for (const d of S) b.line(0xcd9a5b, 0.016, [cx + 0.621 * d, 5.76, -1.178], [cx + 0.621 * d, cy, -1.178])
    }
  }
  // Stagger two moving-walkway balustrades so their diagonal is legible from above.
  const ox = 0.046,
    oz = -1.344
  for (let i = 0; i < 17; i++) {
    const h = 0.173 * (i + 1)
    b.box(0x566d76, ox + i * 0.293, h * 0.5, oz, 0.296, h, 1.331)
    b.box(0xd7ded8, ox + i * 0.293, h, oz, 0.292, 0.054, 1.296)
    b.box(gold, ox - 0.134 + i * 0.293, h + 0.031, oz, 0.031, 0.019, 1.25)
  }
  for (const s of S) {
    const z = oz + s * 0.675
    b.box(0x9bd1d0, 2.352, 1.774, z, 5.816, 0.406, 0.106, 0.05, rot(0, 0, 0.531))
    b.line(teal, 0.083, [-0.143, 0.911, z], [4.891, 3.88, z])
    b.line(white, 0.073, [-0.105, 0.15, z], [4.891, 3.107, z])
    for (let j = 0; j < 6; j++) b.box(white, 0.005 + 0.933 * j, 0.561 + 0.549 * j, z, 0.038, 0.747, 0.157)
  }
  b.plaque('↑ 2F', 3.622, 1.166, -0.585, 1.702, 0.626, 0x354a55, white, white)
  // Display window and mannequins.
  b.box(0x194b56, -3.746, 1.79, -2.934, 5.143, 3.57, 0.513, 0.069)
  b.box(0xe4a652, -3.752, 1.909, -2.624, 4.81, 2.966, 0.134)
  b.box(0xeef0d9, -3.734, 0.26, -1.867, 5.18, 0.472, 1.973, 0.102)
  for (let i = 0; i < 3; i++) {
    const x = -5.049 + i * 1.328,
      y = i === 1 ? 0.102 : 0
    b.cyl(cream, x, 0.554 + y / 2, -1.819, 0.566, 0.117 + y, undefined, 18)
    for (const s of S) b.cyl(ivory, x + 0.117 * s, 1.006 + y, -1.818, 0.077, 0.791)
    const c = [red, teal, 0xf8e5c0][i]
    b.cyl(c, x, 1.505 + y, -1.822, 0.239, 0.676, undefined, 12, 0.467)
    b.oval(c, x, 2.019 + y, -1.819, 0.318, 0.439, 0.218)
    for (const s of S) b.line(c, 0.108, [x + 0.253 * s, 2.231 + y, -1.817], [x + 0.371 * s, 1.784 + y, -1.828])
    b.oval(ivory, x, 2.696 + y, -1.819, 0.264, 0.332, 0.255)
    b.cyl(gold, x, 1.814 + y, -1.818, 0.254, 0.094, undefined, 12)
  }
  b.box(cream, -3.733, 3.646, -2.334, 5.279, 0.242, 1.347, 0.067)
  for (let i = 0; i < 3; i++) b.oval(white, -5.049 + i * 1.328, 3.488, -1.844, 0.129, 0.079, 0.128)
  plant(b, -5.846, 0, 0.113, 1.144, teal)
  plant(b, 5.842, 0, -0.279, 1.109, cream)
}


const furniture={
  hefang:[['伞架',-4.8,2,1.35],['彩绘纸伞',0,1.81,-1.32],['颜料碗',2.64,1.79,-.8]],
  hutang:[['百子柜',-4,2.84,-2.03],['寻字',0,1.85,-.95],['茶盏',4,1.34,.42]],
  in77:[['搭配橱窗',-3.55,2.85,-1.8],['扶梯',1.06,1.6,-.53],['礼品架',5.5,2.28,2.53]],
  theatre:[['左侧观众席',-4.9,1.73,1.65],['弹钢琴',-.88,2.31,-1.15],['舞台灯',4.11,3.23,-2.12]]
}
export function interior(kind, year = 2026) {
  const b=new SetBuilder(kind)
  const outdoor=['hubin','wushan','fengshan','sun'].includes(kind)
  let spots=[]
  if(outdoor)spots=terraces(b,kind)
  else{
    room(b,kind)
    if(kind==='home')home(b,year)
    else if(kind==='mixc')spots=rink(b)
    else if(furniture[kind]){
      ;({hefang,hutang:pharmacy,theatre,in77:shopping})[kind](b)
      spots=furniture[kind].map(([label,x,y,z])=>({label,x,y,z}))
      if(kind==='in77')spots=[spots[1],spots[0],spots[2]]
    }else spots=halls(b,kind)
  }
  const group=b.done(kind)
  group.userData.spots=spots
  group.userData.outdoor=outdoor
  return group
}
