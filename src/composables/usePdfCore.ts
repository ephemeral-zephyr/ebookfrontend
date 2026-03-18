import { ref, shallowRef } from 'vue' // 1. 引入 shallowRef
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs'
import PdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs?worker'

pdfjsLib.GlobalWorkerOptions.workerPort = new PdfWorker()

export function usePdfCore() {
  // 2. ✅ 使用 shallowRef 代替 ref
  // 这可以防止 Vue 对 PDF 实例进行 Proxy 包装
  const pdfDoc = shallowRef<any>(null) 
  
  const numPages = ref(0)
  const isLoading = ref(true)

  const initPdf = async (data: ArrayBuffer) => {
    isLoading.value = true
    try {
      const loadingTask = pdfjsLib.getDocument({ data })
      const doc = await loadingTask.promise
      
      // 3. 直接赋值即可
      pdfDoc.value = doc
      numPages.value = doc.numPages
      return doc
    } catch (error) {
      console.error('❌ PDF加载失败:', error)
      throw error
    } finally {
      isLoading.value = false
    }
  }

  const renderPage = async (pageNo: number, canvas: HTMLCanvasElement) => {
    // 这里访问 pdfDoc.value 拿到的是原始对象，不再是 Proxy
    if (!pdfDoc.value) return

    try {
      const page = await pdfDoc.value.getPage(pageNo)
      const viewport = page.getViewport({ scale: 1.5 })

      const context = canvas.getContext('2d')
      if (!context) return

      canvas.height = viewport.height
      canvas.width = viewport.width

      await page.render({
        canvasContext: context,
        viewport
      }).promise
    } catch (error) {
      console.error('❌ 页面渲染出错:', error)
    }
  }

  return { pdfDoc, numPages, isLoading, initPdf, renderPage }
}