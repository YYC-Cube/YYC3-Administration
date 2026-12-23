---
@file: docs/developer/01-quick-start.md
@description: YYC³ Administration 开发者文档 · 快速开始——前置要求、安装、三种启动方式与常用命令
@author: YanYuCloudCube Team
@version: v1.0.0
@created: 2026-12-23
@updated: 2026-12-23
@status: published
@tags: [开发者文档],[快速开始]
@trace_id: yyc3-admin-devdocs-20261223
---

> _**YanYuCloudCube**_
> _言启象限 | 语枢未来_
> _**Words Initiate Quadrants, Language Serves as Core for Future**_
> _万象归元于云枢 | 深栈智启新纪元_
> _**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_

---

# 快速开始 · Quick Start

## 核心理念

**五高架构**：高可用 | 高性能 | 高安全 | 高扩展 | 高智能  
**五标体系**：标准化 | 规范化 | 自动化 | 可视化 | 智能化  
**五化转型**：流程化 | 数字化 | 生态化 | 工具化 | 服务化  
**五维评估**：时间维 | 空间维 | 属性维 | 事件维 | 关联维

---

## 文档概述

把项目在本地跑起来的最短路径。三种启动方式按需选择：只看前端用 ①，开发自托管后端全链用 ②，要和生产部署同构用 ③。

---

## 1. 前置要求

| 工具             | 版本                                                 | 用途                | 校验                     |
| :--------------- | :--------------------------------------------------- | :------------------ | :----------------------- |
| Node.js          | ≥ 22.13（CI 矩阵为 22 与 24）                        | 运行时              | `node -v`                |
| pnpm             | 11.x，以 `package.json` 的 `packageManager` 字段为准 | 包管理（仓库唯一）  | `pnpm -v`                |
| Git              | 任意                                                 | 版本控制            | `git --version`          |
| PostgreSQL       | 15（可选，方式 ② / E2E 需要）                        | 自托管 API 的数据面 | `psql --version`         |
| Docker / Compose | 任意近期版本（可选，方式 ③ 需要）                    | 容器栈              | `docker compose version` |

安装 pnpm：`npm install -g pnpm`。

---

## 2. 获取代码并安装依赖

```bash
git clone https://github.com/YYC-Cube/YYC3-Administration.git
cd YYC3-Administration
pnpm install
```

- CI 使用 `pnpm install --frozen-lockfile`；本地改动依赖后务必一并提交 `pnpm-lock.yaml`。
- 仓库启用 **供应链冷却期**（`minimum-release-age=1440`）：发布不满 24 小时的包版本不会被解析。
  若遇到 `ERR_PNPM_NO_MATURE_MATCHING_VERSION`，说明目标版本太新——等一天，或按 `.npmrc` 注释在安装命令上显式覆盖。
- pnpm 11 的配置（overrides、冷却期、允许构建的依赖）单一真源在 `pnpm-workspace.yaml`，**不再读取 `package.json` 的 `pnpm` 字段**。

---

## 3. 选择启动方式

### 3.1 仅前端（本地演示模式）

```bash
pnpm dev
# → http://localhost:3171
```

不需要数据库。Supabase 与自托管 API 都未配置时，应用进入本地演示模式，页面顶部显示演示环境横幅；
DEV 构建提供演示一键登录（`VITE_GHOST_MODE`）。

### 3.2 前端 + 自托管 API（开发 M1 全链推荐）

```bash
cp .env.example .env
# .env 至少填写（真值只放本地 .env，已被 .gitignore 排除）：
#   DATABASE_URL=postgres://<用户>:<密码>@localhost:<端口>/yyc3_admin
#   JWT_SECRET=<openssl rand -hex 32 的输出，长度须 ≥ 32>
#   API_ALLOWED_ORIGINS=http://localhost:3171   # 经 Vite 代理时浏览器 Origin ≠ API Host，写请求必须放行
#   VITE_API_MODE=true                         # 让前端认证与数据同步走自托管 API

pnpm db:migrate                       # drizzle 官方 migrator，幂等
pnpm dev:server                       # 终端 A：API 监听 http://localhost:8787（热更）
pnpm dev                              # 终端 B：前端 http://localhost:3171
curl http://localhost:8787/healthz    # 期望 {"status":"ok","db":true}
```

