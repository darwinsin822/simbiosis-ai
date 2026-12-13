import { existsSync, readFileSync, statSync } from 'fs'
import { basename, extname } from 'path'
import {
  IMAGE_DOCUMENT_EXTENSIONS,
  MAX_DOCUMENT_SIZE_BYTES,
  TEXT_DOCUMENT_EXTENSIONS
} from '@shared/constants/providers'
import type { DocumentKind } from '@shared/types'

const CODE_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.sh', '.bash', '.sql',
  '.html', '.css', '.scss', '.go', '.rs', '.java', '.c', '.cpp', '.h', '.hpp', '.json', '.yaml', '.yml', '.toml', '.xml'
])

export function classifyDocument(filePath: string): {
  kind: DocumentKind
  mimeType: string
  isReadableText: boolean
} {
  const ext = extname(filePath).toLowerCase()
  if (ext === '.md' || ext === '.markdown') {
    return { kind: 'markdown', mimeType: 'text/markdown', isReadableText: true }
  }
  if (ext === '.pdf') {
    return { kind: 'pdf', mimeType: 'application/pdf', isReadableText: false }
  }
  if (IMAGE_DOCUMENT_EXTENSIONS.has(ext)) {
    return {
      kind: 'imagen',
      mimeType: ext === '.svg' ? 'image/svg+xml' : `image/${ext.replace('.', '')}`,
      isReadableText: ext === '.svg'
    }
  }
  if (CODE_EXTENSIONS.has(ext)) {
    return { kind: 'codigo', mimeType: 'text/plain', isReadableText: true }
  }
  if (ext === '.txt' || ext === '.csv' || TEXT_DOCUMENT_EXTENSIONS.has(ext)) {
    return { kind: 'texto', mimeType: 'text/plain', isReadableText: true }
  }
  return { kind: 'otro', mimeType: 'application/octet-stream', isReadableText: false }
}

export function inspectFileForImport(filePath: string): {
  name: string
  filePath: string
  mimeType: string
  kind: DocumentKind
  sizeBytes: number
  isReadableText: boolean
} {
  if (!existsSync(filePath)) {
    throw new Error(`El archivo no existe: ${filePath}`)
  }
  const stats = statSync(filePath)
  if (!stats.isFile()) {
    throw new Error(`La ruta no es un archivo regular: ${filePath}`)
  }
  if (stats.size > MAX_DOCUMENT_SIZE_BYTES) {
    throw new Error(
      `El archivo supera el límite permitido de ${Math.round(MAX_DOCUMENT_SIZE_BYTES / (1024 * 1024))} MB.`
    )
  }
  const info = classifyDocument(filePath)
  return {
    name: basename(filePath),
    filePath,
    mimeType: info.mimeType,
    kind: info.kind,
    sizeBytes: stats.size,
    isReadableText: info.isReadableText
  }
}

export function readTextDocumentSafely(filePath: string, isReadableText: boolean): string {
  if (!isReadableText) {
    throw new Error('Este formato binario no admite lectura automática de texto.')
  }
  if (!existsSync(filePath)) {
    throw new Error('El archivo original ya no se encuentra en la ruta registrada.')
  }
  const stats = statSync(filePath)
  if (stats.size > 2 * 1024 * 1024) {
    // Cap preview/copy text at 2 MB to avoid freezing renderer memory
    const content = readFileSync(filePath, 'utf-8').slice(0, 200_000)
    return `${content}\n\n[Contenido truncado a los primeros 200.000 caracteres por límite de memoria]`
  }
  return readFileSync(filePath, 'utf-8')
}
