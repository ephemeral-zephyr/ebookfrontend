<script setup lang="ts">
// 接收父组件传来的当前激活 tab
defineProps<{
  activeTab: string
}>()

// 定义事件，通知父组件切换 tab
const emit = defineEmits<{
  (e: 'update:activeTab', tabName: string): void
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

    <div class="icon-btn" title="书签">🔖</div>

    <div 
      class="icon-btn" 
      :class="{ active: activeTab === 'theme' }"
      title="设置"
      @click="emit('update:activeTab', 'theme')"
    >
      主题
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
}
.icon-btn:hover { background: #f0f0f0; }

/* 3. 新增：激活状态的样式 */
.icon-btn.active {
  color: #1677ff;       /* 选中变蓝 */
  background: #e6f4ff;  /* 浅蓝背景 */
}
</style>