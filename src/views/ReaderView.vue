<script setup lang="ts">
import { ref, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useReader } from '@/composables/useReader'

// 组件引入
import SidebarIcons from '@/components/Reader/SidebarIcons.vue'
import SidebarToc from '@/components/Reader/SidebarToc.vue'
import Bookshelf from '@/components/Bookshelf/Bookshelf.vue' // 新组件
import EpubViewer from '@/components/Reader/EpubViewer.vue'
 
// --- 状态管理 ---
// 定义视图模式：将来可以加 'settings', 'profile' 等
type ViewMode = 'shelf' | 'reader' 
const viewMode = ref<ViewMode>('shelf')

// 初始化 reader 逻辑 (现在不传参)
const reader = useReader()

// 侧边栏宽度拖拽逻辑 (保持不变)
const sidebarWidth = ref(300)
const isResizing = ref(false)
const startX = ref(0)
const startWidth = ref(0)
const startResize = (e: MouseEvent) => {
  isResizing.value = true
  startX.value = e.clientX
  startWidth.value = sidebarWidth.value
  document.addEventListener('mousemove', handleMouseMove)
  document.addEventListener('mouseup', stopResize)
  document.body.style.cursor = 'col-resize'
  document.body.style.userSelect = 'none'
}
const handleMouseMove = (e: MouseEvent) => {
  if (!isResizing.value) return
  const diff = e.clientX - startX.value
  const newWidth = startWidth.value + diff
  if (newWidth > 200 && newWidth < 600) sidebarWidth.value = newWidth
}
const stopResize = () => {
  isResizing.value = false
  document.removeEventListener('mousemove', handleMouseMove)
  document.removeEventListener('mouseup', stopResize)
  document.body.style.cursor = ''
  document.body.style.userSelect = ''
  reader.resize()
}

// Sidebar Tab 状态
const activeTab = ref('toc')

// --- 核心交互逻辑 ---

// 从书架打开书籍
const onOpenBook = async (book: { id: number, url: string }) => {
  // 1. 切换视图
  viewMode.value = 'reader'
  
  // 2. 等待 DOM 更新 (确保 #viewer 元素存在)
  await nextTick()
  
  // 3. 初始化阅读器
  // 这里传入书籍的 ID 和 URL
  await reader.init('viewer', book.id, book.url)
}

// 监听窗口大小变化
onMounted(() => {
  window.addEventListener('resize', reader.resize)
  // 可以在这里判断路由，如果 URL 带了 id，直接进阅读模式 (可选)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', reader.resize)
})
</script>

<template>
  <div class="reader-layout" :class="{ 'resizing': isResizing }">
    
    <div class="layout-icons">
      <SidebarIcons 
        :activeTab="activeTab" 
        @update:activeTab="val => activeTab = val" 
      />
      <div class="bottom-actions">
        <div 
          class="icon-btn" 
          title="回到书架" 
          @click="viewMode = 'shelf'"
          :class="{ active: viewMode === 'shelf' }"
        >
          📚
        </div>
      </div>
    </div>

    <SidebarToc 
      class="layout-sidebar"
      :style="{ flexBasis: sidebarWidth + 'px' }"
      
      :currentTab="activeTab"
      :toc="reader.toc.value"
      :activeHref="reader.activeHref.value"
      
      :theme="reader.theme.value"
      :fontSize="reader.fontSize.value"
      :fontFamily="reader.fontFamily.value"
      :lineHeight="reader.lineHeight.value"
      :fontWeight="reader.fontWeight.value"
      :viewMode="reader.viewMode.value"
      
      :annotations="reader.annotations.value"
      :searchResults="reader.searchResults.value"
      :isSearching="reader.isSearching.value"
      
      @update:theme="reader.theme.value = $event"
      @update:fontSize="reader.fontSize.value = $event"
      @update:lineHeight="reader.lineHeight.value = $event"
      @update:fontWeight="reader.fontWeight.value = $event"
      @update:viewMode="reader.viewMode.value = $event"
      @update:fontFamily="reader.fontFamily.value = $event"
      
      @select="reader.goTo"
      @removeAnnotation="reader.removeAnnotation"
      @updateAnnotation="reader.updateAnnotation"
      @search="reader.doSearch"
    />

    <div class="resize-handle" @mousedown="startResize"></div>

    <div class="layout-content">
      
      <Bookshelf 
        v-if="viewMode === 'shelf'" 
        @open-book="onOpenBook" 
      />

      <EpubViewer 
        v-else-if="viewMode === 'reader'"
        :title="reader.metadata.value?.title || '加载中...'"
        :activeHref="reader.activeHref.value"
        :progress="reader.progress.value"
        :locationsReady="reader.locationsReady.value"
        
        @prev="reader.prev"
        @next="reader.next"
        @resize="reader.resize"
      />

      </div>
  </div>
</template>

<style scoped>
/* 整体布局 */
.reader-layout {
  display: flex;
  height: 100vh;
  width: 100vw;
  overflow: hidden;
  background: #fff;
}

.layout-icons {
  flex: 0 0 50px;
  border-right: 1px solid #eee;
  z-index: 2;
  display: flex;
  flex-direction: column;
  justify-content: space-between; /* 让底部按钮沉底 */
}

/* 底部按钮样式 */
.bottom-actions { padding-bottom: 16px; display: flex; justify-content: center; }
.icon-btn { 
  width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; 
  cursor: pointer; font-size: 20px; border-radius: 8px; transition: background 0.2s; 
}
.icon-btn:hover { background: #f5f5f5; }
.icon-btn.active { background: #e6f7ff; }

.layout-sidebar {
  /* 宽度由 style 绑定控制 */
  flex-shrink: 0;
  z-index: 1;
}

.resize-handle {
  width: 5px;
  cursor: col-resize;
  background: transparent;
  z-index: 10;
  transition: background 0.2s;
}
.resize-handle:hover, .reader-layout.resizing .resize-handle {
  background: #1677ff;
}

.layout-content {
  flex: 1;
  position: relative;
  overflow: hidden;
  background: #fff;
  /* 这里的背景色可以跟随主题变，如果需要的话 */
}

/* 书架和阅读器都铺满内容区 */
.epub-viewer {
  width: 100%;
  height: 100%;
}
</style>