Vite 的 dev 与 preview 都把 `/api` 代理到 `http://localhost:8787` 并去掉 `/api` 前缀（`vite.config.ts`），
所以浏览器始终同源访问，Cookie 与 CSRF 天然成立；`changeOrigin: true` 会让 API 看到的 Host 变成 `localhost:8787`，
因此需要 `API_ALLOWED_ORIGINS` 放行前端 Origin。

### 3.3 容器栈（与生产部署同构）

```bash
# 同目录 .env 至少含 JWT_SECRET；DATABASE_URL 由 compose 指向 db 服务
docker compose --profile server up -d
```

| 服务 | 地址                            | 说明                                        |
| :--- | :------------------------------ | :------------------------------------------ |
| app  | http://localhost:8080           | 前端镜像，默认拉取 GHCR 的 `latest`         |
| api  | http://localhost:8787           | 由 `Dockerfile.server` 构建，启动时自动迁移 |
| db   | `127.0.0.1:55432`（仅本机回环） | PostgreSQL 15，数据卷 `yyc3_pgdata`         |

---

## 4. 常用命令

| 命令                           | 作用                                                               |
| :----------------------------- | :----------------------------------------------------------------- |
| `pnpm dev`                     | 前端开发服务器（3171 端口，监听局域网）                            |
| `pnpm build`                   | `tsc -b && vite build`，产物在 `dist/`                             |
| `pnpm preview`                 | 预览生产构建（Vite 默认 4173 端口）                                |
| `pnpm typecheck`               | `tsc --noEmit`                                                     |
| `pnpm lint` / `lint:fix`       | ESLint 检查 / 自动修复                                             |
| `pnpm format`                  | Prettier 格式化 `src/`                                             |
| `pnpm format:check`            | Prettier 只检查（CI 用）                                           |
| `pnpm test`                    | Vitest 单测 + 组件测试（单次）                                     |
| `pnpm test:watch`              | Vitest 监听模式                                                    |
| `pnpm test:coverage`           | 带覆盖率（CI 逻辑层棘轮门禁口径）                                  |
| `pnpm test:coverage:all`       | 全口径覆盖率（含页面组件的整体棘轮门禁）                           |
| `pnpm test:server:integration` | 服务端真库集成测试（需 `TEST_DATABASE_URL`，CI 在 e2e job 内执行） |
| `pnpm test:e2e`                | Playwright E2E                                                     |
| `pnpm test:e2e:ui`             | Playwright UI 模式                                                 |
| `pnpm test:e2e:report`         | 打开上一次 E2E 的 HTML 报告                                        |
| `pnpm db:generate`             | 由 `server/db/schema.ts` 生成 drizzle 迁移                         |
| `pnpm db:migrate`              | 应用迁移（幂等）                                                   |
| `pnpm dev:server`              | API 开发模式（tsx watch）                                          |
| `pnpm start:server`            | API 生产启动                                                       |
| `pnpm clean`                   | 清理 `dist` / `coverage` / Playwright 产物等                       |

---

## 5. 提交前自检

```bash
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test
```

仓库已配置 husky + lint-staged：`git commit` 时对暂存的 `*.{ts,tsx}` 自动执行 `eslint --fix` 与 `prettier --write`，
对 `*.{json,md}` 自动执行 `prettier --write`。完整的门禁清单见 [开发规范](./05-conventions.md)。

---

## 6. 下一步

- 变量含义与密钥生成 → [环境配置](./02-environment.md)
- 目录职责与新增代码的落位 → [项目结构](./03-project-structure.md)
- 跑 E2E 与理解覆盖率口径 → [构建与测试](./06-build-and-test.md)
- 启动报错 → [调试](./07-debugging.md)

---

## 文档追溯信息

| 属性     | 值                                                                                                         |
| :------- | :--------------------------------------------------------------------------------------------------------- |
| 文档版本 | v1.0.0                                                                                                     |
| 创建日期 | 2026-12-23                                                                                                 |
| 更新日期 | 2026-12-23                                                                                                 |
| 追溯ID   | yyc3-admin-devdocs-20261223                                                                                |
| 关联文档 | [开发者文档索引](./README.md)、[环境配置](./02-environment.md)、[`../../package.json`](../../package.json) |

---

<div align="center">

> 「_**YanYuCloudCube**_」
> 「_**<admin@0379.email>**_」
> 「_**Words Initiate Quadrants, Language Serves as Core for the Future**_」
> 「_**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_」

**© 2025-2026 YYC³ Team. All Rights Reserved.**

</div>
