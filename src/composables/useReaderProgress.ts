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
  // useReaderProgress.ts

  // 2. 保存进度
  const saveProgress = async (cfi: string) => {
    
    // 1. 此时就把当前的 ID 存下来，不要等到 setTimeout 里再去读 bookId.value
    const currentId = bookId.value 
    if (!currentId) return
    
    const now = Date.now()
    const currentPercentage = progress.value // 同理，锁定当前的进度值

    try {
      // A. 存本地
      await db.progress.put({
        bookId: currentId, // ✅ 使用锁定的 ID
        cfi: cfi,
        percentage: currentPercentage,
        updatedAt: now
      })
      
      if (locationsReady.value || currentPercentage > 0) {
        await db.books.update(currentId, { progress: currentPercentage })
      }

      // B. 存云端
      if (userStore.token) {
        if (syncTimer) clearTimeout(syncTimer)
        
        syncTimer = setTimeout(async () => {
          // ✅ 这里的 currentId 是 2 秒前那个正确的 ID
          // 哪怕用户现在已经退出了页面，这个上传依然能正确完成
          const realCloudId = await getCloudId(currentId)
          
          if (realCloudId) {
            saveProgressToCloud({
              bookId: realCloudId,
              cfi: cfi,
              percentage: currentPercentage,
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

  // 🌟 3. 新增：手動更新進度 (供 PDF 和 TXT 使用)
  const updateManualProgress = (percentage: number, locationStr: string) => {
    if (isNaN(percentage)) return
    progress.value = percentage
    currentCfi.value = locationStr
    saveProgress(locationStr)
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
    handleRelocated,
    updateManualProgress // 🌟 導出給 PDF/TXT 使用
  }
}