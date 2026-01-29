<script setup lang="ts">
defineProps<{
  activeTab: string
}>()

const emit = defineEmits<{
  (e: 'update:activeTab', tab: string): void
}>()
</script>

<template>
  <div class="sidebar-icons">
    <div class="icon-btn" title="搜索">🔍</div>

    <div 
      class="icon-btn" 
      :class="{ active: activeTab === 'toc' }"
      title="目录"
      @click="emit('update:activeTab', 'toc')"
    >
      📂
    </div>

    <div 
      class="icon-btn" 
      :class="{ active: activeTab === 'color' }"
      title="样式"
      @click="emit('update:activeTab', 'color')"
    >
      🎨
    </div>

    <div 
      class="icon-btn" 
      :class="{ active: activeTab === 'font' }"
      title="排版"
      @click="emit('update:activeTab', 'font')"
    >
      Aa
    </div>
  </div>
</template>

<style scoped>
.sidebar-icons {
  width: 48px;
  background: #fff;
  border-right: 1px solid #eee;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 16px;
  z-index: 10;
}
.icon-btn {
  width: 32px;
  height: 32px;
  margin-bottom: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #666;
  border-radius: 4px;
  transition: all 0.2s;
  font-size: 18px; /* 稍微调大一点图标 */
}
.icon-btn:hover { background: #f0f0f0; }

.icon-btn.active {
  color: #1677ff;
  background: #e6f4ff;
}
</style>