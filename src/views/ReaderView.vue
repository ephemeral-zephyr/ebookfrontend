<script setup lang="ts">
import { ref, nextTick, watch, onMounted, onBeforeUnmount, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { db } from '@/db' 
import { useReader } from '@/composables/useReader'
import { useUserStore } from '@/stores/user'
// 组件引入
import ReadingStats from '@/components/Reader/ReadingStats.vue' // ✅ 引入新组件
import SidebarIcons from '@/components/Reader/SidebarIcons.vue'
import SidebarToc from '@/components/Reader/SidebarToc.vue'
import Bookshelf from '@/components/Bookshelf/Bookshelf.vue' 
import EpubViewer from '@/components/Reader/EpubViewer.vue'
import UserProfile from '@/components/User/UserProfile.vue'
import type { SidebarBook } from '@/composables/types'
import { useBookshelf } from '@/composables/useBookshelf'

// --- 路由与状态 ---
const route = useRoute()
const router = useRouter()
const reader = useReader()
const userStore = useUserStore()
const bookId = Number(route.params.id)
const currentUserId = computed(() => userStore.userInfo?.id || 0)

// 1. 【修改】viewMode 增加 'profile' 状态，并删除 isProfileOpen
const viewMode = ref<'shelf' | 'reader' | 'profile' | 'stats'>('shelf')

// 书架列表数据
const booksList = ref<SidebarBook[]>([])


// 加载书架列表逻辑 (保持不变)
const loadBooksList = async () => {
  try {
    const books = await db.books
      .where('userId')
      .equals(currentUserId.value)
      .toArray()
    booksList.value = books.map(b => {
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

// 2. 【新增】切换到统计模式
const handleOpenStats = () => {
  viewMode.value = 'stats'
}

// --- 核心逻辑：根据 ID 加载书籍 ---
// --- 核心逻辑：根据 ID 加载书籍 ---
const loadBookFromRoute = async () => {
  const bookId = Number(route.params.id)
  
  // A. 如果 URL 里没有 ID，显示书架
  if (!bookId) {
    viewMode.value = 'shelf'
    loadBooksList()
    return
  }

  // B. 如果有 ID，进入阅读模式
  viewMode.value = 'reader' 
  
  if (booksList.value.length === 0) {
    await loadBooksList()
  }

  await nextTick() 

  try {
    const book = await db.books.get(bookId)
    if (book && book.data) {
      const arrayBuffer = await book.data.arrayBuffer()
      
      // ✅✅✅【核心修改点】：传入 book.cloudId 作为第 3 个参数
      // 现在的顺序是：元素ID, 本地ID, 云端ID, 文件数据
      await reader.init('viewer', bookId, book.cloudId, arrayBuffer)
      
    } else {
      router.replace('/') 
    }
  } catch (e) {
    console.error('加载书籍失败', e)
    router.replace('/')
  }
}

// 打开书 (点击书架里的书)
const handleOpenBook = (id: string) => {
  // 路由变化会触发 watch，从而调用 loadBookFromRoute 修改 viewMode
  router.push(`/reader/${id}`)
}

// 2. 【修改】打开个人中心
const handleOpenProfile = () => {
  viewMode.value = 'profile' // 直接切换模式
}

// 3. 【修改】关闭个人中心 (回到书架)
const closeProfile = () => {
  // 如果当前 URL 包含书籍 ID，为了逻辑统一，建议清除路由回到纯净书架
  if (route.params.id) {
    router.push('/')
  } else {
    viewMode.value = 'shelf'
  }
}

// 4. 【修改】回到书架 (侧边栏 Home 按钮)
const backToShelf = () => {
  if (route.params.id) {
    router.push('/')
  } else {
    viewMode.value = 'shelf'
  }
}

// 关闭书籍 (EpubViewer 的关闭事件)
const handleCloseBook = () => {
  reader.reset()
  router.push('/')
}

// 5. 【新增】关闭统计页 (回到之前的状态)
const closeStats = () => {
  // 如果 URL 里有书籍 ID，说明之前可能在阅读，切换回阅读模式
  if (route.params.id) {
    viewMode.value = 'reader'
  } else {
    // 否则回到书架
    viewMode.value = 'shelf'
  }
}

// ✅✅✅ 新增：监听视图模式变化，一旦离开阅读器，立刻停止听书
watch(viewMode, (newMode) => {
  if (newMode !== 'reader') {
    // 如果当前正在听书，这行代码会强制停止
    // 如果没在听，调用它也没副作用（因为 stopSpeaking 内部有判断）
    reader.stopSpeaking()
  }
})

// --- 监听路由变化 ---
watch(
  () => route.params.id,
  () => { loadBookFromRoute() },
  { immediate: true }
)

watch(currentUserId, () => { loadBooksList() })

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

const activeTab = ref('toc')


onMounted(() => {
  window.addEventListener('resize', reader.resize)
  loadBooksList()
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
        :is-reading="viewMode === 'reader'"
        :show-profile="viewMode === 'profile'"
        :show-stats="viewMode === 'stats'" 
        @go-home="backToShelf"
        @open-profile="handleOpenProfile"
        @open-stats="handleOpenStats"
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

      :tts="reader.tts"                         
      @start-speaking="reader.startSpeaking"    
      @stop-speaking="reader.stopSpeaking"
    />

    <div  class="resize-handle" @mousedown="startResize"></div>

    <div class="layout-content">
      
      <UserProfile 
        v-if="viewMode === 'profile'" 
        @close="closeProfile" 
      />

      <Bookshelf 
        v-else-if="viewMode === 'shelf'" 
        @update-list="loadBooksList" 
      />

      <EpubViewer 
        v-else-if="viewMode === 'reader'"
        :title="reader.metadata.value?.title || '加载中...'"
        :book-id="bookId"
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

      <ReadingStats 
        v-else-if="viewMode === 'stats'"
        @close="closeStats"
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
  /* background: #fff; <-- 删除 */
  background: var(--app-bg); /* ✅ 已修改：使用应用背景色 */
  color: var(--text-primary); /* ✅ 已修改：默认文字颜色 */
  transition: background-color 0.3s ease; /* 添加过渡效果让切换更丝滑 */
}

.layout-icons {
  flex: 0 0 50px;
  /* border-right: 1px solid #eee; <-- 删除 */
  border-right: 1px solid var(--border-color); /* ✅ 已修改：边框颜色 */
  z-index: 2;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: var(--surface-bg); /* ✅ 已新增：确保侧边栏有背景色 */
}

.layout-sidebar {
  flex-shrink: 0;
  z-index: 1;
  background: var(--surface-bg); /* ✅ 已新增：目录侧边栏背景 */
  border-right: 1px solid var(--border-color); /* ✅ 已新增：右侧分割线 */
}

.resize-handle {
  width: 5px;
  cursor: col-resize;
  background: transparent;
  z-index: 10;
  transition: background 0.2s;
}

.resize-handle:hover, .reader-layout.resizing .resize-handle {
  background: #1677ff; /* 品牌色通常不需要变，或者可以用 var(--active-text) */
}

.layout-content {
  flex: 1;
  position: relative;
  overflow: hidden;
  /* background: #fff; <-- 删除 */
  background: var(--app-bg); /* ✅ 已修改：内容区背景 */
}
</style>