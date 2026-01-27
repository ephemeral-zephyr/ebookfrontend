import { ref } from 'vue'
import ePub, { Book, Rendition } from 'epubjs'
import axios from 'axios'

interface EpubLocation {
  start: {
    cfi: string
  }
}

interface ReaderProgress {
  cfi: string
  progress: number
}

export interface TocItem {
  label: string
  href: string
  subitems?: TocItem[]
}

export function useReader(options: {
  bookId: number
  bookUrl: string
}) {
  const book = ref<Book | null>(null)
  const rendition = ref<Rendition | null>(null)
  const progress = ref<number>(0)
  const toc = ref<TocItem[]>([])
  const activeHref = ref<string>('')  
  const fontFamily = ref<'default' | 'serif' | 'sans'>('default')
  const lineHeight = ref<number>(1.6)
  const theme = ref<'light' | 'sepia' | 'dark'>('light')


  // ===== 从后端加载进度 =====
  const loadProgress = async (): Promise<string | null> => {
    try {
      const res = await axios.get('/api/reader/progress', {
        params: {
          bookId: options.bookId
        }
      })
      return res.data?.cfi ?? null
    } catch {
      return null
    }
  }

  // ===== 保存进度 =====
  const saveProgress = async (cfi: string) => {
    await axios.post('/api/reader/progress', {
      bookId: options.bookId,
      cfi,
      progress: progress.value
    })
  }

  //统一应用阅读样式
    const applyReadingStyle = () => {
      if (!rendition.value) return

      rendition.value.themes.font(
        fontFamily.value === 'serif'
          ? 'serif'
          : fontFamily.value === 'sans'
          ? 'sans-serif'
          : ''
      )

      rendition.value.themes.override(
        'line-height',
        String(lineHeight.value)
      )

      rendition.value.themes.select(theme.value)
    }

  const init = async (el: string) => {
    // 1. 加载书籍
    book.value = ePub(options.bookUrl)
    await book.value.ready

    toc.value = book.value.navigation.toc as TocItem[]


    // 2. 渲染
    rendition.value = book.value.renderTo(el, {
      width: '100%',
      height: '100%',
      spread: 'none',
      flow: 'paginated',
      allowScriptedContent: true
    })

    //2.1注册主题
    const themes = rendition.value.themes

    themes.register('light', {
      body: {
        background: '#ffffff',
        color: '#222'
      }
    })

    themes.register('sepia', {
      body: {
        background: '#f4ecd8',
        color: '#5b4636'
      }
    })

    themes.register('dark', {
      body: {
        background: '#1e1e1e',
        color: '#dcdcdc'
      }
    })

    themes.select(theme.value)


    // 3. 恢复进度（如果有）
    const lastCfi = await loadProgress()
    if (lastCfi) {
      await rendition.value.display(lastCfi)
    } else {
      await rendition.value.display()
    }

    await book.value.locations.generate(160)

    // 4. 监听位置变化
    rendition.value.on('relocated', (location: EpubLocation) => {
      const cfi = location.start.cfi

      // 进度
      progress.value = book.value!.locations.percentageFromCfi(cfi)
      saveProgress(cfi)

      // 当前章节
      const spineItem = book.value!.spine.get(cfi)
      if (spineItem) {
        activeHref.value = spineItem.href.replace(/^.*\//, 'Text/')
      }

    })

    
    applyReadingStyle()
  }

  const next = () => rendition.value?.next()
  const prev = () => rendition.value?.prev()
  const goTo = (href: string) => {
    rendition.value?.display(href)
  }



  return {
    init,
    next,
    prev,
    goTo,
    progress,
    toc,
    activeHref,
    fontFamily,
    lineHeight,
    theme,
    applyReadingStyle
  }
}
