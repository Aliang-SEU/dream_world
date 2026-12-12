import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalStore } from '../src/local.js';
import { createLife, migrateLife, validLife } from '../src/life.js';
import { makeDistrict, mix } from '../src/world.js';
import { template } from '../src/home/design.js';
import { shangchengV1 } from '../src/cities/shangcheng-v1.js';

function fakeStorage() {
  const records = new Map([['another.game', 'keep']]);
  return {
    records,
    getItem(key) { return records.get(key) ?? null; },
    setItem(key, text) { records.set(key, text); },
    removeItem(key) { records.delete(key); },
  };
}

const validate = data => Number.isInteger(data.day) && data.day >= 1;
const life = day => ({ day, name: '小满', family: [{ age: 38 }], home: null, bus: true });

test('all slots use isolated snapshots and persist across sessions', () => {
  const storage = fakeStorage();
  const store = createLocalStore(validate, storage);
  assert.equal(store.persistent, true);
  const slots = ['auto', '1', '2', '3'];
  assert.deepEqual(store.list(), slots.map(slot => ({ slot, savedAt: null, data: null })));
  const start = Date.now();
  slots.forEach((slot, i) => {
    const data = life(i + 1);
    assert.equal(store.save(slot, data), true);
    data.family[0].age = 16;
    store.read(slot).family[0].age = 80;
  });
  const second = createLocalStore(validate, storage);
  second.list().forEach(({ slot, savedAt, data }, i) => {
    assert.equal(slot, slots[i]);
    assert.ok(Number.isInteger(savedAt) && savedAt >= start && savedAt <= Date.now());
    assert.deepEqual(data, life(i + 1));
  });
  assert.equal(second.remove('2'), true);
  assert.equal(store.read('2'), null);
  assert.deepEqual(store.read('1'), life(2));
  assert.equal(storage.records.get('another.game'), 'keep');
});

test('invalid slots or invalid state never replace a good save', () => {
  const storage = fakeStorage();
  const store = createLocalStore(validate, storage);
  store.save('auto', life(4));
  const before = [...storage.records];
  for (const key of [1, '4', 'toString', '__proto__', 'auto ', null]) {
    assert.equal(store.save(key, life(3)), false);
    assert.equal(store.remove(key), false);
    assert.equal(store.read(key), null);
  }
  const cycle = life(3);
  cycle.parent = cycle;
  let ran = false;
  for (const value of [
    {}, null, [], life(-2), cycle, { ...life(1), x: NaN }, { ...life(1), x: undefined },
    { ...life(1), get x() { ran = true; } }, { ...life(1), toJSON() { ran = true; } },
    { ...life(1), msg: '大'.repeat(710000) },
  ]) assert.equal(store.save('auto', value), false);
  assert.equal(ran, false);
  assert.equal(store.persistent, true);
  assert.deepEqual(store.read('auto'), life(4));
  assert.deepEqual([...storage.records], before);
});

test('import and export do not write state or execute code', () => {
  const storage = fakeStorage();
  const store = createLocalStore(validate, storage);
  store.save('auto', life(1));
  const before = [...storage.records];
  const data = { ...life(2), name: '<script>globalThis.unwanted = true</script>' };
  const text = store.exportJSON(data);
  assert.deepEqual(store.parseJSON('\uFEFF' + text), data);
  assert.throws(() => store.parseJSON('globalThis.unwanted = true'), /JSON/);
  assert.equal(globalThis.unwanted, undefined);
  assert.deepEqual([...storage.records], before);
  assert.deepEqual(store.read('auto'), life(1));
  const record = JSON.parse(text);
  for (const patch of [
    { type: 'other' }, { version: record.version + 1 }, { version: String(record.version) },
    { savedAt: -1 }, { savedAt: null }, { data: {} }, { data: null }, { data: [] },
  ]) assert.throws(() => store.parseJSON(JSON.stringify({ ...record, ...patch })), /[一-龥]/);
  for (const invalid of [null, {}, 3, '[]', '{}', 'null', 'false', '{']) {
    assert.throws(() => store.parseJSON(invalid), /[一-龥]/);
  }
  const throwing = createLocalStore(() => { throw new Error('technical error'); }, null);
  assert.throws(() => throwing.parseJSON(text), /游戏数据/);
});

