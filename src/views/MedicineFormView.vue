<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import dayjs from 'dayjs'
import { useKitStore } from '@/stores/kit'
import {
  MEDICINE_CATEGORIES,
  MEDICINE_UNITS,
  type Medicine,
  type Reminder,
} from '@/domain/types'
import { requestNotifyPermission } from '@/notify/permissions'

const route = useRoute()
const router = useRouter()
const kit = useKitStore()
const { medicines, members, reminders } = storeToRefs(kit)

const id = computed(() => route.params.id as string | undefined)
const isNew = computed(() => route.name === 'medicine-new')

const form = reactive({
  name: '',
  strength: '',
  instructions: '',
  quantity: 0,
  unit: '片',
  expiresOn: dayjs().add(1, 'year').format('YYYY-MM-DD'),
  category: '其他',
  note: '',
})

const medicineReminders = computed(() =>
  reminders.value.filter((r) => r.medicineId === id.value),
)

const reminderDraft = reactive({
  memberId: '',
  dose: '1片',
  times: ['08:00'] as string[],
  enabled: true,
  editingId: '' as string,
})

const newTime = ref('12:00')
const error = ref('')

watch(
  [id, medicines],
  () => {
    if (isNew.value) return
    const m = medicines.value.find((x) => x.id === id.value)
    if (!m) return
    form.name = m.name
    form.strength = m.strength || ''
    form.instructions = m.instructions || ''
    form.quantity = m.quantity
    form.unit = m.unit
    form.expiresOn = m.expiresOn
    form.category = m.category
    form.note = m.note || ''
  },
  { immediate: true },
)

watch(
  members,
  (list) => {
    if (!reminderDraft.memberId && list[0]) reminderDraft.memberId = list[0].id
  },
  { immediate: true },
)

async function saveMedicine() {
  error.value = ''
  if (!form.name.trim()) {
    error.value = '请填写药物名称'
    return
  }
  const now = new Date().toISOString()
  const medicine: Medicine = {
    id: isNew.value ? crypto.randomUUID() : (id.value as string),
    name: form.name.trim(),
    strength: form.strength.trim() || undefined,
    instructions: form.instructions.trim() || undefined,
    quantity: Number(form.quantity) || 0,
    unit: form.unit,
    expiresOn: form.expiresOn,
    category: form.category,
    note: form.note.trim() || undefined,
    createdAt: isNew.value
      ? now
      : medicines.value.find((m) => m.id === id.value)?.createdAt || now,
    updatedAt: now,
  }
  await kit.upsertMedicine(medicine)
  kit.showToast(isNew.value ? '已添加药物' : '已保存')
  if (isNew.value) router.replace(`/medicines/${medicine.id}`)
}

async function removeMedicine() {
  if (!id.value) return
  if (!confirm('删除后将同时清除该药的提醒，确定？')) return
  await kit.deleteMedicine(id.value)
  kit.showToast('已删除药物')
  router.replace('/medicines')
}

function addTime() {
  if (!newTime.value) return
  if (!reminderDraft.times.includes(newTime.value)) {
    reminderDraft.times = [...reminderDraft.times, newTime.value].sort()
  }
}

function removeTime(t: string) {
  reminderDraft.times = reminderDraft.times.filter((x) => x !== t)
}

function editReminder(r: Reminder) {
  reminderDraft.editingId = r.id
  reminderDraft.memberId = r.memberId
  reminderDraft.dose = r.dose
  reminderDraft.times = [...r.times]
  reminderDraft.enabled = r.enabled
}

function resetReminderDraft() {
  reminderDraft.editingId = ''
  reminderDraft.dose = '1片'
  reminderDraft.times = ['08:00']
  reminderDraft.enabled = true
  if (members.value[0]) reminderDraft.memberId = members.value[0].id
}

async function saveReminder() {
  if (!id.value) {
    kit.showToast('请先保存药物')
    return
  }
  if (!reminderDraft.memberId || !reminderDraft.times.length) {
    kit.showToast('请选择成员并添加提醒时间')
    return
  }
  await requestNotifyPermission()
  const now = new Date().toISOString()
  const existing = reminders.value.find((r) => r.id === reminderDraft.editingId)
  const reminder: Reminder = {
    id: reminderDraft.editingId || crypto.randomUUID(),
    memberId: reminderDraft.memberId,
    medicineId: id.value,
    dose: reminderDraft.dose.trim() || '1',
    times: [...reminderDraft.times],
    enabled: reminderDraft.enabled,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  }
  await kit.upsertReminder(reminder)
  kit.showToast('提醒已保存')
  resetReminderDraft()
}

