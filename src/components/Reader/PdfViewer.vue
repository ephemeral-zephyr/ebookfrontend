<script setup lang="ts">
import { ref, onMounted, nextTick, watch, toRef } from 'vue'
import { debounce } from 'lodash-es'
import { usePdfCore } from '@/composables/usePdfCore'
import { usePdfAnnotations } from '@/composables/usePdfAnnotations'
import type { useReaderProgress } from '@/composables/useReaderProgress'
import 'pdfjs-dist/web/pdf_viewer.css'

// =============================
// 1. Props（新增 reader）
// =============================
const props = defineProps<{
  bookId: number
  bookData: ArrayBuffer | null | undefined
  title?: string
  reader: ReturnType<typeof useReaderProgress> // 🌟 核心：接入統一進度系統
}>()

// =============================
// 2. Emit
// =============================
const emit = defineEmits([
  'close', 
  'update-toc', 
  'ai-action', 
  'update-annotations'
])

// =============================
// 3. PDF 核心
// =============================
const { 
  isLoading, 
  numPages, 
  initPdf, 
  renderPage, 
  extractOutline, 
  doSearch 
} = usePdfCore()

// =============================
// 4. 批註系統
// =============================
const bookIdRef = toRef(props, 'bookId')

const { 
  annotationsList, 
  menuState, 
  handleSelection, 
  applyHighlight, 
  handleAiAction, 
  handleCopy,
  loadAnnotations, 
  restorePageAnnotations,
  handleMarkClick, 
  removeAnnotation, 
  updateAnnotation, 
  deleteAnnotation, 
  editNote 
} = usePdfAnnotations(bookIdRef, emit)

// =============================
// 5. UI 狀態
// =============================
const scrollContainer = ref<HTMLElement | null>(null)
const currentPage = ref(1)
const renderedPages = ref(new Set<number>())
const renderingPages = new Set<number>()

// =============================
// 6. 🌟 統一進度上報（只走一條鏈路）
// =============================
const reportProgress = debounce((page: number) => {
  if (!numPages.value) return
  
  const ratio = page / numPages.value
  const cfi = `page-${page}`

  // 🌟 唯一入口：交給 reader（本地 + 雲端）
  props.reader.updateManualProgress(ratio, cfi)
}, 500)

// =============================
// 7. 頁碼監聽
// =============================
watch(currentPage, (newVal) => {
  if (numPages.value > 0) {
    reportProgress(newVal)
  }
})

// 批註同步
watch(annotationsList, (newList) => {
  emit('update-annotations', newList)
}, { deep: true })

// =============================
// 8. 懶加載渲染
// =============================
const initLazyObserver = () => {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(async (entry) => {
      const pageNo = parseInt(entry.target.getAttribute('data-page') || '1')
      
      if (entry.isIntersecting) {
        currentPage.value = pageNo

        if (!renderedPages.value.has(pageNo) && !renderingPages.has(pageNo)) {
          renderingPages.add(pageNo)
          
          const canvas = document.getElementById(`pdf-canvas-${pageNo}`) as HTMLCanvasElement
          const textLayer = document.getElementById(`pdf-text-${pageNo}`) as HTMLDivElement
          
          if (canvas && textLayer) {
            await renderPage(pageNo, canvas, textLayer)
            renderedPages.value.add(pageNo)
            setTimeout(() => restorePageAnnotations(pageNo), 50)
          }

          renderingPages.delete(pageNo)
        }
      }
    })
  }, {
    root: scrollContainer.value,
    threshold: 0.1,
    rootMargin: '200px 0px'
  })

  document.querySelectorAll('.page-item').forEach(el => observer.observe(el))
}

// =============================
// 9. 跳轉
// =============================
const jumpToPage = (cfi: string) => {
  const pageNo = parseInt(cfi.replace('pdf-page-', '').replace('page-', ''))
  if (isNaN(pageNo)) return
  
  const targetEl = document.querySelector(`[data-page="${pageNo}"]`)
  if (targetEl) {
    targetEl.scrollIntoView({ behavior: 'smooth' })
  }
}

