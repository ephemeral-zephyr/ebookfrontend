<script setup lang="ts">
// 引入逻辑 Hook
import { useLogin } from '@/composables/useLogin'
import { useRouter } from 'vue-router'
import { usePasswordReset } from '@/composables/usePasswordReset'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const userStore = useUserStore()

// 一行代码解构所有状态和方法
const { 
  form, 
  loading, 
  errorMsg, 
  showPassword, 
  // 👇 解构新增的两个
  captchaUrl,
  refreshCaptcha,
  handleLogin 
} = useLogin()
const { 
  showResetModal, 
  cooldown, 
  resetForm, 
  openModal,        // 用这个代替 showResetModal = true
  closeModal,       // 用这个代替 showResetModal = false
  sendEmailCode, 
  handleResetSubmit 
} = usePasswordReset()
</script>

<template>
  <div class="flat-container">
    <div class="flat-card">
      <div class="card-header">
        <h1 class="title">欢迎回来</h1>
        <p class="subtitle">E-Book Reader 登录</p>
      </div>

      <div class="form-body" @keyup.enter="handleLogin">
        <div class="input-group">
          <label class="input-label">账号</label>
          <input 
            v-model="form.username" 
            type="text" 
            placeholder="请输入用户名或邮箱"
            class="flat-input"
          >
        </div>
        
        <div class="input-group">
          <label class="input-label">密码</label>
          <div class="password-wrapper">
            <input 
              v-model="form.password" 
              :type="showPassword ? 'text' : 'password'" 
              placeholder="请输入密码"
              class="flat-input"
            >
            <span class="toggle-icon" @click="showPassword = !showPassword">
               <svg v-if="showPassword" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="icon-svg"><path stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
               <svg v-else xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="icon-svg"><path stroke-linecap="round" stroke-linejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" /></svg>
            </span>
          </div>
        </div>

        <div class="input-group">
          <label class="input-label">验证码</label>
          <div class="captcha-wrapper">
            <input 
              v-model="form.code" 
              type="text" 
              placeholder="请输入右侧字符" 
              class="flat-input captcha-input"
              maxlength="5"
            >
            <img :src="captchaUrl" @click="refreshCaptcha" class="captcha-img" alt="验证码" />
          </div>
        </div>

        <div v-if="errorMsg" class="error-banner">{{ errorMsg }}</div>

        <div class="actions">
          <button class="btn-flat primary" :disabled="loading" @click="handleLogin">
            {{ loading ? '登录中...' : '登 录' }}
          </button>
          
          <div class="link-row">
            <span class="forgot-pwd-link" @click="showResetModal = true">忘记密码？</span>
            <span class="divider">|</span>
            <div class="register-link">
              还没有账号？ <a @click="router.push('/register')">免费注册</a>
            </div>
          </div>
        </div>
        
      </div>
    </div>
  </div>

  <div v-if="showResetModal" class="modal-overlay">
    <div class="modal-content">
      <h3>找回密码</h3>
      <div class="form-item">
        <input v-model="resetForm.email" placeholder="请输入注册邮箱" />
      </div>
      <div class="form-item code-row">
        <input v-model="resetForm.code" placeholder="6位验证码" />
        <button class="btn-code" :disabled="cooldown > 0" @click="sendEmailCode">
          {{ cooldown > 0 ? `${cooldown}s后重发` : '获取验证码' }}
        </button>
      </div>
      <div class="form-item">
        <input type="password" v-model="resetForm.newPassword" placeholder="请输入新密码" />
      </div>
      <div class="modal-actions">
        <button class="btn-cancel" @click="showResetModal = false">取消</button>
        <button class="btn-primary" @click="handleResetSubmit">确认重置</button>
      </div>
    </div>
  </div>
</template>

<style scoped>

@import '../style.css'; /* 如果你有通用样式 */

