<script setup lang="ts">
import { ref, nextTick, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { db } from '@/db' 
import { useReader } from '@/composables/useReader'

// 组件引入
import SidebarIcons from '@/components/Reader/SidebarIcons.vue'
import SidebarToc from '@/components/Reader/SidebarToc.vue'
import Bookshelf from '@/components/Bookshelf/Bookshelf.vue' 
import EpubViewer from '@/components/Reader/EpubViewer.vue'

// --- 路由与状态 ---
const route = useRoute()
const router = useRouter()
const reader = useReader()

// 视图模式：根据路由参数自动判断
// 如果 route.params.id 存在，说明在看书，否则在书架
const viewMode = ref<'shelf' | 'reader'>('shelf')

// --- 核心逻辑：根据 ID 加载书籍 ---
const loadBookFromRoute = async () => {
  const bookId = Number(route.params.id)
  
  // 1. 如果 URL 里没有 ID，显示书架
  if (!bookId) {
    viewMode.value = 'shelf'
    return
  }

  // 2. 如果有 ID，进入阅读模式
  viewMode.value = 'reader'
  await nextTick() // 等待 DOM (EpubViewer) 渲染

  try {
    // 3. 从 IndexedDB 查书
    // (注意：这里直接查本地 DB，因为之前书架逻辑是先下载存本地再跳转)
    const book = await db.books.get(bookId)
    
    if (book && book.data) {
      // 4. 初始化阅读器
      // epub.js 支持直接传入 Blob/File 对象
      const arrayBuffer = await book.data.arrayBuffer()
      await reader.init('viewer', bookId, arrayBuffer)
    } else {
      console.warn('未找到该书籍，可能已被删除')
      router.replace('/') // 书没了，跳回书架
    }
  } catch (e) {
    console.error('加载书籍失败', e)
    alert('书籍加载出错')
    router.replace('/')
  }
}

// --- 监听路由变化 ---
// 无论是点击书架跳转，还是浏览器前进后退，都会触发这个逻辑
watch(
  () => route.params.id,
  (newId) => {
    loadBookFromRoute()
  },
  { immediate: true } // 组件加载时立即执行一次（解决刷新白屏问题）
)

// --- 关闭书籍 ---
const handleCloseBook = () => {
  // 修改 URL 回到首页，watch 会自动把 viewMode 切回 'shelf'
  router.push('/')
}

// --- 侧边栏拖拽逻辑 (保持不变) ---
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

// 窗口大小监听
onMounted(() => {
  window.addEventListener('resize', reader.resize)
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
      
      <Bookshelf v-if="viewMode === 'shelf'" />

      <EpubViewer 
        v-else-if="viewMode === 'reader'"
        :title="reader.metadata.value?.title || '加载中...'"
        :activeHref="reader.activeHref.value"
        :progress="reader.progress.value"
        :locationsReady="reader.locationsReady.value"
        
        :menuVisible="reader.menuState.value.visible"
        :menuX="reader.menuState.value.x"
        :menuY="reader.menuState.value.y"
        :menuMode="reader.menuState.value.mode"
        
        @prev="reader.prev"
        @next="reader.next"
        @resize="reader.resize"
        @close="handleCloseBook" 
        @select-color="reader.confirmSelection"
        @copy="reader.copySelection"  
        @menu-close="reader.menuState.value.visible = false"
        @delete="reader.deleteSelection"
        @edit-note="reader.editNote"
      />

    </div>
  </div>
</template>

<style scoped>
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
  justify-content: space-between;
}

.layout-sidebar {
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
}
</style>