test('rejects unsafe nested keys, extreme numbers, depth and oversized UTF-8', () => {
  const store = createLocalStore(validate, null);
  const text = store.exportJSON(life(2));
  for (const key of ['__proto__', 'constructor', 'prototype', '\\u005f_proto__']) {
    const input = text.replace('"age":38', '"' + key + '":{"polluted":true}');
    assert.throws(() => store.parseJSON(input), /不安全/);
  }
  assert.equal({}.polluted, undefined);
  assert.throws(() => store.parseJSON(text.replace('"age":38', '"age":1e999')), /不支持/);
  const nested = text.replace('"age":38', '"age":' + '['.repeat(54) + '1' + ']'.repeat(54));
  assert.throws(() => store.parseJSON(nested), /嵌套/);
  assert.throws(() => store.parseJSON('中'.repeat(710000)), /2 MiB/);
});

test('bad on-disk records are isolated and never automatically deleted', () => {
  const storage = fakeStorage();
  const store = createLocalStore(validate, storage);
  store.save('auto', life(1));
  store.save('1', life(3));
  const key = [...storage.records.keys()].find(key => key.endsWith('.auto'));
  storage.records.set(key, '{');
  assert.equal(store.read('auto'), null);
  assert.equal(store.list()[0].savedAt, null);
  assert.deepEqual(store.read('1'), life(3));
  assert.equal(storage.records.get(key), '{');
});

test('missing, denied or inaccessible localStorage retains session saves', () => {
  const denied = () => { throw new Error('SecurityError'); };
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: denied });
  try {
    for (const store of [createLocalStore(validate), createLocalStore(validate, null),
      createLocalStore(validate, { getItem: denied })]) {
      assert.equal(store.persistent, false);
      assert.equal(store.save('auto', life(5)), true);
      assert.deepEqual(store.read('auto'), life(5));
      assert.equal(store.remove('auto'), true);
      assert.equal(store.read('auto'), null);
    }
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});

test('quota, silently ignored writes and denied deletion leave earlier saves intact', () => {
  for (const failure of ['quota', 'ignored', 'deletion']) {
    const storage = fakeStorage();
    const initial = createLocalStore(validate, storage);
    initial.save('auto', life(5));
    initial.save('3', life(2));
    const before = [...storage.records];
    const store = createLocalStore(validate, storage);
    if (failure === 'deletion') {
      storage.removeItem = () => { throw new Error('SecurityError'); };
      assert.equal(store.remove('auto'), true);
      assert.equal(store.read('auto'), null);
    } else {
      storage.setItem = () => { if (failure === 'quota') throw new Error('QuotaExceededError'); };
      assert.equal(store.save('auto', life(6)), true);
      assert.deepEqual(store.read('auto'), life(6));
    }
    assert.equal(store.persistent, false);
    assert.deepEqual(store.read('3'), life(2));
    assert.equal(store.save('1', life(8)), true);
    assert.deepEqual(store.read('1'), life(8));
    assert.deepEqual([...storage.records], before);
    assert.deepEqual(createLocalStore(validate, storage).read('auto'), life(5));
  }
});

test('optional read migration runs on safe records, never on writes or invalid envelopes', () => {
  const plain = createLocalStore(validate, null);
  const record = JSON.parse(plain.exportJSON(life(1)));
  const storage = fakeStorage();
  let runs = 0;
  const store = createLocalStore(validate, storage, data => {
    runs++;
    return { ...data, day: data.day + 1 };
  });
  assert.ok(store.save('1', life(1)));
  assert.deepEqual(JSON.parse(store.exportJSON(life(1))).data, life(1));
  assert.throws(() => store.parseJSON(JSON.stringify({ ...record, version: 2 })), /版本/);
  assert.throws(() => store.parseJSON('{"data":{"constructor":{}}}'), /不安全/);
  assert.equal(runs, 0);
  assert.deepEqual(store.read('1'), life(2));
  assert.deepEqual(store.parseJSON(JSON.stringify(record)), life(2));
  assert.equal(runs, 2);
  for (const migrate of [
    () => null, () => life(-4), () => { throw Error('bad conversion'); },
    data => ({ ...data, details: '大'.repeat(710000) }),
    data => { data.count = Infinity; return data; },
  ]) {
    const bad = createLocalStore(validate, storage, migrate);
    assert.equal(bad.read('1'), null);
    assert.throws(() => bad.parseJSON(JSON.stringify(record)), /游戏数据/);
  }
  assert.deepEqual(createLocalStore(validate, storage).read('1'), life(1));
});

