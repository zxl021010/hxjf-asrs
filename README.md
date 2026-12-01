# 海峡金成品立体库

智能仓储管理系统移动端（海峡金成品立体库）。

## 技术栈

- **框架**: Umi Max (React)
- **UI**: Ant Design + Pro Components
- **样式**: Tailwind CSS
- **语言**: TypeScript
- **扫码**: html5-qrcode
- **调试**: VConsole

## 快速开始

使用 Node.js 22 或 24，并统一使用 npm 管理依赖；仓库和 CI 使用 `package-lock.json` 锁定版本。

```bash
# 按锁文件安装依赖（也可替换此前由 pnpm 安装的 node_modules）
npm ci

# 启动开发服务器
npm run dev

# 构建生产环境
npm run build
```

## 脚本

| 脚本                 | 说明                       |
| -------------------- | -------------------------- |
| `npm run dev`        | 启动开发服务器（dev 环境） |
| `npm run build`      | 生产环境构建               |
| `npm run build:test` | 测试环境构建               |
| `npm run lint`       | ESLint 代码检查            |
| `npm run format`     | Prettier 代码格式化        |

## 环境与接口配置

参考 `saas-background` 的方式，将接口地址按环境放在独立的 `.env` 文件中。本项目使用 Umi，由 `config/env.ts` 根据脚本中的 `REACT_APP_ENV` 加载对应文件：

| 命令                        | 环境标识 | 配置文件           |
| --------------------------- | -------- | ------------------ |
| `npm run dev` / `npm start` | `dev`    | `.env.development` |
| `npm run build:test`        | `test`   | `.env.test`        |
| `npm run build`             | `prod`   | `.env.production`  |

- `.env`：所有环境共用的配置。
- `API_BASE_URL`：本地开发使用 `/api`，测试构建使用 `http://rlzx-wms-test.wgit123.com`，生产环境保留同源 `/api`。
- 登录和用户信息统一使用 `API_BASE_URL` 下的 `/wms/auth/login`、`/wms/auth/info`，请求头使用 `Authorization: Bearer <token>`。旧扫码登录及令牌刷新接口已移除。
- `API_PROXY_TARGET`：仅供本地开发服务器转发 `/api` 请求，当前为 `http://rlzx-wms-test.wgit123.com`；转发时移除 `/api` 前缀，不注入浏览器代码。例如 `/api/wms/auth/login` 转发为 `http://rlzx-wms-test.wgit123.com/wms/auth/login`。

测试构建直接请求测试后端，跨域部署时需后端允许前端站点访问。生产构建中的 `/api` 由部署服务器反向代理到对应后端；Umi 开发代理不会随构建产物部署。

配置覆盖顺序为 `.env` → 对应环境文件 → `.env.local` → 对应环境的 `.local` 文件，后者优先。例如 `.env.development.local` 可覆盖个人开发接口，所有 `.local` 文件均不提交 Git。修改环境文件后重启开发服务器或重新构建；注入前端的配置对浏览器可见，请勿填写密钥。加载器使用 Node.js 内置的 `.env` 解析功能，遵循项目的 Node.js 22/24 要求。

## GitHub Actions 部署

参照 `saas-background`，测试和生产均在 GitHub Actions 页面手动触发，不随代码推送自动部署：

| 工作流 | 建议选择的分支 | 构建命令 | 部署目标 |
| --- | --- | --- | --- |
| `Deploy Test` | `test` | `npm run build:test` | `47.115.133.58:10745` 的 `/opt/html/wmsMng/` |
| `Deploy Prod` | `main` | `npm run build` | `47.115.133.58:10745` 的 `/opt/html/wmsMng/` |

在仓库 **Settings → Secrets and variables → Actions → Secrets** 设置 `DEPLOY_KEY`，内容为服务器 SSH 私钥。两个环境共用服务器、目录和密钥，SSH 用户均为 `root`，端口均为 `10745`，无需额外配置仓库变量。

生产与测试部署会相互覆盖，站点运行最后一次部署的版本，请勿同时运行两个部署工作流。

先将工作流提交到默认分支 `main`。当前尚无 `test` 分支，准备测试部署时，从包含工作流配置的提交创建并推送 `test` 分支，然后在 **Actions → Deploy Test → Run workflow** 选择 `test`。生产发布在 **Deploy Prod → Run workflow** 选择 `main`。工作流不限制分支，手动运行时可选择其他包含该工作流的分支。

