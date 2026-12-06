<script setup lang="ts">
import { reactive, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useKitStore } from '@/stores/kit'
import { MEMBER_COLORS, type Member } from '@/domain/types'

const kit = useKitStore()
const { members } = storeToRefs(kit)

const form = reactive({
  id: '',
  name: '',
  note: '',
  color: MEMBER_COLORS[0],
})

const error = ref('')

function startCreate() {
  form.id = ''
  form.name = ''
  form.note = ''
  form.color = MEMBER_COLORS[Math.floor(Math.random() * MEMBER_COLORS.length)]
  error.value = ''
}

function startEdit(m: Member) {
  form.id = m.id
  form.name = m.name
  form.note = m.note || ''
  form.color = m.color
  error.value = ''
}

async function save() {
  error.value = ''
  if (!form.name.trim()) {
    error.value = '请填写姓名'
    return
  }
  await kit.upsertMember({
    id: form.id || crypto.randomUUID(),
    name: form.name.trim(),
    note: form.note.trim() || undefined,
    color: form.color,
  })
  kit.showToast(form.id ? '成员已更新' : '成员已添加')
  startCreate()
}

async function remove(m: Member) {
  if (!confirm(`删除成员「${m.name}」？`)) return
  try {
    await kit.deleteMember(m.id)
    kit.showToast('已删除成员')
    if (form.id === m.id) startCreate()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '删除失败'
  }
}
</script>

<template>
  <div>
    <h1 class="page-title">家庭成员</h1>
    <p class="page-sub">提醒与服用记录会归属到具体成员。</p>

    <div class="list" style="margin-bottom: 24px">
      <div v-for="m in members" :key="m.id" class="row">
        <div class="row-main">
          <p class="row-title">
            <span class="member-dot" :style="{ background: m.color }" />
            {{ m.name }}
          </p>
          <p class="row-meta">{{ m.note || '无备注' }}</p>
        </div>
        <div class="form-actions" style="margin: 0">
          <button class="btn btn-ghost btn-sm" type="button" @click="startEdit(m)">编辑</button>
          <button class="btn btn-danger btn-sm" type="button" @click="remove(m)">删除</button>
        </div>
      </div>
    </div>

    <h2 style="font-size: 1.05rem">{{ form.id ? '编辑成员' : '添加成员' }}</h2>
    <div class="field">
      <label>姓名</label>
      <input v-model="form.name" placeholder="例如：妈妈" />
    </div>
    <div class="field">
      <label>备注</label>
      <input v-model="form.note" placeholder="可选" />
    </div>
    <div class="field">
      <label>颜色标记</label>
      <div class="color-picker">
        <button
          v-for="c in MEMBER_COLORS"
          :key="c"
          type="button"
          class="color-swatch"
          :class="{ active: form.color === c }"
          :style="{ background: c }"
          @click="form.color = c"
        />
      </div>
    </div>

    <p v-if="error" class="muted" style="color: var(--danger)">{{ error }}</p>

    <div class="form-actions">
      <button class="btn" type="button" @click="save">保存</button>
      <button v-if="form.id" class="btn btn-ghost" type="button" @click="startCreate">
        改为新建
      </button>
      <RouterLink class="btn btn-ghost" to="/settings">返回设置</RouterLink>
    </div>
  </div>
</template>
