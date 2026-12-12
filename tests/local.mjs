import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalStore } from '../src/local.js';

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
