/**
 * Component Tests: 联系人表单弹窗 ContactFormModal
 * 回归锁定(2026-12-23 单测暴露):标签选项的展示键(ndb.tag.*)此前被直接当作标签值,
 * 导致既有标签不显示为选中、颜色恒回落、落库值是 i18n 键。
 * 覆盖:标签按标签名选中/取消、不同标签取各自颜色、必填校验、保存载荷的 tags 为标签名、
 *      编辑态回显既有标签、取消回调。
 */

import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '@tests/helpers/render'
import { describe, expect, it, vi } from 'vitest'

import { type Contact, TAG_COLORS } from '@/features/customer/pages/number-database-data'
import { ContactFormModal } from '@/features/customer/pages/number-database-modals'

const contact = (over: Partial<Contact> = {}): Contact => ({
  id: 'c-edit',
  name: '张三',
  phone: '138-0000-0000',
  email: 'a@example.com',
  company: '示例公司',
  position: '工程师',
  stage: 'conversion',
  tags: ['VIP', 'techContact'],
  aiScore: 50,
  aiInsights: [],
  starred: false,
  address: '',
  source: '手动录入',
  createdAt: '2026-12-23',
  lastContact: '2026-12-23',
  totalCalls: 0,
  totalValue: 0,
  notes: '',
  riskLevel: 'low',
  ...over,
})

/** zh 文案下 ALL_TAGS 的展示键 → 标签名 */
const LABEL_TO_TAG: Record<string, string> = {
  VIP: 'VIP',
  重点客户: 'keyClient',
  新客户: 'newClient',
  高潜力: 'highPotential',
  待跟进: 'pending',
  休眠: 'dormant',
  决策人: 'decisionMaker',
  技术对接: 'techContact',
  战略合作: 'strategicPartner',
}

const chip = (label: string) => {
  const el = screen.getByRole('button', { name: label })
  return el as HTMLButtonElement
}
/** jsdom 把内联 color 归一成 rgb() 形式 */
const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`
}
const INACTIVE = 'rgba(255, 255, 255, 0.3)'
const fillRequired = () => {
  fireEvent.change(screen.getByPlaceholderText('联系人姓名'), { target: { value: '李四' } })
  fireEvent.change(screen.getByPlaceholderText('138-0000-0000'), {
    target: { value: '139-1111-2222' },
  })
}

describe('ContactFormModal — 标签(展示键 ≠ 标签名 回归)', () => {
  it('九个标签选项齐备;不同标签取各自颜色(不再恒为默认色)', () => {
    renderWithProviders(<ContactFormModal contact={null} onSave={vi.fn()} onClose={vi.fn()} />, {
      withContacts: true,
    })
    expect(Object.keys(LABEL_TO_TAG)).toHaveLength(9)
    const colors = new Set<string>()
    for (const [label, tag] of Object.entries(LABEL_TO_TAG)) {
      const el = chip(label)
      expect(el.style.borderColor, tag).toBe('rgba(255, 255, 255, 0.08)')
      colors.add(TAG_COLORS[tag])
    }
    // 未选中项统一用弱化文字色;色表本身至少 6 种颜色
    for (const label of Object.keys(LABEL_TO_TAG)) {
      expect(chip(label).style.color).toBe(INACTIVE)
    }
    expect(colors.size).toBeGreaterThanOrEqual(6)
  })

  it('点选标签 → 以标签名高亮;再点取消;保存载荷的 tags 是标签名而非 i18n 键', () => {
    const onSave = vi.fn()
    renderWithProviders(<ContactFormModal contact={null} onSave={onSave} onClose={vi.fn()} />, {
      withContacts: true,
    })
    fillRequired()

    fireEvent.click(chip('VIP'))
    const vip = chip('VIP')
    expect(vip.style.color).toBe(rgb(TAG_COLORS.VIP))
    expect(vip.style.borderColor).not.toBe('rgba(255, 255, 255, 0.08)')
    expect(vip.querySelector('svg')).not.toBeNull()

    fireEvent.click(chip('技术对接'))
    expect(chip('技术对接').style.color).toBe(rgb(TAG_COLORS.techContact))

    // 再点 VIP = 取消
    fireEvent.click(chip('VIP'))
    expect(chip('VIP').style.color).toBe(INACTIVE)
    expect(chip('VIP').querySelector('svg')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /新增联系人/ }))
    expect(onSave).toHaveBeenCalledTimes(1)
    const saved = onSave.mock.calls[0][0] as Contact
    expect(saved.tags).toEqual(['techContact'])
    expect(saved.tags.some((t) => String(t).startsWith('ndb.'))).toBe(false)
  })

  it('编辑态:既有标签按标签名回显为选中', () => {
    renderWithProviders(
      <ContactFormModal contact={contact()} onSave={vi.fn()} onClose={vi.fn()} />,
      {
        withContacts: true,
      },
    )
    expect(chip('VIP').style.color).toBe(rgb(TAG_COLORS.VIP))
    expect(chip('技术对接').style.color).toBe(rgb(TAG_COLORS.techContact))
    expect(chip('决策人').style.color).toBe(INACTIVE)
  })
})

describe('ContactFormModal — 校验与动作', () => {
  it('姓名/电话缺一不保存;补齐后保存;取消按钮触发 onClose', () => {
    const onSave = vi.fn()
    const onClose = vi.fn()
    renderWithProviders(<ContactFormModal contact={null} onSave={onSave} onClose={onClose} />, {
      withContacts: true,
    })
    fireEvent.change(screen.getByPlaceholderText('联系人姓名'), { target: { value: '李四' } })
    fireEvent.click(screen.getByRole('button', { name: /新增联系人/ }))
    expect(onSave).not.toHaveBeenCalled()

    fireEvent.change(screen.getByPlaceholderText('138-0000-0000'), {
      target: { value: '139-1111-2222' },
    })
    fireEvent.click(screen.getByRole('button', { name: /新增联系人/ }))
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave.mock.calls[0][0]).toMatchObject({
      name: '李四',
      phone: '139-1111-2222',
      stage: 'acquisition',
    })

    fireEvent.click(screen.getByRole('button', { name: '取消' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('编辑态保存按钮文案为「保存」,载荷保留原 id', () => {
    const onSave = vi.fn()
    renderWithProviders(
      <ContactFormModal contact={contact()} onSave={onSave} onClose={vi.fn()} />,
      {
        withContacts: true,
      },
    )
    fireEvent.click(screen.getByRole('button', { name: /保存/ }))
    expect(onSave.mock.calls[0][0]).toMatchObject({
      id: 'c-edit',
      name: '张三',
      tags: ['VIP', 'techContact'],
    })
  })
})
