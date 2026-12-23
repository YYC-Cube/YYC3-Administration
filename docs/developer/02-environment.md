---
@file: docs/developer/02-environment.md
@description: YYC³ Administration 开发者文档 · 环境配置——前端 VITE_ 变量与服务端变量全表、消费位置、密钥生成与轮换
@author: YanYuCloudCube Team
@version: v1.0.0
@created: 2026-12-23
@updated: 2026-12-23
@status: published
@tags: [开发者文档],[环境配置],[安全]
@trace_id: yyc3-admin-devdocs-20261223
---

> _**YanYuCloudCube**_
> _言启象限 | 语枢未来_
> _**Words Initiate Quadrants, Language Serves as Core for Future**_
> _万象归元于云枢 | 深栈智启新纪元_
> _**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_

---

# 环境配置 · Environment

## 核心理念

**五高架构**：高可用 | 高性能 | 高安全 | 高扩展 | 高智能  
**五标体系**：标准化 | 规范化 | 自动化 | 可视化 | 智能化  
**五化转型**：流程化 | 数字化 | 生态化 | 工具化 | 服务化  
**五维评估**：时间维 | 空间维 | 属性维 | 事件维 | 关联维

---

## 文档概述

项目的配置分两类，**混淆这两类是最常见的安全事故来源**：

| 类别           | 前缀    | 注入时机       | 是否进入前端产物 | 读取方               |
| :------------- | :------ | :------------- | :--------------- | :------------------- |
| 前端构建变量   | `VITE_` | 构建期（Vite） | **是**，公开可见 | 浏览器               |
| 服务端运行变量 | 无前缀  | 进程启动时     | 否               | `server/`（Node.js） |

下表逐项对照源码核实（2026-12-23），「消费位置」即读取该变量的文件。

---

## 1. 前端构建变量（`VITE_*`）

