import { describe, expect, it } from 'vitest'
import { classifyDocument } from '@main/services/documentService'

describe('Document classification', () => {
  it('classifies markdown, code, text, pdf and images correctly', () => {
    expect(classifyDocument('/tmp/readme.md')).toEqual({
      kind: 'markdown',
      mimeType: 'text/markdown',
      isReadableText: true
    })
    expect(classifyDocument('/tmp/index.ts').kind).toBe('codigo')
    expect(classifyDocument('/tmp/index.ts').isReadableText).toBe(true)
    expect(classifyDocument('/tmp/notes.txt').kind).toBe('texto')
    expect(classifyDocument('/tmp/manual.pdf')).toEqual({
      kind: 'pdf',
      mimeType: 'application/pdf',
      isReadableText: false
    })
    expect(classifyDocument('/tmp/photo.png')).toEqual({
      kind: 'imagen',
      mimeType: 'image/png',
      isReadableText: false
    })
  })
})
