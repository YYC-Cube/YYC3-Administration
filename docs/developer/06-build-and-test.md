---
@file: docs/developer/06-build-and-test.md
@description: YYC³ Administration 开发者文档 · 构建与测试——本地复现 CI 的全部检查、覆盖率双口径与棘轮阈值、E2E 运行前提、CI 矩阵
@author: YanYuCloudCube Team
@version: v1.0.0
@created: 2026-12-23
@updated: 2026-12-23
@status: published
@tags: [开发者文档],[构建],[测试],[CI]
@trace_id: yyc3-admin-devdocs-20261223
---

> _**YanYuCloudCube**_
> _言启象限 | 语枢未来_
> _**Words Initiate Quadrants, Language Serves as Core for Future**_
> _万象归元于云枢 | 深栈智启新纪元_
> _**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_

---

# 构建与测试 · Build & Test

## 核心理念

**五高架构**：高可用 | 高性能 | 高安全 | 高扩展 | 高智能  
**五标体系**：标准化 | 规范化 | 自动化 | 可视化 | 智能化  
**五化转型**：流程化 | 数字化 | 生态化 | 工具化 | 服务化  
**五维评估**：时间维 | 空间维 | 属性维 | 事件维 | 关联维

---

## 文档概述

目标只有一个：**本地能把 CI 的每一道门禁原样跑一遍**。下文的数字均为 2026-12-23 实测，并标注来源。

---

## 1. 构建与静态检查

| 命令                | 实际执行                                        | 说明                                                               |
| :------------------ | :---------------------------------------------- | :----------------------------------------------------------------- |
| `pnpm typecheck`    | `tsc --noEmit`                                  | 覆盖 `src`、`server`、`tests`                                      |
| `pnpm build`        | `tsc -b && vite build`                          | 产物在 `dist/`；含 PWA 预缓存（实测 92 条，约 5.8 MiB）与 CSP 加固 |
| `pnpm lint`         | `eslint . --max-warnings 320`                   | 0 error；warning 总数不得超过 320（实测 89）                       |
| `pnpm format:check` | `prettier --check "src/**/*.{ts,tsx,css,json}"` | 只检查 `src/`                                                      |

- **CSP**：`vite.config.ts` 的 `csp-harden` 插件在构建期读取 `VITE_*` 变量加固内容安全策略——生产移除回环地址，
  配置了 `VITE_AI_PROXY_URL` 时把它的源注入 `connect-src`。
- **PWA**：`vite-plugin-pwa`（`registerType: 'autoUpdate'`）。

---

## 2. 单元测试与组件测试（Vitest）

```bash
pnpm test              # 单次运行
pnpm test:watch        # 监听模式
```

- **框架**：Vitest（jsdom 环境，`globals: true`），全局 setup 在 `tests/setup.ts`。
- **范围**：`tests/**/*.{test,spec}.{ts,tsx}`，排除 `tests/e2e/`。
- **规模**：82 个测试文件 / 948 个用例，全部通过（2026-12-23 本地实测，与主干 CI run 51226234250 一致）。
- **后端测试**：数据库访问全部 mock，无需真实 PostgreSQL 即可运行。

---

## 3. 覆盖率：双口径与棘轮阈值

覆盖率由 `@vitest/coverage-istanbul` 产出，有**两个口径**，不要混用：

| 口径     | 命令                     | 分母                              | 用途                          | 2026-12-23 实测                           |
| :------- | :----------------------- | :-------------------------------- | :---------------------------- | :---------------------------------------- |
| 排除口径 | `pnpm test:coverage`     | 剔除由 E2E 守护的大型 UI 页面组件 | **CI 门禁**（棘轮，只升不降） | S 92.52% / B 85.80% / F 90.48% / L 94.21% |
| 全口径   | `pnpm test:coverage:all` | 仅剔除基建噪音，业务页面计入      | 诚实公示整体水平，不设阈值    | S 37.79% / B 24.22% / F 31.86% / L 37.73% |

**门禁阈值**（`vitest.config.ts`）：语句 ≥ 85、**分支 ≥ 84**、函数 ≥ 85、行 ≥ 85。
分支阈值取 84 而非 85，是为 CI 的运行抖动留出的余量（配置注释中有取证记录）。

> 门禁失败时请为改动补测试，**不要下调阈值**。

