<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'

const props = defineProps<{
  x: number
  y: number
  visible: boolean
}>()

const emit = defineEmits<{
  (e: 'select-color', color: string): void
  (e: 'copy'): void
  (e: 'close'): void
}>()



const colors = ['#ffeb3b', '#a5d6a7', '#90caf9', '#ffcc80', '#ef9a9a']

// 点击外部关闭菜单
const menuRef = ref<HTMLElement | null>(null)

// 点击外部关闭逻辑
const handleClickOutside = (e: MouseEvent) => {
  // 1. 如果菜单没显示，不管
  if (!props.visible) return
  
  // 2. 如果点的是菜单内部，不管 (这是正常操作)
  if (menuRef.value && menuRef.value.contains(e.target as Node)) return

  // 3. 只有真的点了外面，才触发关闭
  emit('close')
}

onMounted(() => {
    // 同时也监听 iframe 里的点击 (如果 epub.js 没拦截住的话)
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

    <div class="action-btn" @click="emit('copy')" title="复制文字">
      📋
    </div>
    </div>
</template>

<style scoped>
.selection-menu {
  position: fixed; /* 相对于视口定位 */
  z-index: 1000;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  padding: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  transform: translate(-50%, -120%); /* 让菜单显示在鼠标上方居中 */
  animation: fadeIn 0.2s ease;
  transform: translate(-50%, -100%); 
  margin-top: -10px; /* 再往上提一点点 */
}

.color-row { display: flex; gap: 6px; }

.color-dot {
  width: 20px; height: 20px; border-radius: 50%; cursor: pointer;
  border: 1px solid rgba(0,0,0,0.1);
  transition: transform 0.2s;
}
.color-dot:hover { transform: scale(1.2); }

.divider { width: 1px; height: 16px; background: #eee; }

.action-btn {
  width: 24px; height: 24px; display: flex; align-items: center; justify-content: center;
  cursor: pointer; border-radius: 4px; font-size: 14px;
}
.action-btn:hover { background: #f5f5f5; }

@keyframes fadeIn {
  from { opacity: 0; transform: translate(-50%, -100%); }
  to { opacity: 1; transform: translate(-50%, -120%); }
}
</style>