.flat-container { min-height: 100vh; display: flex; justify-content: center; align-items: center; background-color: #f5f7f9; }
.flat-card { width: 100%; max-width: 360px; background: #ffffff; border: 1px solid #e1e4e8; padding: 40px; box-sizing: border-box; }
.card-header { text-align: center; margin-bottom: 30px; }
.title { font-size: 24px; color: #333; margin: 0; font-weight: 500; letter-spacing: 1px; }
.subtitle { color: #999; font-size: 12px; text-transform: uppercase; margin-top: 5px; letter-spacing: 2px; }
.input-group { margin-bottom: 20px; }
.input-label { display: block; font-size: 14px; color: #555; margin-bottom: 8px; font-weight: 500; }
.flat-input { width: 100%; padding: 12px; font-size: 14px; color: #333; background-color: #f8f9fa; border: 1px solid #e1e4e8; border-radius: 4px; outline: none; transition: all 0.2s ease; box-sizing: border-box; }
.flat-input:focus { background-color: #fff; border-color: #333; }
.password-wrapper { position: relative; }
.toggle-icon { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); cursor: pointer; color: #999; display: flex; padding: 4px; }
.toggle-icon:hover { color: #333; }
.icon-svg { width: 20px; height: 20px; }
.error-banner { background-color: #fff1f0; border: 1px solid #ffa39e; color: #d93025; padding: 10px; font-size: 13px; margin-bottom: 20px; border-radius: 4px; text-align: center; }
.actions { display: flex; flex-direction: column; gap: 12px; }
.btn-flat { width: 100%; padding: 12px; font-size: 14px; cursor: pointer; border-radius: 4px; transition: background-color 0.2s; border: none; font-weight: 500; }
.btn-flat.primary { background-color: #333; color: #fff; }
.btn-flat.primary:hover { background-color: #000; }
.btn-flat.primary:disabled { background-color: #ccc; cursor: not-allowed; }
.register-link { text-align: center; font-size: 14px; color: #666; margin-top: 10px; }
.register-link a { color: #333; font-weight: 600; cursor: pointer; text-decoration: underline; }
/* 新增验证码样式 */
.captcha-wrapper {
  display: flex;
  align-items: center;
  gap: 10px;
}

.captcha-input {
  flex: 1; /* 输入框占据剩余空间 */
}

.captcha-img {
  width: 100px; /* 固定宽度 */
  height: 42px; /* 和输入框高度一致 */
  border: 1px solid #e1e4e8;
  border-radius: 4px;
  cursor: pointer;
  object-fit: cover;
}
.captcha-img:hover {
  opacity: 0.8;
}

/* 新增样式：让链接并排显示 */
.link-row {
  display: flex;
  justify-content: center; /* 居中显示 */
  align-items: center;
  margin-top: 15px;
  gap: 10px;
  font-size: 14px;
}

.forgot-pwd-link {
  color: #666;
  cursor: pointer;
}
.forgot-pwd-link:hover {
  color: #1677ff; /* 悬停变色 */
  text-decoration: underline;
}

.divider {
  color: #ddd;
}

.register-link {
  /* 去掉原来的 margin-top，因为现在由 link-row 控制了 */
  margin-top: 0; 
}
/* ... 你原有的样式 ... */

/* 👇👇👇 新增：弹窗相关样式 (必须加，否则弹窗看不见) 👇👇👇 */
.modal-overlay {
  position: fixed;
  top: 0; 
  left: 0; 
  right: 0; 
  bottom: 0;
  background: rgba(0, 0, 0, 0.5); /* 半透明遮罩 */
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000; /* 确保在最上层 */
  backdrop-filter: blur(4px); /* 背景模糊效果 */
}

.modal-content {
  background: #fff;
  padding: 30px;
  border-radius: 8px;
  width: 340px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.15);
}

.modal-content h3 {
  margin-top: 0;
  margin-bottom: 20px;
  text-align: center;
  color: #333;
}

.form-item {
  margin-bottom: 16px;
}

.form-item input {
  width: 100%;
  padding: 10px;
  border: 1px solid #e1e4e8;
  border-radius: 4px;
  box-sizing: border-box;
  outline: none;
}
.form-item input:focus {
  border-color: #333;
}

/* 验证码行样式 */
.code-row {
  display: flex;
  gap: 10px;
}
.btn-code {
  white-space: nowrap;
  padding: 0 12px;
  cursor: pointer;
  background: #f5f5f5;
  border: 1px solid #e1e4e8;
  border-radius: 4px;
  color: #666;
  font-size: 13px;
}
.btn-code:hover {
  background: #e1e1e1;
}
.btn-code:disabled {
  color: #bbb;
  cursor: not-allowed;
  background: #fafafa;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 24px;
}

.btn-primary {
  background: #333;
  color: white;
  border: none;
  padding: 8px 16px;
  border-radius: 4px;
  cursor: pointer;
}
.btn-cancel {
  background: white;
  border: 1px solid #ddd;
  padding: 8px 16px;
  border-radius: 4px;
  cursor: pointer;
}
</style>