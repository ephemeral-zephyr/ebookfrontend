<script setup lang="ts">
import type { Ref } from 'vue'

const props = defineProps<{
  theme: Ref<'light' | 'sepia' | 'dark'>
}>()

const themes = [
  { key: 'light', color: '#fff', border: '#eee' },
  { key: 'sepia', color: '#f4ecd8', border: 'transparent' },
  { key: 'dark',  color: '#333', border: 'transparent' }
]
</script>

<template>
  <div class="sidebar-color">
    <div class="section-title">背景主题</div>
    <div class="color-grid">
      <div 
        v-for="t in themes" 
        :key="t.key"
        class="color-item"
        :class="{ active: theme.value === t.key }"
        :style="{ backgroundColor: t.color, borderColor: t.border }"
        @click="theme.value = t.key as any"
      >
        <span v-if="theme.value === t.key" class="check-mark">✓</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sidebar-color { padding: 20px; }
.section-title { font-size: 14px; color: #999; margin-bottom: 12px; }

.color-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr); /* 三列布局 */
  gap: 16px;
}

.color-item {
  width: 100%;
  aspect-ratio: 1; /* 正方形 */
  border-radius: 50%;
  border: 1px solid transparent;
  cursor: pointer;
  position: relative;
  transition: transform 0.2s, box-shadow 0.2s;
  box-shadow: 0 2px 6px rgba(0,0,0,0.05);
}

.color-item:hover { transform: scale(1.05); }

/* 选中态的高亮边框 */
.color-item.active {
  box-shadow: 0 0 0 2px #1677ff; 
  transform: scale(1.05);
}

.check-mark {
  position: absolute;
  top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  color: #1677ff;
  font-weight: bold;
}
/* 深色模式下对勾颜色反转 */
.color-item[style*="#333"] .check-mark { color: #fff; }
</style>