// src/composables/useReaderProgress.ts
import { ref, watch, type Ref } from 'vue'
import type { Book } from 'epubjs'
import type { EpubLocation } from './types'
import { db } from '@/db' // 引入 DB

export function useReaderProgress(
  bookId: Ref<number>, 
  book: Ref<Book | null>, 
  locationsReady: Ref<boolean>
) {
  const progress = ref(0)
  const currentHref = ref('')
  const currentCfi = ref('') 

  // 1. 从 DB 加载进度
  const loadProgress = async () => {
    if (!bookId.value) return null
    try {
      // 查询进度表
      const record = await db.progress.get(bookId.value)
      if (record) {
        progress.value = record.percentage
        return record.cfi // 返回 CFI 给 reader 初始化用
      }
      return null
    } catch (e) {
      console.error('加载进度失败', e)
      return null
    }
  }

  // 2. 保存进度到 DB
  const saveProgress = async (cfi: string) => {
    if (!bookId.value) return
    try {
      // 使用 put (存在则更新，不存在则新增)
      await db.progress.put({
        bookId: bookId.value,
        cfi: cfi,
        percentage: progress.value,
        updatedAt: Date.now()
      })
      
      // 顺便更新一下 books 表里的 progress 字段 (用于书架显示)
      // update 方法不会报错，如果书被删了也没事
      await db.books.update(bookId.value, { progress: progress.value })
      
    } catch (e) {
      console.error('保存进度失败', e)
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
        progress.value = p
        saveProgress(cfi) // 触发保存
      }
    } else {
      // 就算页码没算好，也先存个 CFI，防止用户直接关掉
      saveProgress(cfi) 
    }
  }

  watch(locationsReady, (isReady) => {
    if (isReady && book.value && currentCfi.value) {
      const p = book.value.locations.percentageFromCfi(currentCfi.value)
      if (!isNaN(p)) {
        progress.value = p
        saveProgress(currentCfi.value)
      }
    }
  })

  // 换书时重置状态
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