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
  <div class="main-content">
    <div class="main-header" :style="{ backgroundColor: '#323639', borderBottomColor: '#444' }">
      <div class="book-tab">
        <span class="book-title">{{ title || 'PDF文档' }}</span>
        <span class="close-btn" @click="emit('close')">×</span>
      </div>
      <div class="breadcrumbs">PDF 模式 - 第 {{ currentPage }} / {{ numPages }} 页</div>
    </div>

    <div class="reader-wrapper pdf-scroll-container" ref="scrollContainer">
      <div v-if="isLoading" class="loading-status">正在解析 PDF 结构...</div>
      
      <div v-else class="pdf-pages">
        <div 
          v-for="pageNo in numPages" 
          :key="pageNo" 
          class="page-item" 
          :data-page="pageNo"
          :style="{ minHeight: '800px' }" 
        >
          <canvas :id="`pdf-canvas-${pageNo}`" v-show="renderedPages.has(pageNo)"></canvas>
          
          <div v-if="!renderedPages.has(pageNo)" class="page-placeholder">
             <div class="loader">正在加载第 {{ pageNo }} 页...</div>
          </div>

          <div class="page-number">第 {{ pageNo }} 页</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.main-content { height: 100%; flex: 1; display: flex; flex-direction: column; background: #525659; overflow: hidden; }
.main-header { flex: 0 0 64px; background: #323639; color: white; display: flex; flex-direction: column; border-bottom: 1px solid #444; }
.book-tab { height: 32px; padding: 0 16px; display: flex; align-items: center; justify-content: space-between; font-size: 12px; }
.close-btn { cursor: pointer; font-size: 20px; color: #ccc; }
.close-btn:hover { color: white; }
.breadcrumbs { padding-left: 16px; font-size: 12px; color: #aaa; }

/* 🌟 PDF 滚动容器样式 🌟 */
.pdf-scroll-container {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
}

.pdf-pages {
  display: flex;
  flex-direction: column;
  gap: 30px;
}

.page-item {
  background: white;
  box-shadow: 0 4px 12px rgba(0,0,0,0.3);
  display: flex;
  flex-direction: column;
  align-items: center;
}

canvas {
  max-width: 100%; /* 适配屏幕宽度 */
  height: auto !important;
}

.page-number {
  padding: 8px;
  font-size: 12px;
  color: #666;
  background: #f9f9f9;
  width: 100%;
  text-align: center;
}

.loading-status { color: #eee; margin-top: 50px; text-align: center; }

.page-item {
  min-height: 800px; /* ✅ 关键：给一个大概的预估高度，防止滚动条抖动 */
  width: fit-content;
  background: white;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  margin: 0 auto;
}

.page-placeholder {
  height: 800px;
  width: 565px; /* 对应 A4 比例的预估宽度 */
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f0f0f0;
  color: #999;
}

.loader {
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0% { opacity: 0.5; }
  50% { opacity: 1; }
  100% { opacity: 0.5; }
}
</style>