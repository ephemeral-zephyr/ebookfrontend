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
      :class="{ active: activeTab === 'notes' }" 
      @click="emit('update:activeTab', 'notes')"
      title="标注与笔记"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
      </svg>
    </div>

    <div 
      class="icon-btn" 
      :class="{ active: activeTab === 'search' }" 
      @click="emit('update:activeTab', 'search')"
      title="全文搜索"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="11" cy="11" r="8"></circle>
        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
      </svg>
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