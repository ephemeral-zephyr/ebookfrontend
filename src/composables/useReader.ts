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

  const init = async (el: string) => {
    // 1. 加载书籍
    book.value = ePub(options.bookUrl)
    await book.value.ready
    await book.value.locations.generate(160)

    toc.value = book.value.navigation.toc as TocItem[]


    // 2. 渲染
    rendition.value = book.value.renderTo(el, {
      width: '100%',
      height: '100%',
      spread: 'none',
      flow: 'paginated',
      allowScriptedContent: true
    })

    // 3. 恢复进度（如果有）
    const lastCfi = await loadProgress()
    if (lastCfi) {
      await rendition.value.display(lastCfi)
    } else {
      await rendition.value.display()
    }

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
    activeHref
  }
}
