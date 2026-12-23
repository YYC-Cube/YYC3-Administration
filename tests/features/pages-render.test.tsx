/**
 * @file pages-render.test.tsx
 * @description 业务页面渲染冒烟(2026-12-23 零覆盖页面批次)
 *   platform / marketing / finance / supply-chain / customer / model-settings 共 30 个页面
 *   此前语句覆盖率为 0。每个页面在真实 Provider 树(I18n + Theme,按需 App/Contacts)下
 *   挂载:不抛错、内容区非空、卸载无残留。这是 E2E 全页遍历(page-smoke)在单测层的
 *   快速防线——Provider 缺失、模块顶层副作用、渲染期空引用都在秒级暴露。
 * @author YanYuCloudCube Team <admin@0379.email>
 * @tags testing,pages,render-smoke,coverage
 */

import { renderWithProviders } from '@tests/helpers/render'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ComponentType } from 'react'

import { BrandManagementPage } from '@/features/customer/pages/brand-management-page'
import { CLMPage } from '@/features/customer/pages/clm-page'
import { CustomerAcquisitionPage } from '@/features/customer/pages/customer-acquisition-page'
import { CustomerCarePage } from '@/features/customer/pages/customer-care-page'
import { NumberDatabasePage } from '@/features/customer/pages/number-database'
import { FinancePage } from '@/features/finance/pages/finance-page'
import { SalaryPage } from '@/features/finance/pages/salary-page'
import { AppOverviewPage } from '@/features/marketing/pages/app-overview-page'
import { CampaignExecutionPage } from '@/features/marketing/pages/campaign-execution-page'
import { DecisionSupportPage } from '@/features/marketing/pages/decision-support-page'
import { MarketingAnalyticsPage } from '@/features/marketing/pages/marketing-analytics-page'
import { MarketingAssetsPage } from '@/features/marketing/pages/marketing-assets-page'
import { MarketingStrategyPage } from '@/features/marketing/pages/marketing-strategy-page'
import { NLPProcessingPage } from '@/features/marketing/pages/nlp-processing-page'
import { SmartCreationPage } from '@/features/marketing/pages/smart-creation-page'
import { SmartMarketingEnginePage } from '@/features/marketing/pages/smart-marketing-engine-page'
import { ChannelCenterPage } from '@/features/platform/pages/channel-center-page'
import { DataIntegrationPage } from '@/features/platform/pages/data-integration-page'
import { ParameterSettingsPage } from '@/features/platform/pages/parameter-settings-page'
import { PlatformIntegrationPage } from '@/features/platform/pages/platform-integration-page'
import { PlatformSettingsPage } from '@/features/platform/pages/platform-settings-page'
import { ProfilePage } from '@/features/platform/pages/profile-page'
import { SmartOperationsPage } from '@/features/platform/pages/smart-operations-page'
import { WechatConfigPage } from '@/features/platform/pages/wechat-config-page'
import { ModelSettings } from '@/features/settings/model-settings/model-settings'
import { FormHistory } from '@/features/supply-chain/pages/form-history'
import { FormTemplateBuilder } from '@/features/supply-chain/pages/form-template-builder'
import { InventoryPage } from '@/features/supply-chain/pages/inventory-page'
import { ProcurementPage } from '@/features/supply-chain/pages/procurement-page'
import { SmartFormPage } from '@/features/supply-chain/pages/smart-form-system'
import { useAIModelStore } from '@/stores/useAIModelStore'

interface PageCase {
  name: string
  Page: ComponentType
  withApp?: boolean
  withContacts?: boolean
  /** 渲染前置状态(如打开弹窗形态的"页面") */
  setup?: () => void
  teardown?: () => void
}

/** 渲染期崩溃在 console.error 上的特征 */
const RENDER_CRASH =
  /Cannot read propert|is not defined|The above error occurred|Rendered (more|fewer) hooks|Maximum update depth/

const PAGES: PageCase[] = [
  { name: 'platform/PlatformSettingsPage', Page: PlatformSettingsPage },
  { name: 'platform/SmartOperationsPage', Page: SmartOperationsPage },
  { name: 'platform/ProfilePage', Page: ProfilePage, withApp: true },
  { name: 'platform/PlatformIntegrationPage', Page: PlatformIntegrationPage },
  { name: 'platform/ParameterSettingsPage', Page: ParameterSettingsPage },
  { name: 'platform/DataIntegrationPage', Page: DataIntegrationPage },
  { name: 'platform/ChannelCenterPage', Page: ChannelCenterPage },
  { name: 'platform/WechatConfigPage', Page: WechatConfigPage },
  { name: 'marketing/CampaignExecutionPage', Page: CampaignExecutionPage },
  { name: 'marketing/MarketingAssetsPage', Page: MarketingAssetsPage },
  { name: 'marketing/SmartCreationPage', Page: SmartCreationPage },
  { name: 'marketing/AppOverviewPage', Page: AppOverviewPage },
  { name: 'marketing/MarketingAnalyticsPage', Page: MarketingAnalyticsPage },
  { name: 'marketing/DecisionSupportPage', Page: DecisionSupportPage },
  { name: 'marketing/SmartMarketingEnginePage', Page: SmartMarketingEnginePage },
  { name: 'marketing/MarketingStrategyPage', Page: MarketingStrategyPage },
  { name: 'marketing/NLPProcessingPage', Page: NLPProcessingPage },
  { name: 'finance/FinancePage', Page: FinancePage },
  { name: 'finance/SalaryPage', Page: SalaryPage },
  { name: 'supply-chain/ProcurementPage', Page: ProcurementPage },
  { name: 'supply-chain/InventoryPage', Page: InventoryPage },
  { name: 'supply-chain/SmartFormPage', Page: SmartFormPage, withApp: true },
  { name: 'supply-chain/FormTemplateBuilder', Page: FormTemplateBuilder },
  { name: 'supply-chain/FormHistory', Page: FormHistory },
  { name: 'customer/CustomerAcquisitionPage', Page: CustomerAcquisitionPage },
  { name: 'customer/NumberDatabasePage', Page: NumberDatabasePage, withContacts: true },
  { name: 'customer/CustomerCarePage', Page: CustomerCarePage },
  { name: 'customer/BrandManagementPage', Page: BrandManagementPage },
  { name: 'customer/CLMPage', Page: CLMPage },
  // 弹窗形态:关闭时恒渲染为空,须先经 store 打开
  {
    name: 'settings/ModelSettings',
    Page: ModelSettings,
    setup: () => useAIModelStore.getState().openModelSettings(),
    teardown: () => useAIModelStore.getState().closeModelSettings(),
  },
]

describe.each(PAGES)('页面渲染冒烟 — $name', ({ Page, withApp, withContacts, setup, teardown }) => {
  afterEach(() => {
    teardown?.()
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('在真实 Provider 树下挂载不抛错、内容区非空、卸载干净', () => {
    setup?.()
    const errors: unknown[][] = []
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      errors.push(args)
    })
    const { container, unmount } = renderWithProviders(<Page />, { withApp, withContacts })
    const text = container.textContent?.trim() ?? ''
    expect(text.length).toBeGreaterThan(20)
    // 渲染期 / effect 内的空引用类异常会经 console.error 上报(被 ErrorBoundary 吞掉时不抛出):
    // 命中崩溃特征即视为失败;act(...) 提示等 React 警告不算
    const fatal = errors.filter((args) => RENDER_CRASH.test(String(args[0])))
    expect(fatal, `console.error 输出:${JSON.stringify(errors.slice(0, 3))}`).toEqual([])
    unmount()
    expect(container.textContent?.trim() ?? '').toBe('')
  })
})
