# 成品库演示页面

本次参照 `D:/hxj-wms-ui-finished` 补齐 7 个菜单，沿用 React/Umi 和 Ant Design。页面使用共享内存演示数据，不发出真实库存或设备操作请求。原有登录认证仍然保留。

| 菜单       | 路由          | 独立页面                         |
| ---------- | ------------- | -------------------------------- |
| 库存总览   | `/warehouse`  | `src/pages/warehouse/index.tsx`  |
| 出入库记录 | `/records`    | `src/pages/records/index.tsx`    |
| 库存盘点   | `/stocktake`  | `src/pages/stocktake/index.tsx`  |
| 产品规格   | `/skus`       | `src/pages/skus/index.tsx`       |
| 订单管理   | `/orders`     | `src/pages/orders/index.tsx`     |
| 异常       | `/exceptions` | `src/pages/exceptions/index.tsx` |
| 操作日志   | `/logs`       | `src/pages/logs/index.tsx`       |

旧入口 `/task`、`/exception`、`/log`、`/overview` 重定向到对应新页面。各菜单的表单、详情及局部样式存放在该页面目录；公共页面框架在 `src/components/wms-page`，共享数据与业务逻辑按职责存放在 `src/features/wms-demo`。

切换菜单时保留本次演示状态；刷新浏览器或点击“重置演示”会恢复初始数据。订单确认后分配货盘，端盘后可在库存总览或出入库记录详情中确认放货/取货。任务回库完成后同步更新库存、订单状态和日志。部分任务取消时显示“部分完成”及实际完成件数。

自动盘点模拟逐盘读取数量。人工盘点可填写差异，核实并确认后才调整库存；忽略差异不改变库存。未完成盘点的货盘不会参与出入库分配。

验证命令：

```shell
node --test tests/wms-demo.test.cjs
node node_modules/typescript/bin/tsc --noEmit
npm run build
```

浏览器检查需运行开发服务，并传入已安装的 `playwright-core` 路径：

```shell
node tests/wms-pages.browser.cjs <playwright-core模块路径>
```

浏览器测试使用隔离登录响应，截图保存在被 Git 忽略的 `dist/ui-checks` 中。开发服务器默认检查地址为 `http://localhost:8000`，可通过 `WMS_TEST_URL` 修改。
