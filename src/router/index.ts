import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('@/views/HomeView.vue'),
      meta: { title: '首页' },
    },
    {
      path: '/medicines',
      name: 'medicines',
      component: () => import('@/views/MedicinesView.vue'),
      meta: { title: '药箱' },
    },
    {
      path: '/medicines/new',
      name: 'medicine-new',
      component: () => import('@/views/MedicineFormView.vue'),
      meta: { title: '添加药物' },
    },
    {
      path: '/medicines/:id',
      name: 'medicine-edit',
      component: () => import('@/views/MedicineFormView.vue'),
      meta: { title: '编辑药物' },
    },
    {
      path: '/records',
      name: 'records',
      component: () => import('@/views/RecordsView.vue'),
      meta: { title: '记录' },
    },
    {
      path: '/members',
      name: 'members',
      component: () => import('@/views/MembersView.vue'),
      meta: { title: '家庭成员' },
    },
    {
      path: '/settings',
      name: 'settings',
      component: () => import('@/views/SettingsView.vue'),
      meta: { title: '设置' },
    },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})

router.afterEach((to) => {
  const title = (to.meta.title as string) || '家庭小药箱'
  document.title = `${title} · 家庭小药箱`
})

export default router
