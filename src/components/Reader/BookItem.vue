<script setup lang="ts">
import { useRouter } from 'vue-router'

const props = defineProps<{
  id: number       // 必须接收 id 用于跳转
  title: string
  author?: string 
  cover?: string   // 接收封面 URL
  isActive?: boolean
}>()

const router = useRouter()

// 组件内部处理跳转逻辑
const handleClick = () => {
  if (props.isActive) return
  router.push(`/reader/${props.id}`)
}
</script>

<template>
  <div 
    class="book-item" 
    :class="{ active: isActive }"
    @click="handleClick"
  >
    <div class="cover-wrapper">
      <img v-if="cover" :src="cover" class="book-cover" alt="cover" />
      <span v-else class="icon">📄</span>
    </div>

    <div class="info">
      <span class="book-name" :title="title">{{ title }}</span>
      <span v-if="author" class="book-author" :title="author">{{ author }}</span>
    </div>
  </div>
</template>

<style scoped>
.book-item {
  display: flex;
  align-items: center; /* 垂直居中 */
  padding: 8px 12px;
  cursor: pointer;
  transition: all 0.2s;
  /* border-bottom: 1px solid #f5f5f5; <-- 删除 */
  border-bottom: 1px solid var(--border-color); /* ✅ 跟随主题边框 */
  gap: 12px;
  height: 60px;
}

.book-item:hover {
  /* background: #fafafa; <-- 删除 */
  background: var(--hover-bg); /* ✅ 跟随主题悬停色 */
}

.book-item.active {
  /* background: #e6f7ff; <-- 删除 */
  background: var(--active-bg); /* ✅ 激活态背景 */
  /* border-right: 3px solid #1677ff; <-- 删除 */
  border-right: 3px solid var(--active-text); /* ✅ 激活态边框颜色 */
}

/* 封面容器 */
.cover-wrapper {
  width: 36px;
  height: 48px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  /* background: #f0f0f0; <-- 删除 */
  background: var(--hover-bg); /* ✅ 占位图背景 */
  border-radius: 2px;
  overflow: hidden;
}

/* 封面图片 */
.book-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* 默认图标 */
.icon {
  font-size: 20px;
  /* color: #999; <-- 删除 */
  color: var(--text-secondary); /* ✅ */
}

/* 文字信息区域 */
.info {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  overflow: hidden;
}

.book-name {
  font-size: 14px;
  /* color: #333; <-- 删除 */
  color: var(--text-primary); /* ✅ 主文字色 */
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.4;
}

.book-author {
  font-size: 12px;
  /* color: #999; <-- 删除 */
  color: var(--text-secondary); /* ✅ 次要文字色 */
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 2px;
}

/* 选中状态 */
.book-item.active .book-name {
  /* color: #1677ff; <-- 删除 */
  color: var(--active-text); /* ✅ 激活态高亮文字 */
  font-weight: 600;
}
.book-item.active .icon {
  /* color: #1677ff; <-- 删除 */
  color: var(--active-text); /* ✅ 激活态高亮图标 */
}
</style>