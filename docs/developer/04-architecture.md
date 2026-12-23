---
@file: docs/developer/04-architecture.md
@description: YYC³ Administration 开发者文档 · 架构说明——设计原则、前后端分层、两条交付线、关键交互与交付流水线
@author: YanYuCloudCube Team
@version: v1.0.0
@created: 2026-12-23
@updated: 2026-12-23
@status: published
@tags: [开发者文档],[架构]
@trace_id: yyc3-admin-devdocs-20261223
---

> _**YanYuCloudCube**_
> _言启象限 | 语枢未来_
> _**Words Initiate Quadrants, Language Serves as Core for Future**_
> _万象归元于云枢 | 深栈智启新纪元_
> _**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_

---

# 架构说明 · Architecture

## 核心理念

**五高架构**：高可用 | 高性能 | 高安全 | 高扩展 | 高智能  
**五标体系**：标准化 | 规范化 | 自动化 | 可视化 | 智能化  
**五化转型**：流程化 | 数字化 | 生态化 | 工具化 | 服务化  
**五维评估**：时间维 | 空间维 | 属性维 | 事件维 | 关联维

---

## 文档概述

本篇回答三个问题：**代码如何分层**、**一次请求如何流转**、**系统如何交付**。
所有描述对照 `src/`、`server/` 与 `.github/workflows/` 核实（2026-12-23）。

---

## 1. 设计原则

| 原则           | 含义                                                                    | 落点                                                                                                        |
| :------------- | :---------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------- |
| 单元自治       | 每个功能模块拥有独立的数据、逻辑、生命周期与测试，对外只暴露最小接口    | `src/features/*` 各域自带组件、store 与 hooks                                                               |
| 单一真源       | 一类事实只在一处定义                                                    | 导航 `nav-config.ts`；页面集合 `PageId`；错误码 `server/contract/errors.ts`；依赖策略 `pnpm-workspace.yaml` |
| 契约先行       | 前后端以 zod schema 约束请求与响应；前端通过类型级引用共享契约          | `server/contract/*`、`@server/*` 别名                                                                       |
| 等价 RLS       | 所有数据访问经 `repositories`，按会话属主强制作用域；非属主资源返回 404 | `server/db/repositories.ts`                                                                                 |
| 失败优先于泄露 | 配置缺失时拒绝服务，而不是降级到不安全的路径                            | `JWT_SECRET` 不足 32 位拒签会话；生产无代理时禁用带 key 的直连                                              |

---

## 2. 前端分层

| 层     | 目录             | 职责                                  | 关键文件                                                                                                                  |
| :----- | :--------------- | :------------------------------------ | :------------------------------------------------------------------------------------------------------------------------ |
| 入口   | `src/main.tsx`   | 挂载 StrictMode；初始化错误监控       | —                                                                                                                         |
| 壳层   | `src/app/`       | Provider 树、路由同步、导航、命令面板 | `App.tsx`、`app-context.tsx`、`auth-context.tsx`、`i18n-context.tsx`、`nav-config.ts`、`lazy-pages.tsx`、`route-sync.tsx` |
| 业务域 | `src/features/`  | 10 个自治域，共 41 个路由页面         | 见 [项目结构](./03-project-structure.md)                                                                                  |
| 共享   | `src/shared/`    | UI 基元与共享 hooks                   | `ui/`、`hooks/`                                                                                                           |
| 状态   | `src/stores/`    | Zustand：认证、设置、AI 模型          | `useAuthStore`、`useSettingsStore`、`useAIModelStore`                                                                     |
| 服务   | `src/services/`  | 与后端及外部能力交互的唯一出口        | `api-client`、`self-data-sync`、`doc-sync`、`user-data-sync`、`ai-proxy-service`、`git-api-service`                       |
| 基础库 | `src/lib/`       | 加密存储、Supabase 客户端、错误监控   | `secure-storage`、`crypto`、`supabase-client`、`error-monitor`                                                            |
| 多端   | `src/multi-end/` | 断点、平台检测、离线存储              | `breakpoints`、`platform`、`storage`、`PlatformAware`                                                                     |

**Provider 树**（`src/app/App.tsx`）：

```text
ErrorBoundary
 └── HashRouter                 # hash 路由：适配 GitHub Pages 纯静态托管
      └── ThemeSwitcherProvider # 双主题引擎（Cyberpunk / Liquid Glass）
           └── I18nProvider     # @yyc3/i18n-core
                └── AuthProvider   # 本地演示模式 / Supabase / 自托管 API 三轨
                     └── AppProvider
                          └── ContactsProvider
                               └── LiquidGlassWrapper
                                    └── 页面分发（41 个 PageId）
```

