<script setup lang="ts">
import { useRouter } from 'vue-router'

const props = defineProps<{
  id: number
  title: string
  author?: string 
  cover?: string   // 接收封面 URL 或 颜色代码
  isActive?: boolean
  isDownloaded?: boolean // 🌟 新增：接收是否已下载的属性
}>()

// 🌟 处理封面加载失败，安全地替换为默认 SVG
const handleImageError = (e: Event) => {
  const target = e.target as HTMLImageElement | null
  if (target) {
    target.src = '/default-cover.svg'
    target.classList.add('default-svg')
  }
}

const router = useRouter()

// 判断封面是图片还是颜色代码的逻辑
const isColorString = (src?: string) => {
  if (!src) return true 
  return src.startsWith('#') || src.startsWith('rgb')
}

const handleClick = () => {
  if (props.isActive) return
  // 🌟 核心拦截：如果明确标记为未下载（纯云端空壳），直接 return 拒绝跳转
  if (props.isDownloaded === false) return 
  
  router.push(`/reader/${props.id}`)
}
</script>

<template>
  <div 
    class="book-item" 
    :class="{ 
      active: isActive,
      'is-cloud-only': isDownloaded === false // 🌟 新增：绑定未下载的变灰类名
    }"
    @click="handleClick"
    :title="isDownloaded === false ? '该书籍在云端，请先前往主页书架下载' : title"
  >
    <div class="cover-wrapper">
      <img 
        v-if="cover && !isColorString(cover)" 
        :src="cover" 
        class="book-cover" 
        alt="cover" 
        @error="handleImageError" />
      
      <img 
        v-else 
        src="/default-cover.svg" 
        class="book-cover default-svg" 
        alt="default cover" 
      />
    </div>

    <div class="info">
      <span class="book-name" :title="title">{{ title }}</span>
      <div class="meta-row">
        <span v-if="author" class="book-author" :title="author">{{ author }}</span>
        <span v-if="isDownloaded === false" class="cloud-badge">云端</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* =========== 保持你原有的样式 =========== */
.book-item {
  display: flex;
  align-items: center; 
  padding: 8px 12px;
  cursor: pointer;
  transition: all 0.2s;
  border-bottom: 1px solid var(--border-color); 
  gap: 12px;
  height: 60px;
}

.book-item:hover {
  background: var(--hover-bg); 
}

.book-item.active {
  background: var(--active-bg); 
  border-right: 3px solid var(--active-text); 
}

/* 封面容器 */
.cover-wrapper {
  width: 36px;
  height: 48px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--hover-bg); 
  border-radius: 3px; 
  overflow: hidden;
  border: 1px solid var(--border-color); 
}

.book-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: filter 0.3s;
}

.default-svg {
  object-fit: contain; 
  padding: 8px; 
  background: var(--hover-bg); 
  opacity: 0.6; 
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
  color: var(--text-primary); 
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.4;
}

.book-item.active .book-name {
  color: var(--active-text); 
  font-weight: 600;
}

.icon {
  font-size: 20px;
  color: var(--text-secondary); 
}

.book-item.active .icon {
  color: var(--active-text); 
}

.color-cover {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s;
}

.cover-char {
  font-size: 16px; 
  font-weight: 800;
  color: var(--text-secondary);
  opacity: 0.7;
  user-select: none;
}

.book-item.active .cover-char {
  color: var(--active-text);
  opacity: 1;
}

/* =========== 🌟 以下是新增的云端特殊样式 =========== */

/* 将作者和角标横向排列 */
.meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 2px;
}

.book-author {
  font-size: 12px;
  color: var(--text-secondary); 
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

/* 云端标签 */
.cloud-badge {
  font-size: 10px;
  color: var(--theme-primary, #3b82f6);
  background: var(--hover-bg);
  padding: 1px 5px;
  border-radius: 4px;
  line-height: 1.4;
  flex-shrink: 0;
  margin-left: 6px;
}

/* 云端未下载书籍变灰变淡并禁止点击 */
.book-item.is-cloud-only {
  opacity: 0.55; 
  cursor: not-allowed; 
}

.book-item.is-cloud-only:hover {
  background: transparent; 
}

.book-item.is-cloud-only .book-cover {
  filter: grayscale(100%); 
}
</style>