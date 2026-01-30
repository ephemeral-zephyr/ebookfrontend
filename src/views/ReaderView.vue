<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useReader } from '@/composables/useReader'

import SidebarIcons from '@/components/Reader/SidebarIcons.vue'
import SidebarToc from '@/components/Reader/SidebarToc.vue'
import EpubViewer from '@/components/Reader/EpubViewer.vue'

const route = useRoute()
const bookId = Number(route.params.id) || 1 // 2. 获取 ID，默认也是 1

const reader = useReader({
  bookId: bookId, 
  // 暂时所有ID都指向这本 demo 书
  // 未来这里会变成: bookUrl: `/api/books/${bookId}/file`
  bookUrl: '/books/demo.epub' 
})

// --- 状态管理 ---
// 默认显示目录 ('toc')
const activeTab = ref('toc') 

// --- 键盘事件 ---
const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'ArrowRight') reader.next()
  if (e.key === 'ArrowLeft') reader.prev()
  if (e.code === 'Space') {
    e.preventDefault()
    reader.next()
  }
}

// --- 拖动逻辑 ---
const sidebarWidth = ref(280)
const isResizing = ref(false)

const startResize = (e: MouseEvent) => {
  isResizing.value = true
  const startX = e.clientX
  const startWidth = sidebarWidth.value
  const doResize = (moveEvent: MouseEvent) => {
    const newWidth = startWidth + (moveEvent.clientX - startX)
    if (newWidth > 70 && newWidth < window.innerWidth / 2) {
      sidebarWidth.value = newWidth
    }
  }
  const stopResize = () => {
    isResizing.value = false
    document.removeEventListener('mousemove', doResize)
    document.removeEventListener('mouseup', stopResize)
    document.body.style.userSelect = ''
    document.body.style.cursor = ''
  }
  document.addEventListener('mousemove', doResize)
  document.addEventListener('mouseup', stopResize)
  document.body.style.userSelect = 'none'
  document.body.style.cursor = 'col-resize'
}

onMounted(() => {
  reader.init('viewer') 
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="reader-layout" :class="{ 'resizing': isResizing }">
    
    <SidebarIcons 
      class="layout-icons" 
      :activeTab="activeTab"
      @update:activeTab="activeTab = $event"
    />

    <SidebarToc 
      class="layout-sidebar"
      :style="{ flexBasis: sidebarWidth + 'px' }"
      :currentTab="activeTab" 

      :toc="reader.toc.value"
      :activeHref="reader.activeHref.value"

      :searchResults="reader.searchResults.value"
      :isSearching="reader.isSearching.value"
      @search="reader.doSearch"

      :annotations="reader.annotations.value"
      @removeAnnotation="reader.removeAnnotation"
      @updateAnnotation="reader.updateAnnotation"
      
      v-model:theme="reader.theme.value"
      v-model:fontSize="reader.fontSize.value"
      v-model:lineHeight="reader.lineHeight.value"
      v-model:fontWeight="reader.fontWeight.value"
      v-model:viewMode="reader.viewMode.value"
      v-model:fontFamily="reader.fontFamily.value"
      
      @select="reader.goTo"
    />

    <div class="resizer" @mousedown="startResize"></div>

    <EpubViewer 
      class="layout-viewer"
      :title="'弱传播.epub'" 
      :activeHref="reader.activeHref.value"
      :progress="reader.progress.value"
      :locationsReady="reader.locationsReady.value"
      @prev="reader.prev"
      @next="reader.next"
      @resize="reader.resize"
    />
    
    <div v-if="isResizing" class="iframe-shield"></div>
  </div>
</template>

<style scoped>
.reader-layout {
  position: fixed; 
  top: 0; left: 0; z-index: 999;
  display: flex; width: 100vw; height: 100vh;
  overflow: hidden; background-color: #f7f7f7;
}

.layout-icons {
  flex: 0 0 60px; 
}

/* 侧边栏通用样式 */
.layout-sidebar {
  flex-grow: 0;
  flex-shrink: 0;
  position: relative;
  min-width: 0;
  overflow: hidden; /* 关键：防止宽度缩小时内容撑开 */
}

/* 拖动条 */
.resizer {
  width: 0px; 
  background: #e0e0e0; 
  cursor: col-resize;
  z-index: 100;
  position: relative; 
  transition: background 0.2s;
}
.resizer::after {
  content: ''; position: absolute; top: 0; bottom: 0; left: -4px; right: -4px; z-index: 10; cursor: col-resize;
}
.resizer:hover, .reader-layout.resizing .resizer {
  background: #1677ff; 
}

.layout-viewer {
  flex: 1; 
  min-width: 0; 
}

.iframe-shield {
  position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; z-index: 9999; cursor: col-resize; background: transparent;
}
</style>