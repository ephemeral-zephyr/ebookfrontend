// src/composables/useBookshelf.ts
import { ref, computed, watch, onMounted } from 'vue'
import { db } from '@/db'
import { useUserStore } from '@/stores/user'
import { uploadBookToCloud, getBooksFromCloud, deleteBookFromCloud } from '@/api/reader'
import ePub from 'epubjs'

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
      
      // 🕵️‍♂️【侦探日志】看看 db.books 里到底有多少进度
      console.group('📚 书架数据检查')
      localBooks.forEach(b => {
         console.log(`书名: ${b.title}, ID: ${b.id}, Progress字段: ${b.progress}`)
      })
      console.groupEnd()

      const bookMap = new Map<string, DisplayBook>()
      
      for (const lb of localBooks) {
        const coverUrl = lb.cover instanceof Blob ? URL.createObjectURL(lb.cover) : (lb.cover as string)
        const key = `${lb.title}-${lb.author}`
        bookMap.set(key, {
          localId: lb.id,
          cloudId: lb.cloudId, // 这里可能还是 undefined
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
          // ✅【核心修改】：删掉 localhost，改用相对路径处理工具
          // 定义一个简单的路径处理函数
          const resolveUrl = (path: string) => {
             if (!path) return ''
             if (path.startsWith('http') || path.startsWith('blob:')) return path
             // 如果后端返回 /uploads/...，直接用，浏览器会自动拼上当前域名
             return path 
          }
          //const baseURL = 'http://localhost:8080' 

          for (const cb of cloudBooks) {
            const key = `${cb.title}-${cb.author}`
            const existing = bookMap.get(key)
            //const fullCoverUrl = cb.coverPath.startsWith('http') ? cb.coverPath : baseURL + cb.coverPath
            // 使用新函数处理图片路径
            const fullCoverUrl = resolveUrl(cb.coverPath)

            if (existing) {
              // ✅【核心修复 1】：如果匹配到了，更新内存状态
              existing.cloudId = cb.id
              
              // ✅【核心修复 2】：自我修复机制！
              // 如果本地数据库里缺 cloudId，趁机给它补上
              if (existing.localId) {
                 const dbBook = localBooks.find(b => b.id === existing.localId)
                 if (dbBook && !dbBook.cloudId) {
                    console.log(`[自动修复] 关联云端书籍: ${existing.title}, CloudID: ${cb.id}`)
                    await db.books.update(existing.localId, { cloudId: cb.id })
                 }
                 // ✨【建议新增】：如果本地封面是根据颜色生成的（比如导入失败时），优先显示云端的真实封面
                if (isColorString(existing.coverSrc) && !isColorString(fullCoverUrl)) {
                  existing.coverSrc = fullCoverUrl
                }
              }

            } else {
              bookMap.set(key, {
                cloudId: cb.id,
                title: cb.title,
                author: cb.author,
                coverSrc: fullCoverUrl,
                //filePath: cb.filePath.startsWith('http') ? cb.filePath : baseURL + cb.filePath,
                filePath: resolveUrl(cb.filePath),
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

    // ✅【修改点 1】：获取插入后的 localId
    const localId = await db.books.add({
      userId: userStore.userInfo?.id || 0,
      title: metadata.title || '未知标题',
      author: metadata.creator || '未知作者',
      data: fileBlob,
      cover: safeCover,
      addTime: Date.now(),
      progress: 0
    }) as number // 类型断言

    // 上传到云端
    if (userStore.token) {
      const formData = new FormData()
      formData.append('file', fileObj)
      const cloudCover = coverBlob || new Blob([''], { type: 'image/jpeg' })
      formData.append('cover', cloudCover, 'cover.jpg')
      formData.append('title', metadata.title || '未知标题')
      formData.append('author', metadata.creator || 'Unknown')
      
      try {
        const res: any = await uploadBookToCloud(formData)
        // ✅【核心修复 3】：上传成功后，立即把 CloudID 更新回本地数据库
        if (res.data && res.data.id) {
           console.log(`[导入成功] 获得 CloudID: ${res.data.id}，正在绑定...`)
           await db.books.update(localId, { cloudId: res.data.id })
           // 如果不更新，下次进阅读器还是会报 "没有cloudId"
        }
      } catch (err) {
        console.error('书籍上传云端失败，仅本地保存', err)
      }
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
      return true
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

      // ✅【修改点 2】：下载时也记得存 cloudId
      await db.books.add({
        userId: userStore.userInfo?.id || 0,
        title: book.title,
        author: book.author,
        data: fileBlob,
        cover: coverBlob,
        addTime: Date.now(),
        cloudId: book.cloudId, // 必须存！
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