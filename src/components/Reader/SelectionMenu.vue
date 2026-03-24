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

const colors = ['#ffe135', '#a7f3d0', '#bae6fd', '#fed7aa', '#fecaca']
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
    class="selection-menu concise-flat-menu"
    :style="{ top: y + 'px', left: x + 'px' }"
    @mousedown.stop 
    @click.stop
  >
    <div class="menu-capsule">
      
      <div class="group-left">
        <template v-if="mode === 'create'">
          <div class="color-picker">
            <button 
              v-for="c in colors" 
              :key="c" 
              class="color-block"
              :style="{ background: c }"
              @click="emit('select-color', c)"
            ></button>
          </div>
          <div class="vertical-divider"></div>
          <button class="icon-btn" @click="emit('copy')" title="复制原文">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg>
          </button>
        </template>

        <template v-else>
          <button class="icon-btn delete-btn" @click="emit('delete')" title="删除高亮">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
          <div class="vertical-divider"></div>
          <button class="icon-btn" @click="emit('edit-note')" title="写笔记">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
          </button>
          <div class="vertical-divider"></div>
          <button class="icon-btn" @click="emit('copy')" title="复制原文">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg>
          </button>
        </template>
      </div>

      <div class="group-divider"></div>

      <div class="group-right ai-actions">
        <button class="icon-btn ai-btn" @click="emit('ai-action', 'explain')" title="AI 解释">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
        </button>
        <div class="vertical-divider"></div>
        <button class="icon-btn ai-btn" @click="emit('ai-action', 'summarize')" title="AI 总结">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="17" y1="10" x2="3" y2="10"></line><line x1="21" y1="6" x2="3" y2="6"></line><line x1="21" y1="14" x2="3" y2="14"></line><line x1="17" y1="18" x2="3" y2="18"></line></svg>
        </button>
        <div class="vertical-divider"></div>
        <button class="icon-btn ai-btn" @click="emit('ai-action', 'translate')" title="AI 翻译">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>
        </button>
      </div>
      
    </div>
  </div>
</template>

<style scoped>
/* 🌟 核心：极简扁平化单行 capsule 布局 */
.selection-menu.concise-flat-menu {
  position: fixed; 
  z-index: 1000; 
  background: var(--surface-bg, #ffffff);
  border-radius: 4px; /* 🗜️ 微小的硬朗圆角 */
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1); /* 淡淡的弥散阴影 */
  border: 1px solid var(--border-color, #e8e8e8);
  padding: 0; 
  transform: translate(-50%, -100%); 
  margin-top: -10px; 
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  width: auto;
}

/* Kapsule style 容器 */
.menu-capsule { 
  display: flex; 
  align-items: center; 
  padding: 3px 6px; 
  gap: 3px;
}

/* 按钮组和分割线的布局 */
.group-left, .group-right {
  display: flex;
  align-items: center;
  gap: 3px;
}

/* 颜色选择器模式 */
/* 颜色选择器模式 */
/* 颜色选择组 */
.color-picker { 
  display: flex; 
  align-items: center;
  gap: 5px; /* 🗜️ 收紧色块之间的间距 */
  padding: 0 4px;
}

.color-block {
  width: 18px; /* 🌟 尺寸改小：24px -> 18px */
  height: 18px; 
  min-width: 18px; /* 强制锁定最小尺寸 */
  min-height: 18px; 
  padding: 0; /* 清空自带内边距 */
  margin: 0;
  border-radius: 50%; /* 保持完美的正圆形 */
  flex-shrink: 0; 
  cursor: pointer;
  border: none;
  background: transparent;
  transition: transform 0.1s;
  box-sizing: border-box;
}

.color-block:hover { 
  transform: scale(1.15); 
}
.color-block:active { 
  transform: scale(0.9); 
}
/* 防止淡黄色在白底看不清 */
.color-block[style*="#ffe135"] {
  box-shadow: inset 0 0 0 1px rgba(0,0,0,0.08);
}
/* 柔化的垂直短分隔线 */
.vertical-divider { 
  width: 1px; 
  height: 16px; 
  background: rgba(150, 150, 150, 0.1); 
  margin: 0 1.5px;
}

/* 通用的扁平化图标按钮 */
.icon-btn {
  padding: 0;
  width: 24px;
  height: 24px;
  cursor: pointer; 
  border-radius: 3px; 
  display: flex; 
  align-items: center; 
  justify-content: center;
  color: var(--text-primary, #333); 
  transition: all 0.1s linear;
  background: transparent;
  border: none;
  outline: none;
  position: relative;
}
.icon-btn:hover { 
  background: var(--hover-bg, rgba(0,0,0,0.04)); 
}
.icon-btn:active {
  background: var(--hover-bg, rgba(0,0,0,0.06)); 
  transform: scale(0.96); /* 极小的物理按压反馈 */
}

/* 扁平按钮中的极简 outline SVG 样式统一控制 */
.icon-btn svg {
  opacity: 0.85; /* 图标稍微淡一点，突出文字 */
  flex-shrink: 0;
}

/* 删除按钮扁平化 (移除原Emoji，改为红色图标+文字) */
.delete-btn {
  color: #ef5350; /* 优雅的红色 */
}
.delete-btn:hover {
  background: rgba(239, 83, 80, 0.06); /* 淡红色背景 */
}

/* AI 组扁平化 */
.ai-group.ai-actions {
  display: flex;
  gap: 2.5px;
}
.ai-btn {
  color: #1677ff; /* 品牌蓝 */
}
.ai-btn:hover {
  background: rgba(22, 119, 255, 0.05); 
}
</style>