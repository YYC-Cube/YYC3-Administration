/**
 * Integration Tests: 数据访问层 server/db(PostgreSQL 15 真库)
 * 覆盖:迁移幂等应用、users 小写归一 + 唯一索引、settings/docs 单文档 upsert + 256KB 护栏、
 *      ai-configs CRUD + 单激活约束、chat 会话/消息 + 200 条护栏 + 50 会话护栏、
 *      exportAll 聚合且恒不含 password_hash、属主隔离(他人资源 = 0 行受影响)、
 *      assertUserId 守卫(全部仓储函数首参)、client 拒绝无连接串启动。
 * 仅当 TEST_DATABASE_URL 指向一次性数据库时运行(见 vitest.integration.config.ts);
 * 全部数据挂在随机命名的测试用户下,结束级联清理。口令/密钥材料运行时随机生成。
 * @vitest-environment node
 */

import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'

import { eq, sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

const url = process.env.TEST_DATABASE_URL

type Client = typeof import('@server/db/client')
type Repo = typeof import('@server/db/repositories')
type Schema = typeof import('@server/db/schema')

const hex = (bytes: number) => randomBytes(bytes).toString('hex')

describe.skipIf(!url)('repositories — PostgreSQL 真库矩阵', () => {
  let client: Client
  let repo: Repo
  let tables: Schema
  let pool: { end: () => Promise<void> }
  const userIds: string[] = []

  /** 新建一个随机命名的测试用户(级联清理) */
  async function newUser() {
    const row = await repo.createUser({
      username: `it_${hex(8)}`,
      passwordHash: '$argon2id$' + hex(8),
      displayName: '集成测试',
    })
    userIds.push(row.id)
    return row.id
  }

  const cipher = () => 'iv:tag:' + hex(6)

  beforeAll(async () => {
    // client 在模块加载时读取 DATABASE_URL:先注入一次性连接串再动态加载
    process.env.DATABASE_URL = url
    client = await import('@server/db/client')
    tables = await import('@server/db/schema')
    const { migrate } = await import('drizzle-orm/node-postgres/migrator')
    const migrationsFolder = fileURLToPath(new URL('../../server/db/migrations', import.meta.url))
    await migrate(client.db, { migrationsFolder })
    // 幂等:重复应用不报错、不重复建表
    await migrate(client.db, { migrationsFolder })
    repo = await import('@server/db/repositories')
    pool = client.pool
  }, 60_000)

  afterAll(async () => {
    if (!client) return
    for (const id of userIds) {
      await client.db.delete(tables.users).where(eq(tables.users.id, id))
    }
    await pool.end()
  })

  /** 直查行数,验证"单文档 / 护栏裁剪后"的真实落库形态 */
  const count = async (what: 'settings' | 'docs' | 'messages', id: string): Promise<number> => {
    const n = sql<number>`count(*)::int`
    const query = {
      settings: () =>
        client.db.select({ n }).from(tables.userSettings).where(eq(tables.userSettings.userId, id)),
      docs: () =>
        client.db
          .select({ n })
          .from(tables.userDocuments)
          .where(eq(tables.userDocuments.userId, id)),
      messages: () =>
        client.db
          .select({ n })
          .from(tables.chatMessages)
          .where(eq(tables.chatMessages.sessionId, id)),
    } as const
    return (await query[what]())[0].n
  }

  it('users:用户名小写归一 + 唯一索引;findUserById / findUserByUsername', async () => {
    const name = 'IT_' + hex(6)
    const row = await repo.createUser({
      username: name,
      passwordHash: '$argon2id$' + hex(8),
    })
    userIds.push(row.id)
    expect(row.username).toBe(name.toLowerCase())
    expect((await repo.findUserByUsername(name))[0]?.id).toBe(row.id)
    expect((await repo.findUserById(row.id))?.id).toBe(row.id)
    // 同名再建 → 唯一索引拒绝
    await expect(
      repo.createUser({ username: name, passwordHash: '$argon2id$' + hex(8) }),
    ).rejects.toThrow()
  })

  it('守卫:全部仓储函数首参 userId 缺失/非法 → GuardError(不触达数据库)', async () => {
    const bad = ['', 'not-a-uuid', '1']
    const calls: Array<(uid: string) => Promise<unknown>> = [
      (uid) => repo.findUserById(uid),
      (uid) => repo.getUserSetting(uid),
      (uid) => repo.upsertUserSetting(uid, {}),
      (uid) => repo.getUserDoc(uid, 'task-board'),
      (uid) => repo.upsertUserDoc(uid, 'task-board', {}),
      (uid) => repo.listAiConfigs(uid),
      (uid) =>
        repo.createAiConfig(uid, {
          name: 'n',
          provider: 'openai',
          endpoint: 'https://e.example',
          apiKeyCipher: cipher(),
        }),
      (uid) => repo.updateAiConfig(uid, '00000000-0000-4000-8000-000000000000', { name: 'x' }),
      (uid) => repo.deleteAiConfig(uid, '00000000-0000-4000-8000-000000000000'),
      (uid) => repo.setActiveAiConfig(uid, '00000000-0000-4000-8000-000000000000'),
      (uid) => repo.listChatSessions(uid),
      (uid) => repo.getChatSession(uid, '00000000-0000-4000-8000-000000000000'),
      (uid) => repo.createChatSession(uid, 't'),
      (uid) => repo.deleteChatSession(uid, '00000000-0000-4000-8000-000000000000'),
      (uid) => repo.listChatMessages(uid, '00000000-0000-4000-8000-000000000000'),
      (uid) =>
        repo.appendChatMessage(uid, '00000000-0000-4000-8000-000000000000', {
          role: 'user',
          content: 'x',
        }),
      (uid) => repo.exportAll(uid),
    ]
    for (const uid of bad) {
      for (const call of calls) {
        await expect(call(uid)).rejects.toBeInstanceOf(repo.GuardError)
      }
    }
    expect(calls).toHaveLength(17)
  })

  it('settings:读空 → undefined;upsert 幂等(单行);256KB 护栏;按属主隔离', async () => {
    const me = await newUser()
    const other = await newUser()
    expect(await repo.getUserSetting(me)).toBeUndefined()

    const first = await repo.upsertUserSetting(me, { theme: 'dark' })
    expect(first.data).toEqual({ theme: 'dark' })
    const second = await repo.upsertUserSetting(me, { theme: 'light', n: 1 })
    expect(second.data).toEqual({ theme: 'light', n: 1 })
    expect((await repo.getUserSetting(me))?.data).toEqual({ theme: 'light', n: 1 })
    expect(await count('settings', me)).toBe(1)

    expect(await repo.getUserSetting(other)).toBeUndefined()
    await expect(repo.upsertUserSetting(me, { big: 'x'.repeat(256 * 1024) })).rejects.toThrow(
      '护栏',
    )
    // 恰到上限(256KB 含 JSON 包装)内可通过
    const nearLimit = { big: 'x'.repeat(200 * 1024) }
    expect((await repo.upsertUserSetting(me, nearLimit)).data).toEqual(nearLimit)
  })

  it('docs:按属主 + scope 单文档;跨域/跨用户隔离;256KB 护栏', async () => {
    const me = await newUser()
    const other = await newUser()
    expect(await repo.getUserDoc(me, 'task-board')).toBeUndefined()

    await repo.upsertUserDoc(me, 'task-board', { tasks: [1] })
    await repo.upsertUserDoc(me, 'smart-form', { templates: [2] })
    await repo.upsertUserDoc(other, 'task-board', { tasks: [99] })

    expect((await repo.getUserDoc(me, 'task-board'))?.data).toEqual({ tasks: [1] })
    expect((await repo.getUserDoc(me, 'smart-form'))?.data).toEqual({ templates: [2] })
    expect((await repo.getUserDoc(other, 'task-board'))?.data).toEqual({ tasks: [99] })

    // 同域再写 = 更新而非新增
    await repo.upsertUserDoc(me, 'task-board', { tasks: [1, 2] })
    expect((await repo.getUserDoc(me, 'task-board'))?.data).toEqual({ tasks: [1, 2] })
    expect(await count('docs', me)).toBe(2)

    await expect(
      repo.upsertUserDoc(me, 'task-board', { big: 'x'.repeat(256 * 1024) }),
    ).rejects.toThrow('护栏')
  })

  it('ai-configs:创建/列表/部分更新/删除;单激活约束;他人 = 0 行受影响', async () => {
    const me = await newUser()
    const other = await newUser()
    const a = await repo.createAiConfig(me, {
      name: 'a',
      provider: 'openai',
      endpoint: 'https://a.example',
      apiKeyCipher: cipher(),
      isActive: true,
    })
    expect(a.isActive).toBe(true)

    // 再建一个激活项:事务内先清既有激活(partial unique 不被违反)
    const b = await repo.createAiConfig(me, {
      name: 'b',
      provider: 'ollama',
      endpoint: 'http://b.example',
      apiKeyCipher: cipher(),
      isActive: true,
    })
    let rows = await repo.listAiConfigs(me)
    expect(rows.filter((r) => r.isActive).map((r) => r.id)).toEqual([b.id])
    expect(rows.find((r) => r.id === a.id)?.isActive).toBe(false)

    // 部分更新:只动给出的列
    expect(await repo.updateAiConfig(me, b.id, { name: 'b2' })).toBe(true)
    rows = await repo.listAiConfigs(me)
    expect(rows.find((r) => r.id === b.id)).toMatchObject({
      name: 'b2',
      endpoint: 'http://b.example',
    })

    // 他人:改/删/激活均 = 0 行受影响,数据不变
    expect(await repo.updateAiConfig(other, b.id, { name: 'hijack' })).toBe(false)
    expect(await repo.deleteAiConfig(other, b.id)).toBe(false)
    expect(await repo.setActiveAiConfig(other, a.id)).toBe(false)
    expect(await repo.listAiConfigs(other)).toEqual([])
    expect((await repo.listAiConfigs(me)).find((r) => r.id === b.id)?.name).toBe('b2')

    // 激活切换:全用户至多一条激活
    expect(await repo.setActiveAiConfig(me, a.id)).toBe(true)
    rows = await repo.listAiConfigs(me)
    expect(rows.filter((r) => r.isActive).map((r) => r.id)).toEqual([a.id])

    expect(await repo.deleteAiConfig(me, a.id)).toBe(true)
    expect((await repo.listAiConfigs(me)).map((r) => r.id)).toEqual([b.id])
  })

  it('chat:会话创建/读取/列表(updatedAt 倒序)/删除;他人 = 查无、删不掉', async () => {
    const me = await newUser()
    const other = await newUser()
    const s = await repo.createChatSession(me, '第一个')
    expect(s.title).toBe('第一个')
    expect(await repo.getChatSession(me, s.id)).toMatchObject({ id: s.id })

    expect(await repo.getChatSession(other, s.id)).toBeUndefined()
    expect(await repo.deleteChatSession(other, s.id)).toBe(false)

    await repo.createChatSession(me, '第二个')
    const list = await repo.listChatSessions(me)
    expect(list.map((x) => x.title)).toEqual(['第二个', '第一个'])
    expect(await repo.listChatSessions(other)).toEqual([])

    expect(await repo.deleteChatSession(me, s.id)).toBe(true)
    expect(await repo.getChatSession(me, s.id)).toBeUndefined()
  })

  it('chat:消息 seq 单调递增;他人会话 → null;200 条护栏裁剪最旧', async () => {
    const me = await newUser()
    const other = await newUser()
    const s = await repo.createChatSession(me, '消息')

    // 他人会话:不建消息、直接 null(路由层回 404)
    expect(await repo.appendChatMessage(other, s.id, { role: 'user', content: 'x' })).toBeNull()

    const first = await repo.appendChatMessage(me, s.id, { role: 'user', content: 'm1' })
    expect(first?.seq).toBe(1)
    const second = await repo.appendChatMessage(me, s.id, { role: 'assistant', content: 'm2' })
    expect(second?.seq).toBe(2)

    // 补到恰好 200 条:不裁剪
    for (let i = 3; i <= 200; i++) {
      await repo.appendChatMessage(me, s.id, { role: 'user', content: `m${i}` })
    }
    let messages = await repo.listChatMessages(me, s.id)
    expect(messages).toHaveLength(200)
    expect(messages[0]?.seq).toBe(1)

    // 第 201 条 → 最旧一条(seq=1)被裁剪
    const last = await repo.appendChatMessage(me, s.id, { role: 'user', content: 'm201' })
    expect(last?.seq).toBe(201)
    messages = await repo.listChatMessages(me, s.id)
    expect(messages).toHaveLength(200)
    expect(messages[0]?.seq).toBe(2)
    expect(messages[199]?.content).toBe('m201')

    // 冗余属主列:他人按 (userId, sessionId) 读消息恒为空
    expect(await repo.listChatMessages(other, s.id)).toEqual([])
    expect(await count('messages', s.id)).toBe(200)
  }, 60_000)

  it('chat:50 会话护栏——满则淘汰最旧', async () => {
    const me = await newUser()
    const ids: string[] = []
    for (let i = 0; i < 50; i++) {
      ids.push((await repo.createChatSession(me, `s${i}`)).id)
    }
    expect(await repo.listChatSessions(me)).toHaveLength(50)

    const extra = await repo.createChatSession(me, 'overflow')
    const list = await repo.listChatSessions(me)
    expect(list).toHaveLength(50)
    expect(list.map((s) => s.id)).toContain(extra.id)
    // 最旧(第一个创建)被淘汰,其余保留
    expect(list.map((s) => s.id)).not.toContain(ids[0])
    expect(list.filter((s) => ids.slice(1).includes(s.id))).toHaveLength(49)
    expect(await repo.getChatSession(me, ids[0])).toBeUndefined()
  }, 60_000)

  it('exportAll:聚合 settings/aiConfigs/chatSessions(含消息);恒不含 password_hash', async () => {
    const me = await newUser()
    const other = await newUser()
    await repo.upsertUserSetting(me, { exported: true })
    const cfg = await repo.createAiConfig(me, {
      name: 'exp',
      provider: 'custom',
      endpoint: 'https://e.example',
      apiKeyCipher: cipher(),
    })
    const s = await repo.createChatSession(me, '导出会话')
    await repo.appendChatMessage(me, s.id, { role: 'user', content: '导出消息' })

    const data = await repo.exportAll(me)
    expect(data.version).toBe(1)
    expect(typeof data.exportedAt).toBe('string')
    expect(data.settings).toEqual({ exported: true })
    expect(data.aiConfigs.map((c) => c.id)).toContain(cfg.id)
    const session = data.chatSessions.find((x) => x.id === s.id)
    expect(session?.messages.map((m) => m.content)).toEqual(['导出消息'])

    const serialized = JSON.stringify(data)
    expect(serialized).not.toContain('passwordHash')
    expect(serialized).not.toContain('password_hash')

    // 他人导出不含本用户任何数据
    const otherData = JSON.stringify(await repo.exportAll(other))
    expect(otherData).not.toContain(cfg.id)
    expect(otherData).not.toContain(s.id)
  })

  it('client:DATABASE_URL 缺失 → 拒绝加载(无默认凭据回落)', async () => {
    const saved = process.env.DATABASE_URL
    delete process.env.DATABASE_URL
    try {
      // 清空模块注册表,强制重新执行 client 的模块级守卫
      vi.resetModules()
      await expect(import('@server/db/client')).rejects.toThrow('DATABASE_URL 未配置')
    } finally {
      process.env.DATABASE_URL = saved
    }
  })
})