两个工作流沿用参考模板的步骤和 Actions 版本，使用 Node.js 22.14.0。当前项目为 Umi 单应用，使用 `npm ci` 和对应 npm 构建命令，产物目录为 `dist/`。部署使用 `rsync --delete`，目标目录应专用于本站点，目标中不在构建产物内的文件会被删除。

## 异常处理

异常菜单使用 `GET /admin/fg/exception/page`，传入 `page`、`size`、`category=PLC|BIZ|PD`，按服务端总数分页。分类标签数量和菜单未处理角标来自同一接口；角标按 `status=OPEN` 查询，不使用本地模拟异常。

待处理异常通过 `POST /admin/fg/exception/handle` 提交 `{exceptionId, action, remark?}`，`action=RETRY` 表示现场排障后从断点继续，`RESEND` 表示解卡后作废旧指令重新下发。处理成功后刷新异常、任务、库存、盘点和操作日志。队列状态结合真实任务分页和 PLC 状态显示；查询失败时提示错误，不推断队列健康。异常列表和计数每 15 秒刷新，处理期间禁用重复提交。

异常菜单、角标已移除 mock 数据依赖，旧异常页面/接口及应用中的模拟运行时挂载已清理。

## 操作日志

操作日志使用 `GET /admin/fg/log/page`，提交 `page`、`size` 和可选 `module`，按后端总条数分页。模块包括入库、出库、盘点、补货、设备、格位和系统。详情展示列表返回的时间、模块、级别、操作人及完整内容，不再请求旧 `/logs/{id}`。页面已移除模拟日志和本地关键词筛选，查询失败不会回退为演示数据。

## 设备状态灯

页头通过 `GET /admin/fg/device/status` 每 10 秒查询设备状态，沿用统一 Bearer Token。`plcConnected` 表示 PLC 探活结果，`inbound`、`outbound` 的 `online`/`busy`/`alarm` 分别映射外臂、内臂的在线、执行中和报警状态，`flyCamStatus` 显示飞拍仪在线、离线或未知；悬停可查看网关说明和机械臂状态说明。查询失败或响应格式异常时状态显示未知，恢复后更新；离开页面时取消请求，不再使用演示任务推算设备状态。

## 库存盘点

库存盘点通过 `GET /admin/fg/stocktake/page`、`GET /admin/fg/stocktake/{roundNo}`、`GET /admin/fg/stocktake/verify/page` 和 `GET /admin/fg/slot/list` 展示真实轮次、明细、待核实项和格位，每 15 秒刷新。当前轮次和最近完成轮次的明细用于网格着色，历史轮次中仍待核实的项也可通过网格处理。

“开启自动盘点”和“开始盘点”分别调用 `POST /admin/fg/stocktake/round`，提交 `mode=AUTO|MANUAL` 和当前列范围 `scope=ALL|C1|C2|C3`。单盘接口 `POST /admin/fg/stocktake/manual` 使用 `{ slotCode }`。待核实明细调用 `POST /admin/fg/stocktake/item/{id}/takeout` 生成核对任务，或调用 `POST /admin/fg/stocktake/item/{id}/ignore` 忽略差异。页面不再使用模拟盘点、随机实盘数或本地库存修正；实际核对结果与进度均由后端返回。

## 出入库记录

出入库记录使用 `GET /admin/fg/task/page`，携带统一 Bearer Token。分页传入 `page`、`size`，日期筛选传入 `beginDate`、`endDate`；入库标签传 `types=IN,EMPTY_IN,REPLENISH`，出库标签传 `types=OUT`，执行中标签传 `active=true`。查询失败保留错误提示和上次同条件的结果，不回退到 mock 数据。

表格展示后端任务号、货盘编码、品类编码、关联订单、实际变动数量、阶段和创建时间。点击行展开臂、设备指令、计划/实际数量、备注及异常。入库/补货的变动后数量为变动前加实际数量，出库为变动前减实际数量；缺失数量以及未定义数量变动含义的盘点任务显示 `—`。记录页不再加载本地演示任务或提供模拟任务操作；与订单详情和到盘引导共享同一任务查询实现。

## 订单管理

订单管理按参考项目拆分为入库单和出库单，使用服务端分页和订单号、状态、创建日期筛选。入库单创建后立即提交，提交失败时保留生成的单号以便重试；销售单创建后为待出库，支持确认、继续出库及合并提交。只有待处理订单可以取消，合并入库只允许待处理订单，合并出库允许待处理及出库中的订单。

