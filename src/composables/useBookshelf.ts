// src/composables/useBookshelf.ts
import { ref, computed, watch, onMounted } from 'vue'
import { db } from '@/db'
import { useUserStore } from '@/stores/user'
import { uploadBookToCloud, getBooksFromCloud, deleteBookFromCloud } from '@/api/reader'
import ePub from 'epubjs'

// 定义接口并导出，方便组件使用
export interface DisplayBook {
  localId?: number
  cloudId?: number
  title: string
  author: string
  coverSrc: string
  isDownloaded: boolean
  filePath?: string
  progress: number
}

export function useBookshelf() {
  const userStore = useUserStore()

  // --- 状态定义 ---
  const books = ref<DisplayBook[]>([])
  const uploading = ref(false)
  const downloadingId = ref<number | null>(null)
  const currentUserId = computed(() => userStore.userInfo?.id || 0)

  // --- 核心逻辑：加载书籍 ---
  const loadBooks = async () => {
    try {
      // 1. 获取本地书籍
      const localBooks = await db.books.where('userId').equals(currentUserId.value).toArray()
      const bookMap = new Map<string, DisplayBook>()
      
      for (const lb of localBooks) {
        const coverUrl = lb.cover instanceof Blob ? URL.createObjectURL(lb.cover) : (lb.cover as string)
        const key = `${lb.title}-${lb.author}`
        bookMap.set(key, {
          localId: lb.id,
          cloudId: lb.cloudId,
          title: lb.title,
          author: lb.author,
          coverSrc: coverUrl,
          isDownloaded: true,
          progress: lb.progress || 0 
        })
      }

      // 2. 同步云端书籍
      if (userStore.token) {
        try {
          const res: any = await getBooksFromCloud()
          const cloudBooks = res.data || []
          // ⚠️ 注意：这里最好写在配置文件里，或者根据环境动态获取
          const baseURL = 'http://localhost:8080' 

          for (const cb of cloudBooks) {
            const key = `${cb.title}-${cb.author}`
            const existing = bookMap.get(key)
            const fullCoverUrl = cb.coverPath.startsWith('http') ? cb.coverPath : baseURL + cb.coverPath

            if (existing) {
              existing.cloudId = cb.id
            } else {
              bookMap.set(key, {
                cloudId: cb.id,
                title: cb.title,
                author: cb.author,
                coverSrc: fullCoverUrl,
                filePath: cb.filePath.startsWith('http') ? cb.filePath : baseURL + cb.filePath,
                isDownloaded: false,
                progress: 0
              })
            }
          }
        } catch (e) {
          console.warn('云端书架同步失败', e)
        }
      }
      books.value = Array.from(bookMap.values())
    } catch (e) {
      console.error('加载书架失败', e)
    }
  }

  // --- 内部通用逻辑：处理并保存书籍 ---
  const processAndSaveBook = async (arrayBuffer: ArrayBuffer, fileName: string = 'unknown.epub') => {
    const book = ePub(arrayBuffer)
    await book.ready
    const metadata = await book.loaded.metadata
    
    // 提取封面
    let coverBlob: Blob | null = null
    try {
      const coverUrl = await book.coverUrl()
      if (coverUrl) {
        const response = await fetch(coverUrl)
        coverBlob = await response.blob()
      }
    } catch (e) {}

    const safeCover = coverBlob || getRandomColor()
    
    const fileBlob = new Blob([arrayBuffer], { type: 'application/epub+zip' })
    const fileObj = new File([fileBlob], fileName, { type: 'application/epub+zip' })

    // 存入 IndexedDB
    await db.books.add({
      userId: userStore.userInfo?.id || 0,
      title: metadata.title || '未知标题',
      author: metadata.creator || '未知作者',
      data: fileBlob,
      cover: safeCover,
      addTime: Date.now(),
      progress: 0
    })

    // 上传到云端
    if (userStore.token) {
      const formData = new FormData()
      formData.append('file', fileObj)
      const cloudCover = coverBlob || new Blob([''], { type: 'image/jpeg' })
      formData.append('cover', cloudCover, 'cover.jpg')
      formData.append('title', metadata.title || '未知标题')
      formData.append('author', metadata.creator || 'Unknown')
      await uploadBookToCloud(formData)
    }
  }

  // --- 交互逻辑：文件上传 ---
  const handleFileUpload = async (file: File) => {
    if (!file) return
    uploading.value = true
    try {
      const buffer = await file.arrayBuffer()
      await processAndSaveBook(buffer, file.name)
      await loadBooks()
      return true // 返回成功标志
    } catch (e) {
      console.error(e)
      throw new Error('导入失败，请确保是有效的 EPUB 文件')
    } finally {
      uploading.value = false
    }
  }

  // --- 交互逻辑：URL 导入 ---
  const handleUrlImport = async (url: string) => {
    if (!url) return
    uploading.value = true
    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error('网络请求失败')
      
      const blob = await response.blob()
      const buffer = await blob.arrayBuffer()
      const fileName = url.split('/').pop() || 'downloaded.epub'
      
      await processAndSaveBook(buffer, fileName)
      await loadBooks()
      return true
    } catch (e) {
      console.error(e)
      throw new Error('导入失败：请检查链接有效性或跨域限制')
    } finally {
      uploading.value = false
    }
  }

  // --- 交互逻辑：删除 ---
  const handleDelete = async (book: DisplayBook) => {
    try {
      if (book.cloudId && userStore.token) await deleteBookFromCloud(book.cloudId)
      if (book.localId) await db.books.delete(book.localId)
      await loadBooks()
    } catch (e) {
      throw new Error('删除失败')
    }
  }

  // --- 交互逻辑：下载 ---
  const handleDownload = async (book: DisplayBook) => {
    if (!book.filePath || !book.cloudId) return
    downloadingId.value = book.cloudId
    try {
      const fileRes = await fetch(book.filePath)
      const fileBlob = await fileRes.blob()
      const coverRes = await fetch(book.coverSrc)
      const coverBlob = await coverRes.blob()

      await db.books.add({
        userId: userStore.userInfo?.id || 0,
        title: book.title,
        author: book.author,
        data: fileBlob,
        cover: coverBlob,
        addTime: Date.now(),
        cloudId: book.cloudId,
        progress: 0
      })
      await loadBooks()
    } catch (e) {
      throw new Error('下载失败')
    } finally {
      downloadingId.value = null
    }
  }

  // --- 辅助逻辑 ---
  const getRandomColor = () => {
    const colors = ['#e3f2fd', '#e8f5e9', '#fff3e0', '#f3e5f5', '#e0f7fa']
    return colors[Math.floor(Math.random() * colors.length)]
  }

  const isColorString = (src: string) => src.startsWith('#') || src.startsWith('rgb')

  // --- 生命周期与监听 ---
  watch(currentUserId, () => loadBooks())
  onMounted(() => loadBooks())

  return {
    books,
    uploading,
    downloadingId,
    loadBooks,
    handleFileUpload,
    handleUrlImport,
    handleDelete,
    handleDownload,
    getRandomColor,
    isColorString
  }
}