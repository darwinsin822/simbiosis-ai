import { describe, expect, it } from 'vitest'
import { AI_PROVIDER_MAP, AI_PROVIDERS } from '@shared/constants/providers'
import { APP_THEMES } from '@shared/constants/themes'
import {
  githubCloneRepoSchema,
  githubSaveTokenSchema,
  isHostAllowed,
  isLocalhostHttpUrl,
  isValidSafeExternalUrl
} from '@shared/schemas'

describe('Security, themes & URL validation', () => {
  it('registers all four required AI providers with isolated persistent partitions', () => {
    expect(AI_PROVIDERS.map((p) => p.id)).toEqual(['chatgpt', 'claude', 'gemini', 'deepseek'])
    const partitions = new Set(AI_PROVIDERS.map((p) => p.partition))
    expect(partitions.size).toBe(4)
    for (const p of AI_PROVIDERS) {
      expect(p.partition).toBe(`persist:${p.id}`)
      expect(p.url.startsWith('https://')).toBe(true)
    }
  })

  it('provides pure white, dark mode, and dopamine themes', () => {
    const ids = APP_THEMES.map((t) => t.id)
    expect(ids).toContain('white')
    expect(ids).toContain('dark')
    expect(APP_THEMES.filter((t) => t.category === 'dopamina').length).toBeGreaterThanOrEqual(4)
  })

  it('allows only HTTPS official/OAuth hosts inside provider WebContentsView', () => {
    expect(isHostAllowed('https://chatgpt.com/c/123', AI_PROVIDER_MAP.chatgpt.allowedHosts)).toBe(true)
    expect(isHostAllowed('https://accounts.google.com/o/oauth2', AI_PROVIDER_MAP.gemini.allowedHosts)).toBe(true)
    expect(isHostAllowed('http://chatgpt.com', AI_PROVIDER_MAP.chatgpt.allowedHosts)).toBe(false)
    expect(isHostAllowed('https://evil.example.com', AI_PROVIDER_MAP.chatgpt.allowedHosts)).toBe(false)
  })

  it('validates safe external URLs and loopback OpenCode URLs', () => {
    expect(isValidSafeExternalUrl('https://github.com')).toBe(true)
    expect(isValidSafeExternalUrl('javascript:alert(1)')).toBe(false)
    expect(isLocalhostHttpUrl('http://127.0.0.1:4096')).toBe(true)
    expect(isLocalhostHttpUrl('https://example.com')).toBe(false)
  })

  it('validates GitHub token and clone URLs strictly', () => {
    expect(githubSaveTokenSchema.parse({ token: 'ghp_1234567890abcdef' }).token).toBe(
      'ghp_1234567890abcdef'
    )
    expect(() => githubSaveTokenSchema.parse({ token: 'short' })).toThrow()
    expect(
      githubCloneRepoSchema.parse({
        cloneUrl: 'https://github.com/darwinsin822/test.git',
        destinationDir: '/tmp'
      }).cloneUrl
    ).toBe('https://github.com/darwinsin822/test.git')
    expect(() =>
      githubCloneRepoSchema.parse({
        cloneUrl: 'https://evil.example.com/repo.git',
        destinationDir: '/tmp'
      })
    ).toThrow()
  })
})