// 對外暴露
defineExpose({ 
  jumpToPage, 
  removeAnnotation, 
  updateAnnotation, 
  doSearch 
})

// =============================
// 10. 初始化流程（🔥 關鍵）
// =============================
onMounted(async () => {
  if (!props.bookData) return

  try {
    // A. 載入批註
    await loadAnnotations()

    // B. 初始化 PDF
    await initPdf(props.bookData)

    // C. 提取目錄
    const toc = await extractOutline()
    emit('update-toc', toc || [])

    await nextTick()

    // 🌟 D. 從「統一進度系統」恢復（含雲端）
    const cfi = await props.reader.loadProgress()
    if (cfi) {
      jumpToPage(cfi)
    }

    // E. 啟動懶加載
    initLazyObserver()

  } catch (e) {
    console.error('PDF 初始化流程失敗', e)
    emit('update-toc', [])
  }
})
</script>


<template>
  <div class="main-content pdf-viewer-root">
    
    <div class="main-header pdf-header">
      <div class="book-tab pdf-tab">
        <span class="book-title">{{ title || 'PDF文档' }}</span>
        <span class="close-btn" @click="emit('close')" title="关闭书籍">×</span>
      </div>
    </div>

    <div 
      class="reader-wrapper pdf-scroll-container" 
      ref="scrollContainer"
      @mouseup="handleSelection"
      @touchend="handleSelection"
      @click="handleMarkClick"     >
      
      <transition name="fade">
        <div v-if="isLoading" class="pdf-loading-skeleton">
          <div v-for="i in 3" :key="i" class="skeleton-page">
            <div class="skeleton-text"></div>
            <div class="skeleton-text" style="width: 80%"></div>
            <div class="skeleton-text" style="width: 90%"></div>
          </div>
        </div>
      </transition>
      
      <div v-if="!isLoading" class="pdf-pages">
        <div 
          v-for="pageNo in numPages" 
          :key="pageNo" 
          class="page-item" 
          :data-page="pageNo"
          :class="{ 'is-rendered': renderedPages.has(pageNo) }"
        >
          <canvas :id="`pdf-canvas-${pageNo}`" v-show="renderedPages.has(pageNo)"></canvas>
          
          <div class="interactive-layer" v-show="renderedPages.has(pageNo)">
            <div :id="`pdf-text-${pageNo}`" class="textLayer"></div>
          </div>
          
          <div v-if="!renderedPages.has(pageNo)" class="page-placeholder">...</div>
        </div>
      </div>

    </div>

    <div 
      class="main-footer pdf-footer"
      :style="{ '--progress-width': numPages > 0 ? ((currentPage / numPages) * 100) + '%' : '0%' }"
    >
      <div class="footer-left">
        <span class="current-page">{{ currentPage }}</span>
        <span class="separator">/</span>
        <span class="total-pages">{{ numPages }} 页</span>
      </div>
      
      <div class="footer-right">
        <span class="percentage-label">进度</span>
        <span class="percentage-value">
          {{ numPages > 0 ? ((currentPage / numPages) * 100).toFixed(2) : '0.00' }}%
        </span>
      </div>
    </div>

    <SelectMenu
      :visible="menuState.visible"
      :x="menuState.x"
      :y="menuState.y"
      :mode="menuState.mode"
      @close="menuState.visible = false"
      @select-color="applyHighlight"
      @copy="handleCopy"
      @ai-action="handleAiAction"
      @delete="deleteAnnotation"   @edit-note="editNote"        />

  </div>
</template>

<style scoped>
/* ============================================================
   🌟 全局视觉重构：接入 AntD 风格变量，适配扁平/夜间模式
   ============================================================ */

