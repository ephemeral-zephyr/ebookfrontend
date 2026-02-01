// src/stores/user.ts
import { defineStore } from 'pinia'
import { ref } from 'vue'
import http from '@/utils/http'
import router from '@/router'

interface UserInfo {
  id: number
  username: string
  email: string   // 新增
  avatar: string  // 新增
}
export const useUserStore = defineStore('user', () => {
  const token = ref(localStorage.getItem('token') || '')
  // 2. 初始化时给一个默认 ID (0 表示未登录/访客)
  const userInfo = ref<UserInfo>({ id: 0, username: '',email: '', avatar: '' })

  const login = async (username: string, password: string,code: string) => {
    try {
      // 后端 UserLoginDTO 需要加 code 字段，或者这里改 URL传参
      // 建议后端 DTO 加字段，这里直接传对象
      // 1. 【修改】路径改为 /api/user/login
      // 注意：这里 res 已经是 response.data (即后端返回的 Result 对象)
      const res: any = await http.post('/api/user/login', { username, password,code })
      
      // 2. 【修改】从 res.data 中提取 token 和 username
      const data = res.data 
      
      token.value = data.token
      // 3. 登录成功后，保存后端返回的 id 和 username
      // 假设后端返回的数据结构是 { id: 1, username: 'admin', token: '...' }
      userInfo.value = {
        id: data.id,        // 👈 关键：这里要接收 ID
        username: data.username,
        email: data.email || '',     // 如果后端没传，给个空字符串兜底
        avatar: data.avatar || ''    // 同上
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

  // const register = async (username: string, password: string) => {
  //   // 3. 【修改】路径改为 /api/user/register
  //   await http.post('/api/user/register', { username, password })
  // }
  const register = async (username: string, password: string, email: string, avatarFile: File | null, code: string) => {
    // 1. 使用 FormData 构建数据，因为包含文件
    const formData = new FormData()
    formData.append('username', username)
    formData.append('password', password)
    formData.append('email', email)
    formData.append('code', code) // 👈 追加 code
    if (avatarFile) {
      formData.append('avatar', avatarFile)
    }

    // 2. 发送请求 (注意：这里假设后端支持 multipart/form-data)
    // 如果你的后端目前不支持文件，可以先传 null，后续再对接
    const res = await http.post('/api/user/register', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    })
    
    return res.data
  }

  const logout = () => {
    token.value = ''
    userInfo.value = { id: 0, username: '' ,email: '', avatar: ''} // 登出重置
    localStorage.removeItem('token')
    router.push('/login')
  }

  return { token, userInfo, login, register, logout }
})