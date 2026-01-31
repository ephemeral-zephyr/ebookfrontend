<script setup lang="ts">
import { ref } from 'vue'
import { useUserStore } from '@/stores/user'

const userStore = useUserStore()

const isRegister = ref(false) // 切换登录/注册模式
const username = ref('')
const password = ref('')
const loading = ref(false)
const errorMsg = ref('')

const handleSubmit = async () => {
  if (!username.value || !password.value) {
    errorMsg.value = '请输入用户名和密码'
    return
  }
  
  loading.value = true
  errorMsg.value = ''
  
  try {
    if (isRegister.value) {
      // 注册逻辑
      await userStore.register(username.value, password.value)
      alert('注册成功，请登录')
      isRegister.value = false // 切换回登录
    } else {
      // 登录逻辑
      await userStore.login(username.value, password.value)
      // 登录成功会自动跳转，不用在这里写 router.push
    }
  } catch (e: any) {
    // 这里需要根据你后端返回的错误结构来显示
    errorMsg.value = e.response?.data?.message || e.message || '操作失败'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="auth-container">
    <div class="auth-box">
      <h2>{{ isRegister ? '注册新账号' : '登录阅读器' }}</h2>
      
      <div class="form-group">
        <label>用户名</label>
        <input v-model="username" type="text" placeholder="请输入用户名">
      </div>
      
      <div class="form-group">
        <label>密码</label>
        <input v-model="password" type="password" placeholder="请输入密码">
      </div>

      <div v-if="errorMsg" class="error-text">{{ errorMsg }}</div>

      <button class="btn-submit" :disabled="loading" @click="handleSubmit">
        {{ loading ? '处理中...' : (isRegister ? '注册' : '登录') }}
      </button>

      <div class="toggle-link" @click="isRegister = !isRegister">
        {{ isRegister ? '已有账号？去登录' : '没有账号？去注册' }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-container { display: flex; justify-content: center; align-items: center; height: 100vh; background: #f0f2f5; }
.auth-box { background: white; padding: 40px; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); width: 100%; max-width: 400px; }
h2 { text-align: center; margin-bottom: 20px; color: #333; }
.form-group { margin-bottom: 15px; }
label { display: block; margin-bottom: 5px; color: #666; font-size: 14px; }
input { width: 100%; padding: 10px; border: 1px solid #ddd; border-radius: 4px; box-sizing: border-box; }
.btn-submit { width: 100%; padding: 12px; background: #1677ff; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 16px; margin-top: 10px; }
.btn-submit:disabled { background: #ccc; cursor: not-allowed; }
.toggle-link { text-align: center; margin-top: 15px; color: #1677ff; cursor: pointer; font-size: 14px; }
.error-text { color: #ff4d4f; font-size: 13px; margin-bottom: 10px; }
</style>