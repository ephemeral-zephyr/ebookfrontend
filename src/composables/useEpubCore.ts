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
  // --- 新增：轻量级 IndexedDB 缓存辅助函数，用于存储庞大的页码数据 ---
  const locationsDB = {
    init(): Promise<IDBDatabase> {
      return new Promise((resolve, reject) => {
        const request = indexedDB.open('EbookLocationsDB', 1)
        request.onupgradeneeded = (e: any) => {
          e.target.result.createObjectStore('locations')
        }
        request.onsuccess = (e: any) => resolve(e.target.result)
        request.onerror = () => reject('DB Error')
      })
    },
    async get(key: string): Promise<string | null> {
      try {
        const db = await this.init()
        return new Promise((resolve) => {
          const tx = db.transaction('locations', 'readonly')
          const store = tx.objectStore('locations')
          const req = store.get(key)
          req.onsuccess = () => resolve(req.result || null)
          req.onerror = () => resolve(null)
        })
      } catch { return null }
    },
    async set(key: string, value: string) {
      try {
        const db = await this.init()
        const tx = db.transaction('locations', 'readwrite')
        tx.objectStore('locations').put(value, key)
      } catch (e) { console.warn('缓存页码失败', e) }
    }
  }

  // --- 替换原有的 initBook 方法 ---
  const initBook = async (el: string, urlOrData: string | ArrayBuffer, initialCfi?: string) => {
    console.log(`[Step 1] initBook 开始调用, URL: ${typeof urlOrData}, 初始CFI: ${initialCfi}`)
    
    if (book.value) {
      console.log('[Step 1.1] 销毁旧实例')
      book.value.destroy()
      book.value = null
      toc.value = []
      locationsReady.value = false
      metadata.value = null
    }

    console.log('[Step 2] 创建 ePub 实例')
    book.value = ePub(urlOrData)
    
    console.log('[Step 3] 等待 book.ready...')
    await book.value.ready
    console.log('[Step 4] book.ready 完成')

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

    console.log('[Step 6] 准备 Display 初始位置')
    
    // 🌟 核心提速 1：去掉 await，不要让渲染阻塞代码往下走，让浏览器立刻开始绘制首屏
    rendition.value.display(initialCfi || undefined).then(() => {
      console.log('[Step 7] 首屏 Display 渲染上屏！用户现在已经能看到书了')
    })

    // 🌟 核心提速 2：利用 setTimeout 将高耗时的页码计算推迟 500ms
    // 留出宝贵的时间窗口让浏览器完成 CSS 动画和 DOM 绘制
    setTimeout(async () => {
      try {
        console.log('[Step 8] 开始后台处理页码...')
        // 使用电子书自带的唯一标识符（如 ISBN 或 UUID）作为缓存 Key
        const bookKey = metadata.value?.identifier || (typeof urlOrData === 'string' ? urlOrData : 'temp_book_key')
        
        // 尝试从本地数据库读取缓存
        const cachedLocations = await locationsDB.get(bookKey)

        if (cachedLocations) {
          console.log('[Step 9] 命中缓存！瞬间还原页码数据')
          book.value?.locations.load(cachedLocations)
          locationsReady.value = true
        } else {
          console.log('[Step 9] 无缓存，执行首次后台计算 (这可能需要几秒钟，但不影响用户阅读)')
          // 这里的 1600 代表大约每页 1600 个字符进行切割，比 1000 计算更快，更符合现代屏幕
          await book.value?.locations.generate(1600) 
          
          // 计算完毕后，序列化并存入本地缓存，下次直接秒开
          const locationsToSave = book.value?.locations.save()
          if (locationsToSave) {
            await locationsDB.set(bookKey, locationsToSave)
          }
          console.log('[Step 10] 页码计算并缓存完成')
          locationsReady.value = true
        }
      } catch (locErr) {
        console.error('[Step Error] 页码处理异常:', locErr)
        locationsReady.value = true 
      }
    }, 500)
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