import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { makeDistrict, dist, mix, lengthOf } from '../src/world.js';
import { act, ageOK, choices, createLife, familyOptions, funds, reason, rides, sleep, validLife } from '../src/life.js';
import { createLocalStore } from '../src/local.js';
import { parsePack } from '../src/contributions.js';

const dir = new URL('../data/hangzhou/shangcheng/', import.meta.url);
const json = async file => JSON.parse(await readFile(new URL(file, dir), 'utf8'));
async function files(folder) {
  const names = (await readdir(new URL(folder, dir))).filter(n => n.endsWith('.json')).sort();
  return Promise.all(names.map(n => json(folder + '/' + n)));
}
const district = await json('district.json');
const patches = await files('overlays');
const stories = parsePack(JSON.stringify((await files('stories')).flat()), new Set(district.places.map(p => p.id)));
const years = district.years;
const person = (world, changes = {}) =>
  createLife({ name: ' 小林 ', age: 26, year: world.year, family: '与家人同住', ...changes }, world);
const pick = (s, p, flag, value = true) => {
  const a = choices(s, p).find(x => x[flag] === value);
  assert.ok(a, p.id + ' 缺少 ' + flag + '=' + value);
  return a;
};
function denied(s, a, pattern) {
  const before = structuredClone(s);
  assert.match(reason(s, a), pattern);
  assert.throws(() => act(s, a), pattern);
  assert.deepEqual(s, before, '拒绝操作应保留原来的账本、体力、时间和日志');
}
function near(x, y, label) {
  assert.ok(Math.abs(x - y) < 1e-7, label + ' ' + x + ' ≠ ' + y);
}

// Calculate a reference distance matrix from the source polylines, independent
// of the runtime's graph builder, snapping and point-to-point routing.
function reference(bus) {
  const ids = Object.keys(district.nodes);
  const costs = {};
  for (const a of ids) costs[a] = Object.fromEntries(ids.map(b => [b, a === b ? 0 : Infinity]));
  for (const line of bus ? district.roads : [...district.roads, ...district.paths]) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i];
      costs[a][b] = costs[b][a] = dist(district.nodes[a], district.nodes[b]);
    }
  }
  for (const k of ids) for (const a of ids) for (const b of ids) {
    costs[a][b] = Math.min(costs[a][b], costs[a][k] + costs[k][b]);
  }
  return costs;
}
const footCosts = reference(false), busCosts = reference(true);

test('开局年与建筑覆盖按街区、年代、槽位隔离', () => {
  assert.throws(() => makeDistrict(district, 1996), /年份/);
  const patch = patches.find(p => p.slot === 'hefang');
  const build = (...overlays) => makeDistrict(district, 2026, overlays);
  const original = build().places.hefang.kind;
  assert.equal(build(patch).places.hefang.kind, 'umbrella');
  assert.equal(build({ ...patch, district: 'other.area' }, { ...patch, years: [1986] }).places.hefang.kind, original);
  assert.throws(() => build(patch, { ...patch, years: [2026] }), /冲突.*hefang/);
  assert.throws(() => build({ ...patch, slot: 'missing' }), /编号无效/);
  assert.throws(() => build({ ...patch, changes: { id: 'home' } }), /无效地点/);
  assert.equal(build().places.hefang.kind, original, '构建不能改写基础区块');
});

