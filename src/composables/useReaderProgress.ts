import { ref } from 'vue'
import axios from 'axios'
import type { Book } from 'epubjs'
import type { EpubLocation } from './types'

export function useReaderProgress(bookId: number) {
  const progress = ref(0)
  const currentHref = ref('') // 增加一个内部引用的 href

  const loadProgress = async () => {
    const res = await axios.get('/api/reader/progress', {
      params: { bookId }
    })
    return res.data?.cfi ?? null
  }

  const saveProgress = async (cfi: string) => {
    await axios.post('/api/reader/progress', {
      bookId,
      cfi,
      progress: progress.value
    })
  }

  const handleRelocated = (book: Book, location: EpubLocation) => {
  const cfi = location.start.cfi
  const href = location.start.href
  // 更新当前 href
  currentHref.value = href
  const p = book.locations.percentageFromCfi(cfi)

  if (!isNaN(p)) {
    progress.value = p
    saveProgress(cfi)
  }
}

  return {
    progress,
    currentHref, // 导出它
    loadProgress,
    handleRelocated
  }
}
