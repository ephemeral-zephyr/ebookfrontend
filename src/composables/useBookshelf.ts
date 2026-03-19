// src/composables/useBookshelf.ts
import { ref, computed, watch, onMounted } from 'vue'
import { db } from '@/db'
import { useUserStore } from '@/stores/user'
import { uploadBookToCloud, getBooksFromCloud, deleteBookFromCloud,importBookFromUrl } from '@/api/reader'
import ePub from 'epubjs'
import { usePdfCore } from '@/composables/usePdfCore'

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
  const { generatePdfCover } = usePdfCore() // 🌟 获取抓取封面的武器
  const userStore = useUserStore()

  // --- 状态定义 ---
  const books = ref<DisplayBook[]>([])
  const uploading = ref(false)
  const downloadingId = ref<number | null>(null)
  const currentUserId = computed(() => userStore.userInfo?.id || 0)

  // --- 核心逻辑：加载书籍 ---
  // src/composables/useBookshelf.ts 中的 loadBooks 方法

  const loadBooks = async () => {
    try {
      // =================================================
      // 第一步：【同步阶段】把云端的书搬运到本地数据库
      // =================================================
      if (userStore.token) {
        try {
          // 1. 获取云端列表
          const res: any = await getBooksFromCloud()
          const cloudBooks = res.data || []

          if (cloudBooks.length > 0) {
            // 2. 获取当前本地所有书籍的 CloudID 列表，用于比对
            const localBooksSnapshot = await db.books.where('userId').equals(currentUserId.value).toArray()
            const localCloudIds = new Set(localBooksSnapshot.map(b => b.cloudId).filter(Boolean))

            // 3. 找出“云端有，但本地没有”的书
            const newBooksToSave = []
            
            // 简单的 URL 处理
            const resolveUrl = (path: string) => {
               if (!path) return ''
               if (path.startsWith('http') || path.startsWith('blob:')) return path
               return path 
            }

            for (const cb of cloudBooks) {
              // 如果本地没有这个 cloudId，说明是新书（或者被清空了）
              if (!localCloudIds.has(cb.id)) {
                 console.log(`[同步] 发现新书，准备入库: ${cb.title}`)
                 
                 newBooksToSave.push({
                   userId: currentUserId.value,
                   title: cb.title,
                   author: cb.author,
                   cover: resolveUrl(cb.coverPath), // 存入封面 URL
                   filePath: resolveUrl(cb.filePath), // ✅ 必须存入这个字段，handleDownload 才能拿到
                   addTime: Date.now(),
                   progress: 0,
                   cloudId: cb.id, // ✅ 关键：存下 CloudID
                   data: undefined // ✅ 关键：暂时不存文件内容，只存“空壳”
                 })
              }
            }

            // 4. 批量写入本地数据库
            if (newBooksToSave.length > 0) {
              await db.books.bulkAdd(newBooksToSave)
              console.log(`[同步] 成功写入 ${newBooksToSave.length} 本书到本地数据库`)
            }
          }
        } catch (e) {
          console.warn('云端同步失败，将只显示本地书籍', e)
        }
      }

      // =================================================
      // 第二步：【渲染阶段】统一从本地数据库读取
      // (此时本地数据库里已经包含了刚刚同步下来的书)
      // =================================================
      
      // 1. 重新查询本地数据库 (Source of Truth)
      const finalLocalBooks = await db.books.where('userId').equals(currentUserId.value).toArray()
      
      const bookMap = new Map<string, DisplayBook>()

      // 2. 转换数据格式
      for (const lb of finalLocalBooks) {
        // 处理封面：如果是 Blob (本地上传的) 转 URL，如果是 String (云端同步的) 直接用
        let coverUrl = ''
        if (lb.cover instanceof Blob) {
           coverUrl = URL.createObjectURL(lb.cover)
        } else if (typeof lb.cover === 'string') {
           coverUrl = lb.cover
        }

        // ✅ 优先使用 cloudId 作为 Key，如果没有（本地纯手动上传）则用 localId
        const key = lb.cloudId ? `cloud-${lb.cloudId}` : `local-${lb.id}`
        
        bookMap.set(key, {
          localId: lb.id,      // ✅ 此时一定有 localId
          cloudId: lb.cloudId, // ✅ 此时一定有 cloudId (如果是同步下来的)
          title: lb.title,
          author: lb.author,
          coverSrc: coverUrl || getRandomColor(),
          filePath: lb.filePath, // ✅ 导出到 DisplayBook，供 UI 调用
          isDownloaded: !!lb.data, // ✅ 有 data 才算已下载，否则是空壳
          progress: lb.progress || 0
        })
      }

      // 3. 赋值给响应式变量，触发界面更新
      books.value = Array.from(bookMap.values())
      
      console.log('书架加载完成，当前书籍数量:', books.value.length)

    } catch (e) {
      console.error('加载书架致命错误', e)
    }
  }

  // --- 内部通用逻辑：处理并保存书籍 ---
  // --- 內部通用邏輯：處理並保存書籍（修復版：支持雲端同步） ---
  const processAndSaveBook = async (
    buffer: ArrayBuffer,
    fileName: string = 'unknown_file',
    format: 'epub' | 'pdf' | 'txt'
  ) => {
    let title = fileName
    let author = '未知作者'
    let safeCover: Blob | string = '' 
    
    // 1. 根據格式準備 MIME 類型，用於構建上傳文件對象
    const mimeMap = {
      epub: 'application/epub+zip',
      pdf: 'application/pdf',
      txt: 'text/plain'
    }
    const fileBlob = new Blob([buffer], { type: mimeMap[format] })
    const fileObj = new File([fileBlob], fileName, { type: mimeMap[format] })

    // 2. 解析元數據
    if (format === 'epub') {
      try {
        const book = ePub(buffer)
        await book.ready
        const metadata = await book.loaded.metadata
        title = metadata.title || fileName
        author = metadata.creator || '未知作者'

        const coverUrl = await book.coverUrl()
        if (coverUrl) {
          const response = await fetch(coverUrl)
          safeCover = await response.blob()
        }
      } catch (e) {
        console.error('EPUB 解析失敗', e)
      }
    } // 🌟 核心改进点：PDF 上传时立刻抓取第一页
    else if (format === 'pdf') {
      title = fileName.replace(/\.pdf$/i, '')
      author = 'PDF 文档'
      try {
        console.log('📸 正在生成 PDF 首页封面...')
        // 直接利用上传的 buffer 生成封面 Blob
        const pdfCoverBlob = await generatePdfCover(buffer, 200)
        if (pdfCoverBlob) {
          safeCover = pdfCoverBlob
          console.log('✅ PDF 封面抓取完成')
        }
      } catch (e) {
        console.error('PDF 封面抓取失败', e)
      }
    } 
    else if (format === 'txt') {
      title = fileName.replace(/\.txt$/i, '')
      author = '纯文本'
    }

    // 如果沒有封面，給一個隨機色背景（僅本地顯示用）
    const dbCover = safeCover || getRandomColor()

    // 3. 存入本地數據庫，拿到 localId
    const localId = await db.books.add({
      userId: currentUserId.value,
      title: title,
      author: author,
      data: fileBlob,
      cover: dbCover,
      addTime: Date.now(),
      progress: 0,
      format: format
    }) as number

    // 4. 🚀 恢復雲端上傳邏輯
    if (userStore.token) {
      console.log(`[雲端] 正在同步 ${title} 到服務器...`)
      const formData = new FormData()
      formData.append('file', fileObj)
      
      // 處理封面：如果是 Blob 則上傳，否則傳個空的防止後端報錯
      const uploadCover = safeCover instanceof Blob 
        ? safeCover 
        : new Blob([''], { type: 'image/jpeg' })
      
      formData.append('cover', uploadCover, 'cover.jpg')
      formData.append('title', title)
      formData.append('author', author)
      formData.append('format', format) // ✅ 傳送格式給後端

      try {
        const res: any = await uploadBookToCloud(formData)
        
        // ✅ 核心：上傳成功後，綁定 CloudID
        if (res.data && res.data.id) {
          console.log(`[同步成功] 已綁定 CloudID: ${res.data.id}`)
          await db.books.update(localId, { cloudId: res.data.id })
        }
      } catch (err) {
        console.error('書籍同步到雲端失敗，僅保留本地副本', err)
      }
    }

    return localId
  }

  // --- 交互逻辑：文件上传 ---
  // --- 交互逻辑：文件上传 ---
