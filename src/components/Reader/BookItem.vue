<script setup lang="ts">
import { useRouter } from 'vue-router'

const props = defineProps<{
  id: number
  title: string
  author?: string 
  cover?: string   // 接收封面 URL 或 颜色代码
  isActive?: boolean
}>()

const router = useRouter()

// 🌟 新增：判断封面是图片还是颜色代码的逻辑
const isColorString = (src?: string) => {
  if (!src) return true // 如果没有封面，默认当作颜色处理（显示占位）
  return src.startsWith('#') || src.startsWith('rgb')
}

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
      <img 
        v-if="cover && !isColorString(cover)" 
        :src="cover" 
        class="book-cover" 
        alt="cover" 
      />
      
      <img 
        v-else 
        src="/default-cover.svg" 
        class="book-cover default-svg" 
        alt="default cover" 
      />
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

/* ... 保留你之前的样式 ... */

.cover-wrapper {
  width: 36px;
  height: 48px;
  flex-shrink: 0;
  border-radius: 3px; /* 稍微加一点圆角 */
  overflow: hidden;
  border: 1px solid var(--border-color); /* 增加一层微弱边框增加精致感 */
}

/* 🌟 新增：默认颜色封面的样式 */
.color-cover {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s;
}

/* 🌟 新增：首字母样式 */
.cover-char {
  font-size: 16px; /* 侧边栏较小，字号也相应调小 */
  font-weight: 800;
  color: var(--text-secondary);
  opacity: 0.7;
  user-select: none;
}

/* 选中状态下让字母也稍微亮一点 */
.book-item.active .cover-char {
  color: var(--active-text);
  opacity: 1;
}

.book-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* ... 保留之前的样式 ... */

.book-cover {
  width: 100%;
  height: 100%;
  object-fit: cover; /* 真实封面充满容器 */
}

/* 🌟 针对默认 SVG 的特殊样式：防止拉伸变形，居中显示 */
.default-svg {
  object-fit: contain; 
  padding: 8px; /* 给 SVG 留一点边距，看起来更像占位图 */
  background: var(--hover-bg); /* 给一个浅色底色 */
  opacity: 0.6; /* 稍微透明一点，显得更轻量 */
}
</style>