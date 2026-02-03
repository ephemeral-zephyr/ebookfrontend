// src/composables/useReaderProgress.ts
import { ref, watch, onUnmounted, type Ref } from 'vue'
import type { Book } from 'epubjs'
import type { EpubLocation } from './types'
import { db } from '@/db'
import { useUserStore } from '@/stores/user'
import { saveProgressToCloud, getProgressFromCloud } from '@/api/reader'

export function useReaderProgress(
  bookId: Ref<number>, 
  book: Ref<Book | null>, 
  locationsReady: Ref<boolean>
) {
  const progress = ref(0)
  const currentHref = ref('')
  const currentCfi = ref('') 
  const userStore = useUserStore()
  
  let syncTimer: any = null

  // 【新增辅助函数】获取这本书对应的云端 ID
  const getCloudId = async (localId: number) => {
    const bookRecord = await db.books.get(localId)
    // 如果有 cloudId (从云端下载的)，用 cloudId
    // 如果没有 (本地上传的)，暂时还是只能用 localId，或者你可以决定不上传
    return bookRecord?.cloudId || null
  }

  // 1. 加载进度
  const loadProgress = async (): Promise<string | null> => {
    if (!bookId.value) return null

    try {
      // A. 先查本地
      const localRecord = await db.progress.get(bookId.value)
      
      let targetCfi = localRecord?.cfi || null
      let targetTime = localRecord?.updatedAt || 0
      let targetPercentage = localRecord?.percentage || 0

      // B. 云端同步
      if (userStore.token) {
        try {
          // 【核心修改】：先获取 cloudId
          const realCloudId = await getCloudId(bookId.value)
          
          // 只有当存在关联的 cloudId 时，才去云端查
          if (realCloudId) {
             const res: any = await getProgressFromCloud(realCloudId) // 用 cloudId 查
             const cloudData = res.data

             if (cloudData && cloudData.cfi && cloudData.updatedAt > targetTime) {
               console.log('发现云端新进度，准备同步...')
               targetCfi = cloudData.cfi
               targetPercentage = cloudData.percentage
               
               // 更新本地
               await db.progress.put({
                 bookId: bookId.value,
                 cfi: cloudData.cfi,
                 percentage: cloudData.percentage,
                 updatedAt: cloudData.updatedAt
               })
             }
          }
        } catch (e) {
          console.warn('云端进度获取失败', e)
        }
      }

      if (targetPercentage) progress.value = targetPercentage
      return targetCfi

    } catch (e) {
      console.error('加载进度失败', e)
      return null
    }
  }

  // 2. 保存进度
  const saveProgress = async (cfi: string) => {
    if (!bookId.value) return
    
    const now = Date.now()

    try {
      // A. 存本地 (用本地 ID)
      await db.progress.put({
        bookId: bookId.value,
        cfi: cfi,
        percentage: progress.value,
        updatedAt: now
      })
      // 这样防止因为 locations 没加载完而把书架进度覆盖成 0
      if (locationsReady.value || progress.value > 0) {
        await db.books.update(bookId.value, { progress: progress.value })
      }

      // B. 存云端
      if (userStore.token) {
        if (syncTimer) clearTimeout(syncTimer)
        
        syncTimer = setTimeout(async () => {
          // 【核心修改】：获取 cloudId 再上传
          const realCloudId = await getCloudId(bookId.value)
          
          if (realCloudId) {
            saveProgressToCloud({
              bookId: realCloudId, // 用 cloudId 发给后端
              cfi: cfi,
              percentage: progress.value,
              updatedAt: now
            }).catch(err => console.error('云端同步失败', err))
          }
        }, 2000)
      }
      
    } catch (e) {
      console.error('保存进度失败', e)
    }
  }

  // ... handleRelocated, watch, onUnmounted 保持不变 ...
  const handleRelocated = (bookInstance: Book, location: EpubLocation) => {
    const cfi = location.start.cfi
    const href = location.start.href
    currentHref.value = href
    currentCfi.value = cfi 
    if (locationsReady.value) {
      const p = bookInstance.locations.percentageFromCfi(cfi)
      if (!isNaN(p)) {
        progress.value = p
        saveProgress(cfi)
      }
    } else {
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

  watch(bookId, () => {
    progress.value = 0
    currentCfi.value = ''
    currentHref.value = ''
    if (syncTimer) clearTimeout(syncTimer)
  })

  onUnmounted(() => {
    if (syncTimer) clearTimeout(syncTimer)
  })

  return {
    progress,
    currentHref,
    loadProgress,
    handleRelocated
  }
}