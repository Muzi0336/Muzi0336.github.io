type StudyEntries = Record<string, string>;
type StudyConflict = { id: string; key: string; value: string; at: number };
type StudyChange = { key: string; before: string | null; after: string | null };
type StudyOperation = { id: string; changes: StudyChange[] };
type StudyRow = { key: string; value: string | null };
interface StudyRepository {
  ready: Promise<void>;
  status: string;
  allowed(key: string): boolean;
  flush(): Promise<void>;
  snapshot(): Promise<StudyEntries>;
  conflicts(): Promise<StudyConflict[]>;
  merge<T>(fn: (entries: StudyEntries) => { entries: StudyEntries; result: T; alternatives?: StudyEntries }, conflicts?: StudyConflict[], checkpoint?: boolean): Promise<T>;
}
interface Window { StudyRecords: StudyRepository }

// Loaded before both generated pages and copied legacy scripts. The durable outbox
// keeps synchronous legacy writes recoverable until their IndexedDB commit succeeds.
(() => {
  if (window.StudyRecords) return;
  const prefix = 'zyyc.study.pending.';
  const mirrorPrefix = 'zyyc.study.mirror.';
  const keys = new Set([
    'cquiz.ans.v1', 'contest.ans.cpp.v1', 'contest.ans.java.v1', 'contest.ans.python.v1',
    'mistakes.review.v1', 'mistakes.preferences.v1', 'arena.v1', 'lq.seen', 'lq.wrong',
    'hint.ladder.v1', 'hint.ladder.v2', 'zyyc.profile.v1',
    'zyyc.rotate.events', 'zyyc.rotate.courses', 'zyyc.rotate.practice',
  ]);
  const historyKey = (key: string) => /^practice\.attempt\.[a-f0-9-]{36}$/.test(key);
  const allowed = (key: string) => historyKey(key) || /^practice\.(?:code|draft)\.[\w:.-]+$/.test(key) || keys.has(key) || /^(?:cquiz\.code\.|contest\.code\.(?:cpp|java|python)\.)\S[\s\S]*$/.test(key) || /^lq\.code\..+\.[^.]+$/.test(key);
  const original = {
    get: Storage.prototype.getItem,
    set: Storage.prototype.setItem,
    remove: Storage.prototype.removeItem,
    key: Storage.prototype.key,
    clear: Storage.prototype.clear,
  };
  let storage: Storage;
  let db: IDBDatabase;
  let active: Promise<void> | undefined;
  const observed = new Map<string, string | null>();
  const emit = () => window.dispatchEvent(new Event('study-records-change'));
  const repository: StudyRepository = {
    ready: Promise.resolve(), status: 'loading', allowed,
    flush, snapshot: async () => { await flush(); return readEntries(); },
    conflicts: async () => { await flush(); return readConflicts(); },
    merge,
  };
  window.StudyRecords = repository;
  const get = (key: string) => original.get.call(storage, key);
  const set = (key: string, value: string) => original.set.call(storage, key, value);
  const remove = (key: string) => original.remove.call(storage, key);
  function fingerprint(value: string | null) {
    if (value === null) return 'deleted';
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < value.length; i++) {
      a = Math.imul(a ^ value.charCodeAt(i), 2654435761);
      b = Math.imul(b ^ value.charCodeAt(i), 1597334677);
    }
    return `${value.length}:${a >>> 0}:${b >>> 0}`;
  }
  function mark(key: string, value: string | null) { set(mirrorPrefix + key, fingerprint(value)); }
  const list = () => Array.from({ length: storage.length }, (_, i) => original.key.call(storage, i)).filter((k): k is string => k !== null);
  const pending = () => list().filter((k) => k.startsWith(prefix)).sort();
  const request = <T>(r: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  const finished = (tx: IDBTransaction) => new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? Error('学习记录事务未完成'));
    tx.onerror = () => {};
  });
  const entriesFrom = (rows: StudyRow[]) => Object.fromEntries(rows.filter((r) => r.value !== null).map((r) => [r.key, r.value!])) as StudyEntries;
  function fail(error: unknown) {
    repository.status = `degraded: ${String(error)}`;
    emit();
  }
  function enqueue(changes: StudyChange[]) {
    const operation: StudyOperation = { id: `${Date.now().toString(36)}-${crypto.randomUUID()}`, changes };
    set(prefix + operation.id, JSON.stringify(operation));
    return operation.id;
  }
  function schedule() { void flush().catch(fail); }

  const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const missing = Symbol('missing');
  function patch(before: unknown, after: unknown, current: unknown): unknown {
    if (same(before, after)) return current;
    if (current === missing && before !== missing) return missing;
    if (object(before) && object(after) && object(current)) {
      const next = Object.assign(Object.create(null), current);
      for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
        if (['__proto__', 'constructor', 'prototype'].includes(k)) continue;
        if (same(before[k], after[k])) continue;
        if (!Object.hasOwn(after, k)) delete next[k];
        else {
          const value = patch(Object.hasOwn(before, k) ? before[k] : missing, after[k], Object.hasOwn(current, k) ? current[k] : missing);
          if (value !== missing) next[k] = value;
        }
      }
      return next;
    }
    return after;
  }
  function reconcile(change: StudyChange, current: string | null) {
    if (change.after === null) return null;
    if (change.before === null) {
      try {
        const after: unknown = JSON.parse(change.after);
        const now: unknown = JSON.parse(current ?? 'null');
        if (object(after) && object(now)) return JSON.stringify(patch({}, after, now));
      } catch {}
      return change.after;
    }
    if (current === null) return null;
    try { return JSON.stringify(patch(JSON.parse(change.before), JSON.parse(change.after), JSON.parse(current))); }
    catch { return change.after; }
  }
  function saveConflict(store: IDBObjectStore, key: string, value: string | null, id: string) {
    if (value !== null) store.put({ id, key, value, at: Date.now() } satisfies StudyConflict);
  }
  async function processOperation(name: string) {
    const raw = get(name);
    if (!raw) return;
    const op = JSON.parse(raw) as StudyOperation;
    if (!op.id || !Array.isArray(op.changes) || op.changes.some((c) => !allowed(c.key))) throw Error('待同步记录无效');
    const tx = db.transaction(['records', 'meta', 'conflicts'], 'readwrite');
    const done = finished(tx);
    const meta = tx.objectStore('meta');
    const records = tx.objectStore('records');
    const marker = 'applied:' + op.id;
    try {
    const seen = await request(meta.get(marker));
    if (!seen && get(name)) {
      for (const change of op.changes) {
        const row = await request(records.get(change.key)) as StudyRow | undefined;
        const current = row?.value ?? null;
        const value = reconcile(change, current);
        if (current !== change.before && current !== change.after && change.after !== null && (change.key.includes('.code.') || change.key === 'arena.v1'))
          saveConflict(tx.objectStore('conflicts'), change.key, current ?? change.after, op.id + ':' + change.key);
        records.put({ key: change.key, value } satisfies StudyRow);
      }
      meta.put(true, marker);
    }
    await done;
    } catch (error) {
      try { tx.abort(); } catch {}
      await done.catch(() => {});
      throw error;
    }
    remove(name);
    // Applied markers are retained until the outbox entry has disappeared, so
    // simultaneous tabs can safely replay the same operation after a crash.
    const cleanup = db.transaction('meta', 'readwrite');
    const cleaned = finished(cleanup);
    cleanup.objectStore('meta').delete(marker);
    await cleaned;
  }
  async function readEntries() {
    const tx = db.transaction('records');
    return entriesFrom(await request(tx.objectStore('records').getAll()) as StudyRow[]);
  }
  async function readConflicts() {
    return request(db.transaction('conflicts').objectStore('conflicts').getAll()) as Promise<StudyConflict[]>;
  }
  async function mirror() {
    const rows = await request(db.transaction('records').objectStore('records').getAll()) as StudyRow[];
    if (pending().length) return false;
    // Version snapshots live only in IndexedDB, not the limited synchronous mirror.
    const mirrored = rows.filter(row => !historyKey(row.key));
    const stored = new Map(mirrored.map((row) => [row.key, row.value]));
    for (const key of new Set([...stored.keys(), ...list().filter(key => allowed(key) && !historyKey(key))])) {
      const current = get(key);
      const stamp = get(mirrorPrefix + key);
      if (!(stamp === null && current === null) && stamp !== fingerprint(current) && current !== (stored.get(key) ?? null)) {
        enqueue([{ key, before: stored.get(key) ?? null, after: current }]);
        mark(key, current);
      }
    }
    if (pending().length) return true;
    let changed = false;
    for (const row of mirrored) {
      changed ||= get(row.key) !== row.value;
      mark(row.key, row.value);
      if (row.value === null) remove(row.key);
      else set(row.key, row.value);
    }
    return changed;
  }
  async function flush() {
    await repository.ready;
    if (active) return active;
    active = (async () => {
      let changed = pending().length > 0 || repository.status !== 'ready';
      do {
        for (let names = pending(); names.length; names = pending())
          for (const name of names) await processOperation(name);
        changed = (await mirror()) || changed;
      } while (pending().length);
      repository.status = 'ready';
      if (changed) emit();
    })();
    try { await active; }
    catch (error) { fail(error); throw error; }
    finally { active = undefined; }
  }
  async function merge<T>(fn: (entries: StudyEntries) => { entries: StudyEntries; result: T; alternatives?: StudyEntries }, conflicts: StudyConflict[] = [], checkpoint = false) {
    await flush();
    const tx = db.transaction(['records', 'snapshots', 'conflicts'], 'readwrite');
    const done = finished(tx);
    const records = tx.objectStore('records');
    try {
      const current = entriesFrom(await request(records.getAll()) as StudyRow[]);
      const next = fn(current);
      if (checkpoint) tx.objectStore('snapshots').put({ entries: current, at: Date.now() }, 'before-import');
      for (const [key, value] of Object.entries(next.entries)) {
        if (!allowed(key) || typeof value !== 'string') throw Error('不支持的学习记录');
        if (current[key] !== value) {
          if (key.includes('.code.') || key === 'arena.v1') saveConflict(tx.objectStore('conflicts'), key, current[key] ?? null, 'import:' + crypto.randomUUID());
          records.put({ key, value } satisfies StudyRow);
        }
      }
      for (const [key, value] of Object.entries(next.alternatives ?? {})) {
        if ((key.includes('.code.') || key === 'arena.v1') && value !== next.entries[key])
          saveConflict(tx.objectStore('conflicts'), key, value, 'import:' + crypto.randomUUID());
      }
      for (const conflict of conflicts) tx.objectStore('conflicts').put(conflict);
      await done;
      // The import is already durable. A full localStorage mirror failure must
      // not report a rolled back import; the pending mirror can be retried.
      try { await flush(); } catch { /* status exposes the compatibility failure */ }
      emit();
      return next.result;
    } catch (error) {
      try { tx.abort(); } catch {}
      await done.catch(() => {});
      throw error;
    }
  }
  async function initialize() {
    storage = window.localStorage;
    const initial = list().filter(allowed).map((key) => ({ key, value: get(key) }));
    Storage.prototype.getItem = function(key) {
      const value = original.get.call(this, key);
      if (this === storage && allowed(String(key))) observed.set(String(key), value);
      return value;
    };
    Storage.prototype.setItem = function(key, value) {
      key = String(key); value = String(value);
      if (this !== storage || !allowed(key)) return original.set.call(this, key, value);
      const before = observed.has(key) ? observed.get(key)! : get(key);
      const id = enqueue([{ key, before, after: value }]);
      const stamp = get(mirrorPrefix + key);
      try { mark(key, value); original.set.call(this, key, value); }
      catch (error) { remove(prefix + id); if (stamp === null) remove(mirrorPrefix + key); else set(mirrorPrefix + key, stamp); throw error; }
      observed.set(key, value);
      schedule();
    };
    Storage.prototype.removeItem = function(key) {
      key = String(key);
      if (this !== storage || !allowed(key)) return original.remove.call(this, key);
      const id = enqueue([{ key, before: get(key), after: null }]);
      try { mark(key, null); original.remove.call(this, key); }
      catch (error) { remove(prefix + id); throw error; }
      observed.set(key, null);
      schedule();
    };
    Storage.prototype.clear = function() {
      if (this !== storage) return original.clear.call(this);
      for (const key of list()) if (!key.startsWith('zyyc.study.')) this.removeItem(key);
    };
    const opening = indexedDB.open('zyyc-study', 1);
    opening.onupgradeneeded = () => {
      const db = opening.result;
      db.createObjectStore('records', { keyPath: 'key' });
      db.createObjectStore('conflicts', { keyPath: 'id' });
      db.createObjectStore('meta');
      db.createObjectStore('snapshots');
    };
    db = await new Promise<IDBDatabase>((resolve, reject) => {
      opening.onsuccess = () => resolve(opening.result);
      opening.onerror = () => reject(opening.error);
      opening.onblocked = () => reject(Error('请关闭其他旧版页面后重试'));
    });
    db.onversionchange = () => { db.close(); fail('记录库版本已变更，请刷新页面'); };
    const tx = db.transaction(['records', 'meta'], 'readwrite');
    const done = finished(tx);
    const meta = tx.objectStore('meta');
    if (!await request(meta.get('migrated-v1'))) {
      for (const row of initial) tx.objectStore('records').put(row);
      meta.put(true, 'migrated-v1');
    }
    await done;
    window.addEventListener('storage', (event) => {
      if (event.storageArea !== storage || !event.key) return;
      if (allowed(event.key)) {
        // Candidate writes already have an outbox operation. Re-enqueuing the
        // raw storage event would turn a stale whole-map save into deletions.
        if (get(event.key) !== event.newValue || get(mirrorPrefix + event.key) === fingerprint(event.newValue)) return;
        try { enqueue([{ key: event.key, before: event.oldValue, after: event.newValue }]); mark(event.key, event.newValue); }
        catch (error) { fail(error); return; }
      } else if (!event.key.startsWith(prefix)) return;
      schedule();
    });
    window.addEventListener('focus', schedule);
  }
  repository.ready = initialize();
  // Rejection stays observable to callers while legacy pages retain their data.
  void repository.ready.then(schedule, fail);
})();
