<script setup lang="ts">
import { ref, onMounted, nextTick } from 'vue'
import { usePdfCore } from '@/composables/usePdfCore'

const props = defineProps<{
  bookId?: number
  bookData: ArrayBuffer | null | undefined
  title?: string
}>()

const emit = defineEmits(['close'])
const { isLoading, numPages, initPdf, renderPage } = usePdfCore()

// 存储所有页面的 canvas 引用
const canvasRefs = ref<HTMLCanvasElement[]>([])

onMounted(async () => {
  if (props.bookData) {
    try {
      // 1. 初始化文档
      await initPdf(props.bookData)
      
      // 2. 等待 DOM 更新（等 v-for 生成 canvas 节点）
      await nextTick()
      
      // 3. 循环渲染每一页
      for (let i = 1; i <= numPages.value; i++) {
        const canvas = document.getElementById(`pdf-canvas-${i}`) as HTMLCanvasElement
        if (canvas) {
          await renderPage(i, canvas)
        }
      }
    } catch (e) {
      console.error('PDF 渲染流程出错:', e)
    }
  }
})
</script>

<template>
  <div class="main-content">
    <div class="main-header">
      <div class="book-tab">
        <span class="book-title">{{ title || 'PDF文档' }}</span>
        <span class="close-btn" @click="emit('close')">×</span>
      </div>
      <div class="breadcrumbs">PDF 模式 - 共 {{ numPages }} 页</div>
    </div>

    <div class="reader-wrapper pdf-scroll-container">
      <div v-if="isLoading" class="loading-status">
        正在解析 PDF 像素内容...
      </div>
      
      <div v-else class="pdf-pages">
        <div v-for="pageNo in numPages" :key="pageNo" class="page-item">
          <canvas :id="`pdf-canvas-${pageNo}`"></canvas>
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
</style>