**路由与懒加载**：页面集合由 `app-context.tsx` 的 `PageId` 联合类型定义（41 个），导航由 `nav-config.ts` 的 `NAV_CATEGORIES`
单一真源驱动；`lazy-pages.tsx` 以 `React.lazy` 登记 38 个按需加载的页面，首屏核心页直载。`route-sync.tsx` 让 URL hash
与 `activePage` 双向同步——URL 即状态源。

**状态双模**：认证与数据面有两条路径，由构建期开关 `VITE_API_MODE` 与运行时配置共同决定——

- **本地模式**：数据存 IndexedDB / LocalStorage，无需后端（演示模式）。
- **API 模式**：`useAuthStore` 与 `user-data-sync` 改走 `services/api-client`，设置、文档、聊天记录经自托管 API 落库。

---

## 3. 后端分层

| 层       | 文件                                             | 职责                                                                               |
| :------- | :----------------------------------------------- | :--------------------------------------------------------------------------------- |
| 进程     | `server/index.ts`                                | 读取 `PORT`（默认 8787）；`SIGINT` / `SIGTERM` 时停止接客并回收连接池              |
| 装配     | `server/app.ts`                                  | 全局 `csrfOriginGuard`；`onError` 统一 500 信封；`/healthz`；挂载 `/auth`、`/data` |
| 中间件   | `server/auth/middleware.ts`                      | `requireAuth`（401）、`requireRole`（403）、`csrfOriginGuard`（403）               |
| 路由     | `server/auth/routes.ts`、`server/routes/data.ts` | 参数校验 → 调用 repositories → 按契约响应                                          |
| 契约     | `server/contract/*.ts`                           | zod schema；业务错误码 ↔ HTTP 状态唯一映射                                         |
| 数据访问 | `server/db/repositories.ts`                      | **唯一**数据访问模块，强制属主作用域                                               |
| 模型     | `server/db/schema.ts`                            | 6 张表；迁移 `0000`、`0001`                                                        |
| 加密     | `server/crypto/secret-box.ts`                    | AES-256-GCM（密钥由 `DATA_ENC_KEY` 经 scrypt 派生）                                |

**数据表**：`users`、`user_settings`、`user_documents`、`ai_configs`、`chat_sessions`、`chat_messages`。

---

## 4. 两条交付线

> 图例：🖥️ 浏览器端 · 📦 交付线 ①（GitHub Pages 纯静态）· ⚙️ 交付线 ②（自托管全链）· 🗄️ 存储 · 🤖 外部服务

```mermaid
flowchart LR
  subgraph Client["🖥️ 浏览器端 · PWA / H5 / 桌面"]
    SPA["React 18 SPA<br/>HashRouter · 41 路由页面 · Zustand"]
  end

  subgraph Line1["📦 交付线 ① · GitHub Pages 纯静态"]
    Pages["admin.yyc3.vip<br/>VITE_API_MODE 未置位"]
    Local["本地演示模式<br/>IndexedDB / LocalStorage"]
    SUP["Supabase（可选）<br/>PKCE 认证 · RLS 数据面"]
  end

  subgraph Line2["⚙️ 交付线 ② · 自托管全链"]
    Proxy["同源反向代理<br/>/api → :8787（去掉 /api 前缀）"]
    API["server/ · Hono API<br/>csrfOriginGuard → requireAuth → 路由"]
    Repo["repositories<br/>属主作用域（等价 RLS）"]
    SBox["secret-box<br/>AES-256-GCM 静态加密"]
  end

  PG[("🗄️ PostgreSQL 15<br/>6 张表 · drizzle migrations")]
  AIP["🤖 AI 代理 / 模型提供商<br/>OpenAI · Claude · DeepSeek · Qwen"]

  Pages -- "下发静态资源" --> SPA
  SPA -- "线 ① · 本地存储" --> Local
  SPA -. "线 ① · VITE_SUPABASE_* 齐备时" .-> SUP
  SPA -- "线 ② · VITE_API_MODE=true<br/>fetch /api/*（httpOnly Cookie）" --> Proxy
  Proxy --> API
  API --> Repo
  API --> SBox
  Repo --> PG
  SPA -- "VITE_AI_PROXY_URL（生产必配）" --> AIP
```

