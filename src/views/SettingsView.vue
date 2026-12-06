<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import dayjs from 'dayjs'
import { useSettingsStore } from '@/stores/settings'
import { useKitStore } from '@/stores/kit'
import { createDefaultSettings } from '@/domain/types'
import { testConnection } from '@/sync/github'
import { getNotifyPermission, requestNotifyPermission } from '@/notify/permissions'

const defaults = createDefaultSettings()
const settingsStore = useSettingsStore()
const kit = useKitStore()
const { settings, ready } = storeToRefs(settingsStore)
const { syncStatus } = storeToRefs(kit)

const tokenInput = ref('')
const showToken = ref(false)
const testing = ref(false)
const testMsg = ref('')
const notifyPerm = ref(getNotifyPermission())

// 进入设置页时回填已保存的令牌（本机 IndexedDB）
watch(
  [ready, () => settings.value.githubToken],
  ([isReady, token]) => {
    if (!isReady) return
    tokenInput.value = token || ''
  },
  { immediate: true },
)

const maskedToken = computed(() => {
  const t = settings.value.githubToken
  if (!t) return '未设置'
  if (t.length <= 8) return '••••••••'
  return `${t.slice(0, 4)}••••${t.slice(-4)}`
})

async function saveField<K extends keyof typeof settings.value>(
  key: K,
  value: (typeof settings.value)[K],
  fallback?: (typeof settings.value)[K],
) {
  const next =
    typeof value === 'string' && !String(value).trim() && fallback !== undefined
      ? fallback
      : typeof value === 'string'
        ? (String(value).trim() as (typeof settings.value)[K])
        : value
  await settingsStore.update({ [key]: next } as Partial<typeof settings.value>)
}

async function saveToken() {
  if (!tokenInput.value.trim()) return
  const token = tokenInput.value.trim()
  await settingsStore.update({ githubToken: token })
  tokenInput.value = token
  kit.showToast('Token 已保存到本机')
}

async function clearToken() {
  if (!confirm('清除本机保存的 GitHub Token？')) return
  await settingsStore.clearToken()
  tokenInput.value = ''
  kit.showToast('已清除 Token')
}

async function testAndSync() {
  testing.value = true
  testMsg.value = ''
  const result = await testConnection(
    settings.value.githubToken,
    settings.value.githubOwner,
    settings.value.githubRepo,
  )
  if (!result.ok) {
    testMsg.value = result.message
    testing.value = false
    return
  }
  testMsg.value = `连接成功：${result.fullName}`
  await kit.pullNow()
  await kit.pushNow()
  testing.value = false
}

async function enableNotify() {
  notifyPerm.value = await requestNotifyPermission()
  kit.showToast(
    notifyPerm.value === 'granted'
      ? '通知权限已开启'
      : notifyPerm.value === 'denied'
        ? '通知权限被拒绝，请在系统设置中开启'
        : '当前环境不支持通知',
  )
}

async function toggleDeduct() {
  await settingsStore.update({ deductStockOnTake: !settings.value.deductStockOnTake })
}
</script>

