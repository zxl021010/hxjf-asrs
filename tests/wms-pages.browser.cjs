// Run with a local playwright-core module path as the first argument.
const { chromium } = require(process.argv[2] || 'playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() =>
    localStorage.setItem('Authorization', JSON.stringify({ tokenType: 'Bearer', accessToken: 'isolated-ui-test' })),
  );
  await page.route('**/api/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 200, data: { userId: 1, username: '演示测试' }, msg: '' }),
    }),
  );
  const base = process.env.WMS_TEST_URL || 'http://localhost:8000';
  const output = path.join(__dirname, '..', 'dist', 'ui-checks');
  fs.mkdirSync(output, { recursive: true });
  try {
    await page.goto(`${base}/warehouse`, { waitUntil: 'networkidle' });
    await page.getByText('货盘状态图', { exact: false }).waitFor();
    const nav = async (name) => {
      await page.locator('.ant-menu').getByText(name, { exact: true }).first().click();
      await page.waitForTimeout(350);
    };
    await page.screenshot({ path: path.join(output, 'warehouse.png'), fullPage: true });
    for (const [name, file] of [
      ['出入库记录', 'records'],
      ['库存盘点', 'stocktake'],
      ['产品规格', 'skus'],
      ['订单管理', 'orders'],
      ['异常', 'exceptions'],
      ['操作日志', 'logs'],
    ]) {
      await nav(name);
      await page.screenshot({ path: path.join(output, `${file}.png`), fullPage: true });
      assert.ok((await page.locator('.wms-page').innerText()).includes('演示模式'), name);
    }
    await nav('订单管理');
    await page.getByRole('button', { name: '新增入库单' }).click();
    await page.getByLabel('订单编号').fill('BROWSER-IN-001');
    await page.locator('.ant-modal .ant-select').click();
    await page
      .locator('.ant-select-item-option-content')
      .filter({ hasText: /^金条 50g$/ })
      .click();
    await page.getByRole('button', { name: '创建订单', exact: true }).click();
    const orderRow = page.getByRole('row').filter({ hasText: 'BROWSER-IN-001' });
    await orderRow.getByRole('button', { name: '确认入库' }).click();
    await nav('出入库记录');
    const taskRow = page.getByRole('row').filter({ hasText: 'BROWSER-IN-001' });
    await taskRow.getByRole('button').click();
    await page.getByRole('button', { name: '放货完成 · 回库' }).click({ timeout: 10000 });
    await page.locator('.ant-drawer-close').click();
    await page.waitForTimeout(3500);
    await nav('订单管理');
    assert.ok((await page.getByRole('row').filter({ hasText: 'BROWSER-IN-001' }).innerText()).includes('已完成'));
    await nav('操作日志');
    await page.getByPlaceholder('搜索日志内容、订单或操作人').fill('BROWSER-IN-001');
    assert.ok((await page.locator('.wms-log-list').innerText()).includes('完成'));
    await nav('产品规格');
    await page.getByRole('button', { name: '新增产品' }).click();
    await page.getByLabel('商品', { exact: true }).fill('测试金条');
    await page.getByLabel('规格', { exact: true }).fill('10g');
    await page.getByLabel('产品编码', { exact: true }).fill('UI-TEST-10G');
    await page.getByRole('button', { name: /^保\s*存$/ }).click();
    assert.ok((await page.locator('.ant-table').innerText()).includes('UI-TEST-10G'));
    await nav('库存盘点');
    await page.getByRole('button', { name: '第 1 列', exact: true }).click();
    await page.getByRole('button', { name: '开始人工盘点', exact: true }).click();
    await page.locator('.count-cell:not(:disabled)').first().click();
    await page.getByRole('button', { name: '记录实盘数量' }).click();
    assert.ok((await page.locator('.count-cell').first().innerText()).includes('相符'));
    await nav('异常');
    const before = await page.getByRole('button', { name: /^处\s*理$/ }).count();
    await page
      .getByRole('button', { name: /^处\s*理$/ })
      .first()
      .click();
    await page.getByRole('button', { name: '确认处理', exact: true }).click();
    await page.waitForTimeout(250);
    assert.equal(await page.getByRole('button', { name: /^处\s*理$/ }).count(), before - 1);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${base}/stocktake`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(output, 'stocktake-mobile.png'), fullPage: true });
    assert.deepEqual(errors, []);
    console.log(
      'PASS: 7 menu pages, order-to-record-to-log flow, SKU creation, manual stocktake, exception handling; no page errors.',
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
