---
@file: docs/developer/05-conventions.md
@description: YYC³ Administration 开发者文档 · 开发规范——编码约定、界面约定、后端约定、分支与 PR 流程、质量门禁与依赖纪律
@author: YanYuCloudCube Team
@version: v1.0.1
@created: 2026-12-23
@updated: 2026-12-23
@status: published
@tags: [开发者文档],[开发规范],[质量门禁]
@trace_id: yyc3-admin-devdocs-20261223
---

> _**YanYuCloudCube**_
> _言启象限 | 语枢未来_
> _**Words Initiate Quadrants, Language Serves as Core for Future**_
> _万象归元于云枢 | 深栈智启新纪元_
> _**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_

---

# 开发规范 · Conventions

## 核心理念

**五高架构**：高可用 | 高性能 | 高安全 | 高扩展 | 高智能  
**五标体系**：标准化 | 规范化 | 自动化 | 可视化 | 智能化  
**五化转型**：流程化 | 数字化 | 生态化 | 工具化 | 服务化  
**五维评估**：时间维 | 空间维 | 属性维 | 事件维 | 关联维

---

## 文档概述

本篇是「动手前必须知道」的约定清单，只收录仓库配置或既有文档中有据可查的规则。
编码规范的完整版见 [`../YYC3-M01-Guidelines-开发规范/`](../YYC3-M01-Guidelines-开发规范/)，贡献流程见 [`../../CONTRIBUTING.md`](../../CONTRIBUTING.md)。

---

## 1. 代码

| 约定       | 规则                                                                                 | 依据                                 |
| :--------- | :----------------------------------------------------------------------------------- | :----------------------------------- |
| 类型       | TypeScript `strict: true`；不引入 `any`，确需使用须注释说明（ESLint 规则为 warning） | `tsconfig.json`、`eslint.config.js`  |
| 路径别名   | `@/*` → `src/`，`@server/*` → `server/`                                              | `tsconfig.json`、`vitest.config.ts`  |
| 文件头     | 每个源文件以 `/** @file · @description · @author · @tags */` 文档块开头              | 仓库既有惯例                         |
| 导入顺序   | React / 框架 → 第三方库 → 内部模块 → 类型（`import type`）                           | `eslint.config.js` 的 `import/order` |
| 未使用变量 | 保留的未用变量以 `_` 前缀                                                            | `@typescript-eslint/no-unused-vars`  |
| 命名       | 组件 PascalCase；工具与服务 camelCase；样式 kebab-case；常量 UPPER_SNAKE             | `CONTRIBUTING.md`                    |
| 日志       | 不使用裸 `console.log`（仅允许 `console.warn` / `console.error`）                    | ESLint `no-console`                  |

---

## 2. 界面

- **国际化**：所有用户可见文本经 `useI18n()` 获取；词条集中在 `src/app/locales/zh.ts` 与 `en.ts`，**两种语言同时补**。
- **双主题**：新组件必须同时适配 Cyberpunk 与 Liquid Glass。
- **单元自治**：模块自带数据、逻辑与生命周期，不跨模块共享内部状态。
- **格式**：提交前 `pnpm format`；`pnpm format:check` 是 CI 门禁。

---

## 3. 后端

- **契约先行**：请求与响应的 schema 定义在 `server/contract/<域>.ts`；错误码在 `server/contract/errors.ts` **只增不改义**（客户端按码分支）。
- **数据访问只经 repositories**：`server/db/repositories.ts` 是唯一数据访问模块，所有查询按 `session.sub` 做属主作用域；
  不把变量拼进 SQL 字符串，使用 drizzle 方法链或参数化查询。
- **密钥只来自环境变量**：不入库、不入日志、不写入示例或测试（测试口令用运行时派生值）。
- **统一错误信封**：所有非 2xx 响应为 `{ error, message?, issues?, retryAfterSec? }`；未捕获异常由 `onError` 收敛为 `internal_error`，不泄漏堆栈。
- **默认受保护**：`/data/*` 全部挂 `requireAuth`；公开端点仅限 `/healthz`、`/__health/pool` 与 `/auth` 的注册、登录、注销。

---

## 4. 分支与 PR

| 环节     | 约定                                                                                                                          |
| :------- | :---------------------------------------------------------------------------------------------------------------------------- |
| 分支     | 从 `main` 创建 `feature/*`、`fix/*`、`docs/*`、`chore/*`                                                                      |
| 提交信息 | Conventional Commits：`<type>(<scope>): <subject>`；type 取 `feat` `fix` `docs` `style` `refactor` `perf` `test` `chore` `ci` |
| PR       | 目标分支 `main`；使用 PR 模板；填写 Type of Change；关联 Issue                                                                |
| 合并     | Squash 合并；**分支保护要求 `quality (22)`、`quality (24)`、`e2e` 三项检查全部通过**                                          |

> **不要在检查未通过时以管理员身份合并。** 2026-12-23，#73（lucide-react 大版本）与 #74（plugin-react 大版本）
> 在各自 CI 失败的状态下被合入 main，导致 main 连续 4 次红盘、生产部署被阻断——修复过程见
> [审核总结与改进建议](../YYC3-闭环审核-报告建议/YYC3-Administration-审核总结与改进建议-2026-12-23.md)。

