<script setup lang="ts">
import { ref, nextTick, watch, onMounted, onBeforeUnmount,computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { db } from '@/db' 
import { useReader } from '@/composables/useReader'
import { useUserStore } from '@/stores/user'
// 组件引入
import SidebarIcons from '@/components/Reader/SidebarIcons.vue'
import SidebarToc from '@/components/Reader/SidebarToc.vue'
import Bookshelf from '@/components/Bookshelf/Bookshelf.vue' 
import EpubViewer from '@/components/Reader/EpubViewer.vue'
import type { SidebarBook } from '@/composables/types'

// --- 路由与状态 ---
const route = useRoute()
const router = useRouter()
const reader = useReader()
const userStore = useUserStore()

// 获取当前用户ID (如果没有登录，给一个默认值 0 或 'guest')
const currentUserId = computed(() => userStore.userInfo?.id || 0)
// 视图模式
const viewMode = ref<'shelf' | 'reader'>('shelf')

// 【新增】书架列表数据
const booksList = ref<SidebarBook[]>([])

// --- 1. 【新增】加载书架列表逻辑 ---
const loadBooksList = async () => {
  try {
    const books = await db.books
      .where('userId')
      .equals(currentUserId.value)
      .toArray()
    booksList.value = books.map(b => {
      // 简单处理封面，虽然现在只显示标题，但为了数据完整性还是转一下
      const coverUrl = b.cover instanceof Blob 
        ? URL.createObjectURL(b.cover) 
        : (b.cover as string)

      return {
        id: b.id!,
        title: b.title,
        author: b.author,
        cover: coverUrl
      }
    })
  } catch (e) {
    console.error('加载侧边栏书架失败', e)
  }
}



// --- 核心逻辑：根据 ID 加载书籍 ---
const loadBookFromRoute = async () => {
  const bookId = Number(route.params.id)
  
  // A. 如果 URL 里没有 ID，显示书架
  if (!bookId) {
    viewMode.value = 'shelf'
    // 即使在书架界面，也可以预加载侧边栏列表
    loadBooksList()
    return
  }

  // B. 如果有 ID，进入阅读模式
  viewMode.value = 'reader'
  
  // 确保侧边栏列表有数据
  if (booksList.value.length === 0) {
    await loadBooksList()
  }

  await nextTick() 

  try {
    // 查本地 DB
    const book = await db.books.get(bookId)
    
    if (book && book.data) {
      // 初始化阅读器
      const arrayBuffer = await book.data.arrayBuffer()
      await reader.init('viewer', bookId, arrayBuffer)
    } else {
      console.warn('未找到该书籍，可能已被删除')
      router.replace('/') 
    }
  } catch (e) {
    console.error('加载书籍失败', e)
    alert('书籍加载出错')
    router.replace('/')
  }
}

// --- 监听路由变化 ---
watch(
  () => route.params.id,
  (newId) => {
    loadBookFromRoute()
  },
  { immediate: true }
)

// 监听用户切换，如果用户变了，重新加载书架
watch(currentUserId, () => {
    loadBooksList()
    // 如果正在看书，可能还需要踢出阅读界面回到书架，视需求而定
})

// --- 关闭书籍 ---
const handleCloseBook = () => {
  reader.reset()
  router.push('/')
}

// --- 侧边栏拖拽逻辑 ---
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

const activeTab = ref('toc')

onMounted(() => {
  window.addEventListener('resize', reader.resize)
  loadBooksList() // 初始加载
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', reader.resize)
})
</script>

<template>
  <div class="reader-layout" :class="{ 'resizing': isResizing }">

    <Teleport to="body">
      <div 
        class="brightness-overlay"
        :style="{ opacity: 1 - (reader.brightness.value || 1) }"
      ></div>
    </Teleport>
    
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
      
      :books="booksList"
      :currentBookId="Number(route.params.id) || 0"
      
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
      
      <Bookshelf v-if="viewMode === 'shelf'" @update-list="loadBooksList" />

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