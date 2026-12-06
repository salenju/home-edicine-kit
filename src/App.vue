<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import BottomNav from '@/components/BottomNav.vue'
import AppToast from '@/components/AppToast.vue'
import { useKitStore } from '@/stores/kit'
import { useSettingsStore } from '@/stores/settings'
import { runNotificationPass } from '@/notify/scheduler'

const kit = useKitStore()
const settings = useSettingsStore()

let tickTimer: ReturnType<typeof setInterval> | null = null

async function bootstrap() {
  await settings.init()
  await kit.init()
}

function onVisible() {
  if (document.visibilityState === 'visible') {
    void kit.pullNow()
    void runNotificationPass(kit.kit)
  }
}

function onOnline() {
  void kit.pushNow()
}

onMounted(async () => {
  await bootstrap()
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('online', onOnline)
  tickTimer = setInterval(() => {
    void runNotificationPass(kit.kit)
  }, 60_000)
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', onVisible)
  window.removeEventListener('online', onOnline)
  if (tickTimer) clearInterval(tickTimer)
})
</script>

<template>
  <div class="app-shell">
    <RouterView v-slot="{ Component }">
      <Transition name="fade" mode="out-in">
        <component :is="Component" />
      </Transition>
    </RouterView>
  </div>
  <BottomNav />
  <AppToast />
</template>
