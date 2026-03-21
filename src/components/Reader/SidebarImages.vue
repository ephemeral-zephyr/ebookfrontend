<script setup lang="ts">
const props = defineProps<{
  images: { id: string, title: string, images: any[], isOpen: boolean }[]
}>()

const emit = defineEmits<{
  (e: 'select', cfi: string): void
}>()

const toggleGroup = (group: any) => {
  group.isOpen = !group.isOpen
}
</script>

<template>
  <div class="sidebar-images-flat">
    <div v-if="images.length === 0" class="empty-tip">
      <svg viewBox="0 0 24 24" width="32" height="32" stroke="var(--text-secondary)" stroke-width="1" fill="none" class="empty-icon">
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
        <circle cx="8.5" cy="8.5" r="1.5"></circle>
        <polyline points="21 15 16 10 5 21"></polyline>
      </svg>
      <p>暂无插图</p>
    </div>
    
    <div v-else class="flat-groups-container">
      <div v-for="group in images" :key="group.id" class="flat-group">
        
        <div class="flat-header" @click="toggleGroup(group)">
          <div class="flat-title">
            <span class="text-truncate">{{ group.title }}</span>
            <span class="flat-badge">{{ group.images.length }}</span>
          </div>
          <svg class="chevron-icon" :class="{ 'is-open': group.isOpen }" viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="6 9 12 15 18 9"></polyline>
          </svg>
        </div>
        
        <div v-show="group.isOpen" class="flat-gallery">
          <div 
            v-for="(img, index) in group.images" 
            :key="index"
            class="flat-item"
            @click="emit('select', img.cfi)" 
            :title="img.alt"
          >
            <img :src="img.url" :alt="img.alt" loading="lazy" />
          </div>
        </div>
        
      </div>
    </div>
  </div>
</template>

<style scoped>
.sidebar-images-flat {
  flex: 1;
  overflow-y: auto;
  padding: 0 16px 16px 16px; /* 去除顶部 padding 让列表贴顶 */
  background: transparent;
}

/* 空状态极简设计 */
.empty-tip {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 0;
  color: var(--text-secondary);
  font-size: 13px;
  gap: 12px;
  opacity: 0.6;
}

.flat-groups-container {
  display: flex;
  flex-direction: column;
}

/* 章节头部：纯粹的底线分割，无背景色 */
.flat-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 0;
  border-bottom: 1px solid var(--border-color, rgba(128, 128, 128, 0.15));
  cursor: pointer;
  user-select: none;
  transition: opacity 0.2s;
}

.flat-header:hover {
  opacity: 0.7; /* 扁平化微交互：悬浮时微降透明度，而非添加色块 */
}

.flat-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--text-primary);
  /* 确保长文本不换行并显示省略号 */
  overflow: hidden;
  max-width: 90%;
}

.text-truncate {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 扁平化的数字角标 */
.flat-badge {
  background: var(--active-bg, rgba(128, 128, 128, 0.1));
  color: var(--text-secondary);
  font-size: 12px;
  padding: 2px 6px;
  border-radius: 4px; /* 小圆角而不是胶囊，更符合现代扁平 */
  font-family: monospace;
}

/* 极简箭头 */
.chevron-icon {
  color: var(--text-secondary);
  transition: transform 0.25s ease;
  flex-shrink: 0;
}

.chevron-icon.is-open {
  transform: rotate(180deg);
}

/* 扁平化图片网格 */
.flat-gallery {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  padding: 16px 0;
  border-bottom: 1px dashed var(--border-color, rgba(128, 128, 128, 0.15));
}

.flat-item {
  cursor: pointer;
  border-radius: 4px;
  overflow: hidden;
  background: var(--bg-secondary, rgba(128,128,128,0.05));
  border: 1px solid transparent; /* 默认无边框或透明 */
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1; 
  transition: border-color 0.2s, opacity 0.2s;
}

/* 扁平悬浮：无阴影无缩放，仅边框亮起或不透明度变化 */
.flat-item:hover {
  border-color: var(--theme-primary, #3b82f6);
  opacity: 0.9;
}

.flat-item img {
  width: 100%;
  height: 100%;
  object-fit: contain; 
}
</style>