---

## 4. E2E 测试（Playwright）

### 4.1 运行前提

1. `pnpm exec playwright install`（浏览器 revision 须与 `@playwright/test` 版本匹配）。
2. `.env` 中有可用的 `DATABASE_URL`（PostgreSQL）与 `JWT_SECRET`——M1 全链与越权演练需要真实 API 与数据库。

### 4.2 运行

```bash
pnpm test:e2e                                   # 全部项目
pnpm test:e2e --project=chromium --workers=1    # 与 CI 相同
pnpm test:e2e:ui                                # UI 模式
pnpm test:e2e:report                            # 打开 HTML 报告
```

`playwright.config.ts` 会自行启动两个 webServer（已启动则复用）：

| webServer | 启动命令                                                                    | 地址                            |
| :-------- | :-------------------------------------------------------------------------- | :------------------------------ |
| 前端      | `VITE_E2E=true VITE_API_MODE=true pnpm build && pnpm preview --port 5173`   | `http://localhost:5173`         |
| API       | `pnpm db:migrate && pnpm start:server`（放行 5173 的 Origin、关闭注册限流） | `http://localhost:8787/healthz` |

> E2E 跑的是**生产构建**（`vite preview`），不是 dev server——`page-smoke` 遍历全部页面，dev server 按需编译的内存峰值会被 OOM 杀死。

### 4.3 规模

- **9 个 spec**：`authz-drill`、`chat-workflow`、`developer-workspace`、`i18n-audit`、`m1-full-chain`、`navigation-flow`、`page-smoke`、`settings-flow`、`window-bar-dnd`。
- **75 个用例：74 通过 + 1 跳过**（chromium 项目，主干 CI run 51224698123，2026-12-23）。跳过的是 `navigation-flow.spec.ts` 的 `E2E-NAV-006: 移动端导航`。
- 配置中还定义了 firefox、webkit、Mobile Chrome、Mobile Safari 项目，**CI 只跑 chromium**。

---

## 5. CI 做了什么

`.github/workflows/ci.yml`，由 push 与 pull_request（目标 `main` / `develop`）触发：

**quality job（Node 22 × 24 矩阵）**，依次执行：

1. `pnpm install --frozen-lockfile`
2. Type check → Lint → Format check
3. Supply-chain audit：`pnpm audit --prod --audit-level high`
4. Dead code gate：`unimported`（未用依赖 = 0 且未引用文件 = 0）
5. Circular dependency gate：`madge --circular`
6. Unit tests with coverage（棘轮门禁）
7. Coverage disclosure（仅 Node 22：全口径公示，不设阈值）并上传 `coverage/` 工件（保留 30 天）
8. Build

**e2e job**（`needs: quality`，Node 22）：

- `postgres:15-alpine` service（映射到 5433）+ 测试专用 `JWT_SECRET`
- 以 `VITE_E2E=true VITE_API_MODE=true` 构建 → `db:migrate` → 预启动 API（8787）与 preview（5173）
- `pnpm test:e2e --project=chromium --workers=1`
- 上传 Playwright 报告（30 天）与测试结果（7 天）

**合并门槛**：分支保护要求 `quality (22)`、`quality (24)`、`e2e` 三项全部通过。

---

## 文档追溯信息

| 属性     | 值                                                                                                                                                                                                                                                       |
| :------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 文档版本 | v1.0.0                                                                                                                                                                                                                                                   |
| 创建日期 | 2026-12-23                                                                                                                                                                                                                                               |
| 更新日期 | 2026-12-23                                                                                                                                                                                                                                               |
| 追溯ID   | yyc3-admin-devdocs-20261223                                                                                                                                                                                                                              |
| 关联文档 | [构建命令与调试](./07-debugging.md)、[开发规范](./05-conventions.md)、[`../../vitest.config.ts`](../../vitest.config.ts)、[`../../playwright.config.ts`](../../playwright.config.ts)、[`../../.github/workflows/ci.yml`](../../.github/workflows/ci.yml) |

---

<div align="center">

> 「_**YanYuCloudCube**_」
> 「_**<admin@0379.email>**_」
> 「_**Words Initiate Quadrants, Language Serves as Core for the Future**_」
> 「_**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_」

**© 2025-2026 YYC³ Team. All Rights Reserved.**

</div>
