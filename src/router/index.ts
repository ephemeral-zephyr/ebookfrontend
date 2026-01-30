import { createRouter, createWebHistory } from 'vue-router'
import ReaderView from '@/views/ReaderView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: ReaderView
    }
    // 不再需要单独的 /bookshelf 路由，状态在 ReaderView 内部消化
  ]
})

export default router