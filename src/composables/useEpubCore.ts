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
    // 【新增】安全判断：如果 rendition 还没初始化，或者已经被销毁，直接返回，不报错
    if (!rendition.value) return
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

  // ✅✅✅ 1. 新增 resetState 方法
  const resetState = () => {
    // 销毁旧实例
    if (book.value) {
      try {
        book.value.destroy()
      } catch (e) {
        console.warn('Reset destroy error:', e)
      }
    }
    // 彻底清空所有状态
    book.value = null
    rendition.value = null
    toc.value = []         // 👈 关键：清空目录
    activeHref.value = ''
    locationsReady.value = false
    metadata.value = null
  }

  const handleWheel = (e: WheelEvent) => {
    if (e.deltaY > 0) {
      rendition.value.next()
    } else if (e.deltaY < 0) {
      rendition.value.prev()
    }
  }

  // 【修改点 2】initBook 接收 url 和 initialCfi
  const initBook = async (el: string, urlOrData: string | ArrayBuffer, initialCfi?: string) => {
    console.log(`[Step 1] initBook 开始调用, URL: ${typeof urlOrData}, 初始CFI: ${initialCfi}`)
    // 销毁旧实例，防止内存泄漏
    if (book.value) {
      console.log('[Step 1.1] 销毁旧实例')
      book.value.destroy()
      book.value = null
      toc.value = []
      locationsReady.value = false
      metadata.value = null
    }

    // 初始化新书
    // 初始化
      console.log('[Step 2] 创建 ePub 实例')
      // 针对 Blob URL，有时指定 openAs 会有帮助，但通常 ePub 能自动识别
    book.value = ePub(urlOrData)
    console.log('[Step 3] 等待 book.ready...')
    await book.value.ready
    console.log('[Step 4] book.ready 完成')

    // 【核心修复】类型断言解决 TS 报错
    // epub.js 的类型定义缺失 package，需要 as any
    metadata.value = (book.value as any).package.metadata

    toc.value = book.value.navigation.toc as TocItem[]
    console.log('[Step 5] 开始 renderTo')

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
    console.log('[Step 6] 准备 Display 初始位置')
    console.log('正在渲染初始位置:', initialCfi || '首页')
    await rendition.value.display(initialCfi || undefined)
    console.log('[Step 7] Display 完成，内容应该可见了')

    // 【关键修改】：这里加 try-catch，防止页码计算失败导致一直 Loading
    try {
      // 先生成少量的，保证进度条能出来 (比如先分 1000 份，或者根据实际情况)
      // 这里的参数 160 是字符数，越小越精确但越慢
      await book.value.locations.generate(1000) 
      console.log('[Step 9] 页码计算完成')
      locationsReady.value = true
    } catch (locErr) {
      console.error('[Step 9 Error] 页码计算出错，但阅读应该不受影响:', locErr)
      // 即使出错，也设为 true，去掉“加载中”提示，只是进度条可能不准
      locationsReady.value = true 
    }
    // 后台计算页码，不阻塞显示
    // book.value.locations.generate(160).then(() => {
    //     console.log('页码计算完成')
    //     locationsReady.value = true
    // }).catch((err: any) => {
    //     console.error('页码计算失败', err)
    // })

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
  
  // ... 前面的代码 ...

  // ✅✅✅ 【修复版】获取当前页面的纯文本
  const getCurrentPageText = async (): Promise<string> => {
    // 1. 安全检查
    if (!rendition.value || !book.value) return ''

    try {
      // 2. 获取当前可见范围
      const loc = rendition.value.currentLocation()
      
      // 如果没有位置信息（比如书还没加载完），直接返回空
      if (!loc || !loc.start || !loc.end) {
        return ''
      }

      // 3. 【核心修复】分别获取“起点”和“终点”的 Range 对象
      // book.getRange(cfi) 会返回一个标准的 DOM Range 对象
      const startRange = await book.value.getRange(loc.start.cfi)
      const endRange = await book.value.getRange(loc.end.cfi)

      // 4. 手动创建一个包含“起点”到“终点”的大 Range
      // 注意：必须使用 startRange 所在的 document 来创建 range，否则跨 frame 会报错
      if (startRange && endRange) {
        const doc = startRange.startContainer.ownerDocument
        if (!doc) return ''
        
        const fullRange = doc.createRange()
        
        // 设置起点：使用 startRange 的起点
        fullRange.setStart(startRange.startContainer, startRange.startOffset)
        
        // 设置终点：使用 endRange 的终点
        fullRange.setEnd(endRange.endContainer, endRange.endOffset)
        
        // 5. 提取文本并清洗
        return fullRange.toString().replace(/\s+/g, ' ').trim()
      }

    } catch (e) {
      // 如果还报错，说明 CFI 可能暂时无效，或者跨章节了，不用 panic，返回空字符串即可
      // 可以在开发环境打印一下，方便调试，但不要阻断用户体验
      console.warn('[TTS] 提取文本遇到小问题 (通常可忽略):', e)
    }
    return ''
  }

  // ... 后面的代码 ...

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
    resize,
    resetState,
    getCurrentPageText
  }
}