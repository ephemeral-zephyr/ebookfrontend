<script setup lang="ts">
import { onMounted } from 'vue'
import { useUserProfile } from '@/composables/useUserProfile'

const emit = defineEmits<{
  (e: 'close'): void
}>()

const { userInfo, isEditing, form, toggleEdit, handleSave, initForm } = useUserProfile()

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
        <img :src="userInfo.avatar || '/default-avatar.png'" class="avatar-large" alt="头像" />
        <button class="btn-secondary">更换头像</button>
      </div>

      <div class="info-section">
        <div class="info-item">
          <label>用户 ID</label>
          <span class="readonly-text">{{ userInfo.id }}</span>
        </div>

        <div class="info-item">
          <label>用户名</label>
          <input v-if="isEditing" v-model="form.username" class="input-edit" />
          <span v-else class="readonly-text">{{ userInfo.username }}</span>
        </div>
        
        <div class="info-item">
          <label>邮箱</label>
          <span>{{ userInfo.email || '未绑定' }}</span>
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
  background: #fff;
  animation: fadeIn 0.3s ease;
  overflow-y: auto;
}

.profile-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 40px;
  border-bottom: 1px solid #eee;
  padding-bottom: 20px;
}
.profile-header h2 { margin: 0; color: #333; }

.btn-close {
  background: none;
  border: none;
  cursor: pointer;
  color: #999;
  padding: 8px;
  border-radius: 50%;
  transition: background 0.2s;
}
.btn-close:hover { background: #f5f5f5; color: #333; }

.profile-content { display: flex; gap: 60px; flex-wrap: wrap; }

.avatar-large { width: 120px; height: 120px; border-radius: 50%; object-fit: cover; border: 1px solid #eee; background: #f9f9f9; }
.avatar-section { display: flex; flex-direction: column; align-items: center; gap: 15px; }

.info-section { flex: 1; display: flex; flex-direction: column; gap: 24px; min-width: 300px; }
.info-item { display: flex; flex-direction: column; gap: 8px; }
.info-item label { color: #999; font-size: 13px; font-weight: 500; }
.readonly-text { font-size: 16px; color: #333; font-weight: 500; padding: 4px 0; }

.input-edit { padding: 8px 12px; border: 1px solid #d9d9d9; border-radius: 6px; font-size: 15px; outline: none; transition: border 0.2s; }
.input-edit:focus { border-color: #1677ff; }

.action-buttons { display: flex; gap: 12px; margin-top: 10px; }
.btn-primary { padding: 8px 20px; background: #333; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 14px; transition: background 0.2s; }
.btn-primary:hover { background: #000; }
.btn-secondary { padding: 6px 12px; background: white; border: 1px solid #d9d9d9; border-radius: 6px; cursor: pointer; font-size: 12px; color: #666; }
.btn-secondary:hover { border-color: #666; color: #333; }
.btn-cancel { padding: 8px 20px; background: white; border: 1px solid #d9d9d9; color: #666; border-radius: 6px; cursor: pointer; font-size: 14px; }

@keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
</style>