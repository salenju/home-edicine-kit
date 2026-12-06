import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type {
  KitData,
  Medicine,
  Member,
  Reminder,
  UsageRecord,
} from '@/domain/types'
import { createEmptyKit } from '@/domain/types'
import { loadKit, saveKit, toPlain } from '@/db/dexie'
import { buildTodayDoseSlots } from '@/domain/schedule'
import { medicinesNeedingExpiryAlert } from '@/domain/expiry'
import { useSettingsStore } from './settings'
import { isConfigured, pullRemote, pushLocal } from '@/sync/syncEngine'
import type { SyncStatus } from '@/sync/syncEngine'
import { runNotificationPass } from '@/notify/scheduler'

let pushTimer: ReturnType<typeof setTimeout> | null = null

export const useKitStore = defineStore('kit', () => {
  const kit = ref<KitData>(createEmptyKit())
  const ready = ref(false)
  const syncStatus = ref<SyncStatus>({ state: 'idle' })
  const toast = ref<string | null>(null)

  const members = computed(() => kit.value.members)
  const medicines = computed(() => kit.value.medicines)
  const reminders = computed(() => kit.value.reminders)
  const usageRecords = computed(() =>
    [...kit.value.usageRecords].sort((a, b) => b.takenAt.localeCompare(a.takenAt)),
  )
  const todaySlots = computed(() => buildTodayDoseSlots(kit.value))
  const expiryAlerts = computed(() => medicinesNeedingExpiryAlert(kit.value.medicines))

  function showToast(message: string) {
    toast.value = message
    window.setTimeout(() => {
      if (toast.value === message) toast.value = null
    }, 3200)
  }

  async function persist(markDirty = true) {
    // Clone to plain data BEFORE writing into the reactive ref — IndexedDB
    // cannot structured-clone Vue Proxies (DataCloneError).
    const next = toPlain({
      ...kit.value,
      updatedAt: new Date().toISOString(),
    })
    kit.value = next
    await saveKit(next)
    if (markDirty) {
      const settings = useSettingsStore()
      await settings.update({ pendingSync: true })
      schedulePush()
    }
  }

  function schedulePush() {
    if (pushTimer) clearTimeout(pushTimer)
    pushTimer = setTimeout(() => {
      void pushNow()
    }, 1200)
  }

  async function init() {
    kit.value = await loadKit()
    ready.value = true
    await pullNow()
    await runNotificationPass(kit.value)
  }

  async function replaceKit(data: KitData, opts?: { markDirty?: boolean; sha?: string | null }) {
    const next = toPlain(data)
    kit.value = next
    await saveKit(next)
    const settings = useSettingsStore()
    if (opts?.sha !== undefined) {
      await settings.update({
        lastSyncedSha: opts.sha,
        lastSyncedAt: new Date().toISOString(),
        pendingSync: Boolean(opts.markDirty),
      })
    } else if (opts?.markDirty) {
      await settings.update({ pendingSync: true })
      schedulePush()
    }
  }

  async function pullNow() {
    const settings = useSettingsStore()
    if (!isConfigured(settings.settings)) return
    syncStatus.value = { state: 'syncing', direction: 'pull' }
    try {
      const result = await pullRemote(settings.settings, kit.value)
      if (result.changed) {
        await replaceKit(result.kit, { sha: result.sha, markDirty: false })
        showToast(result.message)
      } else {
        await settings.update({
          lastSyncedSha: result.sha,
          lastSyncedAt: new Date().toISOString(),
        })
      }
      if (settings.settings.pendingSync && result.kit.updatedAt <= kit.value.updatedAt) {
        await pushNow()
      } else {
        syncStatus.value = { state: 'ok', message: result.message }
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : '拉取失败'
      syncStatus.value = { state: 'error', message }
      showToast(message)
    }
  }

  async function pushNow() {
    const settings = useSettingsStore()
    if (!isConfigured(settings.settings)) return
    if (!navigator.onLine) {
      await settings.update({ pendingSync: true })
      syncStatus.value = { state: 'error', message: '离线，稍后同步' }
      return
    }
    syncStatus.value = { state: 'syncing', direction: 'push' }
    try {
      const result = await pushLocal(settings.settings, kit.value)
      await replaceKit(result.kit, { sha: result.sha, markDirty: false })
      syncStatus.value = { state: 'ok', message: result.message }
      showToast(result.message)
    } catch (e) {
      const message = e instanceof Error ? e.message : '推送失败'
      syncStatus.value = { state: 'error', message }
      await settings.update({ pendingSync: true })
      showToast(message)
    }
  }

  async function upsertMember(member: Member) {
    const idx = kit.value.members.findIndex((m) => m.id === member.id)
    const membersList = [...kit.value.members]
    if (idx >= 0) membersList[idx] = member
    else membersList.push(member)
    kit.value = { ...kit.value, members: membersList }
    await persist()
  }

  async function deleteMember(id: string) {
    const hasReminder = kit.value.reminders.some((r) => r.memberId === id)
    const hasRecord = kit.value.usageRecords.some((r) => r.memberId === id)
    if (hasReminder || hasRecord) {
      throw new Error('该成员仍有提醒或服用记录，请先清理后再删除')
    }
    if (kit.value.members.length <= 1) {
      throw new Error('至少保留一位家庭成员')
    }
    kit.value = {
      ...kit.value,
      members: kit.value.members.filter((m) => m.id !== id),
    }
    await persist()
  }

  async function upsertMedicine(medicine: Medicine) {
    const idx = kit.value.medicines.findIndex((m) => m.id === medicine.id)
    const list = [...kit.value.medicines]
    if (idx >= 0) list[idx] = medicine
    else list.push(medicine)
    kit.value = { ...kit.value, medicines: list }
    await persist()
  }

  async function deleteMedicine(id: string) {
    kit.value = {
      ...kit.value,
      medicines: kit.value.medicines.filter((m) => m.id !== id),
      reminders: kit.value.reminders.filter((r) => r.medicineId !== id),
    }
    await persist()
  }

  async function upsertReminder(reminder: Reminder) {
    const idx = kit.value.reminders.findIndex((r) => r.id === reminder.id)
    const list = [...kit.value.reminders]
    if (idx >= 0) list[idx] = reminder
    else list.push(reminder)
    kit.value = { ...kit.value, reminders: list }
    await persist()
  }

  async function deleteReminder(id: string) {
    kit.value = {
      ...kit.value,
      reminders: kit.value.reminders.filter((r) => r.id !== id),
    }
    await persist()
  }

  async function addUsageRecord(record: UsageRecord, deductStock = true) {
    kit.value = {
      ...kit.value,
      usageRecords: [record, ...kit.value.usageRecords],
    }
    if (deductStock) {
      const settings = useSettingsStore()
      if (settings.settings.deductStockOnTake) {
        const qtyMatch = record.dose.match(/(\d+(?:\.\d+)?)/)
        const amount = qtyMatch ? Number(qtyMatch[1]) : 1
        kit.value = {
          ...kit.value,
          medicines: kit.value.medicines.map((m) =>
            m.id === record.medicineId
              ? {
                  ...m,
                  quantity: Math.max(0, Number((m.quantity - amount).toFixed(2))),
                  updatedAt: new Date().toISOString(),
                }
              : m,
          ),
        }
      }
    }
    await persist()
  }

  async function deleteUsageRecord(id: string) {
    kit.value = {
      ...kit.value,
      usageRecords: kit.value.usageRecords.filter((r) => r.id !== id),
    }
    await persist()
  }

  async function markSlotTaken(slotKey: string) {
    const slot = todaySlots.value.find((s) => s.key === slotKey)
    if (!slot || slot.taken) return
    const day = new Date().toISOString().slice(0, 10)
    const takenAt = new Date(`${day}T${slot.time}:00`).toISOString()
    await addUsageRecord({
      id: crypto.randomUUID(),
      memberId: slot.memberId,
      medicineId: slot.medicineId,
      medicineName: slot.medicineName,
      dose: slot.dose,
      takenAt,
      source: 'reminder',
    })
  }

  return {
    kit,
    ready,
    syncStatus,
    toast,
    members,
    medicines,
    reminders,
    usageRecords,
    todaySlots,
    expiryAlerts,
    init,
    replaceKit,
    pullNow,
    pushNow,
    upsertMember,
    deleteMember,
    upsertMedicine,
    deleteMedicine,
    upsertReminder,
    deleteReminder,
    addUsageRecord,
    deleteUsageRecord,
    markSlotTaken,
    showToast,
    persist,
  }
})
