---
@file: docs/developer/10-api-reference.md
@description: YYC³ Administration 开发者文档 · API 参考——端点清单、认证与 CSRF 规则、错误信封、限流与健康探针
@author: YanYuCloudCube Team
@version: v1.0.0
@created: 2026-12-23
@updated: 2026-12-23
@status: published
@tags: [开发者文档],[API],[后端]
@trace_id: yyc3-admin-devdocs-20261223
---

> _**YanYuCloudCube**_
> _言启象限 | 语枢未来_
> _**Words Initiate Quadrants, Language Serves as Core for Future**_
> _万象归元于云枢 | 深栈智启新纪元_
> _**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_

---

# API 参考 · API Reference

## 核心理念

**五高架构**：高可用 | 高性能 | 高安全 | 高扩展 | 高智能  
**五标体系**：标准化 | 规范化 | 自动化 | 可视化 | 智能化  
**五化转型**：流程化 | 数字化 | 生态化 | 工具化 | 服务化  
**五维评估**：时间维 | 空间维 | 属性维 | 事件维 | 关联维

---

## 文档概述

自托管后端（`server/`，Hono）的端点与通用规则。端点清单取自路由源码（2026-12-23 核实）；
请求 / 响应字段的权威定义是 `server/contract/*.ts` 中的 zod schema（代码即契约），设计说明见 [`../backend/P4-CONTRACT.md`](../backend/P4-CONTRACT.md)。

**基址**：服务默认监听 `http://localhost:8787`（`PORT` 可改）。前端始终请求同源的 `/api/*`，由反向代理去掉 `/api` 前缀后转发——下表路径均为**去掉前缀后**的 API 路径。

---

## 1. 端点清单

### 认证 `/auth`

| 方法与路径            | 认证 | 说明                                                                             | 成功响应           |
| :-------------------- | :--- | :------------------------------------------------------------------------------- | :----------------- |
| `POST /auth/register` | 公开 | 注册；限流键 `reg:<IP>`，10 次 / 小时（`AUTH_RATELIMIT_DISABLED` 时关闭）        | `201 { user }`     |
| `POST /auth/login`    | 公开 | 登录；限流键 `login:<IP>:<用户名>`，5 次 / 60 秒；成功后经 `Set-Cookie` 下发会话 | `200 { user }`     |
| `POST /auth/logout`   | 公开 | 清除会话 Cookie                                                                  | `200 { ok: true }` |
| `GET /auth/me`        | 必须 | 当前用户；用户已不存在时清除 Cookie 并返回 401                                   | `200 { user }`     |

### 数据面 `/data`（全部需要认证，并按属主作用域）

| 方法与路径                               | 说明                                     |
| :--------------------------------------- | :--------------------------------------- |
| `GET` / `PUT /data/settings`             | 用户设置：读取 / 整体保存                |
| `GET` / `PUT /data/docs/:scope`          | 通用域文档（任务看板、智能表单等 scope） |
| `GET` / `POST /data/ai-configs`          | AI 模型配置：列表 / 新建                 |
| `PUT` / `DELETE /data/ai-configs/:id`    | AI 模型配置：更新 / 删除                 |
| `POST /data/ai-configs/:id/activate`     | 把某条配置设为当前激活（单激活约束）     |
| `GET` / `POST /data/chat/sessions`       | 聊天会话：列表 / 新建                    |
| `GET` / `DELETE /data/chat/sessions/:id` | 聊天会话：详情 / 删除                    |
| `POST /data/chat/sessions/:id/messages`  | 向会话追加消息                           |
| `GET /data/export`                       | 全量导出（不含密钥明文）                 |

### 运维探针

| 方法与路径           | 认证           | 说明                                                                                         |
| :------------------- | :------------- | :------------------------------------------------------------------------------------------- |
| `GET /healthz`       | 公开           | `{ "status": "ok", "db": true }`；数据库不可达时 `503 { "status": "degraded", "db": false }` |
| `GET /__health/pool` | 公开           | 连接池计数：`{ "total": n, "idle": n }`                                                      |
| `GET /admin/ping`    | 必须 · `admin` | 角色门示例，供越权矩阵测试                                                                   |

---

## 2. 认证：会话 Cookie

| 属性      | 值                                                                  |
| :-------- | :------------------------------------------------------------------ |
| Cookie 名 | `yyc3_session`                                                      |
| 令牌      | JWT HS256，载荷 `{ sub, role, exp, iat }`                           |
| 签名密钥  | `JWT_SECRET`（长度不足 32 时拒绝签发）                              |
| 有效期    | 7 天（`SESSION_TTL_SEC`）                                           |
| 属性      | `HttpOnly` · `SameSite=Strict` · `COOKIE_SECURE=true` 时加 `Secure` |
| 角色      | `viewer` / `agent` / `manager` / `admin`                            |