| 变量                                                                  | 作用                                                                                             | 默认                   | 消费位置                                                                                                              |
| :-------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------- | :--------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| `VITE_GHOST_MODE`                                                     | 演示一键登录；仅 DEV 构建生效                                                                    | `true`（开发）         | `src/app/components/auth-context.tsx`                                                                                 |
| `VITE_E2E`                                                            | E2E 认证旁路，并关闭演示横幅与 mock 实时数据；由 `playwright.config.ts` 在构建时注入，勿手动开启 | 未设置                 | `auth-context.tsx`、`app-context.tsx`                                                                                 |
| `VITE_API_MODE`                                                       | 为 `true` 时认证与数据同步走自托管 API（交付线 ②）                                               | 未设置（Pages 静态线） | `services/api-client.ts`、`services/self-data-sync.ts`、`app/components/user-data-sync.tsx`、`stores/useAuthStore.ts` |
| `VITE_ENABLE_MOCK`                                                    | 生产 / 预览构建是否启用假实时数据（KPI 波动、通知流）                                            | DEV 开，生产关         | `app-context.tsx`                                                                                                     |
| `VITE_AI_PROXY_URL`                                                   | 服务端 AI 代理地址；生产构建自动把它的源注入 CSP `connect-src`                                   | 未配置                 | `services/ai-proxy-service.ts`、`vite.config.ts`                                                                      |
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`                        | 二者齐备才激活 Supabase PKCE 认证与 RLS 数据面（可选交付线）                                     | 未配置                 | `lib/supabase-client.ts`、`vite.config.ts`                                                                            |
| `VITE_SENTRY_DSN`                                                     | Sentry 错误上报；未配置时为零开销 no-op                                                          | 未配置                 | `lib/error-monitor.ts`、`src/main.tsx`                                                                                |
| `VITE_WECHAT_APP_ID` / `_APP_SECRET` / `_TOKEN` / `_ENCODING_AES_KEY` | 微信集成配置                                                                                     | 未配置                 | `features/platform/pages/wechat-config-page.tsx`                                                                      |

类型声明集中在 `src/types/global.d.ts`。历史上文档里出现、但源码并不消费的变量（`VITE_AI_API_BASE_URL`、`VITE_CACHE_TTL`、`VITE_RATE_LIMIT_RPS` 等）已从 `.env.example` 移除。

> ⚠️ **`VITE_` 变量会被打进前端产物**。任何密钥都不应以 `VITE_` 前缀配置。
> `VITE_WECHAT_APP_SECRET` 属于例外设计上的敏感项：`.env.example` 已明示警告——只可在本地或受控环境设置，生产环境必须经后端代理。

---

## 2. 服务端运行变量（`server/`）

| 变量                      | 作用                                                                  | 必填       | 默认              | 消费位置                      |
| :------------------------ | :-------------------------------------------------------------------- | :--------- | :---------------- | :---------------------------- |
| `DATABASE_URL`            | PostgreSQL 连接串                                                     | 是         | —                 | `server/db/client.ts`         |
| `JWT_SECRET`              | 会话签名密钥（HS256）；**长度不足 32 时拒绝签发会话**                 | 是         | —                 | `server/auth/token.ts`        |
| `DATA_ENC_KEY`            | AI 密钥静态加密的主密钥（经 scrypt 派生为 AES-256-GCM 密钥）          | 否         | 回落 `JWT_SECRET` | `server/crypto/secret-box.ts` |
| `PORT`                    | API 监听端口                                                          | 否         | `8787`            | `server/index.ts`             |
| `COOKIE_SECURE`           | 置 `true` 时会话 Cookie 加 `Secure` 属性（反向代理终结 HTTPS 时使用） | 否         | `false`           | `server/auth/routes.ts`       |
| `API_ALLOWED_ORIGINS`     | CSRF 额外放行的 Origin，逗号分隔；代理拓扑下 Origin ≠ Host 时必须配置 | 视部署拓扑 | 空                | `server/auth/middleware.ts`   |
| `AUTH_RATELIMIT_DISABLED` | 关闭注册限流；**仅限本地 / E2E，生产严禁设置**                        | 否         | 未设置            | `server/auth/rate-limit.ts`   |

---

## 3. 密钥生成、存放与轮换

```bash
openssl rand -hex 32    # JWT_SECRET：64 个十六进制字符，满足 ≥ 32 的要求
openssl rand -hex 32    # DATA_ENC_KEY：建议独立生成，便于与 JWT_SECRET 分别轮换
```

- **只存本地**：`.env`、`.env.local`、`.env.production`、`.env.*.local` 均被 `.gitignore` 排除；仓库只跟踪模板 `.env.example` 与 `.env.production.example`。
- **不入日志、不入文档**：排障时不要粘贴 `DATABASE_URL`、`JWT_SECRET` 的值。
- **轮换顺序**：`DATA_ENC_KEY` 未独立设置时，加密密钥派生自 `JWT_SECRET`。此时直接轮换 `JWT_SECRET` 会让已加密的 AI 密钥**无法解密**。
  保持数据可解密的做法：先把 `DATA_ENC_KEY` 设为**原 `JWT_SECRET` 的值**（派生密钥不变，存量密文仍可解密），再轮换 `JWT_SECRET`。
  若要让数据密钥本身也换新，需要先把存量密文重新加密——仓库内目前没有批量重加密脚本。
- **轮换 `JWT_SECRET` 的副作用**：全部在途会话立即失效（签名校验失败，统一返回 401）。

---

## 4. 各环境的配置来源

| 环境       | 配置来源                                             | 说明                                                              |
| :--------- | :--------------------------------------------------- | :---------------------------------------------------------------- |
| 本地开发   | `.env`（`cp .env.example .env`）                     | `tsx --env-file-if-exists=.env`，文件缺失则回落进程环境变量       |
| 本地容器栈 | 同目录 `.env`                                        | `docker-compose.yml` 把 `DATABASE_URL` 覆盖为指向 `db` 服务       |
| CI · E2E   | `.github/workflows/ci.yml` 的 job 级 `env`           | 注入 PostgreSQL service 的 `DATABASE_URL` 与测试专用 `JWT_SECRET` |
| 生产       | 部署环境的密钥管理；模板见 `.env.production.example` | 模板只含占位符，真值不随仓库分发                                  |

---

## 5. 代理拓扑下的 CSRF 配置

写请求（`POST` / `PUT` / `PATCH` / `DELETE`）必须通过 `csrfOriginGuard`：
浏览器 `Origin` 的 host 与 API 看到的 `Host` 相同，**或** `Origin` 出现在 `API_ALLOWED_ORIGINS` 中，否则返回 `403 csrf_rejected`。

- Vite dev / preview 使用 `changeOrigin: true`，API 看到的 `Host` 是 `localhost:8787`，而 `Origin` 是前端地址 → 需要放行前端 Origin。
- `docker-compose.yml` 已为 api 服务默认放行 `http://localhost:5173` 与 `http://localhost:3171`。
- 生产由同域反向代理转发时 Origin 与 Host 同源，无需额外配置。

---

## 文档追溯信息

| 属性     | 值                                                                                                                                                 |
| :------- | :------------------------------------------------------------------------------------------------------------------------------------------------- |
| 文档版本 | v1.0.0                                                                                                                                             |
| 创建日期 | 2026-12-23                                                                                                                                         |
| 更新日期 | 2026-12-23                                                                                                                                         |
| 追溯ID   | yyc3-admin-devdocs-20261223                                                                                                                        |
| 关联文档 | [快速开始](./01-quick-start.md)、[调试](./07-debugging.md)、[`../../.env.example`](../../.env.example)、[`../../server/auth/`](../../server/auth/) |

---

<div align="center">

> 「_**YanYuCloudCube**_」
> 「_**<admin@0379.email>**_」
> 「_**Words Initiate Quadrants, Language Serves as Core for the Future**_」
> 「_**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_」

**© 2025-2026 YYC³ Team. All Rights Reserved.**

</div>
