<script setup lang="ts">
import { useRoute } from 'vue-router'

const route = useRoute()

const items = [
  { to: '/', label: '首页', icon: '今', match: ['/'] },
  { to: '/medicines', label: '药箱', icon: '药', match: ['/medicines'] },
  { to: '/records', label: '记录', icon: '记', match: ['/records'] },
  { to: '/settings', label: '设置', icon: '设', match: ['/settings', '/members'] },
]

function isActive(match: string[]) {
  return match.some((m) => (m === '/' ? route.path === '/' : route.path.startsWith(m)))
}
</script>

<template>
  <nav class="bottom-nav" aria-label="主导航">
    <RouterLink
      v-for="item in items"
      :key="item.to"
      :to="item.to"
      :class="{ active: isActive(item.match) }"
    >
      <span class="nav-icon">{{ item.icon }}</span>
      <span>{{ item.label }}</span>
    </RouterLink>
  </nav>
</template>
