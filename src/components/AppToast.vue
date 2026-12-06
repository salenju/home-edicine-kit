<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useKitStore } from '@/stores/kit'

const kit = useKitStore()
const { toast } = storeToRefs(kit)
</script>

<template>
  <Transition name="fade">
    <div v-if="toast" class="toast" role="status">{{ toast }}</div>
  </Transition>
</template>
