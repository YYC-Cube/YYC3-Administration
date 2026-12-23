/**
 * @file tests/helpers/render.tsx
 * @description 共享渲染 harness:为依赖全局 Provider 的组件补齐最小依赖树。
 *   useI18n → I18nProvider;useThemeColors → ThemeSwitcherProvider
 *   (二者在 Provider 外调用即 throw);useApp / useContacts 按需追加。
 *   页面与组件测试统一经 renderWithProviders,避免各处手写 Wrapper 造成依赖漂移。
 * @author YanYuCloudCube Team <admin@0379.email>
 * @tags testing,harness,react
 */

import { render, type RenderOptions } from '@testing-library/react'

import type { ReactElement, ReactNode } from 'react'

import { AppProvider } from '@/app/components/app-context'
import { I18nProvider, type Locale } from '@/app/components/i18n-context'
import { type ThemeMode, ThemeSwitcherProvider } from '@/app/components/theme-switcher-context'
import { ContactsProvider } from '@/features/customer/pages/contacts-context'

/** 与 I18nProvider 的存储键一致(i18n-context 未导出该常量) */
const LOCALE_STORAGE_KEY = 'yyc3_locale'

export interface RenderWithProvidersOptions extends Omit<RenderOptions, 'wrapper'> {
  /** 追加 AppProvider(useApp)。体量较大,仅在组件确实消费 useApp 时开启 */
  withApp?: boolean
  /** 追加 ContactsProvider(useContacts) */
  withContacts?: boolean
  theme?: ThemeMode
  /** 渲染前写入语言偏好(默认沿用 localStorage,首次为 zh) */
  locale?: Locale
}

export function renderWithProviders(ui: ReactElement, options: RenderWithProvidersOptions = {}) {
  const { withApp = false, withContacts = false, theme = 'cyberpunk', locale, ...rest } = options
  if (locale) localStorage.setItem(LOCALE_STORAGE_KEY, locale)

  let tree: ReactNode = ui
  if (withContacts) tree = <ContactsProvider>{tree}</ContactsProvider>
  if (withApp) tree = <AppProvider>{tree}</AppProvider>
  tree = (
    <ThemeSwitcherProvider defaultTheme={theme}>
      <I18nProvider>{tree}</I18nProvider>
    </ThemeSwitcherProvider>
  )

  return render(tree, rest)
}
