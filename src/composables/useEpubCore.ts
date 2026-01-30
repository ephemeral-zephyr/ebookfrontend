import { ref } from 'vue'
import ePub, { Book, Rendition } from 'epubjs'
import type { TocItem, EpubLocation } from './types'
import { debounce } from 'lodash-es' 

export function useEpubCore() {
  const book = ref<Book | null>(null)
  const rendition = ref<any>(null)
  const toc = ref<TocItem[]>([])
  const activeHref = ref('')
  const locationsReady = ref(false)

  // 调整大小的函数
  const resize = () => {
    if (rendition.value) {
      // 获取 viewer 的 DOM 元素
      const viewerEl = document.getElementById('viewer')
      
      if (viewerEl) {
        // 【核心修复】显式传入宽和高
        // 这里的 clientWidth 已经是去掉了 padding 后的净宽度
        // 我们可以再手动减去 2px 作为安全缓冲，防止边界渲染溢出
        const w = viewerEl.clientWidth
        const h = viewerEl.clientHeight
        
        if (w > 0 && h > 0) {
           rendition.value.resize(w, h)
        }
      } else {
        // 降级方案
        rendition.value.resize()
      }
    }
  }

  // 2. 定义滚轮处理逻辑 (使用防抖)
  // 注意：这里直接调用 rendition.next/prev
  const handleWheel = (e: WheelEvent) => {

    // deltaY > 0 代表向下滚动 (下一页)
    if (e.deltaY > 0) {
      rendition.value.next()
    } 
    // deltaY < 0 代表向上滚动 (上一页)
    else if (e.deltaY < 0) {
      rendition.value.prev()
    }
  }

  const initBook = async (el: string, url: string) => {
    if (book.value) {
      book.value.destroy()
      book.value = null
    }
    // 重置状态
    toc.value = []
    locationsReady.value = false
    activeHref.value = ''
    book.value = ePub(url)
    await book.value.ready
    //await book.value.locations.generate(160)
    // 安全检查：书加载失败则退出
    if (!book.value) return

    toc.value = book.value.navigation.toc as TocItem[]

    rendition.value = book.value.renderTo(el, {
      width: '100%',
      height: '100%',
      spread: 'auto', // always强制双页显示 (宽屏下会显示两页，窄屏自动单页)
      // 或者用 'auto'，它会根据屏幕宽度自动决定是否分栏
      flow: 'paginated',
      manager: 'default',
      allowScriptedContent: true
    })



    // --- 【新增】核心代码：深入 Iframe 绑定事件 ---
    // 'content' hook 会在每一章节渲染完成后触发滚轮事件
    rendition.value.hooks.content.register((contents: any) => {
      const doc = contents.document
      const body = contents.document.body

      // 在 iframe 内部监听滚轮
      doc.addEventListener('wheel', (e: WheelEvent) => {
        // 1. 阻止默认滚动行为 (防止页面本身上下抖动)
        e.preventDefault()
        
        // 2. 调用我们的翻页逻辑
        handleWheel(e)
      }, { passive: false }) // passive: false 是为了能使用 preventDefault
    })

    // 监听页面跳转
    rendition.value.on('relocated', (location: any) => {
      if (location.start?.href) {
        const cleanHref = location.start.href.split('#')[0];
        // 只有当值真正改变时才触发响应式更新，减少递归组件的重绘压力
        if (activeHref.value !== cleanHref) {
          activeHref.value = cleanHref;
        }
      }
    });

    rendition.value.on('keydown', (e: KeyboardEvent) => {
       // 将 iframe 里的按键事件，手动派发给主窗口
       // 这样 ReaderView 里的 window.addEventListener 就能听到了
       const event = new KeyboardEvent('keydown', {
         key: e.key,
         code: e.code,
         bubbles: true
       })
       window.dispatchEvent(event)
    })

    // 【修改点 2】先显示内容，让用户能看
    await rendition.value.display()

    // 【修改点 3】显示出来后，再在后台计算页码
    // 这样不会阻塞首屏加载
    book.value.locations.generate(160).then(() => {
        console.log('页码计算完成')
        // 进度条百分比可以使用了
        locationsReady.value = true
    })

  }

  const bindRelocated = (cb: (loc: EpubLocation) => void) => {
    rendition.value?.on('relocated', cb)
  }

  const syncCurrentHref = () => {
    const loc = rendition.value?.currentLocation();
    if (loc?.start?.href) {
      const h = loc.start.href.split('#')[0];
      activeHref.value = h;
    }
  }
  
  return {
    book,
    rendition,
    toc,
    activeHref,
    locationsReady,
    initBook,
    bindRelocated,
    syncCurrentHref,
    resize
  }
}