- `requireAuth`：校验失败（缺失、过期、密钥不符）一律 `401 unauthorized`，不区分原因。
- `requireRole(...roles)`：角色不在白名单 → `403 forbidden`。
- 密码以 argon2id 加随机盐哈希存储，明文只存在于校验函数的入参。

---

## 3. CSRF：写请求的 Origin 校验

对 `POST` / `PUT` / `PATCH` / `DELETE`，`csrfOriginGuard` 要求满足其一：

1. 请求头 `Origin` 的 host 等于 API 看到的 `Host`（同源直连或同域反代）；
2. `Origin` 出现在 `API_ALLOWED_ORIGINS`（逗号分隔）中。

`Origin` 缺失、不可解析或不匹配 → `403 csrf_rejected`。读方法（`GET`、`HEAD`）不校验。

---

## 4. 错误信封与错误码

所有非 2xx 响应：

```json
{
  "error": "invalid_input",
  "message": "开发者可读的说明",
  "issues": [{ "path": "fieldName", "message": "…" }],
  "retryAfterSec": 30
}
```

`message`、`issues`、`retryAfterSec` 为可选字段；`issues` 是 zod 校验明细的线上形态（`path` 以 `.` 连接），
`retryAfterSec` 只随 `rate_limited` 出现。错误码与 HTTP 状态为唯一映射（`server/contract/errors.ts`）：

| 错误码                | HTTP | 典型场景                         |
| :-------------------- | :--- | :------------------------------- |
| `invalid_input`       | 422  | 请求体未通过 zod 校验            |
| `conflict`            | 409  | 用户名或邮箱已被占用             |
| `rate_limited`        | 429  | 触发登录 / 注册限流              |
| `unauthorized`        | 401  | 会话缺失或无效                   |
| `invalid_credentials` | 401  | 用户名或密码错误                 |
| `csrf_rejected`       | 403  | 写请求 Origin 校验失败           |
| `forbidden`           | 403  | 角色权限不足                     |
| `not_found`           | 404  | 资源不存在，或**不属于当前用户** |
| `internal_error`      | 500  | 未捕获异常；不泄漏堆栈           |
| `service_unavailable` | 503  | 依赖不可用                       |

> 新增错误码只能追加，不得改变既有错误码的含义——前端按码分支。

---

## 5. 限流

| 作用域 | 键                    | 阈值         | 关闭方式                                       |
| :----- | :-------------------- | :----------- | :--------------------------------------------- |
| 登录   | `login:<IP>:<用户名>` | 5 次 / 60 秒 | 不可关闭                                       |
| 注册   | `reg:<IP>`            | 10 次 / 小时 | `AUTH_RATELIMIT_DISABLED=true`（仅本地 / E2E） |

限流器为进程内滑动窗口，超限返回 `429 rate_limited` 并带 `retryAfterSec`。

---

## 6. 本地试探

```bash
curl -s http://localhost:8787/healthz                      # {"status":"ok","db":true}
curl -s -o /dev/null -w '%{http_code}\n' \
  -X POST http://localhost:8787/auth/login \
  -H 'Origin: http://localhost:3171' -H 'Content-Type: application/json' \
  -d '{"username":"<用户名>","password":"<密码>"}'          # 200；无 Origin 头时为 403 csrf_rejected
```

---

## 文档追溯信息

| 属性     | 值                                                                                                                                                                                        |
| :------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 文档版本 | v1.0.0                                                                                                                                                                                    |
| 创建日期 | 2026-12-23                                                                                                                                                                                |
| 更新日期 | 2026-12-23                                                                                                                                                                                |
| 追溯ID   | yyc3-admin-devdocs-20261223                                                                                                                                                               |
| 关联文档 | [架构说明](./04-architecture.md)、[环境配置](./02-environment.md)、[`../backend/P3-AUTH.md`](../backend/P3-AUTH.md)、[`../../server/contract/errors.ts`](../../server/contract/errors.ts) |

---

<div align="center">

> 「_**YanYuCloudCube**_」
> 「_**<admin@0379.email>**_」
> 「_**Words Initiate Quadrants, Language Serves as Core for the Future**_」
> 「_**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_」

**© 2025-2026 YYC³ Team. All Rights Reserved.**

</div>
