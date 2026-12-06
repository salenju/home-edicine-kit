<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import dayjs from 'dayjs'
import { useKitStore } from '@/stores/kit'

const kit = useKitStore()
const { usageRecords, members, medicines } = storeToRefs(kit)

const filterMember = ref('全部')
const filterDay = ref('')

const filtered = computed(() =>
  usageRecords.value.filter((r) => {
    if (filterMember.value !== '全部' && r.memberId !== filterMember.value) return false
    if (filterDay.value && dayjs(r.takenAt).format('YYYY-MM-DD') !== filterDay.value) return false
    return true
  }),
)

const manual = reactive({
  memberId: '',
  medicineId: '',
  dose: '1片',
  takenAt: dayjs().format('YYYY-MM-DDTHH:mm'),
  note: '',
})

watch(
  members,
  (list) => {
    if (!manual.memberId && list[0]) manual.memberId = list[0].id
  },
  { immediate: true },
)

watch(
  medicines,
  (list) => {
    if (!manual.medicineId && list[0]) manual.medicineId = list[0].id
  },
  { immediate: true },
)

async function addManual() {
  const medicine = medicines.value.find((m) => m.id === manual.medicineId)
  if (!manual.memberId || !medicine) {
    kit.showToast('请选择成员和药物')
    return
  }
  await kit.addUsageRecord({
    id: crypto.randomUUID(),
    memberId: manual.memberId,
    medicineId: medicine.id,
    medicineName: medicine.name,
    dose: manual.dose.trim() || '1',
    takenAt: new Date(manual.takenAt).toISOString(),
    source: 'manual',
    note: manual.note.trim() || undefined,
  })
  kit.showToast('已补记')
  manual.note = ''
}

async function remove(id: string) {
  if (!confirm('删除这条记录？库存不会自动回滚。')) return
  await kit.deleteUsageRecord(id)
  kit.showToast('已删除记录')
}

function memberName(id: string) {
  return members.value.find((m) => m.id === id)?.name || '未知成员'
}
</script>

<template>
  <div>
    <h1 class="page-title">服用记录</h1>
    <p class="page-sub">提醒确认与手动补记都会出现在这里。</p>

    <div class="field">
      <label>按成员</label>
      <select v-model="filterMember">
        <option value="全部">全部</option>
        <option v-for="m in members" :key="m.id" :value="m.id">{{ m.name }}</option>
      </select>
    </div>
    <div class="field">
      <label>按日期</label>
      <input v-model="filterDay" type="date" />
    </div>

    <div v-if="!filtered.length" class="empty">暂无记录</div>
    <div v-else class="list" style="margin-bottom: 28px">
      <div v-for="r in filtered" :key="r.id" class="row">
        <div class="row-main">
          <p class="row-title">{{ r.medicineName }} · {{ r.dose }}</p>
          <p class="row-meta">
            {{ memberName(r.memberId) }} ·
            {{ dayjs(r.takenAt).format('YYYY-MM-DD HH:mm') }} ·
            {{ r.source === 'reminder' ? '提醒确认' : '手动补记' }}
            <template v-if="r.note"> · {{ r.note }}</template>
          </p>
        </div>
        <button class="btn btn-danger btn-sm" type="button" @click="remove(r.id)">删除</button>
      </div>
    </div>

    <section class="section">
      <div class="section-head">
        <h2>手动补记</h2>
      </div>
      <div class="field">
        <label>成员</label>
        <select v-model="manual.memberId">
          <option v-for="m in members" :key="m.id" :value="m.id">{{ m.name }}</option>
        </select>
      </div>
      <div class="field">
        <label>药物</label>
        <select v-model="manual.medicineId">
          <option v-for="m in medicines" :key="m.id" :value="m.id">{{ m.name }}</option>
        </select>
      </div>
      <div class="field">
        <label>剂量</label>
        <input v-model="manual.dose" />
      </div>
      <div class="field">
        <label>时间</label>
        <input v-model="manual.takenAt" type="datetime-local" />
      </div>
      <div class="field">
        <label>备注</label>
        <input v-model="manual.note" />
      </div>
      <button class="btn" type="button" :disabled="!medicines.length" @click="addManual">
        保存补记
      </button>
    </section>
  </div>
</template>
