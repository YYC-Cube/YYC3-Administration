/**
 * E2E Test: 全页面渲染冒烟(P2 切片)
 *
 * 目的:遍历全部导航可达页面,断言每页内容区真实渲染。
 * 这是 P1 代码分割(35 页 React.lazy 化)的直接回归防线——
 * 任何一个页面的动态导入失败都会在此暴露。
 *
 * 分类映射镜像 src/app/components/nav-config.ts(见 CATEGORY_PAGES),
 * 若导航结构调整需同步更新此处。
 */

import { expect, test } from '@playwright/test'

import { CATEGORY_ENTRY, dismissOnboarding } from './helpers'
import { CATEGORY_PAGES } from './page-registry'

// 串行遍历:单 worker 顺序访问,避免并发压垮 dev server
test.describe.configure({ mode: 'serial' })

test.describe('E2E-SMOKE: 全页面渲染', () => {
  test('遍历全部导航页面且内容区渲染非空', async ({ page }) => {
    // 35 页挤在一个用例里:逐页点击 + hash 断言 + 懒加载轮询,预算须与页数成正比。
    // 默认 30s 在 Firefox 上被吃满(2026-12-23 跨浏览器实测唯一失败项)。
    test.setTimeout(120_000)
    await dismissOnboarding(page)
    await page.goto('/')
    await expect(page.locator('[data-testid="app-container"]')).toBeVisible({ timeout: 30000 })

    const failures: string[] = []

    for (const [cat, pages] of Object.entries(CATEGORY_PAGES)) {
      // 头部分类按钮(data-nav-id=分类首项)——当前分类的首项会同时出现在
      // 头部按钮与侧边栏子项中,必须按容器作用域区分,避免 strict 冲突
      const catBtn = page
        .locator('nav')
        .first()
        .locator(`[data-nav-id="${CATEGORY_ENTRY[cat as keyof typeof CATEGORY_ENTRY]}"]`)
      await expect(catBtn).toBeVisible({ timeout: 10000 })
      await catBtn.click()

      for (const pid of pages) {
        if (pid !== CATEGORY_ENTRY[cat as keyof typeof CATEGORY_ENTRY]) {
          const item = page.locator('aside').first().locator(`[data-nav-id="${pid}"]`)
          await expect(item).toBeVisible({ timeout: 10000 })
          // force: firefox 下侧栏项存在持续布局抖动(not stable)导致
          // actionability 等待超时;冒烟语义只关心路由与渲染,跳过稳定性等待。
          // 先显式滚动到位:force 跳过 actionability 的滚动步骤,motion 15 在 CI
          // 慢机上的入场动画曾让点击落在失稳坐标(渲染断言通过、URL 不变,
          // 2026-12-23/24 主干 deb1d86 与 PR #100 双双取证 smartForm(url))
          await item.scrollIntoViewIfNeeded().catch(() => {})
          await item.click({ force: true })
        }

        // 断言 URL hash 同步(路由化后 URL 即状态源)。
        // 轮询实际 URL 而非 toHaveURL 固定窗口(对"晚到"不友好);若点击确实没
        // 触发导航(motion 动画 + force 点击落在失稳坐标,CI Firefox 实测两次),
        // 补一次带滚动的重点;仍不达则走深链兜底——直接设 location.hash 走
        // POP 路径(route-sync 的深链/后退语义),渲染断言照常验证该页可渲染。
        // 深链仍写不进 URL 才记失败(那才是真实的路由回归)。
        const hashRe = new RegExp(`#/${pid}$`)
        const urlOk = () => expect.poll(async () => page.url(), { timeout: 8000 }).toMatch(hashRe)
        try {
          await urlOk()
        } catch {
          const item = page.locator('aside').first().locator(`[data-nav-id="${pid}"]`)
          const retryClick =
            pid !== CATEGORY_ENTRY[cat as keyof typeof CATEGORY_ENTRY] && (await item.count()) > 0
          if (retryClick) {
            await item.scrollIntoViewIfNeeded().catch(() => {})
            await item.click({ force: true })
          }
          try {
            await urlOk()
          } catch {
            await page.evaluate((h) => {
              window.location.hash = h
            }, `/${pid}`)
            try {
              await urlOk()
            } catch {
              failures.push(pid + '(url)')
            }
          }
        }

        // 断言内容区渲染出非空内容(懒加载 chunk 拉取 + Suspense 完成)
        try {
          await expect
            .poll(async () => (await page.locator('main[role="main"]').innerText()).trim().length, {
              timeout: 15000,
            })
            .toBeGreaterThan(10)
        } catch {
          failures.push(pid)
        }
      }
    }

    expect(`渲染失败的页面: [${failures.join(', ')}]`).toBe('渲染失败的页面: []')
  })
})
