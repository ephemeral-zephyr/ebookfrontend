import { ref } from 'vue'
import ePub, { Book } from 'epubjs'
import type { TocItem, EpubLocation } from './types'

// 【修改点 1】移除 bookUrl 参数
export function useEpubCore() {
  const book = ref<Book | null>(null)
  const rendition = ref<any>(null)
  const toc = ref<TocItem[]>([])
  const activeHref = ref('')
  const locationsReady = ref(false)
  // 【新增】存储书籍元数据（标题、作者等）
  const metadata = ref<any>(null)

  const resize = () => {
    if (rendition.value) {
      const viewerEl = document.getElementById('viewer')
      
      if (viewerEl) {
        const w = viewerEl.clientWidth
        const h = viewerEl.clientHeight
        
        if (w > 0 && h > 0) {
           rendition.value.resize(w, h)
        }
      } else {
        rendition.value.resize()
      }
    }
  }

  const handleWheel = (e: WheelEvent) => {
    if (e.deltaY > 0) {
      rendition.value.next()
    } else if (e.deltaY < 0) {
      rendition.value.prev()
    }
  }

  // 【修改点 2】initBook 接收 url 和 initialCfi
  const initBook = async (el: string, url: string, initialCfi?: string) => {
    // 销毁旧实例，防止内存泄漏
    if (book.value) {
      book.value.destroy()
      book.value = null
      toc.value = []
      locationsReady.value = false
      metadata.value = null
    }

    // 初始化新书
    book.value = ePub(url)
    await book.value.ready

    // 【核心修复】类型断言解决 TS 报错
    // epub.js 的类型定义缺失 package，需要 as any
    metadata.value = (book.value as any).package.metadata

    toc.value = book.value.navigation.toc as TocItem[]

    rendition.value = book.value.renderTo(el, {
      width: '100%',
      height: '100%',
      spread: 'auto',
      flow: 'paginated',
      manager: 'default',
      allowScriptedContent: true
    })

    // 注册 Iframe 事件
    rendition.value.hooks.content.register((contents: any) => {
      const doc = contents.document
      doc.addEventListener('wheel', (e: WheelEvent) => {
        e.preventDefault()
        handleWheel(e)
      }, { passive: false })
    })

    rendition.value.on('relocated', (location: any) => {
      if (location.start?.href) {
        const cleanHref = location.start.href.split('#')[0];
        if (activeHref.value !== cleanHref) {
          activeHref.value = cleanHref;
        }
      }
    });

    rendition.value.on('keydown', (e: KeyboardEvent) => {
       const event = new KeyboardEvent('keydown', {
         key: e.key,
         code: e.code,
         bubbles: true
       })
       window.dispatchEvent(event)
    })

    // 【修改点 3】如果有存档位置，直接渲染到存档；否则渲染第一页
    // 这解决了“无法跳转”的问题，同时也保证了首屏速度
    console.log('正在渲染初始位置:', initialCfi || '首页')
    await rendition.value.display(initialCfi || undefined)

    // 后台计算页码，不阻塞显示
    book.value.locations.generate(160).then(() => {
        console.log('页码计算完成')
        locationsReady.value = true
    }).catch((err: any) => {
        console.error('页码计算失败', err)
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
    metadata, // 导出元数据
    initBook,
    bindRelocated,
    syncCurrentHref,
    resize
  }
}