<script setup lang="ts">
import { onMounted, ref } from 'vue' // 引入 ref
import { useUserProfile } from '@/composables/useUserProfile'

const emit = defineEmits<{
  (e: 'close'): void
}>()

// 引入 handleAvatarChange
const { userInfo, isEditing, form, toggleEdit, handleSave, initForm, handleAvatarChange } = useUserProfile()

// 引用隐藏的文件输入框
const fileInput = ref<HTMLInputElement | null>(null)

const triggerFileInput = () => {
  fileInput.value?.click()
}

onMounted(() => {
  initForm()
})
</script>

<template>
  <div class="profile-container">
    <div class="profile-header">
      <h2>个人中心</h2>
      <button class="btn-close" @click="emit('close')" title="关闭">
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
    </div>

    <div class="profile-content">
      <div class="avatar-section">
        <img 
          :src="userInfo.avatar || '/default-avatar.png'" 
          class="avatar-large" 
          alt="头像" 
        />
        
        <input 
          type="file" 
          ref="fileInput" 
          style="display: none" 
          accept="image/*"
          @change="handleAvatarChange"
        />
        
        <button class="btn-secondary" @click="triggerFileInput">更换头像</button>
      </div>

      <div class="info-section">
        <div class="info-item">
          <label>用户 ID</label>
          <span class="readonly-text">{{ userInfo.id || '加载中...' }}</span>
        </div>

        <div class="info-item">
          <label>用户名</label>
          <input v-if="isEditing" v-model="form.username" class="input-edit" />
          <span v-else class="readonly-text">{{ userInfo.username || '未设置' }}</span>
        </div>
        
        <div class="info-item">
          <label>邮箱</label>
          <input v-if="isEditing" v-model="form.email" class="input-edit" placeholder="绑定邮箱" />
          <span v-else class="readonly-text">{{ userInfo.email || '未绑定' }}</span>
        </div>

        <div class="action-buttons">
          <button class="btn-primary" @click="isEditing ? handleSave() : toggleEdit()">
            {{ isEditing ? '保存修改' : '编辑资料' }}
          </button>
          <button v-if="isEditing" class="btn-cancel" @click="toggleEdit">取消</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.profile-container {
  padding: 40px;
  max-width: 800px;
  margin: 0 auto;
  height: 100%;
  box-sizing: border-box;
  /* background: #fff; <-- 删除 */
  background: var(--surface-bg); /* ✅ 跟随主题背景 */
  animation: fadeIn 0.3s ease;
  overflow-y: auto;
}

.profile-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 40px;
  /* border-bottom: 1px solid #eee; <-- 删除 */
  border-bottom: 1px solid var(--border-color); /* ✅ 边框变色 */
  padding-bottom: 20px;
}
.profile-header h2 { 
  margin: 0; 
  /* color: #333; <-- 删除 */
  color: var(--text-primary); /* ✅ 标题文字变色 */
}

.btn-close {
  background: none;
  border: none;
  cursor: pointer;
  /* color: #999; <-- 删除 */
  color: var(--text-secondary); /* ✅ 图标颜色 */
  padding: 8px;
  border-radius: 50%;
  transition: background 0.2s;
}
.btn-close:hover { 
  /* background: #f5f5f5; */
  background: var(--hover-bg); /* ✅ 悬停背景 */
  /* color: #333; */
  color: var(--text-primary); /* ✅ 悬停高亮 */
}

.profile-content { display: flex; gap: 60px; flex-wrap: wrap; }

.avatar-large { 
  width: 120px; 
  height: 120px; 
  border-radius: 50%; 
  object-fit: cover; 
  /* border: 1px solid #eee; */
  border: 1px solid var(--border-color); /* ✅ 头像边框 */
  /* background: #f9f9f9; */
  background: var(--hover-bg); /* ✅ 头像底色 */
}

.avatar-section { display: flex; flex-direction: column; align-items: center; gap: 15px; }

.info-section { flex: 1; display: flex; flex-direction: column; gap: 24px; min-width: 300px; }
.info-item { display: flex; flex-direction: column; gap: 8px; }

.info-item label { 
  /* color: #999; */
  color: var(--text-secondary); /* ✅ 标签文字颜色 */
  font-size: 13px; 
  font-weight: 500; 
}

.readonly-text { 
  font-size: 16px; 
  /* color: #333; */
  color: var(--text-primary); /* ✅ 正文颜色 */
  font-weight: 500; 
  padding: 4px 0; 
}

/* 输入框样式特别重要，夜间模式下需要深底浅字 */
.input-edit { 
  padding: 8px 12px; 
  /* border: 1px solid #d9d9d9; */
  border: 1px solid var(--border-color); /* ✅ 边框 */
  border-radius: 6px; 
  font-size: 15px; 
  outline: none; 
  transition: border 0.2s; 
  
  /* ✅ 新增：确保输入框背景和文字适配夜间模式 */
  background: var(--app-bg); 
  color: var(--text-primary);
}
.input-edit:focus { border-color: #1677ff; }

.action-buttons { display: flex; gap: 12px; margin-top: 10px; }

/* 主按钮：为了在夜间模式下对比明显，我们将背景设为 text-primary (黑变白，白变黑)，文字设为 surface-bg */
.btn-primary { 
  padding: 8px 20px; 
  /* background: #333; */
  background: var(--text-primary); /* ✅ */
  /* color: white; */
  color: var(--surface-bg); /* ✅ */
  border: none; 
  border-radius: 6px; 
  cursor: pointer; 
  font-size: 14px; 
  transition: opacity 0.2s; 
}
.btn-primary:hover { 
  /* background: #000; */
  opacity: 0.8; /* ✅ 使用透明度变化，适应两种模式 */
}

.btn-secondary { 
  padding: 6px 12px; 
  /* background: white; */
  background: var(--surface-bg); /* ✅ */
  /* border: 1px solid #d9d9d9; */
  border: 1px solid var(--border-color); /* ✅ */
  border-radius: 6px; 
  cursor: pointer; 
  font-size: 12px; 
  /* color: #666; */
  color: var(--text-secondary); /* ✅ */
}
.btn-secondary:hover { 
  /* border-color: #666; */
  border-color: var(--text-secondary);
  /* color: #333; */
  color: var(--text-primary); 
}

.btn-cancel { 
  padding: 8px 20px; 
  /* background: white; */
  background: var(--surface-bg); /* ✅ */
  /* border: 1px solid #d9d9d9; */
  border: 1px solid var(--border-color); /* ✅ */
  /* color: #666; */
  color: var(--text-secondary); /* ✅ */
  border-radius: 6px; 
  cursor: pointer; 
  font-size: 14px; 
}
.btn-cancel:hover {
  color: var(--text-primary);
  border-color: var(--text-secondary);
}

@keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
</style>