for (const year of years) {
  const world = makeDistrict(district, year, patches);
  const { places, nodes, stops } = world;
  const cash = n => funds(year, n);
  const store = () => createLocalStore(s => validLife(s, world), null);
  test(year + ' 岸边小径、全区节点和可见地点均可达', () => {
    assert.equal(Boolean(places.theatre), year >= 2006);
    assert.equal(Boolean(places.sun), year === 2026);
    assert.equal(Boolean(places.in77), year === 2026);
    assert.equal(places.hefang.kind, 'umbrella');
    assert.equal(places.market.kind, year === 1986 ? 'villa' : 'shop');
    assert.equal(places.wushan.name.includes('城隍阁'), year !== 1986);
    for (const edge of world.edges) {
      assert.ok(Number.isFinite(edge.len) && edge.len > 0);
      const midpoint = mix(edge.u, edge.v, .5);
      near(world.project(midpoint).d, 0, edge.a);
      if (edge.path) assert.equal(world.project(midpoint, true).path, false);
    }
    for (const [id, point] of Object.entries(nodes)) {
      const path = world.route(nodes.home, point);
      near(dist(path[0], nodes.home), 0, id);
      near(dist(path.at(-1), point), 0, id);
      near(lengthOf(path), footCosts.home[id], id);
    }
    for (const p of Object.values(places)) {
      assert.deepEqual(p.point, nodes[p.node ?? p.id]);
      near(lengthOf(world.route(p.point, nodes.home)), footCosts[p.node ?? p.id].home, p.id);
    }
  });

  test(year + ' 公交站点、双向最短行程与步道隔离', () => {
    assert.equal(new Set(stops).size, stops.length);
    assert.deepEqual(stops, district.bus.filter(id => places[id]));
    assert.ok(stops.includes('home') && stops.includes('hubin'));
    assert.equal(stops.includes('in77'), year === 2026);
    assert.equal(stops.includes('theatre'), year >= 2006);
    for (const from of stops) for (const to of stops) {
      const a = places[from].point, b = places[to].point;
      const path = world.route(a, b, true);
      near(dist(path[0], a) + dist(path.at(-1), b), 0, from + '→' + to);
      near(lengthOf(path), busCosts[places[from].node ?? from][places[to].node ?? to], from + '→' + to);
      for (let i = 1; i < path.length; i++) {
        const midpoint = mix(path[i - 1], path[i], .5);
        near(world.project(midpoint, true).d, 0, '公交车离开道路');
      }
    }
  });

  test(year + ' 年龄、家庭、开局资产及交通方式', () => {
    for (const family of familyOptions) for (const age of [5, 6, 11, 12, 15, 16, 17, 18, 21, 22, 90, 91, 18.5]) {
      const min = family === '与家人同住' ? 6 : family === '有儿女' ? 22 : 18;
      const legal = Number.isInteger(age) && age >= min && age <= 90;
      assert.equal(ageOK(age, family), legal);
      if (!legal) {
        assert.throws(() => person(world, { age, family }));
        continue;
      }
      const s = person(world, { age, family });
      assert.equal(s.name, '小林');
      assert.equal(s.money, { 1986: 20, 2006: 235, 2026: 560 }[year]);
      assert.deepEqual(s.pos, nodes.home);
      assert.notEqual(s.pos, nodes.home);
      assert.equal(validLife(s, world), true);
      assert.equal(rides(s).includes('bike'), age >= 12);
      assert.equal(rides(s).includes('ebike'), age >= 16 && year >= 2006);
    }
    for (const info of [{name:'字'.repeat(25)}, { name: '   ' }, { family: '未知' }, { year: 1998 }]) assert.throws(() => person(world, info));
  });

  test(year + ' 工作累积技能，奖励有上限，现金、体力和夜间限制均不可透支', () => {
    const s = person(world), market = places.damanong;
    for (let i = 0; i < 9; i++) {
      const job = pick(s, market, 'job');
      const before = structuredClone(s);
      assert.equal(job.money, cash(market.pay + Math.min(i * 12, 72)));
      act(s, job);
      assert.equal(s.skill, i + 1);
      assert.equal(s.money, before.money + job.money);
      assert.equal(s.earned, before.earned + job.money);
      assert.equal(s.minute, before.minute + job.minutes);
      assert.equal(s.energy, before.energy + job.energy);
      if ((i + 1) % 4 === 0) sleep(s, world);
    }
    const job = pick(s, market, 'job'), ferry = pick(s, places.hubin, 'sail');
    denied({ ...s, money: 0 }, ferry, /余额/);
    denied({ ...s, energy: -job.energy - 1 }, job, /体力/);
    denied({ ...s, minute: 1351 - job.minutes }, job, /时间/);
    const last = { ...s, minute: 1350 - job.minutes, energy: -job.energy };
    act(last, job);
    assert.equal(last.minute, 1350);
    assert.equal(last.energy, 0);
    last.money = 0;
    sleep(last, world);
    assert.equal(last.energy, 100);
    assert.equal(last.money, 0);
    assert.deepEqual(last.pos, nodes.home);
  });

  test(year + ' 未成年可以写观察手记，但不能建造、买卖或加建', () => {
    const child = person(world, { age: 12 });
    const task = pick(child, places.damanong, 'job');
    assert.match(task.label, /观察手记/);
    assert.equal(task.money, cash(60));
    act(child, task);
    assert.equal(child.earned, task.money);
    assert.ok(choices(child, places.plot).every(a => !a.buy && !a.sell && !a.yard));
    const adult = person(world);
    const buy = pick(adult, places.plot, 'buy', 'house');
    adult.house = 'house';
    for (const action of [buy, pick(adult, places.plot, 'sell'), pick(adult, places.plot, 'yard')]) {
      denied({ ...child, money: cash(5000) }, action, /成年/);
    }
  });

  test(year + ' 建房和现房买卖、产权互斥、庭院、售后存档', () => {
    for (const type of ['flat', 'house', 'villa']) {
      const s = person(world), plot = places.plot, save = store();
      const buy = pick(s, plot, 'buy', type);
      denied(s, buy, /余额/);
      s.money = cash(5000);
      const opening = s.money;
      act(s, buy);
      assert.equal(s.house, type);
      assert.equal(s.money, opening + buy.money);
      assert.ok(choices(s, plot).every(a => !a.buy));
      denied(s, buy, /出售/);
      const yard = pick(s, plot, 'yard');
      act(s, yard);
      assert.equal(s.yard, true);
      denied(s, yard, /加建/);
      assert.ok(save.save('auto', s));
      const restored = save.read('auto');
      assert.deepEqual(restored, s);
      const sell = pick(restored, plot, 'sell');
      act(restored, sell);
      assert.equal(restored.house, '');
      assert.equal(restored.yard, false);
      assert.equal(restored.money, opening + buy.money + yard.money + sell.money);
      assert.ok(restored.money < opening, '反复买卖不应凭空增值');
      assert.equal(restored.earned, 0);
      denied(restored, sell, /没有可出售/);
      denied(restored, yard, /加建/);
      assert.deepEqual(save.read('auto'), s);
      assert.deepEqual(save.parseJSON(save.exportJSON(restored)), restored);
    }
  });

  test(year + ' 真实故事包按年代出现，每一个选项只能结算一次，读档后仍生效', () => {
    const available = stories.filter(t => t.years.includes(year));
    assert.ok(available.some(t => t.id === 'hangzhou.lake'));
    assert.equal(available.some(t => t.id === 'hangzhou.window'), year === 2026);
    for (const story of available) {
      assert.ok(places[story.place], story.title + ' 的地点在 ' + year + ' 年不存在');
      const actions = story.choices.map(c => ({ ...c, story: story.id, money: cash(c.money), note: c.result }));
      for (const chosen of actions) {
        const s = person(world), save = store(), before = structuredClone(s);
        act(s, chosen);
        assert.equal(s.minute, before.minute + chosen.minutes);
        assert.equal(s.money, before.money + chosen.money);
        assert.equal(s.energy, before.energy + chosen.energy);
        assert.deepEqual(s.finished, [story.id]);
        assert.ok(s.journal[0].includes(chosen.note));
        const loaded = save.parseJSON(save.exportJSON(s));
        assert.deepEqual(loaded, s);
        for (const a of actions) denied(loaded, a, /已经经历/);
      }
    }
  });

  test(year + ' 无效的游戏状态不能覆盖可读存档', () => {
    const save = store(), s = person(world);
    assert.ok(save.save('1', s));
    for (const patch of [{ mode: 'boat' }, { money: -1 }, { energy: 101 }, { day: 0 }, { year: 1998 },
      { yard:true }, { house:'flat', age:12 }, { house: 'castle' }, { pos: [999, 999] }, { area: 'other' }, { age: 7, family: '独自生活' }]) {
      const invalid = { ...s, ...patch };
      assert.equal(validLife(invalid, world), false);
      assert.equal(save.save('1', invalid), false);
      assert.deepEqual(save.read('1'), s);
    }
  });
}

test('自定义地块只替换一栋外观楼，原存档、其他地块和路网保持不变',async()=>{
  const {extendDistrict}=await import('../src/sites.js')
  const lots=await json('lots.json')
  const patch=await json('../../../examples/open-a-shop.json')
  const {data,replacements}=extendDistrict(district,lots,[...patches,patch])
  const old=makeDistrict(district,2026,patches),world=makeDistrict(data,2026,replacements)
  assert.equal(world.lots.length,lots.length-1)
  assert.equal(world.places.teahouse.kind,'tea')
  assert.deepEqual(old.nodes,world.nodes)
  assert.ok(validLife(person(old),world))
  assert.ok(world.route(world.nodes.home,world.places.teahouse.point).length)
  assert.throws(()=>extendDistrict(district,lots,[patch,patch]),/重复/)
  assert.throws(()=>extendDistrict(district,lots,[{...patch,changes:{...patch.changes,js:'bad'}}]))
  assert.throws(()=>makeDistrict(district,1986))
  assert.throws(()=>makeDistrict(district,2006))
})
