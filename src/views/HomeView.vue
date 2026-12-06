<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useKitStore } from '@/stores/kit'
import { expiryLabel } from '@/domain/expiry'

const kit = useKitStore()
const { todaySlots, expiryAlerts, ready, medicines, members } = storeToRefs(kit)

const pending = computed(() => todaySlots.value.filter((s) => !s.taken))
const doneCount = computed(() => todaySlots.value.filter((s) => s.taken).length)

async function take(slotKey: string) {
  await kit.markSlotTaken(slotKey)
  kit.showToast('已记录服用')
}
</script>

<template>
  <div v-if="ready">
    <p class="muted" style="margin-bottom: 0">家庭用药管理</p>
    <h1 class="hero-brand">家庭小药箱</h1>
    <p class="page-sub">
      {{ members.length }} 位成员 · {{ medicines.length }} 种药物
      <template v-if="todaySlots.length">
        · 今日已服 {{ doneCount }}/{{ todaySlots.length }}
      </template>
    </p>

    <section class="section">
      <div class="section-head">
        <h2>今日待服</h2>
        <RouterLink class="muted" to="/medicines">管理提醒</RouterLink>
      </div>

      <div v-if="!todaySlots.length" class="empty">
        今天没有用药提醒。可在药物详情中为成员设置每日提醒。
      </div>

      <div v-else class="list">
        <div v-for="slot in todaySlots" :key="slot.key" class="row">
          <div class="row-main">
            <p class="row-title">
              {{ slot.time }} · {{ slot.medicineName }}
              <span v-if="slot.taken" class="badge badge-ok" style="margin-left: 6px">已服</span>
            </p>
            <p class="row-meta">{{ slot.memberName }} · {{ slot.dose }}</p>
          </div>
          <button
            v-if="!slot.taken"
            class="btn btn-sm"
            type="button"
            @click="take(slot.key)"
          >
            已服用
          </button>
        </div>
      </div>

      <p v-if="pending.length" class="muted" style="margin-top: 10px">
        还剩 {{ pending.length }} 次待确认
      </p>
    </section>

    <section class="section">
      <div class="section-head">
        <h2>药箱健康</h2>
        <RouterLink class="muted" to="/medicines">查看药箱</RouterLink>
      </div>

      <div v-if="!expiryAlerts.length" class="empty">暂无过期或临期药物，状态良好。</div>

      <div v-else class="list">
        <RouterLink
          v-for="item in expiryAlerts"
          :key="item.medicine.id"
          class="row"
          :to="`/medicines/${item.medicine.id}`"
        >
          <div class="row-main">
            <p class="row-title">{{ item.medicine.name }}</p>
            <p class="row-meta">有效期 {{ item.medicine.expiresOn }}</p>
          </div>
          <span
            class="badge"
            :class="item.level === 'expired' || item.level === 'today' ? 'badge-danger' : 'badge-warn'"
          >
            {{ expiryLabel(item.level) }}
          </span>
        </RouterLink>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <h2>快捷入口</h2>
      </div>
      <div class="form-actions">
        <RouterLink class="btn" to="/medicines/new">添加药物</RouterLink>
        <RouterLink class="btn btn-ghost" to="/members">家庭成员</RouterLink>
        <RouterLink class="btn btn-ghost" to="/records">服用记录</RouterLink>
      </div>
    </section>
  </div>
</template>
