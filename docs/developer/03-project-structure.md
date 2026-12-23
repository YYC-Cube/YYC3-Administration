---
@file: docs/developer/03-project-structure.md
@description: YYC³ Administration 开发者文档 · 项目结构——目录树、模块职责、路径别名与新增代码的落位约定
@author: YanYuCloudCube Team
@version: v1.0.0
@created: 2026-12-23
@updated: 2026-12-23
@status: published
@tags: [开发者文档],[项目结构]
@trace_id: yyc3-admin-devdocs-20261223
---

> _**YanYuCloudCube**_
> _言启象限 | 语枢未来_
> _**Words Initiate Quadrants, Language Serves as Core for Future**_
> _万象归元于云枢 | 深栈智启新纪元_
> _**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_

---

# 项目结构 · Project Structure

## 核心理念

**五高架构**：高可用 | 高性能 | 高安全 | 高扩展 | 高智能  
**五标体系**：标准化 | 规范化 | 自动化 | 可视化 | 智能化  
**五化转型**：流程化 | 数字化 | 生态化 | 工具化 | 服务化  
**五维评估**：时间维 | 空间维 | 属性维 | 事件维 | 关联维

---

## 文档概述

一页看清仓库布局。括号内的文件数为 2026-12-23 实测（`git ls-files`，仅计 `.ts` / `.tsx`）。

---

## 1. 目录树

```text
YYC3-Administration/
├── src/                              前端源码
│   ├── main.tsx                      入口：StrictMode → <App/>；初始化错误监控（未配置 DSN 时为 no-op）
│   ├── app/                          应用壳层（31）
│   │   ├── App.tsx                   Provider 树装配（HashRouter → 主题 → i18n → 认证 → 应用状态）
│   │   ├── components/               壳组件、导航单一真源 nav-config.ts、懒加载注册表 lazy-pages.tsx
│   │   ├── locales/                  全部词条：zh.ts / en.ts
│   │   ├── config/                   壳层配置
│   │   └── version.ts                APP_VERSION（发版时与 package.json 同步）
│   ├── features/                     业务域（89，10 个域，共 41 个路由页面）
│   ├── shared/                       跨域共享（20）：ui/、hooks/、figma/
│   ├── stores/                       Zustand 单一真源（3）：useAuthStore / useSettingsStore / useAIModelStore
│   ├── services/                     全局服务（6）：api-client / self-data-sync / doc-sync / user-data-sync /
│   │                                 ai-proxy-service / git-api-service
│   ├── lib/                          基础库（6）：crypto / secure-storage / supabase-client / error-monitor /
│   │                                 demo-credentials / url-host
│   ├── multi-end/                    多端适配（6）：breakpoints / platform / storage / PlatformAware / MobileBottomNav
│   ├── types/                        全局类型声明（global.d.ts）
│   └── styles/                       全局样式（Tailwind、双主题）
│
├── server/                           自托管 API（Hono + PostgreSQL 15）
│   ├── index.ts                      进程入口：PORT（默认 8787）、优雅关闭
│   ├── app.ts                        Hono 装配：csrfOriginGuard → onError → /healthz → /auth → /data
│   ├── auth/                         token（JWT）/ password（argon2id）/ middleware / rate-limit / routes
│   ├── routes/data.ts                数据面路由
│   ├── contract/                     zod 契约：errors / auth / settings / ai-configs / chat / docs
│   ├── crypto/secret-box.ts          AES-256-GCM 静态加密
│   └── db/                           client / schema（6 表）/ repositories / migrate /
│                                     migrations（0000、0001）
│
├── tests/                            82 个单测文件 + 9 个 E2E spec
│   ├── setup.ts                      Vitest 全局 setup
│   ├── e2e/                          Playwright spec
│   └── app/ components/ features/ hooks/ lib/ multi-end/ server/ services/ shared/ stores/
│
├── docs/                             全部文档（入口：docs/README.md）
├── public/                           静态资源：CNAME、404.html、manifest、品牌图、yyc3-icons/
├── supabase/migrations/              Supabase 可选线的历史迁移
├── scripts/                          维护脚本（词条补齐、颜色迁移）
├── .github/                          workflows（9 个）+ ISSUE_TEMPLATE + PR 模板 + dependabot.yml
├── .husky/                           pre-commit → pnpm lint-staged
│
├── Dockerfile / Dockerfile.server / docker-compose.yml / .dockerignore
├── vite.config.ts / vitest.config.ts / playwright.config.ts / drizzle.config.ts
├── eslint.config.js / .prettierrc / .prettierignore / .unimportedrc.json
├── tsconfig.json / tsconfig.node.json
├── .npmrc / pnpm-workspace.yaml / pnpm-lock.yaml
└── .env.example / .env.production.example
```

