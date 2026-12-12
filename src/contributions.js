const STORY_FIELDS = ['version', 'id', 'city', 'title', 'place', 'years', 'text', 'choices'];
const CHOICE_FIELDS = ['label', 'result', 'money', 'minutes', 'energy', 'mood'];
const MAX_PACK_BYTES = 256 * 1024;
const unsafeText = /[<>\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069\ud800-\udfff\ufeff]|(?:javascript|vbscript|data|https?)\s*:/iu;

function readJSON(text, personalPack = false) {
  if (typeof text !== 'string') throw new Error('请选择 UTF-8 编码的故事 JSON 文件。');
  if (personalPack && (text.length > MAX_PACK_BYTES || new TextEncoder().encode(text).length > MAX_PACK_BYTES)) {
    throw new Error('个人故事包超过 256 KiB，请减少导入内容。');
  }
  try { return JSON.parse(text.replace(/^\uFEFF/, '')); }
  catch { throw new Error('故事 JSON 格式有误，请检查引号、逗号和括号。'); }
}

// Every object has a closed set of fields. Never merge arbitrary imported keys.
function fields(value, expected, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(name + '必须是 JSON 对象。');
  }
  for (const key of expected) {
    if (!Object.hasOwn(value, key)) throw new Error(name + '缺少字段 ' + key + '。');
  }
  if (Object.keys(value).length !== expected.length) {
    throw new Error(name + '含有多余字段，请对照示例检查。');
  }
}

function plain(value, max, name) {
  if (typeof value !== 'string' || !value.trim() || value !== value.trim() ||
      unsafeText.test(value) || Array.from(value).length > max) {
    throw new Error(name + '请使用 1 至 ' + max + ' 个字符的单行纯文字，去掉首尾空格、标签和链接。');
  }
}

function integer(value, min, max, name) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(name + '必须是 ' + min + ' 至 ' + max + ' 的整数。');
  }
}

function validateStory(story, allowedPlaces) {
  fields(story, STORY_FIELDS, '故事');
  if (story.version !== 1) throw new Error('故事版本必须是数字 1。');
  if (story.city !== 'hangzhou') throw new Error('当前只接受杭州故事，city 请填 hangzhou。');
  if (typeof story.id !== 'string' || !/^hangzhou\.[a-z][a-z0-9_-]{0,47}$/.test(story.id) ||
      ['hangzhou.constructor', 'hangzhou.prototype'].includes(story.id)) {
    throw new Error('故事 ID 请用 hangzhou. 加一个小写字母开头的短名称。');
  }
  if (!(allowedPlaces instanceof Set) || typeof story.place !== 'string' ||
      !/^[a-z][a-z0-9_-]{0,47}$/.test(story.place) ||
      ['constructor', 'prototype'].includes(story.place) || !allowedPlaces.has(story.place)) {
    throw new Error('地点无效，请使用游戏里的地点 ID。');
  }
  const { years, choices } = story;
  if (!Array.isArray(years) || years.length !== 1 || years[0] !== 2026) {
    throw new Error('当前是当代杭州，故事的 years 请填 [2026]。');
  }
  plain(story.title, 24, '标题');
  plain(story.text, 280, '正文');
  if (!Array.isArray(choices) || choices.length < 2 || choices.length > 3) {
    throw new Error('每个故事都需要两到三个选择。');
  }
  const labels = new Set();
  choices.forEach((choice, i) => {
    const name = '第 ' + (i + 1) + ' 个选择';
    fields(choice, CHOICE_FIELDS, name);
    plain(choice.label, 24, name + '的按钮文字');
    plain(choice.result, 180, name + '的结果');
    if (labels.has(choice.label)) throw new Error('选择的按钮文字不能重复。');
    labels.add(choice.label);
    integer(choice.money, -100, 180, name + '的金额');
    integer(choice.minutes, 10, 240, name + '的耗时');
    integer(choice.energy, -30, 0, name + '的体力变化');
    integer(choice.mood, -20, 30, name + '的心情变化');
  });
  return story;
}

export function parseStory(text, allowedPlaces) {
  return validateStory(readJSON(text), allowedPlaces);
}

export function parsePack(text, allowedPlaces) {
  const input = readJSON(text, true);
  const pack = Array.isArray(input) ? input : [input];
  if (pack.length < 1 || pack.length > 24) throw new Error('个人故事包可放 1 至 24 个故事。');
  const ids = new Set();
  return pack.map((item, i) => {
    try {
      const story = validateStory(item, allowedPlaces);
      if (ids.has(story.id)) throw new Error('文件中故事 ID 重复，请为新故事另起名称。');
      ids.add(story.id);
      return story;
    } catch (error) {
      throw new Error('第 ' + (i + 1) + ' 个故事，' + error.message);
    }
  });
}
