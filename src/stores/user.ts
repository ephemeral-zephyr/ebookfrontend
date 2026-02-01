// src/stores/user.ts
import { defineStore } from 'pinia'
import { ref } from 'vue'
import http from '@/utils/http'
import router from '@/router'

interface UserInfo {
  id: number
  username: string
}
export const useUserStore = defineStore('user', () => {
  const token = ref(localStorage.getItem('token') || '')
  // 2. 初始化时给一个默认 ID (0 表示未登录/访客)
  const userInfo = ref<UserInfo>({ id: 0, username: '' })

  const login = async (username: string, password: string) => {
    try {
      // 1. 【修改】路径改为 /api/user/login
      // 注意：这里 res 已经是 response.data (即后端返回的 Result 对象)
      const res: any = await http.post('/api/user/login', { username, password })
      
      // 2. 【修改】从 res.data 中提取 token 和 username
      const data = res.data 
      
      token.value = data.token
      // 3. 登录成功后，保存后端返回的 id 和 username
      // 假设后端返回的数据结构是 { id: 1, username: 'admin', token: '...' }
      userInfo.value = {
        id: data.id,        // 👈 关键：这里要接收 ID
        username: data.username
      }
      //userInfo.value.username = data.username // 现在后端会返回 username 了

      localStorage.setItem('token', data.token)
      router.push('/')
      return true
    } catch (error) {
      console.error('登录失败', error)
      throw error // 继续抛出，让 Login.vue 显示错误信息
    }
  }

  const register = async (username: string, password: string) => {
    // 3. 【修改】路径改为 /api/user/register
    await http.post('/api/user/register', { username, password })
  }

  const logout = () => {
    token.value = ''
    userInfo.value = { id: 0, username: '' } // 登出重置
    localStorage.removeItem('token')
    router.push('/login')
  }

  return { token, userInfo, login, register, logout }
})