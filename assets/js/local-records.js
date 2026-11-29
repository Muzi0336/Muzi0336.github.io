/* Local learning-records backup, merge, and settings UI helpers. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LocalRecords = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var FORMAT = 'zyyc-local-records';
  var VERSION = 1;
  var CONFIG_KEY = 'contest.ai.config.v1';
  var UNSAFE_KEYS = ['__proto__', 'constructor', 'prototype'];
  var STATIC_KEYS = [
    'cquiz.ans.v1',
    'contest.ans.cpp.v1',
    'contest.ans.java.v1',
    'contest.ans.python.v1',
    'mistakes.review.v1',
    'mistakes.preferences.v1',
    'arena.v1',
    'lq.seen',
    'lq.wrong',
    'hint.ladder.v2',
    'hint.ladder.v1',
    'zyyc.profile.v1'
  ];
  var KNOWN_ARENA_FIELDS = {
    status: true,
    book: true,
    quiz: true,
    lessons: true,
    code: true,
    wrong: true
  };
  var WRONG_TIMESTAMP_FIELDS = ['at', 'updatedAt', 'wrongAt', 'timestamp'];

  function hasOwn(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  }

  function isUnsafeKey(key) {
    return UNSAFE_KEYS.indexOf(String(key)) >= 0;
  }

  function createMap() {
    return Object.create(null);
  }

  function put(object, key, value) {
    Object.defineProperty(object, key, {
      value: value,
      enumerable: true,
      configurable: true,
      writable: true
    });
  }

  function putSafe(object, key, value) {
    if (isUnsafeKey(key)) return false;
    put(object, key, value);
    return true;
  }

  function isPlainObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value) &&
      Object.prototype.toString.call(value) === '[object Object]';
  }

  function ownKeys(value) {
    return value && typeof value === 'object' ? Object.keys(value) : [];
  }

  function cloneSafe(value, skipUnsafe) {
    var output;
    var keys;
    var i;
    var key;
    if (Array.isArray(value)) {
      output = [];
      for (i = 0; i < value.length; i++) output.push(cloneSafe(value[i], skipUnsafe));
      return output;
    }
    if (!isPlainObject(value)) return value;
    output = createMap();
    keys = Object.keys(value);
    for (i = 0; i < keys.length; i++) {
      key = keys[i];
      if (skipUnsafe && isUnsafeKey(key)) continue;
      put(output, key, cloneSafe(value[key], skipUnsafe));
    }
    return output;
  }

  function validEpoch(value) {
    return typeof value === 'number' && Number.isFinite(value) && value > 0 &&
      Number.isFinite(new Date(value).getTime());
  }

  function isTimestamp(value) {
    var number;
    if (typeof value === 'number') {
      return validEpoch(value);
    }
    if (typeof value !== 'string') return false;
    value = value.trim();
    if (!value) return false;
    if (/^\d+(?:\.\d+)?$/.test(value)) {
      number = Number(value);
      return validEpoch(number);
    }
    if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return false;
    if (!/(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return false;
    number = Date.parse(value);
    return Number.isFinite(number) && number > 0;
  }

  function timestampValue(value) {
    if (!isTimestamp(value)) return 0;
    if (typeof value === 'number') return value;
    if (/^\d+(?:\.\d+)?$/.test(value.trim())) return Number(value);
    return Date.parse(value);
  }

  function recordTimestamp(record) {
    if (!isPlainObject(record)) return 0;
    return timestampValue(record.updatedAt);
  }

  function valueTimestamp(value) {
    var direct = timestampValue(value);
    var i;
    var field;
    if (direct) return direct;
    if (!isPlainObject(value)) return 0;
    for (i = 0; i < WRONG_TIMESTAMP_FIELDS.length; i++) {
      field = WRONG_TIMESTAMP_FIELDS[i];
      if (!hasOwn(value, field)) continue;
      direct = timestampValue(value[field]);
      if (direct) return direct;
    }
    return 0;
  }

  function normalizeExportedAt(value) {
    var time;
    if (value instanceof Date) time = value.getTime();
    else if (typeof value === 'number') time = value;
    else if (typeof value === 'string') time = Date.parse(value);
    else time = NaN;
    if (!Number.isFinite(time) || time <= 0) {
      throw new Error('Invalid export timestamp.');
    }
    return new Date(time).toISOString();
  }

  function containsUnsafeKey(value) {
    var keys;
    var i;
    if (Array.isArray(value)) {
      for (i = 0; i < value.length; i++) {
        if (containsUnsafeKey(value[i])) return true;
      }
      return false;
    }
    if (!isPlainObject(value)) return false;
    keys = Object.keys(value);
    for (i = 0; i < keys.length; i++) {
      if (isUnsafeKey(keys[i]) || containsUnsafeKey(value[keys[i]])) return true;
    }
    return false;
  }

  function isIsoExportTimestamp(value) {
    return typeof value === 'string' &&
      /^\d{4}-\d{2}-\d{2}T/.test(value) &&
      /(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
      Number.isFinite(Date.parse(value));
  }

  function isAllowedKey(key) {
    var body;
    var lastDot;
    if (typeof key !== 'string' || !key || key === CONFIG_KEY) return false;
    if (STATIC_KEYS.indexOf(key) >= 0) return true;
    if (/^cquiz\.code\.\S[\s\S]*$/.test(key)) return true;
    if (/^contest\.code\.(?:cpp|java|python)\.\S[\s\S]*$/.test(key)) return true;
    if (key.indexOf('lq.code.') !== 0) return false;
    body = key.slice('lq.code.'.length);
    lastDot = body.lastIndexOf('.');
    return lastDot > 0 && lastDot < body.length - 1;
  }

  function keyKind(key) {
    if (!isAllowedKey(key)) return '';
    if (key === 'cquiz.ans.v1' || /^contest\.ans\.(?:cpp|java|python)\.v1$/.test(key)) {
      return 'answers';
    }
    if (key === 'mistakes.review.v1') return 'review';
    if (key === 'mistakes.preferences.v1') return 'preferences';
    if (key === 'arena.v1') return 'arena';
    if (key === 'lq.seen') return 'lq-seen';
    if (key === 'lq.wrong') return 'lq-wrong';
    if (key === 'hint.ladder.v1') return 'hints-v1';
    if (key === 'hint.ladder.v2') return 'hints-v2';
    if (key === 'zyyc.profile.v1') return 'profile';
    return 'raw';
  }

  function payloadError(message) {
    return { ok: false, error: message };
  }

  function parseJsonPayload(raw) {
    try {
      return { ok: true, value: JSON.parse(raw) };
    } catch (error) {
      return payloadError('不是有效的 JSON');
    }
  }

  function validateRecordObject(record, strictTimestamp) {
    if (!isPlainObject(record)) return false;
    if (typeof record.k !== 'string' || typeof record.ok !== 'boolean') return false;
    if (strictTimestamp && hasOwn(record, 'at') && !isTimestamp(record.at)) return false;
    return true;
  }

  function validateAnswers(value, strictTimestamp) {
    var keys = ownKeys(value);
    var i;
    if (!isPlainObject(value)) return false;
    for (i = 0; i < keys.length; i++) {
      if (!validateRecordObject(value[keys[i]], strictTimestamp)) return false;
    }
    return true;
  }

  function isNonNegativeNumber(value) {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0;
  }

  function validateReview(value, strictTimestamp) {
    var keys = ownKeys(value);
    var i;
    var record;
    if (!isPlainObject(value)) return false;
    for (i = 0; i < keys.length; i++) {
      record = value[keys[i]];
      if (!isPlainObject(record)) return false;
      if (hasOwn(record, 'stage') && !isNonNegativeNumber(record.stage)) return false;
      if (hasOwn(record, 'due') && !isNonNegativeNumber(record.due)) return false;
      if (hasOwn(record, 'last') && !isNonNegativeNumber(record.last)) return false;
      if (hasOwn(record, 'mastered') && typeof record.mastered !== 'boolean') return false;
      if (hasOwn(record, 'updatedAt') && strictTimestamp && !isTimestamp(record.updatedAt)) {
        return false;
      }
    }
    return true;
  }

  function validatePreferences(value) {
    return isPlainObject(value) &&
      (!hasOwn(value, 'hideAnswers') || typeof value.hideAnswers === 'boolean');
  }

  function validateProfile(value) {
    return isPlainObject(value) && (!hasOwn(value, 'major') || typeof value.major === 'string');
  }

  function validateSimpleMap(value, valueCheck) {
    var keys;
    var i;
    if (!isPlainObject(value)) return false;
    keys = ownKeys(value);
    for (i = 0; i < keys.length; i++) {
      if (!valueCheck(value[keys[i]])) return false;
    }
    return true;
  }

  function validateNestedMap(value, leafCheck) {
    var keys;
    var i;
    var innerKeys;
    var n;
    if (!isPlainObject(value)) return false;
    keys = ownKeys(value);
    for (i = 0; i < keys.length; i++) {
      if (!isPlainObject(value[keys[i]])) return false;
      innerKeys = ownKeys(value[keys[i]]);
      for (n = 0; n < innerKeys.length; n++) {
        if (!leafCheck(value[keys[i]][innerKeys[n]])) return false;
      }
    }
    return true;
  }

  function isQuizLeaf(value) {
    return typeof value === 'number' || typeof value === 'string' ||
      typeof value === 'boolean' || value === null;
  }

  function validateArenaWrongValue(value, strictTimestamp) {
    var i;
    var field;
    if (value === true) return true;
    if (isTimestamp(value)) return true;
    if (!isPlainObject(value)) return false;
    if (!strictTimestamp) return true;
    for (i = 0; i < WRONG_TIMESTAMP_FIELDS.length; i++) {
      field = WRONG_TIMESTAMP_FIELDS[i];
      if (hasOwn(value, field) && !isTimestamp(value[field])) return false;
    }
    return true;
  }

  function validateArena(value, strictTimestamp) {
    var map;
    if (!isPlainObject(value)) return false;
    if (hasOwn(value, 'status') &&
      !validateSimpleMap(value.status, function (item) { return typeof item === 'string'; })) {
      return false;
    }
    if (hasOwn(value, 'book')) {
      map = value.book;
      if (!isPlainObject(map)) return false;
      if (strictTimestamp && !validateSimpleMap(map, isTimestamp)) return false;
    }
    if (hasOwn(value, 'lessons')) {
      map = value.lessons;
      if (!isPlainObject(map)) return false;
      if (strictTimestamp && !validateSimpleMap(map, isTimestamp)) return false;
    }
    if (hasOwn(value, 'quiz') && !validateNestedMap(value.quiz, isQuizLeaf)) return false;
    if (hasOwn(value, 'code') &&
      !validateNestedMap(value.code, function (item) { return typeof item === 'string'; })) {
      return false;
    }
    if (hasOwn(value, 'wrong')) {
      map = value.wrong;
      if (!isPlainObject(map)) return false;
      if (!validateSimpleMap(map, function (item) {
        return validateArenaWrongValue(item, strictTimestamp);
      })) return false;
    }
    return true;
  }

  function validateLqSeen(value) {
    return validateSimpleMap(value, function (item) { return item === 1; });
  }

  function validateLqWrong(value, strictTimestamp) {
    return validateSimpleMap(value, function (item) {
      return isPlainObject(item) &&
        (!strictTimestamp || !hasOwn(item, 'at') || isTimestamp(item.at));
    });
  }

  function validateHintsV1(value) {
    return validateSimpleMap(value, function (item) {
      return typeof item === 'number' && Number.isFinite(item);
    });
  }

  function validateHintsV2(value) {
    return validateSimpleMap(value, isPlainObject);
  }

  function parsePayload(key, raw, strictTimestamp) {
    var kind = keyKind(key);
    var parsed;
    var valid = false;
    if (!kind) return payloadError('不支持本地记录类型');
    if (raw === undefined) return payloadError('记录值缺失');
    if (typeof raw !== 'string') return payloadError('记录值不是字符串');
    if (kind === 'raw') {
      return { ok: true, kind: kind, value: raw };
    }
    parsed = parseJsonPayload(raw);
    if (!parsed.ok) return parsed;
    if (containsUnsafeKey(parsed.value)) {
      return payloadError('记录包含保留的原型键');
    }
    if (kind === 'answers') valid = validateAnswers(parsed.value, strictTimestamp);
    else if (kind === 'review') valid = validateReview(parsed.value, strictTimestamp);
    else if (kind === 'preferences') valid = validatePreferences(parsed.value);
    else if (kind === 'arena') valid = validateArena(parsed.value, strictTimestamp);
    else if (kind === 'lq-seen') valid = validateLqSeen(parsed.value);
    else if (kind === 'lq-wrong') valid = validateLqWrong(parsed.value, strictTimestamp);
    else if (kind === 'hints-v1') valid = validateHintsV1(parsed.value);
    else if (kind === 'hints-v2') valid = validateHintsV2(parsed.value);
    else if (kind === 'profile') valid = validateProfile(parsed.value);
    if (!valid) return payloadError('记录结构不受支持');
    return { ok: true, kind: kind, value: parsed.value };
  }

  function countArenaRecords(value) {
    var count = 0;
    var keys;
    var i;
    var problemKeys;
    var n;
    if (!isPlainObject(value)) return 0;
    ['status', 'book', 'lessons', 'wrong'].forEach(function (field) {
      if (isPlainObject(value[field])) count += ownKeys(value[field]).length;
    });
    ['quiz', 'code'].forEach(function (field) {
      if (!isPlainObject(value[field])) return;
      problemKeys = ownKeys(value[field]);
      for (i = 0; i < problemKeys.length; i++) {
        if (isPlainObject(value[field][problemKeys[i]])) {
          count += ownKeys(value[field][problemKeys[i]]).length;
        }
      }
    });
    keys = ownKeys(value);
    for (i = 0; i < keys.length; i++) {
      if (KNOWN_ARENA_FIELDS[keys[i]]) continue;
      if (isPlainObject(value[keys[i]])) count += ownKeys(value[keys[i]]).length;
      else count += 1;
    }
    return count;
  }

  function countPayload(kind, value) {
    if (kind === 'raw') return 1;
    if (kind === 'arena') return countArenaRecords(value);
    return ownKeys(value).length;
  }

  function validateEntriesObject(entries) {
    var keys;
    var i;
    if (!isPlainObject(entries)) return 'entries 必须是普通对象';
    keys = ownKeys(entries);
    for (i = 0; i < keys.length; i++) {
      if (typeof entries[keys[i]] !== 'string') return 'entries 中每个值都必须是字符串';
    }
    return '';
  }

  function parseBackupObject(envelope) {
    var entries = createMap();
    var payloads = createMap();
    var keys;
    var unknownKeys = [];
    var excludedKeys = [];
    var i;
    var key;
    var kind;
    var parsed;
    if (!isPlainObject(envelope)) return { ok: false, error: '备份顶层不是普通对象' };
    if (envelope.format !== FORMAT) return { ok: false, error: '备份格式不受支持' };
    if (envelope.version !== VERSION) return { ok: false, error: '备份版本不受支持' };
    if (!isIsoExportTimestamp(envelope.exportedAt)) {
      return { ok: false, error: '备份导出时间不是有效的 ISO 时间' };
    }
    if (validateEntriesObject(envelope.entries)) {
      return { ok: false, error: validateEntriesObject(envelope.entries) };
    }
    keys = ownKeys(envelope.entries);
    for (i = 0; i < keys.length; i++) {
      key = keys[i];
      put(entries, key, envelope.entries[key]);
      if (key === CONFIG_KEY) {
        excludedKeys.push(key);
        continue;
      }
      kind = keyKind(key);
      if (!kind) {
        unknownKeys.push(key);
        continue;
      }
      parsed = parsePayload(key, envelope.entries[key], true);
      if (!parsed.ok) {
        return {
          ok: false,
          error: '备份中的 ' + key + ' 记录结构不受支持',
          key: key
        };
      }
      put(payloads, key, parsed);
    }
    return {
      ok: true,
      backup: {
        format: envelope.format,
        version: envelope.version,
        exportedAt: envelope.exportedAt,
        entries: entries
      },
      payloads: payloads,
      unknownKeys: unknownKeys,
      excludedKeys: excludedKeys
    };
  }

  function parseBackup(text) {
    var parsed;
    if (typeof text !== 'string') return { ok: false, error: '备份内容必须是文本' };
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      return { ok: false, error: '备份不是有效的 JSON' };
    }
    return parseBackupObject(parsed);
  }

  function createBackup(entries, exportedAt) {
    var output = createMap();
    var keys;
    var i;
    var key;
    if (validateEntriesObject(entries)) throw new TypeError(validateEntriesObject(entries));
    keys = ownKeys(entries).sort();
    for (i = 0; i < keys.length; i++) {
      key = keys[i];
      if (!isAllowedKey(key)) continue;
      put(output, key, entries[key]);
    }
    return {
      format: FORMAT,
      version: VERSION,
      exportedAt: normalizeExportedAt(exportedAt),
      entries: output
    };
  }

  function storageKeys(storage, explicitKeys) {
    var keys = [];
    var length;
    var i;
    var key;
    if (explicitKeys) return explicitKeys.slice();
    if (storage && typeof storage.key === 'function' && typeof storage.length === 'number') {
      length = storage.length;
      for (i = 0; i < length; i++) {
        key = storage.key(i);
        if (typeof key === 'string') keys.push(key);
      }
      return keys;
    }
    return [];
  }

  function resolveClock(options) {
    var clock = options && (options.clock || options.now);
    if (typeof clock === 'function') return clock();
    if (clock !== undefined) return clock;
    return Date.now();
  }

  function readExportEntries(storage, options) {
    var keys;
    var entries = createMap();
    var skippedKeys = [];
    var recordCount = 0;
    var i;
    var key;
    var raw;
    var parsed;
    if (!storage || typeof storage.getItem !== 'function') {
      return { ok: false, error: '无法访问当前浏览器的 localStorage' };
    }
    keys = storageKeys(storage, options && options.keys);
    for (i = 0; i < keys.length; i++) {
      key = keys[i];
      if (!isAllowedKey(key)) continue;
      try {
        raw = storage.getItem(key);
      } catch (error) {
        return { ok: false, error: '读取本地记录失败' };
      }
      if (raw === null) continue;
      parsed = parsePayload(key, raw, true);
      if (!parsed.ok) {
        skippedKeys.push({ key: key, reason: '本机记录结构不受支持，未导出' });
        continue;
      }
      put(entries, key, raw);
      recordCount += countPayload(parsed.kind, parsed.value);
    }
    return {
      ok: true,
      entries: entries,
      skippedKeys: skippedKeys,
      recordCount: recordCount
    };
  }

  function exportRecords(storage, options) {
    var read = readExportEntries(storage, options || {});
    var backup;
    var text;
    if (!read.ok) return read;
    try {
      backup = createBackup(read.entries, resolveClock(options || {}));
      text = JSON.stringify(backup);
    } catch (error) {
      return { ok: false, error: '生成备份失败' };
    }
    return {
      ok: true,
      backup: backup,
      text: text,
      keyCount: ownKeys(read.entries).length,
      recordCount: read.recordCount,
      skippedKeys: read.skippedKeys
    };
  }

  function summarizeRecords(storage, options) {
    var read = readExportEntries(storage, options || {});
    if (!read.ok) return read;
    return {
      ok: true,
      keyCount: ownKeys(read.entries).length,
      recordCount: read.recordCount,
      skippedKeys: read.skippedKeys
    };
  }

  function reportSkipped(result, key, reason) {
    result.skippedKeys.push({ key: key, reason: reason });
  }

  function reportUnsafe(result, key) {
    result.stats.skipped += 1;
    reportSkipped(result, key, '原型链保留键已跳过');
  }

  function mergeTimestampMaps(current, imported, getTime, result) {
    var output = cloneSafe(current, false);
    var keys = ownKeys(imported);
    var i;
    var key;
    var currentTime;
    var importedTime;
    for (i = 0; i < keys.length; i++) {
      key = keys[i];
      if (isUnsafeKey(key)) {
        reportUnsafe(result, key);
        continue;
      }
      if (!hasOwn(current, key)) {
        put(output, key, cloneSafe(imported[key], true));
        result.stats.added += 1;
        continue;
      }
      currentTime = getTime(current[key]);
      importedTime = getTime(imported[key]);
      if (currentTime && importedTime && importedTime > currentTime) {
        put(output, key, cloneSafe(imported[key], true));
        result.stats.updated += 1;
      } else {
        result.stats.retained += 1;
      }
    }
    return output;
  }

  function mergeValueMaps(current, imported, result) {
    var output = cloneSafe(current, false);
    var keys = ownKeys(imported);
    var i;
    var key;
    for (i = 0; i < keys.length; i++) {
      key = keys[i];
      if (isUnsafeKey(key)) {
        reportUnsafe(result, key);
        continue;
      }
      if (!hasOwn(current, key)) {
        put(output, key, cloneSafe(imported[key], true));
        result.stats.added += 1;
      } else {
        result.stats.retained += 1;
      }
    }
    return output;
  }

  function mergeNestedValueMaps(current, imported, result) {
    var output = cloneSafe(current, false);
    var problemKeys = ownKeys(imported);
    var i;
    var n;
    var problem;
    var innerKeys;
    var currentProblem;
    for (i = 0; i < problemKeys.length; i++) {
      problem = problemKeys[i];
      if (isUnsafeKey(problem)) {
        innerKeys = ownKeys(imported[problem]);
        for (n = 0; n < innerKeys.length; n++) reportUnsafe(result, problem);
        if (!innerKeys.length) reportUnsafe(result, problem);
        continue;
      }
      currentProblem = hasOwn(current, problem) && isPlainObject(current[problem])
        ? current[problem]
        : createMap();
      put(output, problem, mergeValueMaps(currentProblem, imported[problem], result));
    }
    return output;
  }

  function mergeNoTimeDeep(current, imported, result, keyName) {
    var output = cloneSafe(current, false);
    var keys = ownKeys(imported);
    var i;
    var key;
    for (i = 0; i < keys.length; i++) {
      key = keys[i];
      if (isUnsafeKey(key)) {
        reportUnsafe(result, key);
        continue;
      }
      if (!hasOwn(current, key)) {
        put(output, key, cloneSafe(imported[key], true));
        result.stats.added += 1;
      } else if (isPlainObject(current[key]) && isPlainObject(imported[key])) {
        put(output, key, mergeNoTimeDeep(current[key], imported[key], result, keyName));
      } else {
        result.stats.retained += 1;
      }
    }
    return output;
  }

  function mergeArena(current, imported, result) {
    var output = cloneSafe(current, false);
    var importedKeys = ownKeys(imported);
    var i;
    var field;
    var empty = createMap();
    for (i = 0; i < importedKeys.length; i++) {
      field = importedKeys[i];
      if (isUnsafeKey(field)) {
        reportUnsafe(result, field);
        continue;
      }
      if (!KNOWN_ARENA_FIELDS[field]) {
        if (!hasOwn(current, field)) {
          if (isPlainObject(imported[field])) {
            put(output, field, mergeNoTimeDeep(empty, imported[field], result, field));
          } else {
            put(output, field, cloneSafe(imported[field], true));
            result.stats.added += 1;
          }
        } else if (isPlainObject(current[field]) && isPlainObject(imported[field])) {
          put(output, field, mergeNoTimeDeep(current[field], imported[field], result, field));
        } else {
          result.stats.retained += 1;
        }
        continue;
      }
      if (field === 'status') {
        put(output, field, mergeValueMaps(
          isPlainObject(current.status) ? current.status : empty,
          imported.status,
          result
        ));
      } else if (field === 'book' || field === 'lessons') {
        put(output, field, mergeTimestampMaps(
          isPlainObject(current[field]) ? current[field] : empty,
          imported[field],
          valueTimestamp,
          result
        ));
      } else if (field === 'wrong') {
        put(output, field, mergeTimestampMaps(
          isPlainObject(current.wrong) ? current.wrong : empty,
          imported.wrong,
          valueTimestamp,
          result
        ));
      } else if (field === 'quiz' || field === 'code') {
        put(output, field, mergeNestedValueMaps(
          isPlainObject(current[field]) ? current[field] : empty,
          imported[field],
          result
        ));
      }
    }
    return output;
  }

  function mergePayload(kind, current, imported, result, key) {
    if (kind === 'raw') {
      result.stats.retained += 1;
      return current;
    }
    if (kind === 'answers') {
      return mergeTimestampMaps(current, imported, function (record) {
        return isPlainObject(record) ? timestampValue(record.at) : 0;
      }, result);
    }
    if (kind === 'review') {
      return mergeTimestampMaps(current, imported, recordTimestamp, result);
    }
    if (kind === 'preferences' || kind === 'profile' || kind === 'hints-v2') {
      return mergeNoTimeDeep(current, imported, result, key);
    }
    if (kind === 'arena') return mergeArena(current, imported, result);
    if (kind === 'lq-seen' || kind === 'hints-v1') {
      return mergeValueMaps(current, imported, result);
    }
    if (kind === 'lq-wrong') {
      return mergeTimestampMaps(current, imported, valueTimestamp, result);
    }
    return current;
  }

  function mergeRecords(currentEntries, importedEntries) {
    var result = {
      ok: true,
      stats: { added: 0, updated: 0, retained: 0, skipped: 0 },
      writes: [],
      skippedKeys: [],
      ignoredKeys: [],
      excludedKeys: []
    };
    var validation = validateEntriesObject(importedEntries);
    var keys;
    var i;
    var key;
    var importedParsed;
    var currentParsed;
    var currentRaw;
    var merged;
    var serialized;
    var addedBefore;
    var updatedBefore;
    if (validation) return { ok: false, error: validation };
    validation = validateEntriesObject(currentEntries);
    if (validation) return { ok: false, error: '当前记录读取结果无效' };
    keys = ownKeys(importedEntries).sort();
    for (i = 0; i < keys.length; i++) {
      key = keys[i];
      if (key === CONFIG_KEY) {
        result.excludedKeys.push(key);
        result.ignoredKeys.push({ key: key, reason: 'AI 配置与 API Key 不参与备份' });
        continue;
      }
      if (!keyKind(key)) {
        result.ignoredKeys.push({ key: key, reason: '不支持本地记录类型，已忽略' });
        continue;
      }
      importedParsed = parsePayload(key, importedEntries[key], true);
      if (!importedParsed.ok) {
        return {
          ok: false,
          error: '备份中的 ' + key + ' 记录结构不受支持',
          key: key
        };
      }
      currentRaw = hasOwn(currentEntries, key) ? currentEntries[key] : null;
      if (currentRaw === null) {
        result.writes.push({
          key: key,
          value: importedEntries[key],
          original: null
        });
        result.stats.added += countPayload(importedParsed.kind, importedParsed.value);
        continue;
      }
      currentParsed = parsePayload(key, currentRaw, false);
      if (!currentParsed.ok) {
        result.stats.skipped += countPayload(importedParsed.kind, importedParsed.value);
        reportSkipped(result, key, '本机记录结构不受支持，已保留原值');
        continue;
      }
      addedBefore = result.stats.added;
      updatedBefore = result.stats.updated;
      merged = mergePayload(
        importedParsed.kind,
        currentParsed.value,
        importedParsed.value,
        result,
        key
      );
      if (result.stats.added === addedBefore && result.stats.updated === updatedBefore) continue;
      try {
        serialized = JSON.stringify(merged);
      } catch (error) {
        return {
          ok: false,
          error: '无法生成 ' + key + ' 的合并结果',
          key: key
        };
      }
      result.writes.push({
        key: key,
        value: serialized,
        original: currentRaw
      });
    }
    return result;
  }

  function readCurrentEntries(storage, importedEntries) {
    var current = createMap();
    var keys = ownKeys(importedEntries);
    var i;
    var key;
    var raw;
    for (i = 0; i < keys.length; i++) {
      key = keys[i];
      if (!isAllowedKey(key)) continue;
      try {
        raw = storage.getItem(key);
      } catch (error) {
        return { ok: false, error: '读取当前浏览器记录失败' };
      }
      if (raw !== null) put(current, key, raw);
    }
    return { ok: true, entries: current };
  }

  function applyWrites(storage, writes) {
    var attempted = [];
    var i;
    var write;
    var failure = null;
    var failedKey = '';
    var rollbackFailures = [];
    for (i = 0; i < writes.length; i++) {
      write = writes[i];
      try {
        storage.setItem(write.key, write.value);
        attempted.push(write);
      } catch (error) {
        failure = error;
        failedKey = write.key;
        break;
      }
    }
    if (!failure) {
      return {
        ok: true,
        touchedKeys: attempted.map(function (item) { return item.key; }),
        rollback: { attempted: false, ok: true, failedKeys: [] }
      };
    }
    if (!attempted.length) {
      return {
        ok: false,
        writeFailure: {
          key: failedKey,
          message: failure && failure.message ? failure.message : '写入失败'
        },
        touchedKeys: [],
        rollback: { attempted: false, ok: true, failedKeys: [] }
      };
    }
    for (i = attempted.length - 1; i >= 0; i--) {
      write = attempted[i];
      try {
        if (write.original === null) {
          if (typeof storage.removeItem !== 'function') throw new Error('removeItem unavailable');
          storage.removeItem(write.key);
        } else {
          storage.setItem(write.key, write.original);
        }
      } catch (rollbackError) {
        rollbackFailures.push(write.key);
      }
    }
    return {
      ok: false,
      writeFailure: {
        key: failedKey,
        message: failure && failure.message ? failure.message : '写入失败'
      },
      touchedKeys: attempted.map(function (item) { return item.key; }),
      rollback: {
        attempted: true,
        ok: rollbackFailures.length === 0,
        failedKeys: rollbackFailures
      }
    };
  }

  function importRecords(storage, backupInput) {
    var parsed = typeof backupInput === 'string'
      ? parseBackup(backupInput)
      : parseBackupObject(backupInput);
    var current;
    var merge;
    var transaction;
    if (!parsed.ok) return {
      ok: false,
      stage: 'parse',
      error: parsed.error,
      key: parsed.key || ''
    };
    if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
      return { ok: false, stage: 'storage', error: '无法访问当前浏览器的 localStorage' };
    }
    current = readCurrentEntries(storage, parsed.backup.entries);
    if (!current.ok) return { ok: false, stage: 'read', error: current.error };
    merge = mergeRecords(current.entries, parsed.backup.entries);
    if (!merge.ok) return merge;
    transaction = applyWrites(storage, merge.writes);
    if (!transaction.ok) {
      return {
        ok: false,
        stage: 'write',
        error: '写入本地记录失败，已尝试回滚',
        stats: merge.stats,
        skippedKeys: merge.skippedKeys,
        ignoredKeys: merge.ignoredKeys,
        excludedKeys: merge.excludedKeys,
        writeFailure: transaction.writeFailure,
        rollback: transaction.rollback,
        touchedKeys: transaction.touchedKeys,
        writtenKeys: transaction.rollback.ok ? [] : transaction.rollback.failedKeys
      };
    }
    return {
      ok: true,
      stats: merge.stats,
      skippedKeys: merge.skippedKeys,
      ignoredKeys: merge.ignoredKeys,
      excludedKeys: merge.excludedKeys,
      writtenKeys: merge.writes.map(function (write) { return write.key; }),
      rollback: transaction.rollback
    };
  }

  function formatCounts(result) {
    return '新增 ' + result.stats.added + ' 条，更新 ' + result.stats.updated +
      ' 条，保留 ' + result.stats.retained + ' 条，跳过 ' + result.stats.skipped + ' 条。';
  }

  function setupSettings() {
    var doc = typeof document !== 'undefined' ? document : null;
    var exportButton;
    var importButton;
    var fileInput;
    var statusElement;
    var detailsElement;
    var stateElement;
    var storage;

    if (!doc) return false;
    exportButton = doc.getElementById('recordsExport');
    importButton = doc.getElementById('recordsImport');
    fileInput = doc.getElementById('recordsFile');
    statusElement = doc.getElementById('recordsStatus');
    detailsElement = doc.getElementById('recordsDetails');
    stateElement = doc.getElementById('recordsState');
    if (!exportButton || !importButton || !fileInput || !statusElement ||
      !detailsElement || !stateElement) {
      return false;
    }

    try {
      storage = window.localStorage;
      storage.length;
    } catch (error) {
      storage = null;
    }

    function setStatus(message, kind) {
      statusElement.textContent = message || '';
      statusElement.className = 'set-test-status ' + (kind || '');
    }

    function clearDetails() {
      while (detailsElement.firstChild) detailsElement.removeChild(detailsElement.firstChild);
    }

    function addDetail(message) {
      var line = doc.createElement('div');
      line.textContent = message;
      detailsElement.appendChild(line);
    }

    function refreshSummary() {
      var summary;
      if (!storage) {
        stateElement.textContent = '本机存储不可用';
        return;
      }
      summary = summarizeRecords(storage);
      if (!summary.ok) {
        stateElement.textContent = '读取失败';
        return;
      }
      stateElement.textContent = '可导出 ' + summary.recordCount + ' 条 · ' + summary.keyCount + ' 组';
    }

    function fileStamp(iso) {
      return iso.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    }

    function downloadText(text, filename) {
      var blob = new Blob([text], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var link = doc.createElement('a');
      link.href = url;
      link.download = filename;
      doc.body.appendChild(link);
      link.click();
      doc.body.removeChild(link);
      setTimeout(function () { URL.revokeObjectURL(url); }, 0);
    }

    function readFileText(file) {
      if (file && typeof file.text === 'function') return file.text();
      return new Promise(function (resolve, reject) {
        var reader = new FileReader();
        reader.onload = function () { resolve(String(reader.result || '')); };
        reader.onerror = function () { reject(new Error('文件读取失败')); };
        reader.readAsText(file);
      });
    }

    exportButton.addEventListener('click', function () {
      var exported;
      if (!storage) {
        setStatus('当前浏览器不允许访问 localStorage，无法导出。', 'bad');
        return;
      }
      exported = exportRecords(storage, { clock: function () { return Date.now(); } });
      if (!exported.ok) {
        setStatus(exported.error || '导出失败。', 'bad');
        return;
      }
      try {
        downloadText(
          exported.text,
          'zyyc-local-records-' + fileStamp(exported.backup.exportedAt) + '.json'
        );
      } catch (error) {
        setStatus('浏览器无法创建下载文件。', 'bad');
        return;
      }
      clearDetails();
      setStatus(
        '已导出 ' + exported.keyCount + ' 组、' + exported.recordCount +
        ' 条记录；AI 配置和 API Key 未包含。',
        'ok'
      );
      exported.skippedKeys.forEach(function (item) {
        addDetail(item.key + '：' + item.reason);
      });
      refreshSummary();
    });

    importButton.addEventListener('click', function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) {
        setStatus('请先选择一个 JSON 备份文件。', 'bad');
        return;
      }
      setStatus('正在校验并合并备份…', 'busy');
      clearDetails();
      readFileText(file).then(function (text) {
        var imported = importRecords(storage, text);
        fileInput.value = '';
        if (!imported.ok) {
          if (imported.stage === 'write') {
            setStatus(
              '写入失败，' + (imported.rollback && imported.rollback.ok
                ? (imported.rollback.attempted
                  ? '已回滚到导入前的本机记录。'
                  : '没有记录被改动。')
                : '回滚未完全成功，请检查下方失败键。'),
              'bad'
            );
            addDetail('写入失败：' + imported.writeFailure.key);
            (imported.rollback && imported.rollback.failedKeys || []).forEach(function (key) {
              addDetail('回滚失败：' + key);
            });
          } else {
            setStatus(imported.error || '备份未通过校验，没有写入任何记录。', 'bad');
          }
          refreshSummary();
          return;
        }
        setStatus(formatCounts(imported), 'ok');
        addDetail('请刷新或重新打开已经打开的题目页，再查看合并后的记录。');
        addDetail('AI 配置和 API Key 未导出，也不会被导入。');
        imported.skippedKeys.forEach(function (item) {
          addDetail('跳过 ' + item.key + '：' + item.reason);
        });
        imported.ignoredKeys.forEach(function (item) {
          addDetail('忽略 ' + item.key + '：' + item.reason);
        });
        refreshSummary();
      }).catch(function () {
        fileInput.value = '';
        setStatus('无法读取所选文件。', 'bad');
      });
    });

    refreshSummary();
    return true;
  }

  var api = {
    FORMAT: FORMAT,
    VERSION: VERSION,
    CONFIG_KEY: CONFIG_KEY,
    STATIC_KEYS: STATIC_KEYS.slice(),
    isAllowedKey: isAllowedKey,
    isTimestamp: isTimestamp,
    parseBackup: parseBackup,
    createBackup: createBackup,
    exportRecords: exportRecords,
    summarizeRecords: summarizeRecords,
    mergeRecords: mergeRecords,
    importRecords: importRecords,
    setupSettings: setupSettings
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', setupSettings, { once: true });
    } else {
      setupSettings();
    }
  }

  return api;
});