---

## 2. 业务域（`src/features/`）

| 域              | 职责                               | `pages/` 下 tsx 文件数 |
| :-------------- | :--------------------------------- | :--------------------: |
| `customer`      | 客户域：号码库、联系人、CLM        |           17           |
| `toolkit`       | 任务看板、智能表单、AI 工具        |           15           |
| `marketing`     | 智能营销                           |           9            |
| `platform`      | 平台域：参数、日志、渠道、微信配置 |           8            |
| `supply-chain`  | 供应链：库存、采购                 |           5            |
| `overview`      | 数据驾驶舱                         |           3            |
| `finance`       | 财务、薪资                         |           2            |
| `conversation`  | 对话域                             |           1            |
| `settings`      | 设置：模型配置、账户               |           1            |
| `dev-workspace` | 开发者工作台（文件不在 `pages/`）  |           0            |

> 文件数含页面内部的子组件，不等于路由数。路由总数以 `PageId` 联合类型为准（41 个）。

---

## 3. 路径别名

| 别名        | 指向      | 定义位置                            |
| :---------- | :-------- | :---------------------------------- |
| `@/*`       | `src/`    | `tsconfig.json`、`vitest.config.ts` |
| `@server/*` | `server/` | 同上                                |

`@server/*` 只用于类型级引用（前端零漂移桥），zod 等 service 侧依赖不会进入前端 bundle。

---

## 4. 新增代码的落位约定

| 要新增 | 放哪里                                                                                               | 还要做什么                                                                                                                                                              |
| :----- | :--------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 页面   | `src/features/<域>/pages/XxxPage.tsx`                                                                | 在 `app-context.tsx` 的 `PageId` 联合类型加 id；在 `nav-config.ts` 的 `NAV_CATEGORIES` 注册导航项；在 `lazy-pages.tsx` 登记 `lazy(() => import(...))`（首屏核心页除外） |
| 词条   | `src/app/locales/zh.ts` 与 `en.ts`                                                                   | 两种语言同时补；用户可见文本一律经 `useI18n()`，不硬编码                                                                                                                |
| 接口   | 契约 `server/contract/<域>.ts` → 数据访问 `server/db/repositories.ts` → 路由 `server/routes/data.ts` | 路由带 `requireAuth`；查询必须按 `session.sub` 做属主作用域；在 `server/contract/errors.ts` 登记新错误码                                                                |
| 数据表 | `server/db/schema.ts`                                                                                | `pnpm db:generate` 生成迁移并提交迁移文件；回滚 SQL 的记录方式见 `docs/backend/P2-DATA-MODEL.md`                                                                        |
| 单测   | `tests/<模块分区>/`（与 `src` / `server` 的分区对应）                                                | 文件名对应被测源文件，如 `tests/stores/use-auth-store-gate85.test.ts`                                                                                                   |
| E2E    | `tests/e2e/*.spec.ts`                                                                                | 需要 API 时依赖 `playwright.config.ts` 的两个 webServer，不要自行起服务                                                                                                 |
| 工作流 | `.github/workflows/*.yml`                                                                            | 第三方 action 以 commit SHA 固定并注释版本号                                                                                                                            |

---

## 文档追溯信息

| 属性     | 值                                                                                                                                                    |
| :------- | :---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 文档版本 | v1.0.0                                                                                                                                                |
| 创建日期 | 2026-12-23                                                                                                                                            |
| 更新日期 | 2026-12-23                                                                                                                                            |
| 追溯ID   | yyc3-admin-devdocs-20261223                                                                                                                           |
| 关联文档 | [架构说明](./04-architecture.md)、[开发规范](./05-conventions.md)、[`../../src/app/components/nav-config.ts`](../../src/app/components/nav-config.ts) |

---

<div align="center">

> 「_**YanYuCloudCube**_」
> 「_**<admin@0379.email>**_」
> 「_**Words Initiate Quadrants, Language Serves as Core for the Future**_」
> 「_**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_」

**© 2025-2026 YYC³ Team. All Rights Reserved.**

</div>
