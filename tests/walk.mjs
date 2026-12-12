import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layouts, roomAt } from '../src/home/plans.js';
import { template, validDesign } from '../src/home/design.js';
import { entryPosition, stepInside, walkTo } from '../src/home/walk.js';

function close(actual, expected) {
  assert.ok(Math.hypot(actual[0] - expected[0], actual[1] - expected[1]) < 1e-6,
    actual + ' should be near ' + expected);
}
function studio(...items) {
  const design = template('studio');
  design.items = items.map(([kind, x, z, r = 0], i) => ({ id: 'f' + (i + 1), kind, x, z, r, finish: 0 }));
  assert.ok(validDesign(design));
  return design;
}

for (const layout of layouts) {
  test(layout.id + ' has a safe spawn and a reachable point in each furnished room', () => {
    const design = template(layout.id);
    const before = structuredClone(design);
    const start = entryPosition(design);
    const living = roomAt(layout, ...start);
    const entry = living.doors.find(d => d.side === 'S');
    assert.equal(living.id, 'living');
    assert.ok(Math.abs(start[0] - living.x - entry.at) < 1e-6);
    assert.ok(start[1] > layout.depth - .75 && start[1] < layout.depth);
    assert.ok(stepInside(design, start, 0, 100)[1] < layout.depth);
    close(stepInside(design, start, 0, 0), start);
    for (const r of layout.rooms) {
      const to = walkTo(design, start, [r.x + r.w / 2, r.z + r.d / 2]);
      assert.equal(roomAt(layout, ...to), r);
      close(stepInside(design, to, 0, 0), to);
      close(walkTo(design, to, start), start);
    }
    assert.deepEqual(design, before);
  });

  test(layout.id + ' lets the player approach and cross each interior door in both directions', () => {
    const design = template(layout.id);
    for (const r of layout.rooms) for (const d of r.doors) {
      const [dx, dz] = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] }[d.side];
      const x = r.x + (dx > 0 ? r.w : dx < 0 ? 0 : d.at);
      const z = r.z + (dz > 0 ? r.d : dz < 0 ? 0 : d.at);
      if (Math.abs(z - layout.depth) < 1e-6) continue;
      const from = [x - dx * .4, z - dz * .4];
      const to = [x + dx * .4, z + dz * .4];
      close(walkTo(design, entryPosition(design), from), from);
      close(stepInside(design, from, dx * .8, dz * .8), to);
      assert.notEqual(roomAt(layout, ...to), r);
    }
  });
}

test('large steps stop at the first wall, slide along it and cannot cut through door frames', () => {
  const design = studio();
  const from = [.55, 3.67];
  const [x, z] = stepInside(design, from, .58, -100);
  assert.ok(Math.abs(x - 1.13) < 1e-6);
  assert.ok(z > 2.44 && z < 2.8);
  close(stepInside(design, [x, z], 0, -2), [x, z]);
  assert.ok(stepInside(design, [1.55, 3], 0, -2)[1] > 2.44);
  close(stepInside(design, [1.97, 3], 0, -2), [1.97, 1]);
  const [cx, cz] = stepInside(design, from, -100, 100);
  assert.ok(cx > 0 && cx < .4 && cz < 6 && cz > 5.6);
  assert.deepEqual(from, [.55, 3.67]);
});

test('furniture rotation changes collisions while the rug remains walkable', () => {
  const design = studio(['cabinet', 1.6, 4.1, 1], ['rug', 1.6, 4.1]);
  const from = [3.41, 4.63], to = [.65, 4.63];
  const stop = stepInside(design, from, -20, 0);
  assert.ok(stop[0] > 1.85 && stop[0] < 2.2);
  const [edge] = walkTo(design, from, [1.6, 4.1]);
  assert.ok(edge >= 1.85 || edge <= 1.35);
  close(walkTo(design, from, to), to);
  design.items[0].r = 0;
  assert.ok(validDesign(design));
  close(stepInside(design, from, to[0] - from[0], 0), to);
  design.items.shift();
  close(stepInside(design, [3.4, 4.1], -2.8, 0), [.6, 4.1]);
});

test('direct and click movement agree on the exact clearance between the sink and dining table', () => {
  const design = template('couple');
  const from = [8.5, 5.71], to = [9.2, 5.71];
  close(stepInside(design, from, .7, 0), to);
  close(walkTo(design, from, to), to);
  design.items.find(i => i.kind === 'table').z -= .01;
  assert.ok(validDesign(design));
  const beforeGap = [8.5, 5.69];
  const stop = stepInside(design, beforeGap, .7, 0);
  assert.ok(stop[0] < 8.9);
  close(walkTo(design, beforeGap, [9.2, 5.69]), stop);
});

test('clicking across a sealed passage stops on the reachable side', () => {
  const design = studio(['sofa', 1.31, 1.1]);
  const entry = entryPosition(design), across = [1.31, .36];
  const stop = walkTo(design, entry, across);
  assert.ok(stop[1] > 1.1 + .95 / 2);
  close(stepInside(design, stop, 0, -5), stop);
  assert.ok(walkTo(design, across, entry)[1] < 1.1 - .95 / 2);
  design.items = [];
  close(walkTo(design, entry, across), across);
});

test('stale positions after editing and invalid movements cannot leave the apartment', () => {
  const design = studio(['cabinet', 1.6, 4.1, 1]);
  const entry = entryPosition(design);
  for (const from of [[1.6, 4.1], [.54, 2.44], [-5, 3], [NaN, 1], null]) {
    close(stepInside(design, from, 0, 0), entry);
  }
  close(stepInside(design, entry, NaN, 0), entry);
  close(walkTo(design, entry, [0, Infinity]), entry);
  const [x, z] = walkTo(design, entry, [-10, -20]);
  assert.ok(x > 0 && x < .4 && z > 0 && z < .4);
});