.pdf-viewer-root {
  height: 100%;
  flex: 1;
  display: flex;
  flex-direction: column;
  /* ✅ 关键：使用全局应用背景色 (让背景和书架、设置保持一致) */
  background: var(--app-bg, #f5f5f5);
  overflow: hidden;
  transition: background 0.3s ease;
}

/* --- ✅ 头部(Header) 重构：干净、扁平、一致 --- */
.pdf-header {
  flex: 0 0 64px;
  height: 64px;
  /* ✅ 使用表面背景色和分割线颜色 */
  background: var(--surface-bg, #ffffff);
  border-bottom: 1px solid var(--border-color, rgba(0,0,0,0.06));
  display: flex;
  flex-direction: column;
  transition: all 0.3s ease;
  z-index: 10;
}

.pdf-tab {
  height: 32px;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.book-title {
  max-width: 300px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 13px;
  font-weight: 500;
  /* ✅ 主文字颜色 */
  color: var(--text-primary);
  opacity: 0.85;
}

.close-btn {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  cursor: pointer;
  font-size: 18px;
  color: var(--text-secondary, #999);
  transition: all 0.2s;
}
.close-btn:hover {
  background-color: #ff4d4f;
  color: white;
}

.pdf-breadcrumbs {
  flex: 1;
  display: flex;
  align-items: center;
  padding-left: 16px;
  font-size: 12px;
  /* ✅ 次要文字颜色 */
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums; /* 保证数字宽度一致 */
}
/* --- ✅ PDF 页脚重构 --- */
.pdf-footer {
  flex: 0 0 32px; 
  height: 32px;
  background: var(--surface-bg, #ffffff);
  border-top: 1px solid var(--border-color, rgba(0,0,0,0.06));
  
  /* 🌟 核心排版：把左右两个盒子推向两端 */
  display: flex;
  justify-content: space-between; 
  align-items: center;
  
  padding: 0 24px; /* 左右留出一点呼吸空间 */
  font-size: 12px; 
  color: var(--text-secondary, #999);
  position: relative; /* 为真实的进度条划线做准备 */
  z-index: 10;
}

/* 🌟 赠品：极其精致的顶部进度线条 */
.pdf-footer::before {
  content: '';
  position: absolute;
  top: -1px; /* 盖在边框上 */
  left: 0;
  height: 2px;
  background: var(--active-text, #1677ff);
  /* 利用 CSS 变量动态控制宽度，稍后我们在 HTML 里绑给它 */
  width: var(--progress-width, 0%);
  transition: width 0.3s ease-out;
}

.footer-left {
  display: flex;
  align-items: center;
  gap: 4px;
}

.footer-left .current-page {
  color: var(--active-text, #1677ff);
  font-weight: 600;
}

.footer-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.percentage-label {
  opacity: 0.7;
  letter-spacing: 1px;
}

.percentage-value {
  font-variant-numeric: tabular-nums; /* 保证数字变动时宽度不变，防止抖动 */
  font-weight: 600;
  color: var(--text-primary);
}

/* 夜间模式适配 */
[data-theme='dark'] .pdf-footer {
  background: var(--surface-bg);
  box-shadow: 0 -2px 10px rgba(0,0,0,0.2);
}

.current-page {
  /* ✅ 使用品牌色突出当前页 */
  color: var(--active-text, #1677ff);
  font-weight: 600;
}
.separator { margin: 0 4px; opacity: 0.5; }

/* --- ✅ PDF 滚动容器：留白更精致 --- */
.pdf-scroll-container {
  flex: 1;
  overflow-y: auto;
  padding: 30px 0; /* 上下留白 */
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 30px; /* 页面间距 */
  scroll-behavior: smooth;
}

.pdf-pages {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 30px;
  max-width: 90%; /* 防止在大屏上拉得太宽 */
}

/* --- ✅ 页面卡片(Page Item)：扁平化、软阴影 --- */
.page-item {
  position: relative;
  /* ✅ 关键：白色/夜间模式卡片背景 */
  background: var(--surface-bg, #ffffff);
  /* ✅ 关键：把厚重的rgba(0,0,0,0.3)改为AntD风格的极软阴影 */
  box-shadow: 0 2px 8px var(--shadow-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px; /* 微小的圆角增加精致感 */
  overflow: hidden;
  transition: box-shadow 0.3s ease, transform 0.3s ease;
  
  /* 占位高度，防止滚动条抖动 */
  min-height: 800px; 
  width: fit-content;
  margin: 0 auto;
}

/* 鼠标悬停微调，增加交互感 */
.page-item:hover {
  box-shadow: 0 4px 16px var(--shadow-color, rgba(0, 0, 0, 0.12));
}

canvas {
  max-width: 100%;
  height: auto !important;
  display: block; /* 清除 Canvas 底部的微小间隙 */
}

/* --- ✅ 🌟 视觉魔法的核心：淡入淡出动画 --- */
.interactive-layer {
  position: absolute;
  top: 0; left: 0; right: 0; bottom: 0;
  z-index: 2;
  /* 🌟 当这一页渲染完成时，应用淡入动画 */
  animation: fadeInPage 0.3s ease-out;
}

@keyframes fadeInPage {
  from { opacity: 0; transform: translateY(5px); }
  to { opacity: 1; transform: translateY(0); }
}

/* --- ✅ 🌟 文字与高亮细节修饰 --- */
.textLayer {
  position: absolute;
  top: 0; left: 0; right: 0; bottom: 0;
  overflow: hidden;
  line-height: 1;
  /* ✅ 让文字本身透明，保留选中蓝色背景 */
  color: transparent !important;
}

/* 让选中状态更好看 */
::selection { background: rgba(22, 119, 255, 0.3); }

/* ✅ 给 PDF.js 碎纸片 span 加上精致的荧光笔细节 (这一步非常重要) */
:deep(.pdf-highlight-mark) {
  border-radius: 2px;
  /* 🌟 去掉背景色后的 !important，让 JS 的 inline style 能生效 */
  /* 同时保留 color-mix 让颜色带有高级的透明感 */
  background-color: color-mix(in srgb, var(--anno-color) 85%, transparent) !important;
  transition: background-color 0.2s;
}

/* --- ✅ 占位和 Loading 视觉升级 --- */
.page-placeholder {
  position: absolute;
  top: 0; left: 0; right: 0; bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--hover-bg, #fafafa);
}

.page-loader {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  color: var(--text-secondary);
  font-size: 13px;
}

/* 扁平化的旋转动画 */
.spinner {
  width: 24px;
  height: 24px;
  border: 2px solid var(--border-color, rgba(0,0,0,0.06));
  border-top-color: var(--active-text, #1677ff);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

/* ✅ 移除以前底部的 page-number，让页面更纯净。
   当前页码已经显示在 Header 里的 breadcrumbs 了。*/
.page-number { display: none; }

/* --- ✅ Loading 骨架屏样式 --- */
.pdf-loading-skeleton {
  width: 100%;
  max-width: 800px;
  display: flex;
  flex-direction: column;
  gap: 30px;
  align-items: center;
}

.skeleton-page {
  width: 565px; /* A4 比例 */
  height: 800px;
  background: var(--surface-bg);
  border-radius: 4px;
  padding: 40px;
  box-shadow: 0 2px 8px var(--shadow-color, rgba(0, 0, 0, 0.04));
}

.skeleton-text {
  width: 100%;
  height: 20px;
  background: var(--hover-bg, #f0f0f0);
  margin-bottom: 15px;
  border-radius: 2px;
  animation: skeleton-pulse 1.5s infinite;
}

@keyframes spin { to { transform: rotate(360deg); } }
@keyframes skeleton-pulse { 0% { opacity: 0.6; } 50% { opacity: 1; } 100% { opacity: 0.6; } }

/* 简单的淡入淡出动画 */
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>