async function removeReminder(rid: string) {
  if (!confirm('删除这条提醒？')) return
  await kit.deleteReminder(rid)
  if (reminderDraft.editingId === rid) resetReminderDraft()
}
</script>

<template>
  <div>
    <h1 class="page-title">{{ isNew ? '添加药物' : '编辑药物' }}</h1>
    <p class="page-sub">库存信息全家共用；提醒可绑定具体成员。</p>

    <div class="field">
      <label>药物名称 *</label>
      <input v-model="form.name" placeholder="例如：布洛芬缓释胶囊" />
    </div>
    <div class="field">
      <label>规格 / 剂量说明</label>
      <input v-model="form.strength" placeholder="例如：0.3g/粒" />
    </div>
    <div class="field">
      <label>用法说明</label>
      <input v-model="form.instructions" placeholder="例如：饭后口服" />
    </div>
    <div class="field">
      <label>库存数量</label>
      <input v-model.number="form.quantity" type="number" min="0" step="0.5" />
    </div>
    <div class="field">
      <label>单位</label>
      <select v-model="form.unit">
        <option v-for="u in MEDICINE_UNITS" :key="u" :value="u">{{ u }}</option>
      </select>
    </div>
    <div class="field">
      <label>有效期</label>
      <input v-model="form.expiresOn" type="date" />
    </div>
    <div class="field">
      <label>分类</label>
      <select v-model="form.category">
        <option v-for="c in MEDICINE_CATEGORIES" :key="c" :value="c">{{ c }}</option>
      </select>
    </div>
    <div class="field">
      <label>备注</label>
      <textarea v-model="form.note" placeholder="存放位置、注意事项等" />
    </div>

    <p v-if="error" class="muted" style="color: var(--danger)">{{ error }}</p>

    <div class="form-actions">
      <button class="btn" type="button" @click="saveMedicine">保存</button>
      <button class="btn btn-ghost" type="button" @click="router.back()">返回</button>
      <button
        v-if="!isNew"
        class="btn btn-danger"
        type="button"
        @click="removeMedicine"
      >
        删除
      </button>
    </div>

    <section v-if="!isNew" class="section" style="margin-top: 36px">
      <div class="section-head">
        <h2>用药提醒</h2>
      </div>
      <p class="muted" style="margin-top: -6px; margin-bottom: 14px">
        仅支持本地通知。应用关闭后能否准时提醒取决于系统与浏览器限制。
      </p>

      <div v-if="medicineReminders.length" class="list" style="margin-bottom: 18px">
        <div v-for="r in medicineReminders" :key="r.id" class="row">
          <div class="row-main">
            <p class="row-title">
              {{ members.find((m) => m.id === r.memberId)?.name || '成员' }}
              · {{ r.dose }}
              <span
                class="badge"
                :class="r.enabled ? 'badge-ok' : 'badge-warn'"
                style="margin-left: 6px"
              >
                {{ r.enabled ? '启用' : '停用' }}
              </span>
            </p>
            <p class="row-meta">{{ r.times.join(' / ') }}</p>
          </div>
          <div class="form-actions" style="margin: 0">
            <button class="btn btn-ghost btn-sm" type="button" @click="editReminder(r)">
              编辑
            </button>
            <button class="btn btn-danger btn-sm" type="button" @click="removeReminder(r.id)">
              删
            </button>
          </div>
        </div>
      </div>

      <div class="field">
        <label>{{ reminderDraft.editingId ? '编辑提醒' : '新建提醒' }} · 成员</label>
        <select v-model="reminderDraft.memberId">
          <option v-for="m in members" :key="m.id" :value="m.id">{{ m.name }}</option>
        </select>
      </div>
      <div class="field">
        <label>剂量</label>
        <input v-model="reminderDraft.dose" placeholder="例如：1片" />
      </div>
      <div class="field">
        <label>每日时刻</label>
        <div class="times-editor">
          <span v-for="t in reminderDraft.times" :key="t" class="time-tag">
            {{ t }}
            <button type="button" aria-label="移除" @click="removeTime(t)">×</button>
          </span>
          <input v-model="newTime" type="time" style="width: auto" />
          <button class="btn btn-ghost btn-sm" type="button" @click="addTime">添加时刻</button>
        </div>
      </div>
      <label class="field-check">
        <input v-model="reminderDraft.enabled" type="checkbox" />
        启用提醒
      </label>
      <div class="form-actions">
        <button class="btn" type="button" @click="saveReminder">
          {{ reminderDraft.editingId ? '更新提醒' : '添加提醒' }}
        </button>
        <button
          v-if="reminderDraft.editingId"
          class="btn btn-ghost"
          type="button"
          @click="resetReminderDraft"
        >
          取消编辑
        </button>
      </div>
    </section>
  </div>
</template>
