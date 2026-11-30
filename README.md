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
- `API_BASE_URL`：业务接口地址，目前均保留同源 `/api`。
- `AUTH_BASE_URL`：二维码登录等鉴权接口地址，开发、测试使用测试服务，生产使用正式服务。
- `API_PROXY_TARGET`：仅供本地开发服务器转发 `/api` 请求，保留 `/api` 前缀；不注入浏览器代码。

测试和生产构建中的 `/api` 由各自部署服务器反向代理到对应后端；Umi 开发代理不会随构建产物部署。如需直连后端，在对应环境文件中将 `API_BASE_URL` 改为完整接口地址（包含需要的路径前缀），并确保后端支持跨域。

配置覆盖顺序为 `.env` → 对应环境文件 → `.env.local` → 对应环境的 `.local` 文件，后者优先。例如 `.env.development.local` 可覆盖个人开发接口，所有 `.local` 文件均不提交 Git。修改环境文件后重启开发服务器或重新构建；注入前端的配置对浏览器可见，请勿填写密钥。加载器使用 Node.js 内置的 `.env` 解析功能，遵循项目的 Node.js 22/24 要求。

## 目录结构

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
│   ├── login/                # 登录（账号密码 + 二维码登录）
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
| `/login`     | 登录 | 账号密码及二维码认证        |
| `/warehouse` | 货仓 | 货位网格视图、扫码入库/出库 |
| `/task`      | 任务 | 任务管理，支持拖拽排序      |
| `/exception` | 异常 | 异常认领、解决、重试        |
| `/log`       | 日志 | 操作日志查看                |
