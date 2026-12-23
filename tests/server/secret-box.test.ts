/**
 * Unit Tests: 静态加密盒 server/crypto/secret-box(P5/M1-2)
 * 覆盖:AES-256-GCM 往返、密文格式(iv:tag:ct)、随机 IV、防篡改(AuthTag)、
 *      格式非法、主密钥缺失拒算、密钥来源优先级与轮换隔离。
 * 密钥材料运行时随机生成(源码无字面量,过硬编码凭据门)。
 */

import { randomBytes } from 'node:crypto'

import { decryptSecret, encryptSecret } from '@server/crypto/secret-box'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const saved = { data: process.env.DATA_ENC_KEY, jwt: process.env.JWT_SECRET }
const newKey = () => randomBytes(32).toString('hex')

/** 显式设置密钥来源(undefined = 删除该变量) */
function useKeys({ data, jwt }: { data?: string; jwt?: string }) {
  delete process.env.DATA_ENC_KEY
  delete process.env.JWT_SECRET
  if (data) process.env.DATA_ENC_KEY = data
  if (jwt) process.env.JWT_SECRET = jwt
}

beforeEach(() => {
  useKeys({ jwt: newKey() })
})

afterEach(() => {
  useKeys({ data: saved.data, jwt: saved.jwt })
})

describe('secret-box — AES-256-GCM 往返', () => {
  it('encrypt → decrypt 还原明文(含 CJK / emoji / 空串)', () => {
    for (const plain of ['sk-plain-value', '中文密钥材料 🔐', '', 'a'.repeat(500)]) {
      expect(decryptSecret(encryptSecret(plain))).toBe(plain)
    }
  })

  it('密文格式为 base64(iv 12B):base64(tag 16B):base64(ct),不含明文', () => {
    const cipher = encryptSecret('sk-never-in-ciphertext')
    const [iv, tag, ct] = cipher.split(':')
    expect(cipher.split(':')).toHaveLength(3)
    expect(Buffer.from(iv, 'base64')).toHaveLength(12)
    expect(Buffer.from(tag, 'base64')).toHaveLength(16)
    expect(Buffer.from(ct, 'base64')).toHaveLength('sk-never-in-ciphertext'.length)
    expect(cipher).not.toContain('sk-never-in-ciphertext')
  })

  it('同一明文两次加密密文不同(随机 IV),均可还原', () => {
    const a = encryptSecret('same-plaintext')
    const b = encryptSecret('same-plaintext')
    expect(a).not.toBe(b)
    expect(decryptSecret(a)).toBe('same-plaintext')
    expect(decryptSecret(b)).toBe('same-plaintext')
  })
})

describe('secret-box — 完整性与密钥隔离', () => {
  it('密文被篡改 → 解密抛错(GCM 认证失败)', () => {
    const [iv, tag, ct] = encryptSecret('tamper-me').split(':')
    const buf = Buffer.from(ct, 'base64')
    buf[0] ^= 0x01
    expect(() => decryptSecret(`${iv}:${tag}:${buf.toString('base64')}`)).toThrow()
  })

  it('AuthTag 被篡改 → 解密抛错', () => {
    const [iv, tag, ct] = encryptSecret('tamper-tag').split(':')
    const buf = Buffer.from(tag, 'base64')
    buf[15] ^= 0xff
    expect(() => decryptSecret(`${iv}:${buf.toString('base64')}:${ct}`)).toThrow()
  })

  it('IV 被篡改 → 解密抛错', () => {
    const [iv, tag, ct] = encryptSecret('tamper-iv').split(':')
    const buf = Buffer.from(iv, 'base64')
    buf[0] ^= 0xff
    expect(() => decryptSecret(`${buf.toString('base64')}:${tag}:${ct}`)).toThrow()
  })

  it('格式非法(段数不足 / 空串)→ 抛出「密文格式非法」', () => {
    expect(() => decryptSecret('only-two:parts')).toThrow('密文格式非法')
    expect(() => decryptSecret('')).toThrow('密文格式非法')
  })

  it('DATA_ENC_KEY 与 JWT_SECRET 均缺失 → 拒绝加解密(不静默回落弱密钥)', () => {
    useKeys({})
    expect(() => encryptSecret('x')).toThrow('均未配置')
    expect(() => decryptSecret('aGVsbG8=:aGVsbG8=:aGVsbG8=')).toThrow('均未配置')
  })

  it('DATA_ENC_KEY 优先于 JWT_SECRET;换 DATA_ENC_KEY 后旧密文不可解(轮换隔离)', () => {
    const keyA = newKey()
    useKeys({ data: keyA, jwt: newKey() })
    const cipher = encryptSecret('rotate-me')
    expect(decryptSecret(cipher)).toBe('rotate-me')

    // 仅移除 DATA_ENC_KEY(回落 JWT_SECRET)→ 密钥不同,旧密文不可解
    useKeys({ jwt: newKey() })
    expect(() => decryptSecret(cipher)).toThrow()

    // 换成另一把 DATA_ENC_KEY → 同样不可解;换回原钥匙恢复
    useKeys({ data: newKey(), jwt: newKey() })
    expect(() => decryptSecret(cipher)).toThrow()
    useKeys({ data: keyA, jwt: newKey() })
    expect(decryptSecret(cipher)).toBe('rotate-me')
  })
})
