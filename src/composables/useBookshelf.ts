// src/composables/useBookshelf.ts
import { ref, computed, watch, onMounted } from 'vue'
import { db } from '@/db'
import { useUserStore } from '@/stores/user'
import { uploadBookToCloud, getBooksFromCloud, deleteBookFromCloud,importBookFromUrl } from '@/api/reader'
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
  const processAndSaveBook = async (
    buffer: ArrayBuffer,
    fileName: string = 'unknown_file',
    format: 'epub' | 'pdf' | 'txt'
  ) => {
    let title = fileName
    let author = '未知作者'
    let safeCover: string | Blob = '' // 默认空封面
    const fileBlob = new Blob([buffer])

    // 1. 根据不同格式，采取不同的解析策略
    if (format === 'epub') {
      try {
        // 只有 EPUB 格式才调用 epubjs 进行深度解析
        const book = ePub(buffer)
        await book.ready
        const metadata = await book.loaded.metadata
        
        title = metadata.title || fileName
        author = metadata.creator || '未知作者'

        // 解析封面的原有逻辑 (你原本怎么写就怎么写，下面是示例)
        const coverUrl = await book.coverUrl()
        if (coverUrl) {
          const response = await fetch(coverUrl)
          safeCover = await response.blob()
        }
      } catch (e) {
        console.error('EPUB 解析元数据失败，将使用默认信息', e)
      }
    } else if (format === 'txt') {
      // TXT 格式极简处理：去掉后缀名当书名，没有封面
      title = fileName.replace(/\.txt$/i, '')
      author = '纯文本文件'
    } else if (format === 'pdf') {
      title = fileName.replace(/\.pdf$/i, '')
    }

    // 2. 统一存入数据库
    const localId = await db.books.add({
      userId: userStore.userInfo?.id || 0, // 注意：根据你实际的 userStore 调整
      title: title,
      author: author,
      data: fileBlob,
      cover: safeCover,
      addTime: Date.now(),
      progress: 0,
      format: format // ✅ 重点：存入我们传进来的 format
    }) as number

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