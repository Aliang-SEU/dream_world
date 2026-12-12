const SLOTS = ['auto', '1', '2', '3'];
const TYPE = 'dream_world.save';
const VERSION = 1;
const MAX_BYTES = 2 * 1024 * 1024;
const forbidden = new Set(['__proto__', 'prototype', 'constructor']);

// Only accept plain JSON values. Do this before stringification too, so that
// getters, toJSON methods and non-finite numbers cannot change a saved value.
function checkTree(value, depth = 0, ancestors = new Set()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean' ||
      Number.isFinite(value)) return;
  if (typeof value !== 'object' || depth > 48 || ancestors.has(value)) {
    throw new Error('存档中存在不支持的数据或过深的嵌套。');
  }
  const array = Array.isArray(value);
  const proto = Object.getPrototypeOf(value);
  if (array ? proto !== Array.prototype : proto !== Object.prototype && proto !== null) {
    throw new Error('存档只能包含普通对象和数组。');
  }
  const keys = Object.getOwnPropertyNames(value);
  if (array && keys.length !== value.length + 1) throw new Error('存档中的数组不完整。');
  ancestors.add(value);
  for (const key of keys) {
    if (array && key === 'length') continue;
    const prop = Object.getOwnPropertyDescriptor(value, key);
    if (forbidden.has(key) || !prop.enumerable || !('value' in prop) ||
        (array && !(String(+key) === key && Number.isInteger(+key) && +key >= 0 && +key < value.length))) {
      throw new Error('存档中含有不安全的字段。');
    }
    checkTree(prop.value, depth + 1, ancestors);
  }
  ancestors.delete(value);
}

function checkSize(text) {
  if (typeof text !== 'string') throw new Error('请提供 JSON 存档文本。');
  if (text.length > MAX_BYTES || new TextEncoder().encode(text).length > MAX_BYTES) {
    throw new Error('存档超过 2 MiB，请选择较小的存档。');
  }
}

function defaultStorage() {
  try { return globalThis.localStorage; }
  catch { return null; }
}

/**
 * A successful save/remove updates the session. Check persistent separately
 * before reporting that a change will survive closing the tab.
 * migrate receives detached, structurally checked data on reads and imports
 * only. A save or export must already conform to the current game schema.
 */
export function createLocalStore(validate, storage = defaultStorage(), migrate) {
  if (typeof validate !== 'function') throw new TypeError('需要提供游戏数据校验函数。');
  if (migrate !== undefined && typeof migrate !== 'function') throw new TypeError('需要提供存档迁移函数。');
  const cache = new Map();
  let persistent = !!storage;

  function checkRecord(record, upgrade) {
    checkTree(record);
    if (record?.type !== TYPE) throw new Error('请选择本游戏导出的存档。');
    if (record.version !== VERSION) throw new Error('此存档版本暂不支持。');
    if (!Number.isSafeInteger(record.savedAt) || record.savedAt < 0 || record.savedAt > 8.64e15) {
      throw new Error('存档时间无效。');
    }
    const isObject = value => value && typeof value === 'object' && !Array.isArray(value);
    if (isObject(record.data)) {
      try {
        if (upgrade) {
          record.data = upgrade(record.data);
          checkTree(record);
          checkSize(JSON.stringify(record));
        }
        if (isObject(record.data) && validate(record.data) === true) return record;
      } catch { /* Normalize game-specific errors for the import dialog. */ }
    }
    throw new Error('游戏数据无效或不完整。');
  }

  function decode(text, upgrade) {
    checkSize(text);
    let parsed;
    try { parsed = JSON.parse(text.replace(/^\uFEFF/, '')); }
    catch { throw new Error('无法读取 JSON，请检查存档是否完整。'); }
    return checkRecord(parsed, upgrade);
  }

  function exportJSON(data) {
    const record = { type: TYPE, version: VERSION, savedAt: Date.now(), data };
    checkTree(record);
    const text = JSON.stringify(record);
    // Validate a detached copy, never the running game's state.
    decode(text);
    return text;
  }

  function refresh(slot) {
    if (!persistent) return;
    try {
      const text = storage.getItem(TYPE + '.' + slot);
      if (text === null) cache.delete(slot);
      else cache.set(slot, text);
    } catch { persistent = false; }
  }

  // Keep a copy of all slots before the first write, in case quota or browser
  // privacy settings subsequently disable storage for the whole session.
  SLOTS.forEach(refresh);

  function entry(slot) {
    refresh(slot);
    if (cache.has(slot)) {
      try {
        const { savedAt, data } = decode(cache.get(slot), migrate);
        return { slot, savedAt, data };
      } catch { /* Keep a corrupt slot isolated. Never delete it on read. */ }
    }
    return { slot, savedAt: null, data: null };
  }

  function change(slot, text) {
    const key = TYPE + '.' + slot;
    if (persistent) {
      try {
        // setItem is atomic. Never clear the old slot to make room for a save.
        if (text === null) storage.removeItem(key);
        else storage.setItem(key, text);
        if (storage.getItem(key) !== text) persistent = false;
      } catch { persistent = false; }
    }
    if (text === null) cache.delete(slot);
    else cache.set(slot, text);
    return true;
  }

  return {
    get persistent() { return persistent; },
    save(slot, data) {
      if (!SLOTS.includes(slot)) return false;
      try { return change(slot, exportJSON(data)); }
      catch { return false; }
    },
    read(slot) { return SLOTS.includes(slot) ? entry(slot).data : null; },
    list() { return SLOTS.map(entry); },
    exportJSON,
    parseJSON(text) { return decode(text, migrate).data; },
    remove(slot) { return SLOTS.includes(slot) && change(slot, null); },
  };
}