// Deliberately put every v2 street outside v1's extent and replace all
// anonymous junction IDs. The home → market route bends after 6 of 24 m.
const oldMap = shangchengV1();
const ids = ['home', 'market', ...Object.keys(oldMap.places).filter(id => !['home', 'market'].includes(id))];
const nodes = { turn: [506,200], home: [500,200] };
ids.slice(1).forEach((id,i) => { nodes[id] = [506 + i * 12,218]; });
const newMap = { ...makeDistrict({
  id: oldMap.id, version: 2, years: [2026], nodes, bus: [], paths: [],
  roads: [['home','turn',...ids.slice(1)]],
  places: ids.map(id => ({ id, curb: [nodes[id][0], nodes[id][1] + 1] })),
}, 2026), version: 2 };
const profile = { name: '小荷', year: 2026, age: 28, family: '独自生活' };
function original(pos) {
  const data = createLife(profile, oldMap);
  delete data.mapVersion;
  return { ...data, pos, money: 3808, day: 23, mode: 'bike', earned: 5221,
    house: 'villa', yard: true, homes: { home: template('studio'), plot: template('family') },
    visited: ['in77','hefang'], finished: ['hangzhou.lake'], journal: ['在采荷醒来。'],
    rounds: { hefang: 2 }, bag: { umbrella: 1 }, photo: true };
}
const archive = data => JSON.stringify({ type: 'dream_world.save', version: 1, savedAt: 123456, data });
const current = storage => createLocalStore(s => validLife(s, newMap), storage, s => migrateLife(s, newMap));

test('上城旧档的 13 个路口和人行道入口均迁往相同地点，其他状态原样保留', () => {
  const store = current(null);
  const entrances = [
    ['home', [17,-16], [19.1,-18.1]],
    ['hubin', [-33,-16], [-35.25,-14.04]],
    ['in77', [-17,-16], [-18.92,-18.25]],
    ['hefang', [-25,0], [-25.65,-2.04]],
    ['hutang', [-13,0], [-14.91,-2.22]],
    ['damanong', [-17,16], [-19.09,13.9]],
    ['wushan', [-33,16], [-35.13,18.02]],
    ['station', [0,16], [2.1,13.9]],
    ['market', [17,0], [19.1,-2.1]],
    ['fengshan', [-17,32], [-19,29.84]],
    ['theatre', [34,0], [32.03,-2.18]],
    ['sun', [46,-7], [45.15,-8.6]],
    ['plot', [34,-32], [36.1,-34.1]],
  ];
  assert.equal(entrances.length, Object.keys(oldMap.places).length);
  for (const [id, centre, curb] of entrances) {
    for (const pos of [centre,curb]) {
      const data = original(pos);
      const restored = store.parseJSON(archive(data));
      assert.deepEqual(restored, { ...data, pos: newMap.places[id].curb, mapVersion: 2 }, id);
      assert.ok(validLife(restored,newMap));
      assert.notEqual(restored.pos,newMap.places[id].curb);
    }
  }
});

test('上城旧档按实际路程迁移途中位置，兼容旧小径和没有地标的路口', () => {
  const data = { ...original([17,-8]), mapVersion: 1 };
  assert.deepEqual(migrateLife(data,newMap).pos, [506,206]);
  assert.deepEqual(data.pos, [17,-8]);
  for (const {u,v} of oldMap.edges) {
    for (const pos of [u,mix(u,v,.5),v]) {
      const converted = migrateLife({ ...data, pos },newMap);
      assert.ok(validLife(converted,newMap), String(pos));
      assert.equal(converted.mapVersion,2);
      assert.deepEqual(migrateLife(converted,newMap), converted);
    }
  }
});

