import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { parseStory, parsePack } from '../src/contributions.js';

const source = await readFile(new URL('../examples/umbrella.json', import.meta.url), 'utf8');
const sample = JSON.parse(source);
const places = new Set('home hefang damanong hubin in77 wushan hutang station fengshan theatre sun market plot'.split(' '));
const story = patch => ({ ...sample, ...patch });
const choice = patch => story({ choices: [{ ...sample.choices[0], ...patch }, sample.choices[1]] });
const parse = value => parseStory(JSON.stringify(value), places);
const pack = value => parsePack(JSON.stringify(value), places);
const rejected = value => assert.throws(() => parse(value), /[一-龥]/);

test('the bundled umbrella story works alone and as a pack', () => {
  assert.deepEqual(parseStory('\uFEFF' + source, places), sample);
  assert.deepEqual(parsePack(source, places), [sample]);
  assert.deepEqual(pack([sample]), [sample]);
  assert.equal(sample.id, 'hangzhou.umbrella');
  assert.equal(sample.place, 'hefang');
  assert.deepEqual(sample.years, [2026]);
  const third = { ...sample.choices[1], label: '顺路送伞' };
  const three = story({ choices: [...sample.choices, third] });
  assert.deepEqual(parse(three), three);
});

test('accepts 1–24 distinct stories and rejects the entire pack on one error', () => {
  const list = Array.from({ length: 24 }, (_, i) => story({ id: 'hangzhou.story_' + i }));
  assert.deepEqual(pack(list), list);
  assert.throws(() => pack([]), /24/);
  assert.throws(() => pack([...list, sample]), /24/);
  assert.throws(() => pack([sample, story({ title: '另一段戏' })]), /第 2 个故事.*重复/);
  assert.throws(() => pack([sample, null, list[1]]), /第 2 个故事/);
  assert.throws(() => pack([[sample]]), /对象/);
  rejected([sample]);
});

test('the contemporary Hangzhou setting accepts only [2026] at all 13 locations', () => {
  assert.equal(places.size, 13);
  for (const place of places) {
    assert.equal(parse(story({ place, years: [2026] })).place, place);
    for (const years of [[], [2026, 2026], [2025], [2026, 2027], ['2026'], 2026, null]) {
      assert.throws(() => parse(story({ place, years })), /\[2026\]/);
    }
  }
  assert.throws(() => parseStory(source, new Set(['home'])), /地点/);
  assert.throws(() => parseStory(source, ['hefang']), /地点/);
  for (const patch of [
    { city: 'shanghai' }, { place: 'unlisted' },
    { place: ['hefang'] }, { place: 'gongchen' }, { version: 2 }, { version: '1' }, { city: [] },
  ]) rejected(story(patch));
  for (const id of ['hangzhou.', 'shanghai.x', 'hangzhou.12', 'hangzhou.a.b', 'hangzhou.x\n',
    'hangzhou.__proto__', 'hangzhou.constructor', 'hangzhou.prototype', 'hangzhou.' + 'a'.repeat(49), null]) {
    rejected(story({ id }));
  }
});

test('all required and only known keys, distinct choices, integers in closed ranges', () => {
  for (const key of Object.keys(sample)) rejected(story({ [key]: undefined }));
  for (const key of Object.keys(sample.choices[0])) rejected(choice({ [key]: undefined }));
  rejected(story({ extra: true }));
  rejected(choice({ skill: 1 }));
  rejected(story({ choices: [sample.choices[0]] }));
  rejected(story({ choices: [...sample.choices, ...sample.choices] }));
  rejected(choice({ label: sample.choices[1].label }));
  for (const [key, [lo, hi]] of Object.entries({
    money: [-100, 180], minutes: [10, 240], energy: [-30, 0], mood: [-20, 30],
  })) {
    for (const value of [lo, hi]) assert.equal(parse(choice({ [key]: value })).choices[0][key], value);
    for (const value of [lo - 1, hi + 1, lo + 0.5, String(lo), null, false]) rejected(choice({ [key]: value }));
  }
});

test('UTF-8 size, plain text lengths and inactive malicious data', () => {
  const oversized = '茶'.repeat(88000);
  assert.throws(() => parsePack(oversized, places), /256 KiB/);
  const padded = source + ' '.repeat(256 * 1024);
  assert.deepEqual(parseStory(padded, places), sample);
  assert.throws(() => parsePack(padded, places), /256 KiB/);
  for (const input of [null, {}, 42, 'window.open()', '{']) {
    assert.throws(() => parseStory(input, places), /[一-龥]/);
  }
  for (const [make, key, max] of [[story, 'title', 24], [story, 'text', 280],
    [choice, 'label', 24], [choice, 'result', 180]]) {
    parse(make({ [key]: '伞'.repeat(max) }));
    for (const value of ['', '空 ', '鱼'.repeat(max + 1), ['字'], 3, null,
      '看\n雨', '\u202e方向', '<svg onload=alert(1)>', 'javascript:alert(1)', 'https://example.org']) {
      rejected(make({ [key]: value }));
    }
  }
  for (const key of ['__proto__', 'constructor', 'prototype']) {
    const unsafe = { [key]: { polluted: true } };
    rejected(story(unsafe));
    rejected(choice(unsafe));
  }
  assert.equal(Object.prototype.polluted, undefined);
});

// Pass a local JSON file after the script name to check your own story.
for (const file of process.argv.slice(2)) {
  test('本地故事校验 ' + file, async () => {
    const stories = parsePack(await readFile(file, 'utf8'), places);
    console.log('通过校验', stories.map(item => item.id).join('、'));
  });
}
