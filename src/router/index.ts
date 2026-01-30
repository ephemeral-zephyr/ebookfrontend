import { createRouter, createWebHistory } from 'vue-router'
// 1. 引入新页面
import ReaderView from '@/views/ReaderView.vue'
import BookshelfView from '@/views/BookshelfView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: BookshelfView // 首页改为书架
    },
    {
      // 2. 阅读页增加 :id 参数 (例如 /read/1)
      path: '/read/:id', 
      name: 'reader',
      component: ReaderView
    }
  ]
})

export default router