<script setup lang="ts">
// 去除了 Ref 引入

// 1. Props 改为普通字符串
defineProps<{
  theme: 'light' | 'sepia' | 'dark'
}>()

// 2. 定义事件
const emit = defineEmits<{
  (e: 'update:theme', val: 'light' | 'sepia' | 'dark'): void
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
        :class="{ active: theme === t.key }"
        :style="{ backgroundColor: t.color, borderColor: t.border }"
        @click="emit('update:theme', t.key as any)"
      >
        <span v-if="theme === t.key" class="check-mark">✓</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 样式保持不变，直接复用你之前的即可 */
.sidebar-color { padding: 20px; }
.section-title { font-size: 14px; color: #999; margin-bottom: 12px; }
.color-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
.color-item { width: 100%; aspect-ratio: 1; border-radius: 50%; border: 1px solid transparent; cursor: pointer; position: relative; transition: transform 0.2s, box-shadow 0.2s; box-shadow: 0 2px 6px rgba(0,0,0,0.05); }
.color-item:hover { transform: scale(1.05); }
.color-item.active { box-shadow: 0 0 0 2px #1677ff; transform: scale(1.05); }
.check-mark { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); color: #1677ff; font-weight: bold; }
.color-item[style*="#333"] .check-mark { color: #fff; }
</style>