<script setup lang="ts">
// 虽然我们只用 title，但为了兼容父组件传过来的参数不报错，
// 我们保留其他 props 的定义（标为可选）
defineProps<{
  title: string
  author?: string 
  cover?: string 
  isActive?: boolean
}>()

const emit = defineEmits<{
  (e: 'click'): void
}>()
</script>

<template>
  <div 
    class="book-item" 
    :class="{ active: isActive }"
    @click="emit('click')"
  >
    <span class="icon">📄</span>
    <span class="book-name" :title="title">{{ title }}</span>
  </div>
</template>

<style scoped>
.book-item {
  display: flex;
  align-items: center;
  padding: 10px 16px;
  cursor: pointer;
  transition: all 0.2s;
  border-bottom: 1px solid #f5f5f5; /* 细分割线 */
  gap: 8px; /* 图标和文字的间距 */
}

.book-item:hover {
  background: #fafafa;
}

/* 选中状态样式 */
.book-item.active {
  background: #e6f7ff;
  border-right: 3px solid #1677ff; /* 右侧高亮条 */
}

.icon {
  font-size: 14px;
  color: #999;
}

.book-name {
  font-size: 13px;
  color: #333;
  /* 必须的：单行省略号处理 */
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1; /* 占满剩余空间 */
}

/* 选中时文字变蓝加粗 */
.book-item.active .book-name {
  color: #1677ff;
  font-weight: 600;
}
.book-item.active .icon {
  color: #1677ff;
}
</style>