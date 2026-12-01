// Offline regression tests. No Firebase server or production database is contacted.
// node --experimental-vm-modules tests/feed-recovery.cjs
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const feedPath = process.env.FEED_QC_SOURCE || path.resolve(__dirname, '../cloud/feed.js');
const source = fs.readFileSync(feedPath, 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));
const unexpected = [];
process.on('unhandledRejection', error => unexpected.push(error));

async function harness(options = {}) {
  const timers = new Map();
  const intervals = new Map();
  const subscriptions = [];
  let timerId = 0;
  let attempts = 0;
  let moduleFailures = options.moduleFailures || 0;
  let failInitialization = !!options.offline;
  let releaseInitialization;
  let releaseCount;
  const initialization = options.holdInitialization
    ? new Promise(resolve => { releaseInitialization = resolve; }) : Promise.resolve();
  const count = options.holdCount
    ? new Promise(resolve => { releaseCount = resolve; }) : Promise.resolve();
  const window = {
    CloudConfig: { FEED_LIMIT: 150 },
    async _initFirebase() {
      attempts++;
      await initialization;
      if (failInitialization) throw new Error('offline initialization');
      return { db: {} };
    },
  };
  const context = vm.createContext({
    window,
    location: { search: options.mock ? '?mock=1' : '' },
    navigator: { onLine: true },
    localStorage: { getItem: () => null, setItem() {} },
    console: { log() {}, warn() {} },
    setTimeout(fn, ms) { timers.set(++timerId, { fn, ms }); return timerId; },
    clearTimeout(id) { timers.delete(id); },
    setInterval(fn, ms) { intervals.set(++timerId, { fn, ms }); return timerId; },
    clearInterval(id) { intervals.delete(id); },
  });
  const sdk = {
    collection() {}, query() {}, where() {}, orderBy() {}, limit() {},
    onSnapshot(query, metadata, next, error) {
      const subscription = { next, error, active: true };
      subscriptions.push(subscription);
      return () => { subscription.active = false; };
    },
    async getCountFromServer() { await count; return { data: () => ({ count: 24 }) }; },
  };
  const module = new vm.SyntheticModule(Object.keys(sdk), function() {
    for (const [key, value] of Object.entries(sdk)) this.setExport(key, value);
  }, { context });
  await module.link(() => {});
  await module.evaluate();
  new vm.Script(source, {
    filename: feedPath,
    importModuleDynamically: async () => {
      if (moduleFailures-- > 0) throw new Error('offline module');
      return module;
    },
  }).runInContext(context);
  return {
    api: window.svartFeed, timers, intervals, subscriptions,
    attempts: () => attempts,
    goOnline() { failInitialization = false; },
    releaseInitialization() { releaseInitialization?.(); },
    releaseCount() { releaseCount?.(); },
    async retry() {
      const entry = [...timers].find(([, timer]) => timer.ms === 5000);
      assert(entry, 'retry timer must exist');
      timers.delete(entry[0]);
      await entry[1].fn();
      await settle();
    },
  };
}
const snapshot = id => ({
  metadata: { fromCache: false },
  docs: [{ data: () => ({ earId: id, code: 'AEE-CRB(14.0k/6)', createdAt: { toMillis: () => 1 } }) }],
  docChanges: () => [],
});

(async () => {
  const offline = await harness({ offline: true });
  offline.api.startFeed({});
  await settle();
  assert.equal(offline.attempts(), 1);
  offline.goOnline();
  await offline.retry();
  assert.equal(offline.subscriptions.filter(value => value.active).length, 1);
  assert.equal(offline.intervals.size, 1);
  offline.subscriptions.at(-1).error(new Error('listener disconnected'));
  await offline.retry();
  assert.equal(offline.subscriptions.filter(value => value.active).length, 1);
  assert.equal(offline.intervals.size, 1, 'retry must not accumulate count pollers');
  offline.api.stopFeed();
  assert.equal(offline.timers.size, 0);
  assert.equal(offline.intervals.size, 0);

  const imported = await harness({ moduleFailures: 1 });
  imported.api.startFeed({});
  await settle();
  await imported.retry();
  assert.equal(imported.subscriptions.filter(value => value.active).length, 1);
  imported.api.stopFeed();

  const stopped = await harness({ holdInitialization: true });
  stopped.api.startFeed({});
  stopped.api.stopFeed();
  stopped.releaseInitialization();
  await settle();
  assert.equal(stopped.subscriptions.length, 0);
  assert.equal(stopped.timers.size, 0);
  assert.equal(stopped.intervals.size, 0);

  const counting = await harness({ holdCount: true });
  let countCalls = 0;
  counting.api.startFeed({ onCount() { countCalls++; } });
  await settle();
  counting.api.stopFeed();
  counting.releaseCount();
  await settle();
  assert.equal(countCalls, 0, 'late count must not call a stopped feed');
  assert.equal(counting.intervals.size, 0);

  const restarted = await harness();
  let oldInitial = 0, newInitial = 0;
  restarted.api.startFeed({ onInitial() { oldInitial++; } });
  await settle();
  const first = restarted.subscriptions.at(-1);
  first.next(snapshot('old'));
  assert.equal(oldInitial, 1);
  restarted.api.startFeed({ onInitial() { newInitial++; } });
  await settle();
  first.next(snapshot('late-old'));
  assert.equal(newInitial, 0, 'old subscription cannot reach new callbacks');
  restarted.subscriptions.at(-1).next(snapshot('new'));
  assert.equal(newInitial, 1, 'restart must produce a new initial snapshot');
  assert.equal(restarted.subscriptions.filter(value => value.active).length, 1);
  restarted.api.stopFeed();

  const superseded = await harness({ holdInitialization: true });
  superseded.api.startFeed({});
  superseded.api.startFeed({});
  superseded.releaseInitialization();
  await settle();
  assert.equal(superseded.subscriptions.length, 1, 'only the latest start may subscribe');
  superseded.api.stopFeed();

  const mock = await harness({ mock: true });
  let arrives = 0, total = 0;
  mock.api.startFeed({ onArrive() { arrives++; }, onCount(value) { total = value; } });
  const initialTotal = total;
  const tick = [...mock.intervals.values()][0].fn;
  tick();
  assert.equal(total, initialTotal + 1);
  mock.api.stopFeed();
  tick();
  assert.equal(arrives, 1, 'stopped mock timer cannot emit');
  assert.equal(mock.intervals.size, 0);
  assert.equal(unexpected.length, 0);
  console.log('PASS feed offline/module/listener recovery, stop/start races, late callbacks, timer cleanup and mock lifecycle');
})().catch(error => { console.error(error); process.exitCode = 1; });
