<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useKitStore } from '@/stores/kit'
import { MEDICINE_CATEGORIES } from '@/domain/types'
import { getExpiryLevel, expiryLabel } from '@/domain/expiry'

const kit = useKitStore()
const { medicines } = storeToRefs(kit)

const q = ref('')
const category = ref('全部')
const expiryFilter = ref<'全部' | '临期' | '过期'>('全部')

const filtered = computed(() => {
  return medicines.value
    .filter((m) => {
      if (q.value && !m.name.includes(q.value.trim())) return false
      if (category.value !== '全部' && m.category !== category.value) return false
      const level = getExpiryLevel(m.expiresOn)
      if (expiryFilter.value === '过期' && level !== 'expired') return false
      if (expiryFilter.value === '临期' && !['d30', 'd7', 'd1', 'today'].includes(level)) return false
      return true
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'zh'))
})

function badgeClass(expiresOn: string) {
  const level = getExpiryLevel(expiresOn)
  if (level === 'ok') return 'badge-ok'
  if (level === 'expired' || level === 'today') return 'badge-danger'
  return 'badge-warn'
}
</script>

<template>
  <div>
    <h1 class="page-title">药箱</h1>
    <p class="page-sub">共用库存 · 搜索、筛选与编辑</p>

    <div class="field">
      <input v-model="q" type="search" placeholder="搜索药名" />
    </div>

    <div class="chip-row" style="margin-bottom: 10px">
      <button
        class="chip"
        :class="{ active: category === '全部' }"
        type="button"
        @click="category = '全部'"
      >
        全部
      </button>
      <button
        v-for="c in MEDICINE_CATEGORIES"
        :key="c"
        class="chip"
        :class="{ active: category === c }"
        type="button"
        @click="category = c"
      >
        {{ c }}
      </button>
    </div>

    <div class="chip-row" style="margin-bottom: 18px">
      <button
        v-for="f in (['全部', '临期', '过期'] as const)"
        :key="f"
        class="chip"
        :class="{ active: expiryFilter === f }"
        type="button"
        @click="expiryFilter = f"
      >
        {{ f }}
      </button>
    </div>

    <div class="form-actions" style="margin-bottom: 16px">
      <RouterLink class="btn" to="/medicines/new">添加药物</RouterLink>
    </div>

    <div v-if="!filtered.length" class="empty">没有匹配的药物</div>

    <div v-else class="list">
      <RouterLink
        v-for="m in filtered"
        :key="m.id"
        class="row"
        :to="`/medicines/${m.id}`"
      >
        <div class="row-main">
          <p class="row-title">{{ m.name }}</p>
          <p class="row-meta">
            {{ m.category }} · 库存 {{ m.quantity }}{{ m.unit }}
            <template v-if="m.strength"> · {{ m.strength }}</template>
          </p>
        </div>
        <span class="badge" :class="badgeClass(m.expiresOn)">
          {{ expiryLabel(getExpiryLevel(m.expiresOn)) }}
        </span>
      </RouterLink>
    </div>
  </div>
</template>
