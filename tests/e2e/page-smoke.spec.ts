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
          // actionability 等待超时;冒烟语义只关心路由与渲染,跳过稳定性等待
          await item.click({ force: true })
        }

        // 断言 URL hash 同步(路由化后 URL 即状态源)。
        // firefox 对连续 History API 调用有限流,hash 写入可能晚到(CI 的 Ubuntu
        // Firefox 比本地 macOS 敏感,2026-12-23 主干 deb1d86 取证:渲染断言通过、
        // 仅 url 断言两次硬等均超时)。toHaveURL 的固定窗口断言对"晚到"不友好,
        // 改用 poll 轮询实际 URL——晚到只要在预算内就通过;超预算再补一次点击
        // (触发下一次写入)并继续轮询,仍不达才记失败。
        const hashRe = new RegExp(`#/${pid}$`)
        const urlOk = () => expect.poll(async () => page.url(), { timeout: 8000 }).toMatch(hashRe)
        try {
          await urlOk()
        } catch {
          const item = page.locator('aside').first().locator(`[data-nav-id="${pid}"]`)
          const retryClick =
            pid !== CATEGORY_ENTRY[cat as keyof typeof CATEGORY_ENTRY] && (await item.count()) > 0
          if (retryClick) await item.click({ force: true })
          try {
            await urlOk()
          } catch {
            failures.push(pid + '(url)')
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
