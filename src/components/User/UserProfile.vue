<script setup lang="ts">
// ... (你的 script 代码保持不变，记得确保 useUserProfile.ts 里的报错已修复) ...
import { onMounted, ref } from 'vue'
import { useUserProfile } from '@/composables/useUserProfile'
import { useUserStore } from '@/stores/user'

const emit = defineEmits<{ (e: 'close'): void }>()
const userStore = useUserStore()
const { userInfo, isEditing, form, toggleEdit, handleSave, initForm, handleAvatarChange,
        showPwdModal, pwdForm, openPwdModal, closePwdModal, handleUpdatePwd, handleDeleteAccount 
      } = useUserProfile(userStore, emit)

const fileInput = ref<HTMLInputElement | null>(null)
const triggerFileInput = () => fileInput.value?.click()

onMounted(() => initForm())
</script>

<template>
  <div class="profile-layout">
    <header class="profile-header">
      <div class="header-left">
        <h2>个人中心</h2>
        <span class="header-subtitle">管理您的个人资料与安全设置</span>
      </div>
      <button class="btn-close" @click="emit('close')" title="关闭">
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
    </header>

    <div class="profile-scroll-area">
      <section class="card hero-card">
        <div class="avatar-wrapper" @click="triggerFileInput">
          <img :src="userInfo.avatar || '/default-avatar.png'" class="avatar-img" alt="头像" />
          <div class="avatar-overlay">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
          </div>
        </div>
        <div class="hero-info">
          <h3 class="user-name">{{ userInfo.username || '未命名用户' }}</h3>
          <p class="user-id">UID: {{ userInfo.id }}</p>
        </div>
        <input type="file" ref="fileInput" style="display: none" accept="image/*" @change="handleAvatarChange" />
      </section>

      <section class="card info-card">
        <div class="card-header">
          <h4>基本信息</h4>
          <button v-if="!isEditing" class="btn-text" @click="toggleEdit">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
            编辑
          </button>
        </div>

        <div class="form-grid">
          <div class="form-group">
            <label>用户名</label>
            <input v-if="isEditing" v-model="form.username" class="input-field" />
            <div v-else class="text-value">{{ userInfo.username || '-' }}</div>
          </div>
          
          <div class="form-group">
            <label>绑定邮箱</label>
            <input v-if="isEditing" v-model="form.email" class="input-field" placeholder="未绑定" />
            <div v-else class="text-value">{{ userInfo.email || '未绑定' }}</div>
          </div>
        </div>

        <div v-if="isEditing" class="form-actions">
          <button class="btn-secondary" @click="toggleEdit">取消</button>
          <button class="btn-primary" @click="handleSave">保存修改</button>
        </div>
      </section>

      <section class="card security-card">
        <div class="card-header">
          <h4>账号安全</h4>
        </div>
        <div class="security-item">
          <div class="sec-info">
            <span class="sec-title">登录密码</span>
            <span class="sec-desc">定期修改密码可以保护账号安全</span>
          </div>
          <button class="btn-outlined" @click="openPwdModal">修改</button>
        </div>
      </section>

      <section class="danger-area">
        <div class="danger-box">
          <div class="danger-info">
            <span class="danger-title">注销账号</span>
            <p>此操作不可恢复，您的所有书籍、笔记和进度将被永久删除。</p>
          </div>
          <button class="btn-danger" @click="handleDeleteAccount">注销账号</button>
        </div>
      </section>
    </div>

    <div v-if="showPwdModal" class="modal-backdrop" @click.self="closePwdModal">
      <div class="modal-panel">
        <div class="modal-header">
          <h3>修改密码</h3>
          <button class="btn-icon-close" @click="closePwdModal">×</button>
        </div>
        <div class="modal-body">
          <div class="input-group">
            <label>原密码</label>
            <input type="password" v-model="pwdForm.old_pwd" placeholder="验证身份" />
          </div>
          <div class="input-group">
            <label>新密码</label>
            <input type="password" v-model="pwdForm.new_pwd" placeholder="6位以上字符" />
          </div>
          <div class="input-group">
            <label>确认新密码</label>
            <input type="password" v-model="pwdForm.re_pwd" placeholder="再次输入" />
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn-secondary" @click="closePwdModal">取消</button>
          <button class="btn-primary" @click="handleUpdatePwd">确认修改</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* --- 全局布局 --- */
.profile-layout {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--app-bg); /* 底色更深一点，突出卡片 */
  color: var(--text-primary);
  position: relative;
}

/* 顶部栏 */
.profile-header {
  padding: 24px 32px;
  background: var(--surface-bg);
  border-bottom: 1px solid var(--border-color);
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-shrink: 0;
}
.header-left h2 { margin: 0; font-size: 20px; font-weight: 600; }
.header-subtitle { font-size: 13px; color: var(--text-secondary); margin-top: 4px; display: block; }

.btn-close {
  background: transparent; border: none; cursor: pointer;
  color: var(--text-secondary); padding: 8px; border-radius: 8px;
  transition: all 0.2s;
}
.btn-close:hover { background: var(--hover-bg); color: var(--text-primary); }

/* 滚动区域 */
.profile-scroll-area {
  flex: 1;
  overflow-y: auto;
  padding: 32px;
  max-width: 800px; /* 限制最大宽度，阅读体验更好 */
  margin: 0 auto;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

/* --- 卡片通用样式 --- */
.card {
  background: var(--surface-bg);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.02);
}
.card-header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 20px;
}
.card-header h4 { margin: 0; font-size: 16px; font-weight: 600; }