test('新旧路网重叠时由存档版本决定坐标含义', () => {
  const overlap = { ...newMap, project:pos => {
    const a = oldMap.project(pos), b = newMap.project(pos);
    return a.d < b.d ? a : b;
  } };
  const store = createLocalStore(s => validLife(s,overlap), null, s => migrateLife(s,overlap));
  const data = original([17,-16]);
  assert.deepEqual(store.parseJSON(archive(data)).pos, newMap.places.home.curb);
  const latest = { ...data, mapVersion:2 };
  assert.deepEqual(store.parseJSON(archive(latest)),latest);
  assert.equal(store.save('auto',data),false);
  assert.equal(store.save('auto',latest),true);
});

test('只读迁移不改写手动槽或时间，确认后仅自动档写入新版坐标', () => {
  const storage = fakeStorage();
  const data = original([-19.09,13.9]);
  const raw = archive(data);
  storage.records.set('dream_world.save.1',raw);
  const store = current(storage);
  const expected = { ...data, pos: newMap.places.damanong.curb, mapVersion: 2 };
  assert.deepEqual(store.list()[1], { slot:'1', savedAt:123456, data:expected });
  const loaded = store.read('1');
  loaded.homes.home.items.pop();
  assert.deepEqual(store.read('1'),expected);
  assert.deepEqual(store.parseJSON(raw),expected);
  assert.equal(storage.records.has('dream_world.save.auto'),false);
  assert.equal(store.save('auto',store.read('1')),true);
  assert.deepEqual(JSON.parse(storage.records.get('dream_world.save.auto')).data,expected);
  assert.deepEqual(current(storage).read('auto'),expected);
  assert.deepEqual(JSON.parse(store.exportJSON(expected)).data,expected);
  assert.equal(storage.records.get('dream_world.save.1'),raw);
  assert.equal(createLife(profile,newMap).mapVersion,2);
});

test('旧位置须先通过旧路网校验，未知版本和损坏数据不能覆盖现有档案', () => {
  const storage = fakeStorage();
  const store = current(storage);
  const latest = createLife(profile,newMap);
  assert.ok(store.save('auto',latest));
  const data = original([17,-16]);
  for (const patch of [
    { pos: latest.pos }, { pos: [8,-24] }, { pos: [14.5,-8] }, { pos: [17] }, { pos: ['17',-16] },
    { pos: [Number.MAX_VALUE,0] },
    { mapVersion: 0 }, { mapVersion: null }, { mapVersion: '1' }, { mapVersion: 2 }, { mapVersion: 3 },
    { area: 'other.city' }, { year: 2006 }, { money: -1 }, { rounds:{hefang:-1} }, { homes:{home:{}} },
  ]) {
    const bad = { ...data, ...patch };
    const text = archive(bad);
    storage.records.set('dream_world.save.2',text);
    assert.equal(store.read('2'),null);
    assert.equal(storage.records.get('dream_world.save.2'),text);
    assert.throws(() => store.parseJSON(text), /游戏数据/);
    assert.equal(store.save('auto',bad),false);
    assert.deepEqual(store.read('auto'),latest);
  }
});

test('正式上城地图能接收全部旧地标和每条旧街的中途存档', async () => {
  const { district } = await import('./district.mjs');
  const world = district(2026);
  assert.equal(world.version,2);
  const store = createLocalStore(s => validLife(s,world), null, s => migrateLife(s,world));
  const legacy = original([17,-16]);
  const load = pos => store.parseJSON(archive({ ...legacy, pos }));
  for (const { id, point } of Object.values(oldMap.places)) {
    assert.deepEqual(load(point).pos, world.places[id].curb, id);
  }
  for (const { u, v } of oldMap.edges) {
    const moved = load(mix(u,v,.5));
    assert.equal(moved.mapVersion,2);
    assert.ok(world.project(moved.pos).d < 2.5);
    assert.deepEqual(store.parseJSON(store.exportJSON(moved)),moved);
  }
});
