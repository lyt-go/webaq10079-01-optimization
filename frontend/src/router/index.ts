import { createRouter, createWebHistory } from 'vue-router'

import Overview from '@/views/Overview.vue'
import WorkbenchView from '@/views/WorkbenchView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'overview', component: Overview },
    { path: '/field-dispatch', name: 'field-dispatch', component: () => import('@/views/FieldDispatch.vue') },
    { path: '/field-inbox', name: 'field-inbox', component: () => import('@/views/FieldInbox.vue') },
    { path: '/field-archive', name: 'field-archive', component: () => import('@/views/FieldArchive.vue') },
    { path: '/:moduleKey', name: 'module', component: WorkbenchView, props: true },
  ],
})

export default router
