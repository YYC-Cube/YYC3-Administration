import path from 'path';

import { defineConfig } from 'vitest/config';

// 服务端数据访问层真库集成测试(PostgreSQL)专用配置:
//   TEST_DATABASE_URL=<一次性数据库> pnpm test:server:integration
// 与主配置分离的原因:主配置跑在 jsdom 且不含数据库;这里只收 *.integration.test.ts、
// 跑在 node 环境,并单独度量 server/db/**(repositories 是属主隔离主防线,须有真库覆盖)。
// 阈值 = 数据访问层行业标规(逻辑层 ≥90%);入口脚本 db/migrate.ts 由容器冒烟
// (启动即迁移 → /healthz db:true)验证,不计入。
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/server/**/*.integration.test.ts'],
    coverage: {
      provider: 'istanbul',
      // 只收有逻辑的两个模块:migrations/*.sql 是静态 DDL,schema.ts 是纯表声明
      // (pgTable 定义,无分支),migrate.ts 是入口脚本(由容器冒烟验证)
      include: ['server/db/client.ts', 'server/db/repositories.ts'],
      reporter: ['text', 'json-summary'],
      // 阈值 = 数据访问层行业标规(逻辑层 ≥90%;2026-12-23 实测 S 100 / B 87.5 / F 100)
      thresholds: {
        statements: 95,
        branches: 85,
        functions: 95,
        lines: 95,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@server': path.resolve(__dirname, './server'),
      '@tests': path.resolve(__dirname, './tests'),
    },
  },
});
