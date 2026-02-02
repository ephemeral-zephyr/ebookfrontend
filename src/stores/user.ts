// src/stores/user.ts
import { defineStore } from 'pinia'
import { ref } from 'vue'
import http from '@/utils/http'
import router from '@/router'

interface UserInfo {
  id: number
  username: string
  email: string
  avatar: string
}

export const useUserStore = defineStore('user', () => {
  // 1. 初始化 Token
  const token = ref(localStorage.getItem('token') || '')
  
  // 2. 初始化用户信息 (默认空)
  const userInfo = ref<UserInfo>({ id: 0, username: '', email: '', avatar: '' })

  // --- A. 获取用户信息 (关键修复) ---
  // 页面刷新时调用此方法恢复数据
  const fetchUserInfo = async () => {
    if (!token.value) return
    try {
      // 假设后端接口是 GET /api/user/me 或 /api/user/info
      // 如果你还没有这个接口，请在后端补充，或者暂时用 localStorage 存用户信息
      const res: any = await http.get('/api/user/info') 
      const data = res.data
      
      userInfo.value = {
        id: data.id,
        username: data.username,
        email: data.email || '',
        avatar: data.avatar || ''
      }
    } catch (error) {
      console.error('获取用户信息失败', error)
      // 如果获取失败（比如 token 过期），执行登出
      // logout() 
    }
  }

  // --- B. 登录逻辑 (保持现有逻辑，顺便存一下) ---
  const login = async (username: string, password: string, code: string) => {
    try {
      const res: any = await http.post('/api/user/login', { username, password, code })
      const data = res.data
      
      token.value = data.token
      localStorage.setItem('token', data.token)
      
      // 填充状态
      userInfo.value = {
        id: data.id,
        username: data.username,
        email: data.email || '',
        avatar: data.avatar || ''
      }
      
      router.push('/')
      return true
    } catch (error) {
      console.error('登录失败', error)
      throw error
    }
  }

  // --- C. 更新用户信息 ---
  const updateProfile = async (data: { username?: string, email?: string }) => {
    try {
      // 调用后端更新接口
      await http.put('/api/user/update', data)
      // 更新成功后，同步修改本地状态
      if (data.username) userInfo.value.username = data.username
      if (data.email) userInfo.value.email = data.email
      return true
    } catch (e) {
      console.error('更新失败', e)
      throw e
    }
  }

  // --- D. 上传头像 ---
  const updateAvatar = async (file: File) => {
    try {
      const formData = new FormData()
      formData.append('avatar', file)
      
      // 假设后端接口返回新的头像 URL
      const res: any = await http.post('/api/user/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      
      // 更新本地状态
      if (res.data) {
        userInfo.value.avatar = res.data
      }
      return res.data.avatar
    } catch (e) {
      console.error('头像上传失败', e)
      throw e
    }
  }

  const register = async (username: string, password: string, email: string, avatarFile: File | null, code: string) => {
    // ... (保持你现有的 register 代码不变) ...
    const formData = new FormData()
    formData.append('username', username)
    formData.append('password', password)
    formData.append('email', email)
    formData.append('code', code)
    if (avatarFile) formData.append('avatar', avatarFile)

    const res = await http.post('/api/user/register', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
    return res.data
  }

  const logout = () => {
    token.value = ''
    userInfo.value = { id: 0, username: '', email: '', avatar: '' }
    localStorage.removeItem('token')
    router.push('/login')
  }

  // --- E. 修改密码 ---
  const updatePassword = async (pwdData: { old_pwd: string, new_pwd: string, re_pwd: string }) => {
    try {
      await http.patch('/api/user/updatePwd', pwdData)
      return true
    } catch (e) {
      console.error('修改密码失败', e)
      throw e
    }
  }

  // ★★★ 关键点：如果 store 初始化时有 token 但没用户信息，尝试获取一次
  if (token.value && userInfo.value.id === 0) {
    fetchUserInfo()
  }

  return { 
    token, 
    userInfo, 
    login, 
    register, 
    logout, 
    fetchUserInfo, // 导出
    updateProfile, // 导出
    updateAvatar,   // 导出
    updatePassword
  }
})