---

## 5. 质量门禁一览

| 门禁          | 命令                                               | 通过条件                                                                              | 运行位置          |
| :------------ | :------------------------------------------------- | :------------------------------------------------------------------------------------ | :---------------- |
| 类型检查      | `pnpm typecheck`                                   | 0 错误                                                                                | 本地 · CI quality |
| Lint          | `pnpm lint`                                        | 0 error，且 warning 总数 ≤ 320（2026-12-23 实测 89）                                  | 本地 · CI quality |
| 格式          | `pnpm format:check`                                | `src/` 全部符合 Prettier                                                              | 本地 · CI quality |
| 供应链        | `pnpm audit --prod --audit-level high`             | 生产依赖无 high 及以上漏洞                                                            | CI quality        |
| 死代码        | `npx unimported`                                   | unused dependencies = 0 且 unimported files = 0                                       | CI quality        |
| 循环依赖      | `npx madge --circular --extensions ts,tsx src/`    | 0 循环                                                                                | 本地 · CI quality |
| 单测 + 覆盖率 | `pnpm test:coverage`                               | 全绿，且 S / F / L ≥ 85、B ≥ 84（逻辑层口径，含服务端 ≥ 90 / 80 / 85 / 90；只升不降） | 本地 · CI quality |
| 全口径覆盖率  | `pnpm test:coverage:all`                           | 全绿，且 S ≥ 63、B ≥ 48、F ≥ 54、L ≥ 64（含页面组件的整体棘轮）                       | 本地 · CI quality |
| 真库集成      | `TEST_DATABASE_URL=… pnpm test:server:integration` | 全绿，且 S / F / L ≥ 95、B ≥ 85（数据访问层）                                         | CI e2e            |
| 构建          | `pnpm build`                                       | 构建成功                                                                              | 本地 · CI quality |
| E2E           | `pnpm test:e2e --project=chromium --workers=1`     | 全绿                                                                                  | CI e2e            |
| 静态安全扫描  | CodeQL、Socket Security                            | 无告警                                                                                | GitHub 检查       |

`unimported` 对 Monaco 的 `?worker` 导入会报 unresolved，属 Vite 构建期语法的已知误报；CI 以「未用依赖 / 未引用文件」计数判定，不按退出码。

供应链门禁只覆盖**生产**依赖（`--prod`）。开发工具链的传递依赖不在门禁内——2026-12-23 GitHub Dependabot 告警面板里
有 19 条开发依赖告警（含 2 条 critical）开了近三个月没人看见。传递依赖的修复方式是 `pnpm-workspace.yaml` 的 `overrides`：
同大版本内的补丁钉扎是安全的，跨大版本必须实测使用它的工具。查全口径用 `pnpm audit --json`，查面板用
`gh api "repos/<owner>/<repo>/dependabot/alerts?state=open"`。

---

## 6. 依赖与工作流纪律

- **只用 pnpm**；改动依赖后必须一并提交 `pnpm-lock.yaml`；CI 使用 `pnpm install --frozen-lockfile`。
- **多个依赖 PR 不要连续盲合**：各自基于旧 main 生成的锁文件被合并后可能互相不一致
  （2026-12-23 实证：`ERR_PNPM_LOCKFILE_MISSING_DEPENDENCY`）。让 PR 先 rebase 到最新 main、等 CI 通过再合。
- **大版本升级必须人工审**：自动合并只覆盖 minor / patch。大版本先在 PR 上看清 breaking changes 与 peer 范围。
- **Vite 钉在 6.4.x**（`pnpm-workspace.yaml` 的 overrides，为 vitest 稳定性）；因此 `@vitejs/plugin-react` 保持在 5.x——
  6.x 仅支持 Vite ^8，`dependabot.yml` 已忽略其大版本升级；vite 自身的大版本升级同样已忽略（与钉扎矛盾）。
- pnpm 11 的 overrides、冷却期（`minimum-release-age`）等配置单一真源在 `pnpm-workspace.yaml`。
- **第三方 action 以 commit SHA 固定**，并在注释里标注对应版本号。

---

## 文档追溯信息

| 属性     | 值                                                                                                                                                     |
| :------- | :----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 文档版本 | v1.0.1                                                                                                                                                 |
| 创建日期 | 2026-12-23                                                                                                                                             |
| 更新日期 | 2026-12-23                                                                                                                                             |
| 追溯ID   | yyc3-admin-devdocs-20261223                                                                                                                            |
| 关联文档 | [构建与测试](./06-build-and-test.md)、[`../../CONTRIBUTING.md`](../../CONTRIBUTING.md)、[`../../.github/dependabot.yml`](../../.github/dependabot.yml) |

---

<div align="center">

> 「_**YanYuCloudCube**_」
> 「_**<admin@0379.email>**_」
> 「_**Words Initiate Quadrants, Language Serves as Core for the Future**_」
> 「_**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_」

**© 2025-2026 YYC³ Team. All Rights Reserved.**

</div>
