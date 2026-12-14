import { describe, expect, it } from 'vitest'
import { AI_PROVIDER_MAP, AI_PROVIDERS, DEFAULT_PROVIDER_IDS } from '@shared/constants/providers'
import { APP_THEMES } from '@shared/constants/themes'
import {
  broadcastPromptSchema,
  githubCloneRepoSchema,
  githubLoginSchema,
  githubSaveTokenSchema,
  isHostAllowed,
  isLocalhostHttpUrl,
  isValidSafeExternalUrl,
  setZoomSchema,
  updateSettingsSchema
} from '@shared/schemas'

describe('Security, providers catalog, themes & ChatHub schemas', () => {
  it('keeps the 4 core providers enabled by default and adds Qwen, Kimi, Perplexity, Grok, etc.', () => {
    const defaults = AI_PROVIDERS.filter((p) => p.defaultEnabled).map((p) => p.id)
    expect(defaults).toEqual(DEFAULT_PROVIDER_IDS)
    expect(defaults).toEqual(['chatgpt', 'claude', 'gemini', 'deepseek'])

    const allIds = AI_PROVIDERS.map((p) => p.id)
    expect(allIds).toContain('qwen')
    expect(allIds).toContain('kimi')
    expect(allIds).toContain('perplexity')
    expect(allIds).toContain('grok')
    expect(allIds).toContain('mistral')
    expect(allIds).toContain('copilot')
    expect(allIds).toContain('huggingchat')

    // Every provider must have a unique isolated persist:* partition and HTTPS URL
    const partitions = new Set(AI_PROVIDERS.map((p) => p.partition))
    expect(partitions.size).toBe(AI_PROVIDERS.length)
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
    expect(isHostAllowed('https://chat.qwen.ai', AI_PROVIDER_MAP.qwen.allowedHosts)).toBe(true)
    expect(isHostAllowed('https://kimi.ai', AI_PROVIDER_MAP.kimi.allowedHosts)).toBe(true)
    expect(isHostAllowed('http://chatgpt.com', AI_PROVIDER_MAP.chatgpt.allowedHosts)).toBe(false)
    expect(isHostAllowed('https://evil.example.com', AI_PROVIDER_MAP.chatgpt.allowedHosts)).toBe(false)
  })

  it('blocks arbitrary binary injection in settings (Splinter #2)', () => {
    expect(updateSettingsSchema.parse({ opencodeBinaryPath: '/opt/OpenCode/opencode' })).toBeTruthy()
    expect(updateSettingsSchema.parse({ antigravityPath: '/home/user/.local/bin/agy' })).toBeTruthy()
    expect(updateSettingsSchema.parse({ opencodeBinaryPath: '' })).toBeTruthy()
    expect(() => updateSettingsSchema.parse({ opencodeBinaryPath: '/bin/sh' })).toThrow()
    expect(() => updateSettingsSchema.parse({ antigravityPath: '/usr/bin/python3' })).toThrow()
    expect(() => updateSettingsSchema.parse({ opencodeBinaryPath: 'relative/opencode' })).toThrow()
  })

  it('validates ChatHub zoom & broadcast schemas', () => {
    expect(setZoomSchema.parse({ providerId: 'qwen', zoomFactor: 1.2 }).zoomFactor).toBe(1.2)
    expect(() => setZoomSchema.parse({ providerId: 'qwen', zoomFactor: 4 })).toThrow()
    expect(
      broadcastPromptSchema.parse({
        providerIds: ['chatgpt', 'claude', 'qwen'],
        prompt: 'Compara estas opciones',
        pressEnter: false
      }).providerIds
    ).toHaveLength(3)
  })

  it('validates GitHub login, token and clone URLs strictly (Splinter #7)', () => {
    expect(githubLoginSchema.parse('darwinsin822')).toBe('darwinsin822')
    expect(() => githubLoginSchema.parse('darwinsin org:evil')).toThrow()
    expect(githubSaveTokenSchema.parse({ token: 'ghp_1234567890abcdef' }).token).toBe(
      'ghp_1234567890abcdef'
    )
    expect(
      githubCloneRepoSchema.parse({
        cloneUrl: 'https://github.com/darwinsin822/test.git',
        destinationDir: '/tmp'
      }).cloneUrl
    ).toBe('https://github.com/darwinsin822/test.git')
    expect(() =>
      githubCloneRepoSchema.parse({
        cloneUrl: 'https://github.com/a/b.git?foo=bar',
        destinationDir: '/tmp'
      })
    ).toThrow()
    expect(() =>
      githubCloneRepoSchema.parse({
        cloneUrl: 'https://evil.example.com/repo.git',
        destinationDir: '/tmp'
      })
    ).toThrow()
    expect(() =>
      githubCloneRepoSchema.parse({
        cloneUrl: 'https://github.com/a/b.git',
        destinationDir: 'relative/path'
      })
    ).toThrow()
    expect(isValidSafeExternalUrl('javascript:alert(1)')).toBe(false)
    expect(isLocalhostHttpUrl('http://127.0.0.1:4096')).toBe(true)
    expect(isLocalhostHttpUrl('https://example.com')).toBe(false)
  })
})
