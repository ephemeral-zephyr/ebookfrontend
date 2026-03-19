import { ref, shallowRef } from 'vue' // 1. 引入 shallowRef
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs'
import PdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs?worker'


pdfjsLib.GlobalWorkerOptions.workerPort = new PdfWorker()

interface PdfTocItem {
  label: string
  href: string
  subitems: PdfTocItem[]
}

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

  // ✅ 新增：递归提取 PDF 目录
  const extractOutline = async () => {
    if (!pdfDoc.value) return []
    try {
      const outline = await pdfDoc.value.getOutline()
      if (!outline) return []

      // ✅ 2. 为递归函数明确指定返回类型为 Promise<PdfTocItem[]>
      const processItems = async (items: any[]): Promise<PdfTocItem[]> => {
        const result: PdfTocItem[] = []
        
        for (const item of items) {
          let pageNumber = 1
          
          if (item.dest) {
            try {
              let dest = item.dest
              if (typeof dest === 'string') {
                dest = await pdfDoc.value.getDestination(dest)
              }
              const pageIndex = await pdfDoc.value.getPageIndex(dest[0])
              pageNumber = pageIndex + 1
            } catch (e) {
              console.warn('解析 PDF 目录页码失败', e)
            }
          }

          result.push({
            label: item.title,
            href: `page-${pageNumber}`,
            // ✅ 这里递归调用就不会再报错了
            subitems: item.items && item.items.length > 0 
                      ? await processItems(item.items) 
                      : []
          })
        }
        return result
      }

      return await processItems(outline)
    } catch (error) {
      console.error('❌ 提取 PDF 目录出错:', error)
      return []
    }
  }

  // ✅ 修改 renderPage：同时接收 canvas 和 textLayerDiv
  const renderPage = async (pageNo: number, canvas: HTMLCanvasElement, textLayerDiv: HTMLDivElement) => {
    if (!pdfDoc.value) return

    try {
      const page = await pdfDoc.value.getPage(pageNo)
      
      // 🌟 1. 获取【显示视口】(用于控制网页上实际占据的 CSS 尺寸，以及文字层定位)
      const baseScale = 1.5 // 基础放大倍数
      const displayViewport = page.getViewport({ scale: baseScale })

      // 🌟 2. 获取【超采样倍率】(在真实 DPR 基础上，再强行加倍！)
      // 如果你是 2K 屏 (DPR=2)，再乘 1.5 就是 3 倍超高清像素采样！
      const dpr = window.devicePixelRatio || 1
      const superSampling = Math.max(dpr * 2, 3) // 保底至少 2 倍采样

      // 🌟 3. 获取【渲染视口】(一个极其巨大的隐藏画布尺寸)
      const renderViewport = page.getViewport({ scale: baseScale * superSampling })

      const context = canvas.getContext('2d')
      if (!context) return

      // --- 🎨 绘制底层超高清 Canvas 画面 ---
      
      // Canvas 内部物理尺寸采用巨大的渲染视口 (不用 Math.floor，避免吃掉边缘像素)
      canvas.width = Math.round(renderViewport.width)
      canvas.height = Math.round(renderViewport.height)

      // Canvas 外部 CSS 尺寸强行压缩为正常显示视口
      canvas.style.width = `${displayViewport.width}px`
      canvas.style.height = `${displayViewport.height}px`

      // 开启 Canvas 2D 引擎的最高质量图像平滑过滤
      context.imageSmoothingEnabled = true
      context.imageSmoothingQuality = 'high'

      // 执行原画级渲染 (这里传 renderViewport，不再需要 transform 矩阵)
      const renderTask = page.render({
        canvasContext: context,
        viewport: renderViewport,
        canvas: canvas
      })
      await renderTask.promise

      // --- ✍️ 覆盖顶层 TextLayer 交互层 ---
      
      const textContent = await page.getTextContent()
      textLayerDiv.innerHTML = ''
      
      // ⚠️ 注意：文字层的尺寸必须严格使用 displayViewport，否则你鼠标选词的坐标全乱了！
      textLayerDiv.style.width = `${displayViewport.width}px`
      textLayerDiv.style.height = `${displayViewport.height}px`
      textLayerDiv.style.setProperty('--scale-factor', displayViewport.scale.toString())

      // 兼容新老版本的 TextLayer 渲染
      try {
        if (typeof (pdfjsLib as any).TextLayer !== 'undefined') {
          const textLayer = new (pdfjsLib as any).TextLayer({
            textContentSource: textContent,
            viewport: displayViewport, // 👈 用 displayViewport
            container: textLayerDiv,
          });
          await textLayer.render();
        } else if (typeof (pdfjsLib as any).renderTextLayer !== 'undefined') {
          await (pdfjsLib as any).renderTextLayer({
            textContentSource: textContent,
            textContent: textContent,
            container: textLayerDiv,
            viewport: displayViewport, // 👈 用 displayViewport
            textDivs: []
          }).promise;
        }
      } catch (e) {
        console.warn(`⚠️ 第 ${pageNo} 页文字层渲染失败:`, e);
      }

    } catch (error) {
      console.error(`❌ 第 ${pageNo} 页渲染出错:`, error)
    }
  }

  // 在 usePdfCore.ts 的 return 之前添加
  const doSearch = async (q: string, onProgress?: (res: any[]) => void) => {
  // 🌟 1. 初始检查
  if (!pdfDoc.value || !q) return []
  
  const results: any[] = []
  
  for (let i = 1; i <= numPages.value; i++) {
    // 🌟 2. 【核心修复】自毁检查：
    // 如果 pdfDoc.value 变 null 了，说明用户已经退出了这本书，立刻跳出循环！
    if (!pdfDoc.value) {
      console.log('⚡ 搜索任务已随书籍关闭而中止');
      break; 
    }

    try {
      const page = await pdfDoc.value.getPage(i)
      const content = await page.getTextContent()
      const text = content.items.map((item: any) => (item as any).str).join(' ')
      
      if (text.includes(q)) {
        const match = {
          cfi: `page-${i}`,
          excerpt: text.substring(0, 100) + '...',
          label: `第 ${i} 页`
        }
        results.push(match)
        if (onProgress) onProgress([match])
      }
    } catch (e) {
      console.warn(`搜索第 ${i} 页失败`, e)
    }
  }
  return results
  }

  // ==========================================
  // 🌟 🌟 🌟 新增核心：将 PDF 首页转换为封面的工具函数
  // ==========================================
  
  /**
   * @param bookData PDF 文件的 ArrayBuffer
   * @param targetWidth 生成封面的目标宽度（默认200px，既清晰文件又小）
   * @returns 返回图片的 Blob 数据，如果失败则返回 null
   */
  const generatePdfCover = async (bookData: ArrayBuffer, targetWidth = 200): Promise<Blob | null> => {
    try {
      // 1. 在内存里加载 PDF 文档（这是一个独立的加载任务）
      const loadingTask = pdfjsLib.getDocument({ data: bookData })
      const doc = await loadingTask.promise
      
      // 2. 抓取第一页
      const page = await doc.getPage(1)
      
      // 3. 计算缩放比例。我们以目标宽度为基准，让高度按比例自适应。
      // A4比例约 1:1.414
      const baseViewport = page.getViewport({ scale: 1.0 })
      const scale = targetWidth / baseViewport.width
      const viewport = page.getViewport({ scale: scale })
      
      // 4. 在内存中创建一个离屏 Canvas (Off-screen Canvas)
      const canvas = document.createElement('canvas')
      canvas.width = viewport.width
      canvas.height = viewport.height
      const context = canvas.getContext('2d')
      
      if (!context) {
        console.error('❌ [PDF封面生成] 无法创建 Canvas 上下文')
        await doc.destroy() // 记得清理内存
        return null
      }
      
      // 🌟 这里非常关键，确保开启最高质量的图像平滑
      context.imageSmoothingEnabled = true
      context.imageSmoothingQuality = 'high'
      
      // 5. 将第一页渲染到内存里的 Canvas 上
      await page.render({
        canvasContext: context,
        viewport,
        canvas: canvas
      }).promise
      
      // 6. 销毁文档实例，释放 PDF.js 占用的庞大内存
      await doc.destroy()
      
      // 7. 将 Canvas 内容转换为 Blob (JPEG格式，质量0.8，文件小且清晰)
      return new Promise((resolve) => {
        canvas.toBlob((blob) => {
          if (blob) {
            console.log(`✅ [PDF封面生成] 成功，尺寸: ${canvas.width}x${canvas.height}, 大小: ${(blob.size / 1024).toFixed(1)} KB`)
            resolve(blob)
          } else {
            console.error('❌ [PDF封面生成] 转换 Blob 失败')
            resolve(null)
          }
        }, 'image/jpeg', 0.8) // 使用 JPEG 可以显著减小 IndexedDB 的存储体积
      })
      
    } catch (error) {
      console.error('❌ [PDF封面生成] 彻底失败:', error)
      return null
    }
  }

  // 🌟 记得在 return 里把这个新武器交出去
  return { isLoading, numPages, initPdf, renderPage, extractOutline, doSearch, generatePdfCover }

}