- 入库单：`GET /admin/fg/inbound/page`、`GET /admin/fg/inbound/{orderNo}`、`POST /admin/fg/inbound/create`、`POST /admin/fg/inbound/{orderNo}/submit`、`POST /admin/fg/inbound/submit-merged`、`POST /admin/fg/inbound/{orderNo}/cancel`。
- 销售单：以上同类接口使用 `/admin/fg/sales` 和 `salesNo`，合并接口提交单号数组。
- 详情：`/order-detail?type=in|out&no=...`，通过 `GET /admin/fg/task/page` 的 `orderNo` 或 `salesNo` 参数分页查询关联任务。
- 出库提交后每 3 秒查询相关单据的在途任务，货盘到位（`HELD`）后跳转 `/warehouse?slotCode=...`。合并提交跟踪所有选中的销售单，并在当前货盘仍待处理时保持该详情页面。

旧 `/wms/orders/inbound` 接口、旧订单类型及依赖该类型的闲置入库组件已移除，订单页面不再读取本地演示订单。格位详情中的放货、取货及回库操作使用下面的库存接口流程。

## 目录结构

产品规格页面使用 `GET /admin/fg/sku/list`，新增与编辑统一调用 `POST /admin/fg/sku/save`。编辑以 `skuCode` 标识品类；保存仅提交 `skuCode`、`goods`、`cat`、`spec`、`cap`、`trayCount`，成功后刷新品类与格位查询。库存总览、出入库选项、每盘容量及关联货盘使用真实品类数据。删除和手动绑定/解绑接口尚未提供，保留按钮并提示未提交。

```
src/
├── app.tsx                   # 全局入口：初始化状态、布局、请求配置
├── assets/                   # 静态资源
├── components/               # 公共组件
│   ├── barcode-scanner/      # 条码/二维码扫描器
│   └── exception-notification/ # 全局异常轮询弹窗
├── constants/                # 常量
├── hooks/                    # 自定义 Hooks
├── models/                   # 全局数据模型
├── pages/                    # 页面组件
│   ├── login/                # 登录（账号密码）
│   ├── warehouse/            # 货仓：货位网格、入库/出库
│   ├── task/                 # 任务：任务列表、拖拽排序、批量操作
│   ├── exception/            # 异常：异常认领、解决、重试
│   └── log/                  # 日志：操作日志查看
├── services/                 # API 服务层（按模块划分）
├── store/                    # 状态管理
└── utils/                    # 工具函数（请求、存储、格式化）
```

## 页面路由

| 路由         | 页面 | 说明                        |
| ------------ | ---- | --------------------------- |
| `/login`     | 登录 | 账号密码认证                |
| `/warehouse` | 库存总览 | 真实格位库存、品类统计、筛选及任务摘要 |
| `/task`      | 任务 | 任务管理，支持拖拽排序      |
| `/exception` | 异常 | 异常认领、解决、重试        |
| `/log`       | 日志 | 操作日志查看                |

库存总览使用 `GET /admin/fg/slot/list`，沿用统一的 Bearer Token 和环境地址配置，列表每 15 秒刷新。支持按列、状态、品类筛选，以及格位号、品类编码、占用任务号搜索。格位详情使用 `GET /admin/fg/slot/{slotCode}/detail` 聚合查询基本信息、当前任务和最近任务。

- 总览入库：创建入库单后提交；总览出库：带入待出库销售单、查询 CK- 销售单/DX- 入库单，或手动创建临时销售单并提交。创建成功但提交失败时保留单号，重试不会重复创建。按入库单出库使用 `POST /admin/fg/inbound/{orderNo}/outbound`。
- 格位入库/补货：`POST /admin/fg/slot/{slotCode}/in`，提交 `{qty, skuCode?, orderNo?}`；格位出库：`POST /admin/fg/slot/{slotCode}/out`，提交 `{qty, docNo?}`，空盘使用 0 件。
- 货盘处于 `HELD` 时进行取放货确认：`POST /admin/fg/capture/capture` 提交 `{slotCode, expectedQty}` 获取飞拍结果，显示盘码和计数供人工核对，然后通过 `POST /admin/fg/slot/{slotCode}/confirm` 提交 `{actualQty}` 回库。出库记录实际取走数，入库/补货记录放货后总数。识别失败可显式选择人工确认；识别结果不会自动过账。
- 空盘整盘离架使用确认接口 `{actualQty:0, takeaway:true}`，空盘回库使用 `{actualQty:0}`。故障标记使用 `POST /admin/fg/slot/{slotCode}/fault` 的 `{mark}`，取消任务使用 `POST /admin/fg/task/{taskNo}/cancel`。

格位写入前重新读取当前状态，避免提交已经变化的任务；成功后刷新库存、单据、任务和盘点缓存。没有本地模拟入账。
