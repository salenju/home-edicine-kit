import Dexie, { type EntityTable } from 'dexie'
import { toRaw } from 'vue'
import type { KitData, AppSettings } from '@/domain/types'
import { createDefaultSettings, createEmptyKit } from '@/domain/types'

type KitRow = { id: 'current'; data: KitData }
type SettingsRow = { id: 'current'; data: AppSettings }
type NotifyRow = { key: string; at: string }

class MedicineKitDB extends Dexie {
  kit!: EntityTable<KitRow, 'id'>
  settings!: EntityTable<SettingsRow, 'id'>
  notified!: EntityTable<NotifyRow, 'key'>

  constructor() {
    super('home-medicine-kit')
    this.version(1).stores({
      kit: 'id',
      settings: 'id',
      notified: 'key',
    })
  }
}

export const db = new MedicineKitDB()

/** Unwrap Vue Proxies recursively, then JSON-clone for IndexedDB. */
function deepToRaw<T>(value: T): T {
  const raw = toRaw(value) as T
  if (Array.isArray(raw)) {
    return raw.map((item) => deepToRaw(item)) as T
  }
  if (raw && typeof raw === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, nested] of Object.entries(raw as Record<string, unknown>)) {
      out[key] = deepToRaw(nested)
    }
    return out as T
  }
  return raw
}

/** IndexedDB structured clone cannot accept Vue reactive Proxies. */
export function toPlain<T>(data: T): T {
  return JSON.parse(JSON.stringify(deepToRaw(data))) as T
}

export async function loadKit(): Promise<KitData> {
  const row = await db.kit.get('current')
  if (row) return row.data
  const empty = createEmptyKit()
  await db.kit.put({ id: 'current', data: toPlain(empty) })
  return empty
}

export async function saveKit(data: KitData): Promise<void> {
  await db.kit.put({ id: 'current', data: toPlain(data) })
}

export async function loadSettings(): Promise<AppSettings> {
  const defaults = createDefaultSettings()
  const row = await db.settings.get('current')
  if (!row) {
    await db.settings.put({ id: 'current', data: toPlain(defaults) })
    return defaults
  }
  const merged: AppSettings = { ...defaults, ...row.data }
  if (!merged.githubOwner) merged.githubOwner = defaults.githubOwner
  if (!merged.githubRepo) merged.githubRepo = defaults.githubRepo
  if (!merged.githubBranch) merged.githubBranch = defaults.githubBranch
  if (!merged.dataPath) merged.dataPath = defaults.dataPath
  if (JSON.stringify(merged) !== JSON.stringify(row.data)) {
    await db.settings.put({ id: 'current', data: toPlain(merged) })
  }
  return merged
}

export async function saveSettings(data: AppSettings): Promise<void> {
  await db.settings.put({ id: 'current', data: toPlain(data) })
}

export async function wasNotified(key: string): Promise<boolean> {
  return Boolean(await db.notified.get(key))
}

export async function markNotified(key: string): Promise<void> {
  await db.notified.put({ key, at: new Date().toISOString() })
}

export async function pruneOldNotifications(keepDays = 14): Promise<void> {
  const cutoff = Date.now() - keepDays * 24 * 60 * 60 * 1000
  const rows = await db.notified.toArray()
  const stale = rows.filter((row) => new Date(row.at).getTime() < cutoff).map((row) => row.key)
  if (stale.length) await db.notified.bulkDelete(stale)
}
