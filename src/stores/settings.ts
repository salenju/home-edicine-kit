import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { AppSettings } from '@/domain/types'
import { createDefaultSettings } from '@/domain/types'
import { loadSettings, saveSettings, toPlain } from '@/db/dexie'

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref<AppSettings>(createDefaultSettings())
  const ready = ref(false)

  async function init() {
    settings.value = await loadSettings()
    ready.value = true
  }

  async function update(partial: Partial<AppSettings>) {
    const next = toPlain({ ...settings.value, ...partial })
    settings.value = next
    await saveSettings(next)
  }

  async function clearToken() {
    await update({ githubToken: '', lastSyncedSha: null, lastSyncedAt: null, pendingSync: false })
  }

  return { settings, ready, init, update, clearToken }
})