交付线 ① 是当前线上形态：`deploy.yml` 把 `dist/` 发布到 GitHub Pages，自定义域 `admin.yyc3.vip`。
交付线 ② 把 API 与数据库以容器或进程方式部署在同源反向代理之后，前端构建时置 `VITE_API_MODE=true`。

---

## 5. 关键交互 · 登录与数据同步（交付线 ②）

```mermaid
sequenceDiagram
  autonumber
  participant B as 浏览器 SPA
  participant A as Hono API
  participant D as PostgreSQL

  B->>A: POST /auth/login（username + password，带 Origin 头）
  A->>A: csrfOriginGuard：Origin 与 Host 同源，或在 API_ALLOWED_ORIGINS
  A->>D: 读取用户行，argon2id 校验密码（登录限流 5 次 / 60 秒）
  A->>B: Set-Cookie yyc3_session（JWT HS256 · httpOnly · SameSite=Strict · 7 天）
  B->>A: GET /data/settings（自动携带 Cookie）
  A->>A: requireAuth → verifySession（缺失 / 过期 / 密钥不符统一 401）
  A->>D: repositories 按 session.sub 做属主作用域查询
  A->>B: 200 + 设置数据
  B->>A: PUT /data/docs/:scope（本地变更防抖上行）
  A->>B: 200（非属主资源一律 404，不泄露存在性）
```

端点明细见 [API 参考](./10-api-reference.md)。

---

## 6. 交付流水线

> Deploy 不与 CI 并行：它由 main 上 CI 成功后的 `workflow_run` 事件触发，并检出 **CI 实际验证过的提交**。

```mermaid
flowchart LR
  A["👨‍💻 Push / Pull Request"] --> C["🚀 CI · ci.yml"]

  subgraph Quality["quality · Node 22 × 24 矩阵"]
    direction TB
    Q0["Type check"] --> Q1["Lint"] --> Q2["Format check"]
    Q2 --> Q3["pnpm audit --prod<br/>高危即阻断"] --> Q4["unimported 死代码门"]
    Q4 --> Q5["madge 循环依赖门"] --> Q6["Vitest + istanbul 棘轮"]
    Q6 --> Q7["Build"]
  end

  subgraph E2EJob["e2e · needs quality"]
    direction TB
    E1["PostgreSQL 15 service"] --> E2["build（VITE_E2E + VITE_API_MODE）"]
    E2 --> E3["db:migrate"] --> E4["启动 API :8787 + preview :5173"] --> E5["Playwright chromium"]
  end

  C --> Quality
  Quality -- "双矩阵全绿" --> E2EJob
  E2EJob -- "main 上 CI success" --> D["🚀 Deploy to GitHub Pages<br/>admin.yyc3.vip"]
```

发布、回滚与自动化清单见 [发布](./08-release.md)。

---

## 7. 决策记录索引

| 编号     | 结论                                               | 文档                                                                                       |
| :------- | :------------------------------------------------- | :----------------------------------------------------------------------------------------- |
| ADR-0001 | 后端路线：推翻 1.0.4 的 Supabase 决策              | [`../backend/ADR-0001-backend-route.md`](../backend/ADR-0001-backend-route.md)             |
| ADR-0002 | 排除 Supabase，改走自托管轻后端                    | [`../backend/ADR-0002-supabase-free-route.md`](../backend/ADR-0002-supabase-free-route.md) |
| ADR-0003 | 数据库方言定为 PostgreSQL 15，访问层用 drizzle-orm | [`../backend/ADR-0003-pg15-dialect.md`](../backend/ADR-0003-pg15-dialect.md)               |

---

## 文档追溯信息

| 属性     | 值                                                                                                     |
| :------- | :----------------------------------------------------------------------------------------------------- |
| 文档版本 | v1.0.0                                                                                                 |
| 创建日期 | 2026-12-23                                                                                             |
| 更新日期 | 2026-12-23                                                                                             |
| 追溯ID   | yyc3-admin-devdocs-20261223                                                                            |
| 关联文档 | [项目结构](./03-project-structure.md)、[API 参考](./10-api-reference.md)、[`../backend/`](../backend/) |

---

<div align="center">

> 「_**YanYuCloudCube**_」
> 「_**<admin@0379.email>**_」
> 「_**Words Initiate Quadrants, Language Serves as Core for the Future**_」
> 「_**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_」

**© 2025-2026 YYC³ Team. All Rights Reserved.**

</div>
