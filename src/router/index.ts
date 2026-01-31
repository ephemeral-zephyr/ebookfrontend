// src/router/index.ts
import { createRouter, createWebHistory } from 'vue-router'
import ReaderView from '@/views/ReaderView.vue'
import Login from '@/views/Login.vue' // 1. 引入

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: ReaderView,
      meta: { requiresAuth: true } // 2. 标记需要登录
    },
    {
      path: '/login',
      name: 'login',
      component: Login
    }
  ]
})

// 3. 全局前置守卫
router.beforeEach((to, from, next) => {
  const token = localStorage.getItem('token')
  
  if (to.meta.requiresAuth && !token) {
    // 如果要去的地方需要登录，且没有 token，转到 login
    next('/login')
  } else {
    // 否则放行
    next()
  }
})

export default router