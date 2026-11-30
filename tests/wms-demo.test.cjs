const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
    filename,
  );
const {
  createState,
  createOrder,
  submitOrders,
  tick,
  confirmJob,
  cancelOrder,
  saveSku,
  startStocktake,
  checkStocktakeItem,
} = require('../src/features/wms-demo/operations.ts');

test('an unbound tray cannot gain inventory through stocktake', () => {
  const { bindTray } = require('../src/features/wms-demo/operations.ts');
  let state = createState();
  const tray = state.trays.find((t) => !t.qty && !t.offline && !t.fault);
  state = bindTray(state, tray.id);
  state = startStocktake(state, tray.column, 'manual', 100);
  assert.throws(() => checkStocktakeItem(state, tray.id, 1, false));
});

test('an unbound empty tray can move out and return without creating stock', () => {
  const { allocate, finishJob } = require('../src/pages/warehouse/demo-model.ts');
  const tray = { ...createState().trays[0], sku: '', qty: 0, offline: false };
  assert.deepEqual(allocate([tray], [], 'outbound', [{ sku: '', qty: 0 }], tray.id), [{ trayId: tray.id, qty: 0 }]);
  const offShelf = finishJob(tray, { kind: 'outbound', qty: 0, orderNo: 'EMPTY-1' });
  assert.equal(offShelf.offline, true);
  assert.deepEqual(allocate([offShelf], [], 'inbound', [{ sku: '', qty: 0 }], tray.id), [{ trayId: tray.id, qty: 0 }]);
  assert.throws(() => allocate([offShelf], [], 'inbound', [{ sku: '', qty: 1 }], tray.id));
});

test('new exceptions have unique ids even when the sequence equals a seeded tray id', () => {
  const { markFault } = require('../src/features/wms-demo/operations.ts');
  let state = createState();
  state = { ...state, sequence: 141 };
  const tray = state.trays.find((t) => !t.qty && !t.fault);
  state = markFault(state, tray.id);
  assert.equal(new Set(state.exceptions.map((e) => e.id)).size, state.exceptions.length);
});

test('order confirmation updates shared inventory once and creates an audit record', () => {
  let state = createState();
  const tray = state.trays.find((t) => t.qty > 3 && !t.offline && !t.fault);
  const before = tray.qty;
  state = createOrder(state, 'outbound', 'TEST-OUT', [{ sku: tray.sku, qty: 2 }]);
  state = submitOrders(state, ['TEST-OUT'], 100);
  const job = state.jobs.find((j) => j.orderNo === 'TEST-OUT');
  const allocatedBefore = state.trays.find((t) => t.id === job.trayId).qty;
  assert.equal(state.orders.find((o) => o.orderNo === 'TEST-OUT').status, '执行中');
  state = tick(state, 2000);
  state = confirmJob(state, job.id, false, 2000);
  state = tick(state, 4000);
  state = tick(state, 6000);
  assert.equal(state.trays.find((t) => t.id === job.trayId).qty, allocatedBefore - 2);
  assert.equal(state.orders.find((o) => o.orderNo === 'TEST-OUT').status, '已完成');
  assert.ok(state.logs.some((l) => l.content.includes('TEST-OUT') && l.module === 'OUT'));
  assert.deepEqual(tick(state, 9000), state);
});

test('failed batch allocation leaves every order pending and inventory unchanged', () => {
  let state = createState();
  const sku = state.skus[0].name;
  state = createOrder(state, 'outbound', 'BATCH-1', [{ sku, qty: 1 }]);
  state = createOrder(state, 'outbound', 'BATCH-2', [{ sku, qty: 999999 }]);
  const before = JSON.stringify(state);
  assert.throws(() => submitOrders(state, ['BATCH-1', 'BATCH-2'], 100));
  assert.equal(JSON.stringify(state), before);
});

test('an order with a cancelled tray is reported as partially completed', () => {
  let state = createState();
  state = createOrder(state, 'outbound', 'PARTIAL-1', [{ sku: state.skus[0].name, qty: 25 }]);
  state = submitOrders(state, ['PARTIAL-1'], 100);
  const jobs = state.jobs.filter((j) => j.orderNo === 'PARTIAL-1');
  assert.ok(jobs.length > 1);
  state = tick(state, 2000);
  for (const [index, job] of jobs.entries()) state = confirmJob(state, job.id, index > 0, 2000);
  state = tick(state, 4000);
  state = tick(state, 6000);
  assert.equal(state.orders.find((o) => o.orderNo === 'PARTIAL-1').status, '部分完成');
});

test('cancelling an in-progress order returns trays without changing inventory', () => {
  let state = createState();
  state = createOrder(state, 'inbound', 'CANCEL-1', [{ sku: state.skus[0].name, qty: 1 }]);
  const before = state.trays.map((t) => t.qty);
  state = submitOrders(state, ['CANCEL-1'], 100);
  state = cancelOrder(state, 'CANCEL-1', 200);
  state = tick(state, 5000);
  assert.deepEqual(
    state.trays.map((t) => t.qty),
    before,
  );
  assert.equal(state.orders.find((o) => o.orderNo === 'CANCEL-1').status, '已取消');
});

test('product capacity cannot be reduced below the quantity already on a bound tray', () => {
  const state = createState();
  const sku = state.skus[0];
  assert.throws(() => saveSku(state, { ...sku, cap: 1 }, sku.code));
  assert.equal(state.skus[0].cap, 20);
});

test('manual stocktake enforces capacity and only adjusts stock after explicit verification', () => {
  let state = startStocktake(createState(), 1, 'manual', 100);
  const item = state.rounds[0].items[0];
  const before = state.trays.find((t) => t.id === item.trayId).qty;
  assert.throws(() => checkStocktakeItem(state, item.trayId, 999, false));
  state = checkStocktakeItem(state, item.trayId, before + 1, false);
  assert.equal(state.trays.find((t) => t.id === item.trayId).qty, before);
  state = checkStocktakeItem(state, item.trayId, before + 1, true);
  assert.equal(state.trays.find((t) => t.id === item.trayId).qty, before + 1);
});
