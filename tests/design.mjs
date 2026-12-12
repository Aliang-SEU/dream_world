import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { makeDistrict } from '../src/world.js';
import { act, choices, createLife, validLife } from '../src/life.js';
import { createLocalStore } from '../src/local.js';
import { canPlace, catalog, firstFit, layouts } from '../src/home/plans.js';
import { MAX_ITEMS, applyDesign, designFor, planFor, quote, template, validDesign, validHomes } from '../src/home/design.js';

const district = JSON.parse(await readFile(new URL('../data/hangzhou/shangcheng/district.json', import.meta.url), 'utf8'));
const world = makeDistrict(district, 2026);
const person = (w = world) => createLife({ name: '小禾', age: 26, family: '独自生活', year: w.year }, w);
const store = (w = world) => createLocalStore(s => validLife(s, w), null);
const free = { layout: 0, floor: 0, wall: 0, items: 0, total: 0 };
function transact(s, key, value = true) {
  const action = choices(s, world.places.plot).find(a => a[key] === value);
  assert.ok(action, '新居地块没有 ' + key + '=' + value);
  act(s, action);
}
function addLamp(draft, id = 'f999') {
  const pos = firstFit(planFor(draft), draft.items, 'lamp', 'living');
  assert.ok(pos);
  draft.items.push({ id, kind: 'lamp', finish: 2, ...pos });
}
function rejected(s, where, draft, pattern) {
  const before = structuredClone(s);
  assert.throws(() => applyDesign(s, where, draft), pattern);
  assert.deepEqual(s, before, '拒绝装修不能扣款或改动任一套房');
}

test('三种样板间按房间提供独立草稿，首次选户型包含原配家具', () => {
  for (const layout of layouts) {
    const draft = template(layout.id);
    const snapshot = structuredClone(draft);
    assert.equal(planFor(draft), layout);
    assert.equal(validDesign(draft), true);
    assert.deepEqual(Object.keys(draft.finishes).sort(), layout.rooms.map(r => r.id).sort());
    assert.deepEqual(quote(undefined, draft), free);
    draft.finishes.master.wall = 5;
    draft.items[0].x = -1;
    assert.deepEqual(template(layout.id), snapshot);
    assert.deepEqual(layout.items, snapshot.items);
  }
  assert.throws(() => template('missing'), /户型/);
});

test('分项报价只计算改动，移动、旋转、换色和移除家具均不产生收入', () => {
  const saved = template();
  const draft = structuredClone(saved);
  const lamp = draft.items.find(i => i.kind === 'lamp');
  draft.items = draft.items.filter(i => i.kind !== 'table');
  Object.assign(lamp, firstFit(planFor(draft), draft.items, 'lamp', 'dining'), { r: 3, finish: 2 });
  assert.ok(validDesign(draft));
  assert.deepEqual(quote(saved, draft), free);
  draft.finishes.living = { floor: 1, wall: 4 };
  draft.finishes.kitchen.wall = 5;
  addLamp(draft);
  const price = catalog.lamp.price;
  const bill = { layout: 0, floor: 24, wall: 24, items: price, total: 48 + price };
  assert.deepEqual(quote(saved, draft), bill);
  assert.deepEqual(quote(undefined, draft), bill);
  assert.deepEqual(saved, template());
  const changedKind = template();
  changedKind.items.find(i => i.kind === 'plant').kind = 'lamp';
  assert.ok(validDesign(changedKind));
  assert.equal(quote(saved, changedKind).items, price, '相同编号不能免去新家具的费用');
});

test('更换户型按新样板间结算，余额不足保留原状，再次保存不重复扣款', () => {
  const s = person();
  assert.equal(applyDesign(s, 'home', template()), 0);
  const draft = template('family');
  draft.finishes.third.floor = 1;
  addLamp(draft);
  const price = catalog.lamp.price;
  const total = 180 + 24 + price;
  assert.deepEqual(quote(s.homes.home, draft), { layout: 180, floor: 24, wall: 0, items: price, total });
  s.money = total - 1;
  rejected(s, 'home', draft, /余额/);
  s.money = total;
  assert.equal(applyDesign(s, 'home', draft), total);
  assert.equal(s.money, 0);
  assert.equal(applyDesign(s, 'home', draft), 0);
  const snapshot = structuredClone(draft);
  draft.items.pop();
  draft.finishes.third.floor = 4;
  assert.deepEqual(s.homes.home, snapshot);
  assert.equal(validLife(s, world), true);
});

test('缺少 homes 字段的旧档按房产匹配默认布置，读取不会修改存档', () => {
  for (const year of district.years) {
    const w = makeDistrict(district, year);
    const saves = store(w);
    for (const [house, layout] of [['', null], ['house', 'couple'], ['flat', 'couple'], ['villa', 'family']]) {
      const legacy = { ...person(w), house };
      delete legacy.homes;
      const restored = saves.parseJSON(saves.exportJSON(legacy));
      assert.deepEqual(designFor(restored, 'home'), template('studio'));
      if (layout) assert.deepEqual(designFor(restored, 'plot'), template(layout));
      else assert.throws(() => designFor(restored, 'plot'), /买房|造房/);
      assert.deepEqual(restored, legacy);
      assert.equal(applyDesign(restored, 'home', template()), 0);
      assert.equal(validLife(restored, w), true);
    }
  }
});

