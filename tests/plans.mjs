import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canPlace, catalog, firstFit, layouts, roomAt } from '../src/home/plans.js';

const near = (a, b) => Math.abs(a - b) < 1e-7;
const opposite = { N: 'S', S: 'N', W: 'E', E: 'W' };
const [studio] = layouts;

test('all layouts and catalogue entries are usable', () => {
  assert.deepEqual(layouts.map(l => l.id), ['studio', 'couple', 'family']);
  assert.deepEqual(new Set(layouts.flatMap(l => l.items.map(i => i.kind))), new Set(Object.keys(catalog)));
  for (const { name, w, d, price } of Object.values(catalog)) {
    assert.ok(name && w > 0 && d > 0 && Number.isInteger(price) && price > 0);
  }
});

for (const [index, layout] of layouts.entries()) {
  const { id, width, depth, rooms, items } = layout;
  test(id + ' has complete non-overlapping rooms and the right bedrooms', () => {
    assert.equal(Math.round(width * depth), 45 + index * 30);
    assert.equal(new Set(rooms.map(r => r.id)).size, rooms.length);
    assert.ok(near(rooms.reduce((sum, r) => sum + r.w * r.d, 0), width * depth));
    for (const required of ['living', 'master', 'bath', 'kitchen']) {
      assert.ok(rooms.some(r => r.id === required));
    }
    const bedrooms = rooms.filter(r => ['master', 'second', 'third'].includes(r.id));
    assert.equal(bedrooms.length, index + 1);
    for (const r of bedrooms) {
      assert.ok(items.some(i => ['bed', 'single'].includes(i.kind) && roomAt(layout, i.x, i.z) === r));
    }
    for (const [i, r] of rooms.entries()) {
      assert.ok(r.name && r.w > 0 && r.d > 0 && r.x >= 0 && r.z >= 0);
      assert.ok(r.x + r.w <= width + 1e-7 && r.z + r.d <= depth + 1e-7);
      assert.equal(roomAt(layout, r.x + r.w / 2, r.z + r.d / 2), r);
      for (const q of rooms.slice(i + 1)) {
        assert.ok(q.x + q.w <= r.x + 1e-7 || r.x + r.w <= q.x + 1e-7 ||
          q.z + q.d <= r.z + 1e-7 || r.z + r.d <= q.z + 1e-7, r.id + ' / ' + q.id);
      }
    }
  });

  test(id + ' has mirrored openings and every room connects to the south entrance', () => {
    const doors = rooms.flatMap(r => r.doors.map(({ side, at, width }) => {
      const horizontal = side === 'N' || side === 'S';
      const length = horizontal ? r.w : r.d;
      assert.ok(opposite[side] && width > 0 && at > width / 2 && at + width / 2 < length);
      const x = r.x + (horizontal ? at : side === 'E' ? r.w : 0);
      const z = r.z + (!horizontal ? at : side === 'S' ? r.d : 0);
      return { room: r.id, side, x, z, width };
    }));
    const entries = doors.filter(d => d.side === 'S' && near(d.z, depth));
    assert.equal(entries.length, 1);
    assert.equal(entries[0].room, 'living');
    const links = new Map(rooms.map(r => [r.id, []]));
    for (const door of doors) {
      if (door === entries[0]) continue;
      const match = doors.filter(d => d.side === opposite[door.side] && near(d.width, door.width) &&
        near(d.x, door.x) && near(d.z, door.z));
      assert.equal(match.length, 1, JSON.stringify(door));
      links.get(door.room).push(match[0].room);
    }
    const reachable = new Set([entries[0].room]);
    for (const room of reachable) for (const next of links.get(room)) reachable.add(next);
    assert.equal(reachable.size, rooms.length);
  });

  test(id + ' starts with usable furniture and clear doors on both sides', () => {
    assert.equal(new Set(items.map(i => i.id)).size, items.length);
    for (const i of items) {
      assert.match(i.id, /^f\d+$/);
      assert.ok([0, 1, 2].includes(i.finish) && [0, 1, 2, 3].includes(i.r));
      assert.equal(canPlace(layout, items, i), true, i.id);
      assert.equal(canPlace(layout, items, { ...i, id: 'new' }), false, i.id);
    }
    for (const r of rooms) for (const { side, at } of r.doors) {
      const x = r.x + (side === 'W' ? .4 : side === 'E' ? r.w - .4 : at);
      const z = r.z + (side === 'N' ? .4 : side === 'S' ? r.d - .4 : at);
      assert.equal(canPlace(layout, [], { kind: 'lamp', x, z, r: 0 }), false);
    }
  });

  test(id + ' can search each requested room without changing its contents', () => {
    const snapshot = structuredClone(layout);
    for (const r of rooms) for (const kind of Object.keys(catalog)) {
      const pos = firstFit(layout, items, kind, r.id);
      if (kind === 'lamp' && r.id === 'living') assert.ok(pos);
      if (pos === null) continue;
      assert.equal(roomAt(layout, pos.x, pos.z), r);
      assert.equal(canPlace(layout, items, { ...pos, kind }), true);
      assert.deepEqual(firstFit(layout, items, kind, r.id), pos);
    }
    assert.deepEqual(layout, snapshot);
  });
}

