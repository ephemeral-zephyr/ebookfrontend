// src/router/index.ts
import { createRouter, createWebHistory } from 'vue-router'
import ReaderView from '@/views/ReaderView.vue'
import Login from '@/views/Login.vue' // 1. 引入
import Register from '@/views/Register.vue' // 1. 引入组件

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
      // :id 表示这是一个动态参数，比如 /reader/1, /reader/5
      // ? 表示 id 是可选的，这样 /reader 也可以匹配（虽然我们逻辑主要靠 / 和 /reader/:id）
      path: '/reader/:id?', 
      name: 'reader',
      component: ReaderView
    },
    {
      path: '/login',
      name: 'login',
      component: Login
    },
    { // 2. 添加新路由
      path: '/register',
      name: 'register',
      component: Register
    },
    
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