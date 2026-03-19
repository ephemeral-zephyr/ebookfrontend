<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'


const props = defineProps<{
  x: number
  y: number
  visible: boolean
  mode: 'create' | 'edit' 
}>()

const emit = defineEmits<{
  (e: 'select-color', color: string): void
  (e: 'copy'): void
  (e: 'close'): void
  (e: 'delete'): void
  (e: 'edit-note'): void
  // 🌟【新增】AI 动作的统一暴露事件
  (e: 'ai-action', action: 'explain' | 'summarize' | 'translate'): void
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
    <div class="menu-content">
      
      <template v-if="mode === 'create'">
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
      </template>

      <template v-else>
        <div class="action-btn delete-btn" @click="emit('delete')" title="删除">🗑️ 删除</div>
        <div class="divider"></div>
        <div class="action-btn" @click="emit('edit-note')" title="写笔记">📝 笔记</div>
        <div class="divider"></div>
        <div class="action-btn" @click="emit('copy')" title="复制">📋</div>
      </template>

      <div class="divider"></div>

      <div class="ai-group">
        <div class="action-btn ai-btn" @click="emit('ai-action', 'explain')">✨ 解释</div>
        <div class="action-btn ai-btn" @click="emit('ai-action', 'summarize')">📝 总结</div>
        <div class="action-btn ai-btn" @click="emit('ai-action', 'translate')">🌐 翻译</div>
      </div>
      
    </div>
  </div>
</template>

<style scoped>
.selection-menu {
  position: fixed; 
  z-index: 1000; 
  background: var(--surface-bg);
  border-radius: 8px; 
  box-shadow: var(--card-shadow); 
  border: 1px solid var(--border-color);
  padding: 8px;
  transform: translate(-50%, -100%); 
  margin-top: -10px;
}

.menu-content { 
  display: flex; 
  align-items: center; 
  gap: 8px; 
}

.color-row { 
  display: flex; 
  gap: 6px; 
}

.color-dot {
  width: 20px; 
  height: 20px; 
  border-radius: 50%; 
  cursor: pointer;
  border: 1px solid rgba(0,0,0,0.1); 
  transition: transform 0.2s;
}
.color-dot:hover { transform: scale(1.2); }

.divider { 
  width: 1px; 
  height: 16px; 
  background: var(--border-color); 
}

.action-btn {
  padding: 4px 8px; 
  cursor: pointer; 
  border-radius: 4px; 
  font-size: 13px;
  display: flex; 
  align-items: center; 
  gap: 4px;
  color: var(--text-primary); 
  transition: all 0.2s;
}
.action-btn:hover { 
  background: var(--hover-bg); 
}

/* 删除按钮颜色独立 */
.delete-btn {
  color: #ff4d4f;
}
.delete-btn:hover {
  background: rgba(255, 77, 79, 0.1);
}

/* 🌟 AI 按钮专属样式：透出轻微的科技感，不破坏原有的暗黑/明亮模式 */
.ai-group {
  display: flex;
  gap: 4px;
}
.ai-btn {
  color: #1677ff; /* 扁平科技蓝 */
  font-weight: 500;
}
.ai-btn:hover {
  background: rgba(22, 119, 255, 0.1); /* 悬停时显示极淡的蓝色背景 */
  color: #1677ff;
}
</style>