const handleFileUpload = async (file: File) => {
  if (!file) return

  // ✅ 1. 获取文件后缀名并转换为小写
  const extension = file.name.split('.').pop()?.toLowerCase() as 'epub' | 'pdf' | 'txt' | undefined;
  
  // ✅ 2. 校验格式是否支持
  if (!extension || !['epub', 'pdf', 'txt'].includes(extension)) {
    // 这里可以换成你项目里用的 UI 提示弹窗，比如 ElMessage.warning(...)
    throw new Error('暂不支持该格式！目前仅支持 epub, pdf, txt'); 
  }

  uploading.value = true
  try {
    const buffer = await file.arrayBuffer()
    
    // ✅ 3. 将提取出的 format (extension) 作为第三个参数传给 processAndSaveBook
    await processAndSaveBook(buffer, file.name, extension) 
    
    await loadBooks()
    return true
  } catch (e) {
    console.error(e)
    throw new Error(`导入失败，请确保是有效的 ${extension?.toUpperCase()} 文件`)
  } finally {
    uploading.value = false
  }
}

  // --- 交互逻辑：URL 导入 ---
  const handleUrlImport = async (url: string) => {
    if (!url) return
    uploading.value = true
    try {
      // 方案二：请求后端下载
      // 后端下载成功后会返回 UserBook 对象 (包含 cloudId, filePath 等)
      const res: any = await importBookFromUrl(url)
      
      const newBook = res.data // 后端返回的 UserBook 对象
      
      if (newBook) {
          // 这里有一个问题：后端只存了数据库，但前端 IndexedDB 还没存。
          // 我们可以简单粗暴地：直接重新加载书架！
          // 因为 loadBooks 里的同步逻辑会发现 "云端有，本地没有"，然后自动把它加到本地 DB。
          
          await loadBooks()
          return true
      } else {
          throw new Error('后端返回数据异常')
      }
      
    } catch (e: any) {
      console.error(e)
      throw new Error(e.message || '导入失败')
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
    // 必须有 localId 才能更新本地的那条“空壳”记录
    if (!book.filePath || !book.cloudId || !book.localId) return
    downloadingId.value = book.cloudId
    try {
      const fileRes = await fetch(book.filePath)
      const fileBlob = await fileRes.blob()
      const coverRes = await fetch(book.coverSrc)
      const coverBlob = await coverRes.blob()

      // ✅【修改点 2】：下载时也记得存 cloudId
      await db.books.update(book.localId,{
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