test('room lookup handles shared edges and invalid coordinates', () => {
  assert.equal(roomAt(studio, 0, 0).id, 'kitchen');
  assert.equal(roomAt(studio, 2.62, 1).id, 'bath');
  assert.equal(roomAt(studio, 4.45, 3.55).id, 'dining');
  for (const [x, z] of [[-1, 2], [2, -1], [studio.width, 2], [1, studio.depth], [NaN, 1], [1, Infinity]]) {
    assert.equal(roomAt(studio, x, z), undefined);
  }
});

test('wall clearance follows rotation and rejects invalid placement requests', () => {
  const cabinet = { kind: 'cabinet', x: .4, z: 1, r: 1 };
  assert.equal(canPlace(studio, [], cabinet), true);
  for (const change of [{ r: 0 }, { r: 2 }, { r: -1 }, { r: 4 }, { r: .5 }, { r: undefined },
    { x: .25 }, { x: 2.62 }, { x: NaN }, { z: Infinity }, { kind: 'toString' }, { kind: ['lamp'] }]) {
    assert.equal(canPlace(studio, [], { ...cabinet, ...change }), false);
  }
});

test('rugs can share floor space only with solid furniture, and must clear the entrance', () => {
  const rug = { kind: 'rug', x: 1.6, z: 4.3, r: 0 };
  const coffee = { ...rug, kind: 'coffee' };
  assert.equal(canPlace(studio, [rug], coffee), true);
  assert.equal(canPlace(studio, [coffee], rug), true);
  assert.equal(canPlace(studio, [rug], rug), false);
  assert.equal(canPlace(studio, [coffee], coffee), false);
  assert.equal(canPlace(studio, [], { ...rug, x: 2.8, z: 5 }), false);
});

test('firstFit finds a gap between grid points and reports a full room', () => {
  const narrow = { rooms: [{ id: 'narrow', x: 0, z: 0, w: 2, d: .61, doors: [] }] };
  const items = [.38, 1.32].map(x => ({ x, z: .305, kind: 'lamp', r: 0 }));
  const fit = firstFit(narrow, items, 'lamp', 'narrow');
  assert.ok(fit && fit.x >= .83 - 1e-7 && fit.x <= .87 + 1e-7);
  assert.equal(canPlace(narrow, items, { ...fit, kind: 'lamp' }), true);
  assert.equal(firstFit(narrow, [...items, { ...fit, kind: 'lamp' }], 'lamp', 'narrow'), null);
  assert.equal(firstFit(studio, [], 'lamp', 'missing'), null);
  assert.equal(firstFit(studio, [], 'constructor', 'living'), null);
});

test('a quarter turn can slide a new sofa away from its wall',async()=>{
  const {quarterTurn}=await import('../src/home/plans.js');
  const plan=layouts[1];
  const item={kind:'sofa',...firstFit(plan,[],'sofa','living')};
  const turned=quarterTurn(plan,item);
  assert.equal(turned.r,(item.r+1)%4);
  assert.ok(canPlace(plan,[],turned));
  assert.equal(roomAt(plan,turned.x,turned.z).id,'living');
});
