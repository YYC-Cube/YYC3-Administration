import path from 'path';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    css: true,
    coverage: {
      provider: 'istanbul',
      reporter: ['text', 'json', 'html', 'lcov', 'text-summary'],
      // F-12 覆盖率双口径:
      //   默认(排除口径):业务页面组件由 E2E 覆盖,排除出单测分母,
      //     棘轮阈值基于此口径(只升不降)。
      //   COV_ALL=1(全口径):仅排除基建噪音,业务页面计入分母——
      //     `pnpm test:coverage:all`,诚实公示真实整体覆盖水平;
      //     2026-12-23 起同样带下限(整体棘轮),不再只是公示。
      // 2026-12-23 口径修订(覆盖率阶梯,见 docs/developer/06-build-and-test.md):
      //   1. 服务端 server/** 纳入度量与门禁(此前完全不在分母里,实测仅 35%);
      //   2. 页面目录只排 .tsx 页面组件——同目录的 .ts 逻辑模块(状态/数据/工具)
      //      留在分母内,不再借目录通配逃出度量;
      //   3. 进程入口脚本(index.ts / db/migrate.ts)与 src/main.tsx 同等对待:
      //      由容器冒烟(启动即迁移 → /healthz db:true)验证,不计入;
      //   4. 数据访问层 server/db/{client,repositories,schema}.ts 需真库,由
      //      `pnpm test:server:integration`(vitest.integration.config.ts)单独门禁。
      exclude: process.env.COV_ALL
        ? [
            'node_modules/',
            'tests/',
            '**/*.d.ts',
            '**/*.config.*',
            '**/dist/**',
            '**/coverage/**',
            'src/app/version.ts',
            'src/main.tsx',
            'src/vite-env.d.ts',
            'server/index.ts',
            'server/db/migrate.ts',
            'server/db/client.ts',
            'server/db/repositories.ts',
            'server/db/schema.ts',
          ]
        : [
            'node_modules/',
            'tests/',
            '**/*.d.ts',
            '**/*.config.*',
            '**/dist/**',
            '**/coverage/**',
            'src/app/version.ts',
            // 大型 UI 页面组件(E2E 覆盖,单元测试代价过高)——只排 .tsx
            'src/features/**/pages/**/*.tsx',
            'src/features/**/chat-interface*.tsx',
            'src/features/dev-workspace/left-panel-page.tsx',
            'src/features/dev-workspace/window-bar.tsx',
            'src/features/dev-workspace/panels/**/*.tsx',
            'src/features/settings/model-settings/**/*.tsx',
            'src/app/components/**/command-palette*.tsx',
            'src/app/components/**/cyberpunk-*.tsx',
            // 入口文件 / 进程入口脚本
            'src/app/App.tsx',
            'src/main.tsx',
            'src/vite-env.d.ts',
            'server/index.ts',
            'server/db/migrate.ts',
            // 数据访问层:真库集成测试单独门禁
            'server/db/client.ts',
            'server/db/repositories.ts',
            'server/db/schema.ts',
          ],
      include: ['src/**/*.{ts,tsx}', 'server/**/*.ts'],
      // 注:vitest 4 移除 coverage.all 选项——include 列出的未测试文件
      // 仍会计入分母(语义等价于 v3 的 all: true)
      // 阈值阶梯(只升不降):
      //   全口径 COV_ALL:整体下限棘轮 = 2026-12-23 实测(S 65.06 / B 50.32 / F 55.36 /
      //     L 66.09)留 ≥1.3pp 余量;同日基线为 S 37.79 / B 24.00(零覆盖文件 75 → 4)。
      //     每批次至少 +1pp,只升不降。
      //   排除口径:全局阈值沿用 85×4 冲刺(2026-11-27),外加按 glob 分组的服务端阈值。
      //   2026-12-23 分母修订后实测 S 93.62 / B 86.68 / F 91.64 / L 95.41(3108 语句,
      //   含服务端逻辑层 307 语句与页面目录下的 .ts 逻辑模块)。
      //   历史:2026-10-19 棘轮 70/66/72/72;2026-11-01 branches 66→65(CI Node 24 地板取证);
      //   2026-11-02 批次三回调 66。
      //   2026-11-27 85×4 冲刺(test/my-mgmt-gate-85):新增 12 个测试文件 ~145 用例
      //   (ai-proxy 网络通路/code-editor/全量 lazy 解析/particle-canvas/NeonCard 交互/
      //   UserDataSync 双模/user-data-sync 生命周期/git-api 真实通路/useAuthStore 会话自愈/
      //   doc-sync+self-data-sync/use-chat-stream 补测),本地实测
      //   S 92.6 / B 85.87 / F 90.6 / L 94.3。
      //   CI 取证(run 45898038272):Node 22 branches 实测 84.96%(CI 抖动 ~0.9pp,
      //   与 2026-11-01 案例同源)——S/F/L 过 85,branches 阈值取 84(地板 −0.96pp 余量)。
      //   2026-12-23:server/** 纳入全局分母;服务端逻辑层(认证/加密/契约/数据路由/探针)
      //   单列 ≥ 90/80/85/90——行业标规下限是 80%,这里按实测(S 92.2 / B 84.1 / F 87.5)
      //   留余量棘轮;数据访问层另由真库集成测试门禁(≥95/85/95/95)。
      ...(process.env.COV_ALL
        ? {
            thresholds: {
              statements: 63,
              branches: 48,
              functions: 54,
              lines: 64,
            },
          }
        : {
            thresholds: {
              statements: 85,
              branches: 84,
              functions: 85,
              lines: 85,
              'server/**': { statements: 90, branches: 80, functions: 85, lines: 90 },
            },
          }),
    },
    include: ['tests/**/*.{test,spec}.{ts,tsx}'],
    // 集成测试需真库(TEST_DATABASE_URL),由 vitest.integration.config.ts 单独运行
    exclude: ['tests/e2e/**/*', 'tests/server/**/*.integration.test.ts', 'node_modules/**/*'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@server': path.resolve(__dirname, './server'),
      // 测试共享工具(如 tests/helpers/render)须用别名:ESLint 禁止跨目录相对导入
      '@tests': path.resolve(__dirname, './tests'),
    },
  },
});
