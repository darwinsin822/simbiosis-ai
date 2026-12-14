import { chmodSync, existsSync, mkdirSync } from 'fs'
import { dirname, join } from 'path'
import Database from 'better-sqlite3'
import { runMigrations } from './migrations'

let instance: Database.Database | null = null
let dbPath: string | null = null

function chmodIfExists(filePath: string, mode: number): void {
  try {
    if (existsSync(filePath)) {
      chmodSync(filePath, mode)
    }
  } catch {
    // Best-effort on filesystems without POSIX permissions
  }
}

export function initDatabase(targetPath: string): Database.Database {
  if (instance && dbPath === targetPath) {
    return instance
  }
  if (instance) {
    instance.close()
    instance = null
  }

  if (targetPath !== ':memory:') {
    mkdirSync(dirname(targetPath), { recursive: true, mode: 0o700 })
  }

  const db = new Database(targetPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.pragma('secure_delete = ON')
  db.pragma('busy_timeout = 5000')

  runMigrations(db)

  if (targetPath !== ':memory:') {
    chmodIfExists(targetPath, 0o600)
    chmodIfExists(`${targetPath}-wal`, 0o600)
    chmodIfExists(`${targetPath}-shm`, 0o600)
  }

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
  mkdirSync(destinationDir, { recursive: true, mode: 0o700 })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const backupFile = join(destinationDir, `simbiosis-backup-${stamp}.db`)
  await db.backup(backupFile)

  // Security (Splinter): never persist encrypted/stored credentials inside backup files
  const backupDb = new Database(backupFile)
  try {
    backupDb.pragma('secure_delete = ON')
    const tableExists = backupDb
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='secure_secrets'")
      .get()
    if (tableExists) {
      backupDb.prepare('DELETE FROM secure_secrets').run()
    }
    backupDb.exec('VACUUM')
  } finally {
    backupDb.close()
  }

  chmodIfExists(backupFile, 0o600)
  return backupFile
}

export function closeDatabase(): void {
  if (instance) {
    instance.close()
    instance = null
    dbPath = null
  }
}