<template>
  <div>
    <h1 class="page-title">设置</h1>
    <p class="page-sub">同步、通知与家庭成员管理。</p>

    <section class="section">
      <div class="section-head">
        <h2>家庭</h2>
      </div>
      <div class="form-actions">
        <RouterLink class="btn" to="/members">管理家庭成员</RouterLink>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <h2>本地通知</h2>
      </div>
      <p class="muted">
        当前权限：{{
          notifyPerm === 'granted'
            ? '已允许'
            : notifyPerm === 'denied'
              ? '已拒绝'
              : notifyPerm === 'unsupported'
                ? '不支持'
                : '未请求'
        }}
      </p>
      <p class="muted">
        PWA 关页后定时能力受浏览器/系统限制（尤其 iOS）。打开应用时会检查到期提醒。
      </p>
      <button class="btn" type="button" @click="enableNotify">请求通知权限</button>
    </section>

    <section class="section">
      <div class="section-head">
        <h2>服用时扣减库存</h2>
      </div>
      <label class="field-check">
        <input
          type="checkbox"
          :checked="settings.deductStockOnTake"
          @change="toggleDeduct"
        />
        确认服用时从剂量中解析数字并扣减库存
      </label>
    </section>

    <section class="section">
      <div class="section-head">
        <h2>GitHub 同步</h2>
      </div>
      <p class="muted">
        使用私有仓库保存数据文件，全家共用一份药箱。访问令牌只存在本机，不会写入同步文件。
      </p>

      <div class="field">
        <label>用户名 / 组织</label>
        <input
          :value="settings.githubOwner"
          :placeholder="defaults.githubOwner"
          @change="saveField('githubOwner', ($event.target as HTMLInputElement).value, defaults.githubOwner)"
        />
      </div>
      <div class="field">
        <label>私有仓库名</label>
        <input
          :value="settings.githubRepo"
          :placeholder="defaults.githubRepo"
          @change="saveField('githubRepo', ($event.target as HTMLInputElement).value, defaults.githubRepo)"
        />
      </div>
      <div class="field">
        <label>数据路径</label>
        <input
          :value="settings.dataPath"
          :placeholder="defaults.dataPath"
          @change="saveField('dataPath', ($event.target as HTMLInputElement).value, defaults.dataPath)"
        />
      </div>
      <div class="field">
        <label>分支</label>
        <input
          :value="settings.githubBranch"
          :placeholder="defaults.githubBranch"
          @change="saveField('githubBranch', ($event.target as HTMLInputElement).value, defaults.githubBranch)"
        />
      </div>
      <div class="field">
        <label>访问令牌（Fine-grained PAT，只存本机；当前：{{ maskedToken }}）</label>
        <input
          v-model="tokenInput"
          :type="showToken ? 'text' : 'password'"
          autocomplete="off"
          placeholder="粘贴 Fine-grained PAT"
        />
        <label class="field-check" style="margin-bottom: 0; margin-top: 4px">
          <input v-model="showToken" type="checkbox" />
          显示输入内容
        </label>
      </div>

      <div class="form-actions">
        <button class="btn" type="button" :disabled="!tokenInput.trim()" @click="saveToken">
          保存令牌
        </button>
        <button class="btn btn-ghost" type="button" @click="clearToken">清除令牌</button>
        <button
          class="btn btn-ghost"
          type="button"
          :disabled="testing || !settings.githubToken || !settings.githubOwner || !settings.githubRepo"
          @click="testAndSync"
        >
          {{ testing ? '同步中…' : '测试连接并同步' }}
        </button>
        <button class="btn btn-ghost" type="button" @click="kit.pullNow()">立即拉取</button>
        <button class="btn btn-ghost" type="button" @click="kit.pushNow()">立即推送</button>
      </div>

      <p v-if="testMsg" class="muted" style="margin-top: 12px">{{ testMsg }}</p>
      <p class="muted" style="margin-top: 8px">
        同步状态：
        <template v-if="syncStatus.state === 'idle'">空闲</template>
        <template v-else-if="syncStatus.state === 'syncing'">
          正在{{ syncStatus.direction === 'pull' ? '拉取' : '推送' }}…
        </template>
        <template v-else>{{ syncStatus.message }}</template>
      </p>
      <p class="muted">
        目标：{{ settings.githubOwner }}/{{ settings.githubRepo }} @ {{ settings.githubBranch }} /
        {{ settings.dataPath }}
      </p>
      <p class="muted">
        上次同步：
        {{
          settings.lastSyncedAt
            ? dayjs(settings.lastSyncedAt).format('YYYY-MM-DD HH:mm:ss')
            : '尚未同步'
        }}
        <template v-if="settings.pendingSync"> · 有待推送变更</template>
      </p>
    </section>
  </div>
</template>