test('采荷和新居独立装修，导出和导入保留细节，出售后再买不继承旧装修', () => {
  const s = person();
  s.money = 5000;
  const home = template();
  home.finishes.living.wall = 4;
  applyDesign(s, 'home', home);
  rejected(s, 'plot', template(), /买房|造房/);
  rejected(s, 'elsewhere', template(), /买房|造房/);
  transact(s, 'buy', 'villa');
  transact(s, 'yard');
  const plot = designFor(s, 'plot');
  plot.finishes.living.wall = 5;
  addLamp(plot);
  const before = s.money;
  const price = 12 + catalog.lamp.price;
  assert.equal(applyDesign(s, 'plot', plot), price);
  assert.equal(s.money, before - price);
  assert.deepEqual(s.homes, { home, plot });
  const saves = store();
  assert.ok(saves.save('auto', s));
  const imported = store().parseJSON(saves.exportJSON(s));
  assert.deepEqual(imported, s);
  transact(imported, 'sell');
  assert.deepEqual(imported.homes, { home });
  assert.equal(imported.yard, false);
  assert.equal(validLife(imported, world), true);
  rejected(imported, 'plot', plot, /买房|造房/);
  transact(imported, 'buy', 'flat');
  assert.deepEqual(designFor(imported, 'plot'), template('couple'));
  assert.equal(applyDesign(imported, 'plot', template('family')), 0);
  assert.deepEqual(imported.homes, { home, plot: template('family') });
  assert.deepEqual(saves.read('auto'), s);
});

test('有效家具数达到上限可保存，再增加一件即拒绝', () => {
  const d = template('family');
  const plan = planFor(d);
  d.items = [];
  // Fill real free spaces so the extra item fails only the count check.
  for (const room of plan.rooms) {
    for (let x = .31; x < room.w; x += .46) for (let z = .31; z < room.d; z += .46) {
      const lamp = { id: 'f' + (d.items.length + 1), kind: 'lamp', x: room.x + x, z: room.z + z, r: 0, finish: 0 };
      if (d.items.length <= MAX_ITEMS && canPlace(plan, d.items, lamp)) d.items.push(lamp);
    }
  }
  assert.equal(d.items.length, MAX_ITEMS + 1);
  assert.equal(validDesign(d), false);
  d.items.pop();
  assert.equal(validDesign(d), true);
  assert.ok(store().save('1', { ...person(), homes: { home: d } }));
});

test('房间、材质、家具、坐标、重叠及门口校验都在扣款之前完成', () => {
  const s = person();
  applyDesign(s, 'home', template());
  const broken = [
    d => { d.layout = 'other'; }, d => { d.money = 1; }, d => { d.finishes = null; },
    d => { delete d.finishes.bath; }, d => { d.finishes.attic = { floor: 1, wall: 0 }; },
    d => { d.finishes.master = []; }, d => { d.finishes.bath.wall = 6; },
    d => { d.finishes.master.floor = 5; }, d => { d.finishes.living.floor = -1; },
    d => { d.items = {}; }, d => { d.items.push(null); },
    d => { d.items[0].id = d.items[1].id; }, d => { d.items.push({ ...d.items[0], id: 'f9000' }); },
    d => { d.items = [{ id: 'f1', kind: 'lamp', x: 3.36, z: 5.6, r: 0, finish: 2 }]; },
    ...[{ id: 'f0' }, { id: 'f123456789' }, { id: 42 }, { kind: 'constructor' }, { kind: ['lamp'] },
      { x: NaN }, { x: -1 }, { z: Infinity }, { z: '1' }, { finish: 3 }, { finish: .5 },
      { r: 4 }, { r: -1 }, { r: 1.5 }, { price: -1 }].map(patch => d => Object.assign(d.items[0], patch)),
  ];
  for (const change of broken) {
    const d = template();
    change(d);
    assert.equal(validDesign(d), false, String(change));
    rejected(s, 'home', d, /无效/);
  }
});

test('损坏的装修或无房产的新居记录不得导入或覆盖好档', () => {
  const s = person();
  applyDesign(s, 'home', template());
  const saves = store();
  assert.ok(saves.save('2', s));
  const record = JSON.parse(saves.exportJSON(s));
  const invalidRoom = template();
  invalidRoom.finishes.living.wall = '0';
  for (const homes of [null, [], { home: invalidRoom }, { plot: template() }, { extra: template() }, { home: null }]) {
    const data = { ...s, homes };
    assert.equal(validHomes(data), false);
    assert.equal(validLife(data, world), false);
    assert.equal(saves.save('2', data), false);
    assert.throws(() => saves.parseJSON(JSON.stringify({ ...record, data })), /游戏数据/);
  }
  assert.deepEqual(saves.read('2'), s);
});

test('点家具使用同一份室内布置，移除书桌后不能继续接单',async()=>{
  const {furnitureAction}=await import('../src/home/activities.js');
  const s=person(),design=template('family');
  assert.equal(furnitureAction(s,'plot','f205'),null);
  applyDesign(s,'home',design);
  const desk=design.items.find(i=>i.kind==='desk');
  const job=furnitureAction(s,'home',desk.id);
  const before=s.money;
  act(s,job);
  assert.equal(s.money,before+95);
  assert.equal(s.skill,1);
  const child=person();
  child.age=12;child.family='与家人同住';
  applyDesign(child,'home',design);
  const drawing=furnitureAction(child,'home',desk.id);
  assert.equal(drawing.job,undefined);
  act(child,drawing);
  assert.equal(child.skill,0);
  design.items=design.items.filter(i=>i.id!==desk.id);
  applyDesign(s,'home',design);
  assert.equal(furnitureAction(s,'home',desk.id),null);
});
