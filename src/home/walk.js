import { footprint, layouts } from './plans.js'
import { planFor } from './design.js'

// Track the avatar's centre. Inflate obstacles by half a shoulder width,
// and keep the outside door closed for movement until the player exits.
const radius = .20
const wallGap = radius + .065
const EPS = 1e-8
const round = n => Math.round(n * 1e8) / 1e8
const clamp = (n, a, b) => Math.max(a, Math.min(n, b))
const point = p => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1])

function obstacle(x, z, w, d, pad) {
  return [round(x - pad), round(z - pad), round(x + w + pad), round(z + d + pad)]
}

function partitions(layout) {
  const walls = []
  // Each shared edge is drawn once, from the room east or south of it.
  for (const room of layout.rooms) for (const side of ['N', 'W']) {
    const north = side === 'N'
    if ((north ? room.z : room.x) === 0) continue
    let start = 0
    function segment(end) {
      if (end <= start) return
      const length = end - start
      walls.push(north ? obstacle(room.x + start, room.z, length, 0, wallGap)
        : obstacle(room.x, room.z + start, 0, length, wallGap))
    }
    for (const door of room.doors.filter(d => d.side === side).sort((a, b) => a.at - b.at)) {
      segment(door.at - door.width / 2)
      start = door.at + door.width / 2
    }
    segment(north ? room.w : room.d)
  }
  return walls
}
const fixed = new Map(layouts.map(layout => [layout, partitions(layout)]))

export function entryPosition(design) {
  const layout = planFor(design)
  const living = layout.rooms.find(room => room.id === 'living')
  const door = living.doors.find(d => d.side === 'S')
  return [round(living.x + door.at), round(layout.depth - .4)]
}

function space(design, from) {
  const layout = planFor(design)
  const obstacles = fixed.get(layout).slice()
  for (const item of design.items) {
    if (item.kind === 'rug') continue
    const { x, z, w, d } = footprint(item)
    obstacles.push(obstacle(x, z, w, d, radius))
  }
  const right = round(layout.width - wallGap), bottom = round(layout.depth - wallGap)
  // Editing may put a new piece of furniture underneath the previous position.
  const valid = point(from) && from[0] >= wallGap && from[0] <= right &&
    from[1] >= wallGap && from[1] <= bottom &&
    !obstacles.some(([l, t, r, b]) => from[0] > l + EPS && from[0] < r - EPS &&
      from[1] > t + EPS && from[1] < b - EPS)
  return { obstacles, right, bottom, start: valid ? [...from] : entryPosition(design) }
}

export function stepInside(design, from, dx, dz) {
  const { obstacles, right, bottom, start } = space(design, from)
  if (!Number.isFinite(dx) || !Number.isFinite(dz)) return start
  let [x, z] = start
  dx = clamp(dx, -right, right)
  dz = clamp(dz, -bottom, bottom)
  // Short steps, smaller than any inflated barrier, keep large frame
  // deltas from skipping walls. Resolve each axis separately for sliding.
  const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / .08)
  for (let i = 0; i < steps; i++) {
    let nextX = clamp(x + dx / steps, wallGap, right)
    for (const [l, t, r, b] of obstacles) {
      if (z <= t + EPS || z >= b - EPS) continue
      if (x <= l + EPS && nextX > l) nextX = l
      if (x >= r - EPS && nextX < r) nextX = r
    }
    x = nextX
    let nextZ = clamp(z + dz / steps, wallGap, bottom)
    for (const [l, t, r, b] of obstacles) {
      if (x <= l + EPS || x >= r - EPS) continue
      if (z <= t + EPS && nextZ > t) nextZ = t
      if (z >= b - EPS && nextZ < b) nextZ = b
    }
    z = nextZ
  }
  return [round(x), round(z)]
}

export function walkTo(design, from, to) {
  const { obstacles, right, bottom, start } = space(design, from)
  if (!point(to)) return start
  const tx = clamp(to[0], wallGap, right), tz = clamp(to[1], wallGap, bottom)

  // Sample every obstacle edge and every interval between two edges.
  // This also preserves a path exactly one avatar wide, where the centre
  // can slide along two touching clearance boundaries.
  function samples(axis, target, edge) {
    const lines = new Set([wallGap, edge, start[axis], target])
    for (const box of obstacles) {
      lines.add(clamp(box[axis], wallGap, edge))
      lines.add(clamp(box[axis + 2], wallGap, edge))
    }
    const points = []
    for (const line of [...lines].sort((a, b) => a - b)) {
      if (points.length) points.push((points.at(-1) + line) / 2)
      points.push(line)
    }
    return points
  }
  const xs = samples(0, tx, right), zs = samples(1, tz, bottom)
  const cols = xs.length, rows = zs.length
  const seen = new Uint8Array(cols * rows)
  function blocked(points, low, high) {
    const first = points.findIndex(p => p > low + EPS)
    const last = points.findLastIndex(p => p < high - EPS)
    return first < 0 || last < first ? [0, 0] : [first, last + 1]
  }
  for (const [l, t, r, b] of obstacles) {
    const [x1, x2] = blocked(xs, l, r), [z1, z2] = blocked(zs, t, b)
    for (let j = z1; j < z2; j++) seen.fill(1, j * cols + x1, j * cols + x2)
  }

  const queue = []
  function visit(index) {
    if (!seen[index]) {
      seen[index] = 1
      queue.push(index)
    }
  }
  visit(zs.indexOf(start[1]) * cols + xs.indexOf(start[0]))
  let best = start, distance = Infinity
  for (let head = 0; head < queue.length; head++) {
    const index = queue[head], i = index % cols, j = Math.floor(index / cols)
    const x = xs[i], z = zs[j]
    const delta = (x - tx) ** 2 + (z - tz) ** 2
    if (delta === 0) return [x, z]
    if (delta < distance) { distance = delta; best = [x, z] }
    if (i > 0) visit(index - 1)
    if (i + 1 < cols) visit(index + 1)
    if (j > 0) visit(index - cols)
    if (j + 1 < rows) visit(index + cols)
  }
  return best
}