/* 1. Hero 卡片 (头像区) */
.hero-card {
  display: flex; align-items: center; gap: 24px;
}
.avatar-wrapper {
  position: relative; width: 80px; height: 80px; cursor: pointer;
}
.avatar-img {
  width: 100%; height: 100%; border-radius: 50%; object-fit: cover;
  border: 2px solid var(--surface-bg);
  box-shadow: 0 0 0 2px var(--border-color);
}
.avatar-overlay {
  position: absolute; inset: 0; background: rgba(0,0,0,0.4); border-radius: 50%;
  display: flex; align-items: center; justify-content: center; opacity: 0; transition: opacity 0.2s;
}
.avatar-wrapper:hover .avatar-overlay { opacity: 1; }
.hero-info .user-name { margin: 0 0 4px 0; font-size: 20px; }
.hero-info .user-id { margin: 0; color: var(--text-secondary); font-size: 13px; font-family: monospace; }

/* 2. 表单区域 */
.form-grid {
  display: grid; grid-template-columns: 1fr 1fr; gap: 24px;
}
.form-group label {
  display: block; font-size: 13px; color: var(--text-secondary); margin-bottom: 8px;
}
.text-value { font-size: 15px; font-weight: 500; padding: 8px 0; }
.input-field {
  width: 100%; padding: 8px 12px; border-radius: 6px;
  border: 1px solid var(--border-color);
  background: var(--app-bg); color: var(--text-primary);
  font-size: 14px; box-sizing: border-box; outline: none; transition: border 0.2s;
}
.input-field:focus { border-color: #409EFF; }

.form-actions {
  margin-top: 24px; display: flex; justify-content: flex-end; gap: 12px;
}

/* 3. 安全设置 */
.security-item {
  display: flex; justify-content: space-between; align-items: center;
  padding: 16px; background: var(--app-bg); border-radius: 8px;
}
.sec-info { display: flex; flex-direction: column; gap: 4px; }
.sec-title { font-weight: 500; font-size: 14px; }
.sec-desc { font-size: 12px; color: var(--text-secondary); }

/* 4. 危险区域 */
.danger-area {
  margin-top: 20px;
}
.danger-box {
  border: 1px dashed #ff4d4f;
  background: rgba(255, 77, 79, 0.05);
  border-radius: 12px; padding: 20px;
  display: flex; justify-content: space-between; align-items: center;
}
.danger-title { color: #ff4d4f; font-weight: 600; font-size: 14px; display: block; margin-bottom: 4px;}
.danger-info p { margin: 0; font-size: 12px; color: var(--text-secondary); }

/* --- 按钮样式 --- */
.btn-primary {
  background: var(--text-primary); color: var(--surface-bg);
  border: none; padding: 8px 20px; border-radius: 6px; cursor: pointer; font-size: 14px;
}
.btn-primary:hover { opacity: 0.9; }

.btn-secondary {
  background: var(--surface-bg); border: 1px solid var(--border-color); color: var(--text-primary);
  padding: 8px 20px; border-radius: 6px; cursor: pointer; font-size: 14px;
}
.btn-secondary:hover { background: var(--hover-bg); }

.btn-text {
  background: none; border: none; color: #409EFF; cursor: pointer; font-size: 14px;
  display: flex; align-items: center; gap: 4px;
}
.btn-text:hover { text-decoration: underline; }

.btn-outlined {
  background: transparent; border: 1px solid var(--border-color); color: var(--text-primary);
  padding: 6px 16px; border-radius: 6px; cursor: pointer; font-size: 13px;
}
.btn-outlined:hover { border-color: var(--text-primary); }

.btn-danger {
  background: #ff4d4f; color: white; border: none;
  padding: 8px 20px; border-radius: 6px; cursor: pointer; font-size: 14px;
  transition: background 0.2s;
}
.btn-danger:hover { background: #ff7875; }

/* --- 弹窗样式 --- */
.modal-backdrop {
  position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 2000;
  display: flex; align-items: center; justify-content: center;
  backdrop-filter: blur(4px);
}
.modal-panel {
  background: var(--surface-bg); width: 400px; border-radius: 12px;
  box-shadow: 0 10px 25px rgba(0,0,0,0.1); border: 1px solid var(--border-color);
  animation: slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}
.modal-header {
  padding: 16px 24px; border-bottom: 1px solid var(--border-color);
  display: flex; justify-content: space-between; align-items: center;
}
.modal-header h3 { margin: 0; font-size: 16px; }
.btn-icon-close { background: none; border: none; font-size: 24px; cursor: pointer; color: var(--text-secondary); }

.modal-body { padding: 24px; display: flex; flex-direction: column; gap: 16px; }
.input-group label { display: block; margin-bottom: 8px; font-size: 13px; color: var(--text-secondary); }
.input-group input { 
  width: 100%; padding: 10px; border-radius: 6px; 
  border: 1px solid var(--border-color); background: var(--app-bg); color: var(--text-primary);
  box-sizing: border-box; outline: none;
}
.input-group input:focus { border-color: #409EFF; }

.modal-footer {
  padding: 16px 24px; border-top: 1px solid var(--border-color);
  display: flex; justify-content: flex-end; gap: 12px;
}

@keyframes slideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }

/* 移动端适配 */
@media (max-width: 600px) {
  .profile-scroll-area { padding: 20px; }
  .form-grid { grid-template-columns: 1fr; }
  .hero-card { flex-direction: column; text-align: center; }
  .danger-box { flex-direction: column; gap: 16px; text-align: center; }
}
</style>