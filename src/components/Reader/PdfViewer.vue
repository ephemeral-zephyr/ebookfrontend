<script setup lang="ts">
import { ref, onMounted, nextTick } from 'vue'
import { debounce } from 'lodash-es'
import { db } from '@/db'
import { usePdfCore } from '@/composables/usePdfCore'

const props = defineProps<{
  bookId?: number
  bookData: ArrayBuffer | null | undefined
  title?: string
}>()

// ✅ 1. 从 usePdfCore 中多解构出一个 extractOutline
const { isLoading, numPages, initPdf, renderPage, extractOutline } = usePdfCore()

// ✅ 2. 增加 update-toc 事件声明
const emit = defineEmits(['close', 'update-toc'])

const scrollContainer = ref<HTMLElement | null>(null)
const currentPage = ref(1)

// ✅ 记录已经渲染过的页码，避免重复渲染
const renderedPages = ref(new Set<number>())
// ✅ 正在渲染中的页码，防止多次触发同一页的渲染任务
const renderingPages = new Set<number>()

// 进度保存逻辑保持不变
const savePdfProgress = debounce(async (page: number) => {
  if (!props.bookId) return
  await db.progress.put({
    bookId: props.bookId,
    cfi: `pdf-page-${page}`,
    percentage: page / numPages.value,
    updatedAt: Date.now()
  })
}, 500)

// ✅ 核心优化：懒加载观察者
const initLazyObserver = () => {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(async (entry) => {
      const pageNo = parseInt(entry.target.getAttribute('data-page') || '1')
      
      if (entry.isIntersecting) {
        // 1. 更新当前页码和进度
        currentPage.value = pageNo
        savePdfProgress(pageNo)

        // 2. 如果该页还没渲染，且不在渲染中，则启动渲染
        if (!renderedPages.value.has(pageNo) && !renderingPages.has(pageNo)) {
          renderingPages.add(pageNo)
          
          const canvas = document.getElementById(`pdf-canvas-${pageNo}`) as HTMLCanvasElement
          if (canvas) {
            await renderPage(pageNo, canvas)
            renderedPages.value.add(pageNo) // 标记为已完成
          }
          renderingPages.delete(pageNo)
        }
      }
    })
  }, {
    root: scrollContainer.value,
    threshold: 0.1, // 只要露出一部分就开始加载
    rootMargin: '200px 0px' // ✅ 提前 200 像素开始预加载，提升用户翻页顺滑度
  })

  document.querySelectorAll('.page-item').forEach(el => observer.observe(el))
}

// ✅ 3. 新增跳转方法并暴露给外部
const jumpToPage = (href: string) => {
  const pageNo = parseInt(href.replace('page-', ''))
  if (isNaN(pageNo)) return
  const targetEl = document.querySelector(`[data-page="${pageNo}"]`)
  if (targetEl) {
    targetEl.scrollIntoView({ behavior: 'smooth' })
  }
}
defineExpose({ jumpToPage })

onMounted(async () => {
  if (props.bookData) {
    try {
      // 1. 初始化 PDF
      await initPdf(props.bookData)
      
      // ✅ 2. 【核心】提取目录并发送给父组件
      const toc = await extractOutline()
      console.log('PDF 目录提取成功:', toc)
      emit('update-toc', toc || []) // 哪怕没有目录，也要发个空数组，让“加载中”消失
      
      await nextTick()
      
      // 3. 恢复进度
      const record = await db.progress.get(props.bookId!)
      if (record && record.cfi.startsWith('pdf-page-')) {
        const targetPage = parseInt(record.cfi.replace('pdf-page-', ''))
        const targetEl = document.querySelector(`[data-page="${targetPage}"]`)
        if (targetEl) targetEl.scrollIntoView()
      }

      // 4. 启动观察者
      initLazyObserver()
    } catch (e) {
      console.error('PDF 初始化流程失败', e)
      emit('update-toc', []) // 报错也停止加载状态
    }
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

    <div class="reader-wrapper pdf-scroll-container" ref="scrollContainer">
      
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
          
          <div v-if="!renderedPages.has(pageNo)" class="page-placeholder">
             <div class="page-loader">
               <span class="spinner"></span>
               正在加载第 {{ pageNo }} 页
             </div>
          </div>
        </div>
      </div>

    </div>

    <div class="main-footer pdf-footer">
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

  </div>
</template>

<style scoped>
/* ============================================================
   🌟 全局视觉重构：接入变量，适配扁平/夜间模式
   ============================================================ */

.pdf-viewer-root {
  height: 100%;
  flex: 1;
  display: flex;
  flex-direction: column;
  /* ✅ 关键：使用全局应用背景色 */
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
  border-bottom: 1px solid var(--border-color, transparent);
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

/* --- ✅ PDF 页脚重构 --- */
.pdf-footer {
  flex: 0 0 32px; /* 固定高度，不占用过多空间 */
  height: 32px;
  background: var(--surface-bg, #ffffff);
  border-top: 1px solid var(--border-color, rgba(0,0,0,0.06));
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 20px;
  font-size: 11px; /* 字体稍微小一点，显得更精致 */
  color: var(--text-secondary, #999);
  transition: all 0.3s ease;
  z-index: 10;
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
  opacity: 0.6;
  letter-spacing: 0.5px;
}

.percentage-value {
  font-variant-numeric: tabular-nums; /* 防止数字跳动 */
  font-weight: 500;
  color: var(--text-primary);
}

/* 适配夜间模式的微调 */
[data-theme='dark'] .pdf-footer {
  background: var(--surface-bg);
  box-shadow: 0 -2px 10px rgba(0,0,0,0.2);
}
</style>