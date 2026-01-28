import { ref, watch, type Ref } from 'vue'
import axios from 'axios'
import type { Book } from 'epubjs'
import type { EpubLocation } from './types'

// 【修改点1】增加传入参数：book ref 和 locationsReady ref
export function useReaderProgress(
  bookId: number, 
  book: Ref<Book | null>, 
  locationsReady: Ref<boolean>
) {
  const progress = ref(0)
  const currentHref = ref('')
  
  // 【修改点2】新增一个变量，专门记录当前的 CFI，供后续重算使用
  const currentCfi = ref('') 

  const loadProgress = async () => {
    const res = await axios.get('/api/reader/progress', {
      params: { bookId }
    })
    return res.data?.cfi ?? null
  }

  const saveProgress = async (cfi: string) => {
    // 只有当页码计算完成，百分比才是准的，这时候再存进度更有意义
    // 或者你可以选择只存 cfi，后端不存 progress
    await axios.post('/api/reader/progress', {
      bookId,
      cfi,
      progress: progress.value
    })
  }

  // 翻页时触发
  const handleRelocated = (bookInstance: Book, location: EpubLocation) => {
    const cfi = location.start.cfi
    const href = location.start.href
    
    currentHref.value = href
    currentCfi.value = cfi // 【关键】保存当前 CFI

    // 【修改点3】分情况处理
    if (locationsReady.value) {
      // 1. 如果页码已经算好了，直接算百分比并保存
      const p = bookInstance.locations.percentageFromCfi(cfi)
      if (!isNaN(p)) {
        progress.value = p
        saveProgress(cfi)
      }
    } else {
      // 2. 如果页码还在算（locationsReady 为 false）
      // 咱们暂时不算百分比（保持为 0），只保存位置（CFI）到服务器
      // 这样用户下次进来还能回到这一页，只是暂时看不到百分比
      saveProgress(cfi) 
    }
  }

  // 【修改点4】核心逻辑：监听“页码计算完成”的信号
  watch(locationsReady, (isReady) => {
    if (isReady && book.value && currentCfi.value) {
      console.log('Progress: 收到就绪信号，补算进度...')
      
      // 拿出刚才存的 currentCfi，重新计算精准的百分比
      const p = book.value.locations.percentageFromCfi(currentCfi.value)
      
      if (!isNaN(p)) {
        progress.value = p
        // 可选：算准了之后，更新一下服务器上的 progress 字段
        saveProgress(currentCfi.value) 
      }
    }
  })

  return {
    progress,
    currentHref,
    loadProgress,
    handleRelocated
  }
}