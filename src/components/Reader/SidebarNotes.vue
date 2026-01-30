<script setup lang="ts">
import type { Annotation } from '@/composables/types'

// 1. 接收真实数据
defineProps<{
  annotations: Annotation[]
}>()

const emit = defineEmits<{
  (e: 'select', cfi: string): void
  (e: 'remove', id: string): void // 新增删除事件
}>()

// 格式化时间的辅助函数
const formatDate = (ts: number) => {
  return new Date(ts).toLocaleString('zh-CN', {
    month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit'
  })
}
</script>

<template>
  <div class="sidebar-notes">
    <div class="notes-container">
      
      <div v-if="annotations.length === 0" class="empty-state">
        <div class="icon">📝</div>
        <div class="text">暂无标注<br>在正文中选中文字即可高亮</div>
      </div>

      <div v-else class="notes-list">
        <div 
          v-for="note in annotations" 
          :key="note.id" 
          class="note-item"
          @click="emit('select', note.cfi)"
        >
          <div class="note-content">
            <div class="quote-line"></div>
            <div class="text">{{ note.text }}</div>
          </div>
          
          <div class="note-footer">
            <span class="date">{{ formatDate(note.createdAt) }}</span>
            <button class="btn-delete" @click.stop="emit('remove', note.id)">
              删除
            </button>
          </div>
        </div>
      </div>

    </div>
  </div>
</template>

<style scoped>
.sidebar-notes { height: 100%; display: flex; flex-direction: column; background: #fff; }
.notes-container { flex: 1; overflow-y: auto; position: relative; }

/* 空状态 */
.empty-state { position: absolute; top: 40%; left: 50%; transform: translate(-50%, -50%); text-align: center; color: #ccc; }
.empty-state .icon { font-size: 32px; margin-bottom: 8px; opacity: 0.6; }
.empty-state .text { font-size: 12px; line-height: 1.6; }

/* 列表项 */
.notes-list { padding: 10px; }
.note-item { 
  margin-bottom: 12px; 
  padding: 12px; 
  border-radius: 8px; 
  background: #f9f9f9; 
  border: 1px solid #eee; 
  cursor: pointer; 
  transition: all 0.2s; 
}
.note-item:hover { background: #fff; box-shadow: 0 2px 8px rgba(0,0,0,0.05); border-color: #1677ff; }

.note-content { display: flex; gap: 8px; margin-bottom: 8px; }
.quote-line { width: 3px; background: #ffeb3b; border-radius: 2px; flex-shrink: 0; }
.text { font-size: 13px; color: #333; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }

.note-footer { display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: #999; }
.btn-delete { border: none; background: none; color: #ff4d4f; cursor: pointer; padding: 2px 6px; border-radius: 4px; opacity: 0; transition: opacity 0.2s; font-size: 11px; }
.note-item:hover .btn-delete { opacity: 1; }
.btn-delete:hover { background: #fff1f0; }
</style>