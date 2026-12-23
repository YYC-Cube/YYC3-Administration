/**
 * Unit Tests: 共享联系人状态 ContactsProvider / useContacts
 * 覆盖:Provider 外调用即 throw、初始数据(localStorage 优先,损坏回落种子)、
 *      增/改/删/批量删、软删除回收站(恢复单个/全部/清空、上限 50)、
 *      星标与阶段更新、自动持久化(两把存储键)。
 */

import { act, render, renderHook, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { SharedContact } from '@/features/customer/pages/contacts-context'

import { ContactsProvider, useContacts } from '@/features/customer/pages/contacts-context'

const STORAGE = 'yyc3_contacts'
const DELETED = 'yyc3_contacts_deleted'

const contact = (id: string, over: Partial<SharedContact> = {}): SharedContact => ({
  id,
  name: `联系人${id}`,
  phone: '138-0000-0000',
  email: 'a@example.com',
  company: '示例公司',
  position: '工程师',
  stage: 'acquisition',
  tags: ['newClient'],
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

const read = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null')

/** 渲染一个消费 useContacts 的探针,返回可随时读取的最新上下文 */
function setup(initial?: SharedContact[]) {
  if (initial) localStorage.setItem(STORAGE, JSON.stringify(initial))
  let latest!: ReturnType<typeof useContacts>
  function Probe() {
    latest = useContacts()
    return <div data-testid="probe">{latest.contacts.length}</div>
  }
  const view = render(
    <ContactsProvider>
      <Probe />
    </ContactsProvider>,
  )
  expect(screen.getByTestId('probe')).toHaveTextContent(String(latest.contacts.length))
  return { get: () => latest, unmount: view.unmount }
}

beforeEach(() => {
  localStorage.clear()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('contacts-context — 约束', () => {
  it('useContacts 在 Provider 外调用 → throw', () => {
    renderHook(() => {
      expect(() => useContacts()).toThrow('ContactsProvider')
    })
  })

  it('localStorage 为空 → 回落内置种子联系人', () => {
    const { get } = setup()
    expect(get().contacts.length).toBeGreaterThan(0)
    expect(get().deletedContacts).toEqual([])
    // 首次渲染即把种子写回存储
    expect(read(STORAGE)).toHaveLength(get().contacts.length)
  })

  it('localStorage 有数据 → 以存储为准;JSON 损坏 → 回落种子且不抛出', () => {
    const mine = [contact('m1')]
    const first = setup(mine)
    expect(first.get().contacts.map((c) => c.id)).toEqual(['m1'])
    expect(read(STORAGE)).toEqual(mine)
    first.unmount()

    localStorage.clear()
    localStorage.setItem(STORAGE, '{not json')
    setup()
    expect(read(STORAGE).length).toBeGreaterThan(0)
  })
})

describe('contacts-context — 增改与标记', () => {
  it('addContact 置顶追加并持久化;setContacts 可整体替换', () => {
    const { get } = setup([contact('a1')])
    act(() => get().addContact(contact('a2')))
    expect(get().contacts.map((c) => c.id)).toEqual(['a2', 'a1'])
    expect(read(STORAGE).map((c: SharedContact) => c.id)).toEqual(['a2', 'a1'])

    act(() => get().setContacts([contact('z')]))
    expect(get().contacts.map((c) => c.id)).toEqual(['z'])
  })

  it('updateContact 只合并目标联系人的补丁', () => {
    const { get } = setup([contact('a1'), contact('a2')])
    act(() => get().updateContact('a1', { company: '新公司', starred: true }))
    expect(get().contacts[0]).toMatchObject({
      id: 'a1',
      company: '新公司',
      starred: true,
      name: '联系人a1',
    })
    expect(get().contacts[1]).toMatchObject({ id: 'a2', company: '示例公司', starred: false })
  })

  it('toggleStar 取反;updateStage 更新阶段;未知 id 无副作用', () => {
    const { get } = setup([contact('a1', { starred: true })])
    act(() => get().toggleStar('a1'))
    expect(get().contacts[0].starred).toBe(false)
    act(() => get().toggleStar('a1'))
    expect(get().contacts[0].starred).toBe(true)
    act(() => get().updateStage('a1', 'loyalty'))
    expect(get().contacts[0].stage).toBe('loyalty')

    const before = JSON.stringify(get().contacts)
    act(() => {
      get().toggleStar('missing')
      get().updateStage('missing', 'deal')
      get().updateContact('missing', { name: 'x' })
    })
    expect(JSON.stringify(get().contacts)).toBe(before)
  })
})

describe('contacts-context — 软删除与回收站', () => {
  it('deleteContact:移入回收站(带 deletedAt)并持久化;recoverContact 恢复到列表顶部', () => {
    const { get } = setup([contact('a1', { name: '张三' }), contact('a2')])
    act(() => get().deleteContact('a1'))
    expect(get().contacts.map((c) => c.id)).toEqual(['a2'])
    expect(get().deletedContacts).toHaveLength(1)
    expect(get().deletedContacts[0].contact.name).toBe('张三')
    expect(new Date(get().deletedContacts[0].deletedAt).toString()).not.toBe('Invalid Date')
    expect(read(DELETED)).toHaveLength(1)

    act(() => get().recoverContact('a1'))
    expect(get().contacts.map((c) => c.id)).toEqual(['a1', 'a2'])
    expect(get().deletedContacts).toEqual([])
    expect(read(DELETED)).toEqual([])

    // 恢复不存在的 id:无副作用
    act(() => get().recoverContact('missing'))
    expect(get().contacts).toHaveLength(2)
  })

  it('batchDeleteContacts:一次移除多条;recoverAllContacts 全量恢复;clearDeletedContacts 清空', () => {
    const { get } = setup([contact('a1'), contact('a2'), contact('a3')])
    act(() => get().batchDeleteContacts(['a1', 'a3', 'missing']))
    expect(get().contacts.map((c) => c.id)).toEqual(['a2'])
    expect(
      get()
        .deletedContacts.map((d) => d.contact.id)
        .sort(),
    ).toEqual(['a1', 'a3'])

    act(() => get().recoverAllContacts())
    expect(
      get()
        .contacts.map((c) => c.id)
        .sort(),
    ).toEqual(['a1', 'a2', 'a3'])
    expect(get().deletedContacts).toEqual([])

    act(() => get().deleteContact('a2'))
    act(() => get().clearDeletedContacts())
    expect(get().deletedContacts).toEqual([])
    expect(
      get()
        .contacts.map((c) => c.id)
        .sort(),
    ).toEqual(['a1', 'a3'])

    // 空回收站调用 recoverAllContacts:无副作用
    act(() => get().recoverAllContacts())
    expect(get().contacts).toHaveLength(2)
  })

  it('回收站上限 50:批量删除 55 条后仅保留 50 条(列表次序的前 50)', () => {
    const many = Array.from({ length: 55 }, (_, i) => contact(`c${i}`))
    const { get } = setup(many)
    act(() => get().batchDeleteContacts(many.map((c) => c.id)))
    expect(get().contacts).toEqual([])
    expect(get().deletedContacts).toHaveLength(50)
    // 置顶拼接后 slice(0,50):保留 toDelete(列表次序)的前 50 条
    expect(get().deletedContacts.map((d) => d.contact.id)).toEqual(
      many.slice(0, 50).map((c) => c.id),
    )
    expect(read(DELETED)).toHaveLength(50)
  })

  it('删除不存在的联系人:列表与回收站均不变', () => {
    const { get } = setup([contact('a1')])
    act(() => get().deleteContact('missing'))
    expect(get().contacts).toHaveLength(1)
    expect(get().deletedContacts).toEqual([])
  })
})
