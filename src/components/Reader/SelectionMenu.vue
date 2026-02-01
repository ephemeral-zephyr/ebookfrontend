<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'

const props = defineProps<{
  x: number
  y: number
  visible: boolean
  // 【新增】模式：create=新建, edit=编辑
  mode: 'create' | 'edit' 
}>()

const emit = defineEmits<{
  (e: 'select-color', color: string): void
  (e: 'copy'): void
  (e: 'close'): void
  // 【新增】编辑模式的事件
  (e: 'delete'): void
  (e: 'edit-note'): void
}>()

const colors = ['#ffeb3b', '#a5d6a7', '#90caf9', '#ffcc80', '#ef9a9a']
const menuRef = ref<HTMLElement | null>(null)

const handleClickOutside = (e: MouseEvent) => {
  if (!props.visible) return
  if (menuRef.value && menuRef.value.contains(e.target as Node)) return
  emit('close')
}

onMounted(() => {
  window.addEventListener('mousedown', handleClickOutside)
})

onUnmounted(() => {
  window.removeEventListener('mousedown', handleClickOutside)
})
</script>

<template>
  <div 
    v-if="visible"
    ref="menuRef"
    class="selection-menu"
    :style="{ top: y + 'px', left: x + 'px' }"
    @mousedown.stop 
    @click.stop
  >
    <div v-if="mode === 'create'" class="menu-content">
      <div class="color-row">
        <div 
          v-for="c in colors" 
          :key="c" 
          class="color-dot"
          :style="{ background: c }"
          @click="emit('select-color', c)"
        ></div>
      </div>
      <div class="divider"></div>
      <div class="action-btn" @click="emit('copy')" title="复制">📋</div>
    </div>

    <div v-else class="menu-content">
      <div class="action-btn" @click="emit('delete')" title="删除" style="color: #ff4d4f;">
        🗑️ 删除
      </div>
      <div class="divider"></div>
      <div class="action-btn" @click="emit('edit-note')" title="写笔记">
        📝 笔记
      </div>
      <div class="divider"></div>
      <div class="action-btn" @click="emit('copy')" title="复制">📋</div>
    </div>

  </div>
</template>

<style scoped>
/* 样式稍作调整，让布局更通用 */
.selection-menu {
  position: fixed; 
  z-index: 1000; 
  /* background: #fff; <-- 删除 */
  background: var(--surface-bg); /* ✅ 跟随主题 */
  border-radius: 8px; 
  /* box-shadow: 0 4px 12px rgba(0,0,0,0.15); <-- 删除 */
  box-shadow: var(--card-shadow); /* ✅ 跟随主题阴影 */
  /* 如果夜间阴影不够明显，可以手动加强一下边框 */
  border: 1px solid var(--border-color); /* ✅ 加上边框更稳妥 */
  
  padding: 8px;
  transform: translate(-50%, -100%); 
  margin-top: -10px;
}

.menu-content { display: flex; align-items: center; gap: 8px; }

.color-row { display: flex; gap: 6px; }

.color-dot {
  width: 20px; 
  height: 20px; 
  border-radius: 50%; 
  cursor: pointer;
  border: 1px solid rgba(0,0,0,0.1); /* 这个边框保持半透明即可，适配深浅色 */
  transition: transform 0.2s;
}
.color-dot:hover { transform: scale(1.2); }

.divider { 
  width: 1px; 
  height: 16px; 
  /* background: #eee; <-- 删除 */
  background: var(--border-color); /* ✅ */
}

.action-btn {
  padding: 4px 8px; 
  cursor: pointer; 
  border-radius: 4px; 
  font-size: 13px;
  display: flex; 
  align-items: center; 
  gap: 4px;
  /* 增加文字颜色定义 */
  color: var(--text-primary); /* ✅ */
}
.action-btn:hover { 
  /* background: #f5f5f5; <-- 删除 */
  background: var(--hover-bg); /* ✅ */
}
</style>