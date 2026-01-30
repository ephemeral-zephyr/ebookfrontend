import { ref, watch, type Ref } from 'vue'
import axios from 'axios' // 假设你用 axios，或者你的 http utils
import type { Book } from 'epubjs'
import type { EpubLocation } from './types'

// 【修改点 1】：bookId 的类型改为 Ref<number>
export function useReaderProgress(
  bookId: Ref<number>, 
  book: Ref<Book | null>, 
  locationsReady: Ref<boolean>
) {
  const progress = ref(0)
  const currentHref = ref('')
  const currentCfi = ref('') 

  const loadProgress = async () => {
    // 【修改点 2】：使用 bookId.value
    if (!bookId.value) return null
    try {
      // 这里的 API 地址根据你的实际情况调整
      const res = await axios.get('/api/reader/progress', {
        params: { bookId: bookId.value }
      })
      // 假设后端返回格式是 { data: { cfi: '...' } }
      return res.data?.cfi ?? null
    } catch (e) {
      console.warn('获取进度失败', e)
      return null
    }
  }

  const saveProgress = async (cfi: string) => {
    if (!bookId.value) return
    try {
      await axios.post('/api/reader/progress', {
        bookId: bookId.value,
        cfi,
        progress: progress.value
      })
    } catch (e) {
      // 静默失败，不要打扰用户
    }
  }

  const handleRelocated = (bookInstance: Book, location: EpubLocation) => {
    const cfi = location.start.cfi
    const href = location.start.href
    
    currentHref.value = href
    currentCfi.value = cfi 

    if (locationsReady.value) {
      const p = bookInstance.locations.percentageFromCfi(cfi)
      if (!isNaN(p)) {
        // 保留 1 位小数，体验更好
        progress.value = p
        saveProgress(cfi)
      }
    } else {
      saveProgress(cfi) 
    }
  }

  // 监听 Locations 准备就绪，补算百分比
  watch(locationsReady, (isReady) => {
    if (isReady && book.value && currentCfi.value) {
      const p = book.value.locations.percentageFromCfi(currentCfi.value)
      if (!isNaN(p)) {
        progress.value = p
        saveProgress(currentCfi.value) 
      }
    }
  })

  // 【新增】：监听 bookId 变化，重置进度状态（防止残留上一本书的进度）
  watch(bookId, () => {
    progress.value = 0
    currentCfi.value = ''
    currentHref.value = ''
  })

  return {
    progress,
    currentHref,
    loadProgress,
    handleRelocated
  }
}