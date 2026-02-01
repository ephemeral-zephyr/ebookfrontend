<script setup lang="ts">
// 引入逻辑 Hook
import { useRegister } from '@/composables/useRegister'
import { useRouter } from 'vue-router'

const router = useRouter()

// 一行代码解构所有状态和方法
const { 
  form, 
  loading, 
  errorMsg, 
  showPassword, 
  avatarPreview,
  // 👇 解构新增的两个
  countdown,
  sendEmailCode,
  handleFileChange,
  handleRegister 
} = useRegister()
</script>

<template>
  <div class="flat-container">
    <div class="flat-card">
      <div class="card-header">
        <h1 class="title">创建账号</h1>
        <p class="subtitle">加入 E-Book Reader</p>
      </div>

      <div class="form-body">
        <div class="avatar-upload">
          <input type="file" id="avatarInput" accept="image/*" @change="handleFileChange" hidden>
          <label for="avatarInput" class="avatar-circle">
            <img v-if="avatarPreview" :src="avatarPreview" class="avatar-img" />
            <div v-else class="avatar-placeholder">
              <span class="plus">+</span>
              <span class="text">上传头像</span>
            </div>
          </label>
        </div>

        <div class="input-group">
          <label class="input-label">用户名</label>
          <input v-model="form.username" type="text" placeholder="设置您的用户名" class="flat-input">
        </div>

        <div class="input-group">
          <label class="input-label">邮箱</label>
          <input v-model="form.email" type="email" placeholder="example@mail.com" class="flat-input">
        </div>
        
        <div class="input-group">
          <label class="input-label">邮箱验证码</label>
          <div class="captcha-wrapper">
            <input 
              v-model="form.code" 
              type="text" 
              placeholder="查看邮件输入6位数字" 
              class="flat-input captcha-input"
              maxlength="6"
            >
            
            <button 
              class="btn-send-code"
              :disabled="countdown > 0 || !form.email"
              @click.prevent="sendEmailCode" 
            >
              {{ countdown > 0 ? `${countdown}s后重发` : '获取验证码' }}
            </button>
          </div>
        </div>

        <div class="input-group">
          <label class="input-label">密码</label>
          <div class="password-wrapper">
            <input 
              v-model="form.password" 
              :type="showPassword ? 'text' : 'password'" 
              placeholder="设置登录密码"
              class="flat-input"
            >
            <span class="toggle-icon" @click="showPassword = !showPassword">
              <svg v-if="showPassword" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="icon-svg"><path stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
              <svg v-else xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="icon-svg"><path stroke-linecap="round" stroke-linejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" /></svg>
            </span>
          </div>
        </div>

        <div v-if="errorMsg" class="error-banner">{{ errorMsg }}</div>

        <div class="actions">
          <button class="btn-flat primary" :disabled="loading" @click="handleRegister">
            {{ loading ? '提交中...' : '立即注册' }}
          </button>
          <div class="login-link">
            已有账号？ <a @click="router.push('/login')">直接登录</a>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 同样，样式请直接复用上一次对话中 Register.vue 的 CSS，或者提取到公共 CSS 文件中 */
.flat-container { min-height: 100vh; display: flex; justify-content: center; align-items: center; background-color: #f5f7f9; }
.flat-card { width: 100%; max-width: 400px; background: #fff; border: 1px solid #e1e4e8; padding: 40px; box-sizing: border-box; }
.card-header { text-align: center; margin-bottom: 30px; }
.title { font-size: 24px; margin: 0; font-weight: 500; }
.subtitle { color: #999; font-size: 12px; margin-top: 5px; }
.input-group { margin-bottom: 15px; }
.input-label { font-size: 14px; margin-bottom: 5px; display: block; color: #555; font-weight: 500;}
.flat-input { width: 100%; padding: 10px; border: 1px solid #e1e4e8; background: #f9f9f9; border-radius: 4px; box-sizing: border-box; outline: none; transition: 0.2s;}
.flat-input:focus { background: #fff; border-color: #333; }
.btn-flat.primary { width: 100%; padding: 12px; background: #333; color: #fff; border: none; border-radius: 4px; cursor: pointer; font-weight: 500;}
.btn-flat.primary:disabled { background: #ccc; }
.error-banner { background: #fff1f0; color: #d93025; padding: 10px; margin-bottom: 15px; text-align: center; font-size: 13px; border: 1px solid #ffa39e; border-radius: 4px;}
.password-wrapper { position: relative; }
.toggle-icon { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); cursor: pointer; color: #999; }
.toggle-icon:hover { color: #333; }
.icon-svg { width: 20px; height: 20px; }
.avatar-upload { display: flex; justify-content: center; margin-bottom: 25px; }
.avatar-circle { width: 80px; height: 80px; border-radius: 50%; border: 1px dashed #ccc; background: #f8f9fa; display: flex; align-items: center; justify-content: center; cursor: pointer; overflow: hidden; transition: all 0.2s; }
.avatar-circle:hover { border-color: #333; background: #fff; }
.avatar-img { width: 100%; height: 100%; object-fit: cover; }
.avatar-placeholder { text-align: center; color: #999; display: flex; flex-direction: column; align-items: center;}
.avatar-placeholder .plus { font-size: 24px; line-height: 20px; }
.avatar-placeholder .text { font-size: 10px; margin-top: 2px;}
.login-link { text-align: center; font-size: 14px; color: #666; margin-top: 10px; }
.login-link a { color: #333; font-weight: 600; cursor: pointer; text-decoration: underline; }
.btn-send-code {
  height: 42px;
  width: 100px;
  background: #fff;
  border: 1px solid #333;
  color: #333;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  margin-left: 10px;
  transition: all 0.2s;
}
.btn-send-code:hover:not(:disabled) {
  background: #333;
  color: #fff;
}
.btn-send-code:disabled {
  border-color: #ddd;
  color: #999;
  cursor: not-allowed;
  background: #f5f5f5;
}
</style>