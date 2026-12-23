/**
 * @file playwright.config.ts
 * @description YYC³ Playwright Configuration — E2E test setup for the
 *   Developer Workspace and full application testing.
 *
 * ⚠ 单一配置源：本文件位于仓库根目录,`playwright test` 从根目录解析时
 *   即命中此文件(此前曾与 tests/playwright.config.ts 双源漂移——CI 实际
 *   用的是这里的 dev-server 3171 旧配置,导致 E2E 全量 ERR_CONNECTION_REFUSED,
 *   见 CI run 36211008325 取证)。规范配置已收敛于此,tests/ 下不再保留副本。
 *
 * USAGE:
 *   pnpm test:e2e                              # Run all tests (desktop projects)
 *   pnpm test:e2e -- --project=chromium        # Single browser project
 *   E2E_MOBILE=1 pnpm test:e2e                 # Also include the mobile projects
 *   pnpm test:e2e:ui                           # Run with Playwright UI
 *   pnpm test:e2e:report                       # View HTML report
 *
 * @author YanYuCloudCube Team <admin@0379.email>
 * @version v2.1.0
 */

import { defineConfig, devices, type Project } from "@playwright/test";

// 移动端项目按需启用(E2E_MOBILE=1):
// 2026-12-23 实测(Firefox / WebKit / 两个移动端全量各跑一遍):用例以桌面端为主,
// Mobile Chrome 与 Mobile Safari 均为 11 过 / 62 败——失败项全是桌面专属控件
// (侧栏、窗口标签页、Ctrl 快捷键)在移动视口下不可达导致的 click 超时
// (~11s/例,两个项目合计多跑约 25 分钟)。默认不启用,避免裸跑 pnpm test:e2e
// 落入必败陷阱;待用例按项目区分(test.skip(({ isMobile }) => …))后再移除该开关。
const projects: Project[] = [
  {
    name: "chromium",
    use: { ...devices["Desktop Chrome"] },
  },
  {
    name: "firefox",
    use: { ...devices["Desktop Firefox"] },
  },
  {
    name: "webkit",
    use: { ...devices["Desktop Safari"] },
  },
];
if (process.env.E2E_MOBILE) {
  projects.push(
    {
      name: "Mobile Chrome",
      use: { ...devices["Pixel 5"] },
    },
    {
      name: "Mobile Safari",
      use: { ...devices["iPhone 13"] },
    },
  );
}

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ["html", { open: "never" }],
    ["json", { outputFile: "test-results/results.json" }],
    ["list"],
  ],
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:5173",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    actionTimeout: 10000,
    navigationTimeout: 15000,
  },
  projects,
  webServer: [
    {
      // 生产构建 + vite preview 静态服务(Playwright 官方最佳实践):
      // - vite dev 按需编译在 CI(2C/7G)上会因 page-smoke 全页遍历触发全模块编译,
      //   内存峰值导致 dev server 被 OOM 杀死 → 后续用例 ERR_CONNECTION_REFUSED
      // - preview 无按需编译,内存平稳,且测的是真实生产 bundle
      // VITE_E2E=true 于 build 时静态内联:注入 E2E 认证旁路并关演示横幅/mock 实时数据
      // VITE_API_MODE=true 于 build 时静态内联:P6 认证/同步走自托管 API(M1 全链)
      //
      // ⚠ CI 拆除挂死规避(run 36214765395 取证:65 例 3 分钟全绿后进程静默
      //   26 分钟直至超时):sh -c 'pnpm build && pnpm preview' 的三代进程链
      //   令 Playwright 杀不干净,存活孙进程持有的 stdio 管道阻塞退出。
      //   故 CI 上由 workflow 预构建 + 预启动 detached preview,此处仅复用
      //   (reuseExistingServer),Playwright 不 spawn 即无拆除问题;
      //   服务器生命周期由 CI 的 always() 步骤显式管理
      command: "VITE_E2E=true VITE_API_MODE=true pnpm build && VITE_E2E=true VITE_API_MODE=true pnpm preview --port 5173 --strictPort",
      url: "http://localhost:5173",
      reuseExistingServer: true,
      timeout: 240_000, // 含 build 时长(CI 2 核约 1~2 分钟)
      gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
    },
    {
      // P5/M1 全链:自托管 API + PG(本地读 .env;CI 由 e2e job services 提供
      // DATABASE_URL)。scripts 均为 --env-file-if-exists=.env:CI 文件缺失
      // 不报错、回落 job 环境变量。API_ALLOWED_ORIGINS:vite preview 代理拓扑下
      // 浏览器 Origin(5173)≠ 后端 Host(8787),CSRF allowlist 显式放行。
      command: "API_ALLOWED_ORIGINS=http://localhost:5173 AUTH_RATELIMIT_DISABLED=true pnpm db:migrate && API_ALLOWED_ORIGINS=http://localhost:5173 AUTH_RATELIMIT_DISABLED=true pnpm start:server",
      url: "http://localhost:8787/healthz",
      reuseExistingServer: true,
      timeout: 120_000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
    },
  ],
});
