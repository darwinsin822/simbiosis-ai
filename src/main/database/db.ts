import { mkdirSync } from 'fs'
import { dirname, join } from 'path'
import Database from 'better-sqlite3'
import { runMigrations } from './migrations'

let instance: Database.Database | null = null
let dbPath: string | null = null

export function initDatabase(targetPath: string): Database.Database {
  if (instance && dbPath === targetPath) {
    return instance
  }
  if (instance) {
    instance.close()
    instance = null
  }

  if (targetPath !== ':memory:') {
    mkdirSync(dirname(targetPath), { recursive: true })
  }

  const db = new Database(targetPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.pragma('busy_timeout = 5000')

  runMigrations(db)

  instance = db
  dbPath = targetPath
  return db
}

export function getDatabase(): Database.Database {
  if (!instance) {
    throw new Error('La base de datos no ha sido inicializada.')
  }
  return instance
}

export function getDatabasePath(): string | null {
  return dbPath
}

export async function backupDatabase(destinationDir: string): Promise<string> {
  const db = getDatabase()
  mkdirSync(destinationDir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const backupFile = join(destinationDir, `simbiosis-backup-${stamp}.db`)
  await db.backup(backupFile)
  return backupFile
}

export function closeDatabase(): void {
  if (instance) {
    instance.close()
    instance = null
    dbPath = null
  }
}
