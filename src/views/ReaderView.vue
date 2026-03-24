<script setup lang="ts">
import { ref, nextTick, watch, onMounted, onBeforeUnmount, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { db } from '@/db' 
import { useReader } from '@/composables/useReader'
import { useUserStore } from '@/stores/user'
// 组件引入
import ReadingStats from '@/components/Reader/ReadingStats.vue' // ✅ 引入新组件
import { usePdfCore } from '@/composables/usePdfCore'
import SidebarIcons from '@/components/Reader/SidebarIcons.vue'
import SidebarToc from '@/components/Reader/SidebarToc.vue'
import Bookshelf from '@/components/Bookshelf/Bookshelf.vue' 
import EpubViewer from '@/components/Reader/EpubViewer.vue'
// ✅【新增】引入其他格式的 Viewer（即使文件还没建，先写好占位）
import TxtViewer from '@/components/Reader/TxtViewer.vue' 
import PdfViewer from '@/components/Reader/PdfViewer.vue'
import UserProfile from '@/components/User/UserProfile.vue'
import { askAiAssistant } from '@/api/ai' 
import type { SidebarBook } from '@/composables/types'
import { useBookshelf } from '@/composables/useBookshelf'
import { useReaderProgress } from '@/composables/useReaderProgress'

// 新增：获取 TxtViewer 实例，为了调用它的 jumpTo 方法
const txtViewerRef = ref<any>(null)

// 新增：存 TXT 专属的目录
const txtToc = ref<any[]>([])

// ✅ 1. 新增：专门存当前书的云端 ID
const currentCloudId = ref<string | number | undefined>(undefined)

// 1. 【新增】声明 PDF 目录的变量和引用
const pdfViewerRef = ref<any>(null) // 获取 PDF 组件实例
const pdfToc = ref<any[]>([])      // 存储 PDF 目录

// ✅ 1. 新增：存 TXT 传上来的笔记数据
const txtAnnotations = ref<any[]>([])
const pdfAnnotations = ref<any[]>([])

// 2. 【修改】更新智能目录计算属性（加上 pdf 的判断）
const currentToc = computed(() => {
  if (currentBookFormat.value === 'epub') return reader.toc.value
  if (currentBookFormat.value === 'txt') return txtToc.value
  if (currentBookFormat.value === 'pdf') return pdfToc.value // ✅ 新增：PDF 分流
  return []
})

// ✅ 2. 核心大一统：智能判断当前侧边栏该显示谁的笔记
const currentAnnotations = computed(() => {
  if (currentBookFormat.value === 'epub') return reader.annotations.value
  if (currentBookFormat.value === 'txt') return txtAnnotations.value 
  if (currentBookFormat.value === 'pdf') return pdfAnnotations.value
  return [] 
})

// 3. 【修改】更新跳转逻辑
// --- 🌟 升级：侧边栏点击跳转分流 ---
const handleTocSelect = (href: string) => {
  if (currentBookFormat.value === 'epub') {
    reader.goTo(href) 
  } else if (currentBookFormat.value === 'txt') {
    // ✅ 智能判断：如果是 txt-loc 开头，说明点的是笔记；否则点的是目录
    if (href.startsWith('txt-loc:')) {
      txtViewerRef.value?.jumpToCfi(href)
    } else {
      txtViewerRef.value?.jumpTo(href)
    }
  } else if (currentBookFormat.value === 'pdf') {
    pdfViewerRef.value?.jumpToPage(href) 
  }
}

// 1. 引入刚才写好的 Hook（你应该已经引入了）
// const txtCore = useTxtCore()
// const pdfCore = usePdfCore() (注意：你现在的代码里 PDF 和 TXT 的逻辑可能在子组件里，
// 如果在子组件里，我们就需要通过 ref 调用子组件的方法)

// 2. 创建一个统一的搜索处理函数
const handleGlobalSearch = async (q: string) => {
  // 1. 统一重置状态
  reader.searchResults.value = []
  
  // 2. 如果输入为空，清空并返回
  if (!q || q.trim() === '') {
    reader.isSearching.value = false
    return
  }

  // 3. 记录当前搜索词，用于后续匹配检查
  reader.isSearching.value = true

  try {
    if (currentBookFormat.value === 'epub') {
      await reader.doSearch(q)
    } else if (currentBookFormat.value === 'txt') {
      // 🌟 安全检查：确保 ref 存在
      if (txtViewerRef.value) {
        const results = txtViewerRef.value.doSearch(q) || []
        reader.searchResults.value = results
      }
    } else if (currentBookFormat.value === 'pdf') {
      // 🌟 安全检查：确保 PDF 组件还在页面上
      if (pdfViewerRef.value) {
        await pdfViewerRef.value.doSearch(q, (newMatches: any[]) => {
          // 🌟 二次安全检查：如果此时用户已经切换了模式，不再更新结果
          if (viewMode.value === 'reader' && currentBookFormat.value === 'pdf') {
            reader.searchResults.value.push(...newMatches)
          }
        })
      }
    }
  } catch (err) {
    console.error('搜索流程中断:', err)
  } finally {
    reader.isSearching.value = false
  }
}

// --- 路由与状态 ---
const route = useRoute()
const router = useRouter()
const reader = useReader()
const bookId = computed(() => Number(route.params.id)) // 确保它是一个响应式 computed 或 ref
// 🌟 1. bookId 已经是 computed 了，直接用
const bookRef = ref(null)        // PDF 不需要 epub book
const locationsReady = ref(true) // PDF 直接 true

// 🌟 2. 创建统一进度系统
const readerProgress = useReaderProgress(
  bookId,
  bookRef,
  locationsReady
)
const userStore = useUserStore()
//const bookId = Number(route.params.id)
const currentUserId = computed(() => userStore.userInfo?.id || 0)
// 🌟 正式定义 pdfCore，这样下面的 loadBookFromRoute 才能找到它
const pdfCore = usePdfCore()

// ✅【新增】用于记录当前正在阅读的书籍格式，默认兜底为 epub 保证旧书能看
const currentBookFormat = ref<'epub' | 'pdf' | 'txt'>('epub')
// ✅【新增】临时存一下书籍的原始信息，方便传给其他 Viewer
const currentBookData = ref<ArrayBuffer | null>(null)
const currentBookTitle = ref('')

// --- 🌟 AI 面板的状态管理 ---
const showAiPanel = ref(false)
const isAiLoading = ref(false)
const aiResult = ref('')
const aiSourceText = ref('') // 记录选中的原文

// --- 🌟 处理从 EpubViewer 传上来的 AI 动作 ---
// --- 🌟 升级：处理跨格式的 AI 动作 ---
const handleAiAction = async (payload: any) => {
  let text = ''
  let action = ''

  // 1. 智能提取文本和动作 (抹平 EPUB 和 TXT 的差异)
  if (typeof payload === 'string') {
    // EPUB 传上来的只是 action 字符串
    action = payload
    if (currentBookFormat.value === 'epub') {
      text = reader.menuState.value.text
      reader.menuState.value.visible = false 
      
      const iframe = document.querySelector('#viewer iframe') as HTMLIFrameElement
      iframe?.contentWindow?.getSelection()?.removeAllRanges()
    }
  } else {
    // TXT 传上来的是对象 { action: 'explain', text: 'xxx' }
    action = payload.action
    text = payload.text || ''
    
    if (currentBookFormat.value === 'txt') {
      window.getSelection()?.removeAllRanges()
    }
  }

  if (!text) return

  // 2. 打开侧边栏，显示 Loading
  aiSourceText.value = text
  showAiPanel.value = true
  isAiLoading.value = true
  aiResult.value = ''

  try {
    // 3. 调用后端 AI 接口
    const res = await askAiAssistant(text, action)
    aiResult.value = (res as any).data || '未获取到内容'
  } catch (error) {
    aiResult.value = '服务器开了个小差，请稍后再试。'
  } finally {
    isAiLoading.value = false
  }
}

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
        cover: coverUrl,
        isDownloaded: !!b.data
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
const loadBookFromRoute = async () => {
  const bookId = Number(route.params.id)
  if (!bookId) {
    viewMode.value = 'shelf'
    return
  }

  // 🌟 1. 先清空旧的状态，防止组件残留
  currentBookFormat.value = '' as any 
  currentBookData.value = null
  
  await nextTick() // 给 Vue 一个喘息的机会去销毁旧组件

  try {
    const book = await db.books.get(bookId)
    if (book && book.data) {
      const arrayBuffer = await book.data.arrayBuffer()

      // ✅ 核心逻辑：如果它是 PDF 且没有封面，则生成
    if (book.format === 'pdf' && !book.cover) {
      console.log('🖼️ 准备生成封面...')
      // 注意：这里使用刚才导出的 pdfCore
      const coverBlob = await pdfCore.generatePdfCover(arrayBuffer, 200)
      if (coverBlob) {
        // 更新数据库
        await db.books.update(bookId, { cover: coverBlob })
        console.log('✅ 封面已存入数据库')
        // 🌟 刷新书架列表，让封面立刻生效
        loadBooksList()
      }
    }
      
      // 🌟 2. 严格控制赋值顺序
      currentBookTitle.value = book.title
      currentCloudId.value = book.cloudId
      currentBookData.value = arrayBuffer
      
      // 最后再改变格式，触发组件挂载
      currentBookFormat.value = book.format || 'epub'
      viewMode.value = 'reader'

      if (currentBookFormat.value === 'epub') {
        await reader.init('viewer', bookId, book.cloudId, arrayBuffer)
      }
    }
  } catch (e) {
    console.error('加载书籍失败', e)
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
  // 1. 重置 reader 状态（这会清空搜索结果和 loading 状态）
  reader.reset()
  
  // 2. 🌟 强制将 format 设为空，防止 Vue 在路由还没跳转完时尝试渲染
  currentBookFormat.value = '' as any 
  currentBookData.value = null
  
  // 3. 跳转回书架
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

// 处理侧边栏的删除分流
const handleRemoveAnnotation = (id: string) => {
  if (currentBookFormat.value === 'epub') {
    reader.removeAnnotation(id)
  } else if (currentBookFormat.value === 'txt') {
    txtViewerRef.value?.removeAnnotation(id)
  } else if (currentBookFormat.value === 'pdf') {
    pdfViewerRef.value?.removeAnnotation(id) // 👈 确保这行存在
  }
}

// 处理侧边栏的更新分流
const handleUpdateAnnotation = (id: string, payload: any) => {
  if (currentBookFormat.value === 'epub') {
    reader.updateAnnotation(id, payload)
  } else if (currentBookFormat.value === 'txt') {
    txtViewerRef.value?.updateAnnotation(id, payload)
  } else if (currentBookFormat.value === 'pdf') {
    pdfViewerRef.value?.updateAnnotation(id, payload) // 👈 确保这行存在
  }
}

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
      :toc="currentToc"             
      :activeHref="reader.activeHref.value"
      
      :theme="reader.theme.value"
      :fontSize="reader.fontSize.value"
      :fontFamily="reader.fontFamily.value"
      :lineHeight="reader.lineHeight.value"
      :fontWeight="reader.fontWeight.value"
      :viewMode="reader.viewMode.value"
      
      :annotations="currentAnnotations"
      
      :searchResults="reader.searchResults.value"
      :isSearching="reader.isSearching.value"
      
      :books="booksList"
      :currentBookId="Number(route.params.id) || 0"

      :images="reader.images.value"
      
      @update:theme="reader.theme.value = $event"
      @update:fontSize="reader.fontSize.value = $event"
      @update:lineHeight="reader.lineHeight.value = $event"
      @update:fontWeight="reader.fontWeight.value = $event"
      @update:viewMode="reader.viewMode.value = $event"
      @update:fontFamily="reader.fontFamily.value = $event"
      
      
      @select="handleTocSelect"
      @removeAnnotation="handleRemoveAnnotation"
      @updateAnnotation="handleUpdateAnnotation"
      @search="handleGlobalSearch"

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

      <template v-else-if="viewMode === 'reader'">
        
        <EpubViewer 
          v-if="currentBookFormat === 'epub'"
          :title="reader.metadata.value?.title || currentBookTitle || '加载中...'"
          :book-id="bookId"
          :activeHref="reader.activeHref.value"
          :progress="reader.progress.value"
          :locationsReady="reader.locationsReady.value"
          
          :menuVisible="reader.menuState.value.visible"
          :menuX="reader.menuState.value.x"
          :menuY="reader.menuState.value.y"
          :menuMode="reader.menuState.value.currentAnnotation ? 'edit' : 'create'"
          
          @prev="reader.prev"
          @next="reader.next"
          @resize="reader.resize"
          @close="handleCloseBook" 
          @select-color="reader.confirmSelection"
          
          @copy="reader.copySelection"  
          @delete="reader.deleteSelection"
          @edit-note="reader.editNote"
          @menu-close="reader.menuState.value.visible = false"
          @ai-action="handleAiAction" 
        />

        <TxtViewer 
          v-else-if="viewMode === 'reader' && currentBookFormat === 'txt'"
          ref="txtViewerRef"
          :book-id="bookId"   
          :cloud-id="currentCloudId"                
          :bookData="currentBookData"
          :title="currentBookTitle"
          :fontSize="reader.fontSize.value"
          :lineHeight="reader.lineHeight.value"
          :fontFamily="reader.fontFamily.value"
          :fontWeight="reader.fontWeight.value"
          :theme="reader.theme.value"        
          :viewMode="reader.viewMode.value"  
          :reader="readerProgress" 
          @close="handleCloseBook"
          @update-toc="t => txtToc = t"       
          
          @update-annotations="list => txtAnnotations = list" 
          @ai-action="handleAiAction"
        />

        <PdfViewer 
          v-else-if="viewMode === 'reader' && currentBookFormat === 'pdf'"
          ref="pdfViewerRef"
          :book-id="bookId"                   
          :bookData="currentBookData"
          :title="currentBookTitle"
          :reader="readerProgress"  
          @close="handleCloseBook"
          @update-toc="t => pdfToc = t"  
          @update-annotations="list => pdfAnnotations = list" 
          @ai-action="handleAiAction"
        />
        
      </template>

      <ReadingStats 
        v-else-if="viewMode === 'stats'"
        @close="closeStats"
      />

      <ReadingStats 
        v-else-if="viewMode === 'stats'"
        @close="closeStats"
      />

      <transition name="slide-right">
        <div v-if="showAiPanel" class="ai-result-panel">
          <div class="ai-header">
            <span class="ai-title">🤖 AI 阅读助手</span>
            <button class="close-btn" @click="showAiPanel = false">×</button>
          </div>
          
          <div class="ai-content">
            <div class="quote-text">"{{ aiSourceText }}"</div>
            
            <div v-if="isAiLoading" class="loading-state">
              <span class="loader">✨</span> 正在思考中...
            </div>
            
            <div v-else class="ai-answer">
              {{ aiResult }}
            </div>
          </div>
        </div>
      </transition>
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

/* --- AI 结果侧边栏 --- */
.ai-result-panel {
  position: absolute; /* 因为放在了相对定位的 layout-content 里，用 absolute 即可 */
  right: 20px;
  top: 20px; 
  width: 320px;
  background: var(--surface-bg, rgba(255, 255, 255, 0.95));
  backdrop-filter: blur(10px);
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
  border: 1px solid var(--border-color, #f0f0f0);
  z-index: 9999; 
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.ai-header {
  padding: 14px 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid var(--border-color, #f0f0f0);
  background: var(--hover-bg, #fafafa);
}

.ai-title {
  font-weight: 600;
  color: #1677ff;
  font-size: 15px;
}

.close-btn {
  background: none;
  border: none;
  font-size: 20px;
  cursor: pointer;
  color: var(--text-secondary, #999);
  line-height: 1;
}
.close-btn:hover { color: #ff4d4f; }

.ai-content {
  padding: 16px;
  max-height: 60vh;
  overflow-y: auto;
}

.quote-text {
  font-size: 13px;
  color: var(--text-secondary, #666);
  border-left: 3px solid #1677ff;
  padding-left: 10px;
  margin-bottom: 16px;
  background: var(--hover-bg, #f9f9f9);
  padding: 8px 10px;
  border-radius: 0 4px 4px 0;
}

.ai-answer {
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-primary, #333);
  white-space: pre-wrap; 
}

.loading-state {
  color: #1677ff;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 侧滑动画 */
.slide-right-enter-active, .slide-right-leave-active { transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1); }
.slide-right-enter-from, .slide-right-leave-to { opacity: 0; transform: translateX(20px); }
</style>