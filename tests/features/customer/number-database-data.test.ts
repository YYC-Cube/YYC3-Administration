/**
 * Unit Tests: 客户号牌库数据层 number-database-data
 * 锁定:标签页定义(8 个、id 唯一、图标/颜色齐备)、阶段元信息与 STAGE_KEYS 一致、
 *      标签色表与全量标签一一对应、图表种子数据形态(7 天趋势 / 漏斗单调递减 / 非负值)。
 */

import { describe, expect, it } from 'vitest'

import {
  ALL_TAGS,
  channelData,
  funnelData,
  monthlyRevenue,
  radarData,
  STAGE_KEYS,
  STAGE_META,
  stagePieData,
  TABS,
  TAG_COLORS,
  tagLabelKeyToName,
  weeklyTrend,
} from '@/features/customer/pages/number-database-data'

/** lucide 图标是 forwardRef 对象或函数,二者都是合法的 React 组件类型 */
const isComponentType = (v: unknown) =>
  typeof v === 'function' || (typeof v === 'object' && v !== null && '$$typeof' in v)

describe('number-database-data — 标签页与阶段', () => {
  it('TABS:8 个标签页,id 唯一,均带图标与霓虹色', () => {
    expect(TABS).toHaveLength(8)
    expect(new Set(TABS.map((t) => t.id)).size).toBe(TABS.length)
    for (const tab of TABS) {
      expect(isComponentType(tab.icon), tab.id).toBe(true)
      expect(tab.color, tab.id).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('STAGE_META 覆盖全部 STAGE_KEYS(五个生命周期阶段)', () => {
    expect(STAGE_KEYS).toEqual(['acquisition', 'conversion', 'deal', 'service', 'loyalty'])
    expect(Object.keys(STAGE_META).sort()).toEqual([...STAGE_KEYS].sort())
    for (const key of STAGE_KEYS) {
      expect(isComponentType(STAGE_META[key].icon), key).toBe(true)
      expect(STAGE_META[key].color, key).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('ALL_TAGS 的每个展示键都能映射到 TAG_COLORS 的标签名(含大小写不一致的 VIP)', () => {
    expect(ALL_TAGS).toHaveLength(Object.keys(TAG_COLORS).length)
    expect(new Set(ALL_TAGS).size).toBe(ALL_TAGS.length)
    for (const key of ALL_TAGS) {
      expect(key).toMatch(/^ndb\.tag\./)
      expect(TAG_COLORS[tagLabelKeyToName(key)], key).toBeDefined()
    }
    // 映射结果互不相同、且恰好覆盖整张色表
    const names = ALL_TAGS.map(tagLabelKeyToName)
    expect(new Set(names).size).toBe(names.length)
    expect(names.sort()).toEqual(Object.keys(TAG_COLORS).sort())
    expect(tagLabelKeyToName('ndb.tag.vip')).toBe('VIP')
    // 非标签键原样返回后缀(不抛出)
    expect(tagLabelKeyToName('ndb.tag.unknownTag')).toBe('unknownTag')
    for (const color of Object.values(TAG_COLORS)) expect(color).toMatch(/^#[0-9a-f]{6}$/i)
  })
})

describe('number-database-data — 图表种子数据', () => {
  it('weeklyTrend:7 天,三项数值非负', () => {
    expect(weeklyTrend).toHaveLength(7)
    for (const d of weeklyTrend) {
      expect(d['新客户']).toBeGreaterThanOrEqual(0)
      expect(d['跟进']).toBeGreaterThanOrEqual(0)
      expect(d['成交']).toBeLessThanOrEqual(d['新客户'])
    }
  })

  it('漏斗五级单调递减;饼图/渠道/雷达/月度收入数值合法', () => {
    expect(funnelData.map((f) => f.value)).toEqual(
      funnelData.map((f) => f.value).sort((a, b) => b - a),
    )
    for (let i = 1; i < funnelData.length; i++) {
      expect(funnelData[i].value).toBeLessThan(funnelData[i - 1].value)
    }

    expect(stagePieData).toHaveLength(STAGE_KEYS.length)
    expect(stagePieData.reduce((sum, p) => sum + p.value, 0)).toBeGreaterThan(0)
    expect(channelData.length).toBeGreaterThan(3)
    expect(radarData.every((r) => r.value >= 0 && r.value <= 100)).toBe(true)
    expect(monthlyRevenue.every((m) => m.revenue >= 0 && m.target > 0)).toBe(true)
  })
})
