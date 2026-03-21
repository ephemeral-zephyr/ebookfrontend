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

  // ✅ 1. 锁必须定义在函数外面
  const isSyncing = ref(false)

  const loadBooks = async () => {
    // 🌟 核心修复 1：在函数入口拍下 userId 的“快照”，后续逻辑全部使用固定的 uid！
    const uid = currentUserId.value

    // 🌟 核心修复 2：如果有 Token，但 uid 还是 0，说明正在“自动登录获取信息中”
    // 此时绝对不能往下走，直接退出！等几毫秒后拿到真实 ID，watch 会重新触发它的。
    if (userStore.token && uid === 0) {
      console.log('⏳ 检测到 Token 但用户数据未加载完毕，等待 Pinia 恢复...')
      return
    }

    console.log(`📚 [loadBooks] 开始执行，当前查库 userId: ${uid}`)

    // =================================================
    // 第一步：【同步阶段】智能认亲与入库空壳
    // =================================================
    if (userStore.token && !isSyncing.value) {
      isSyncing.value = true
      console.log('☁️ [loadBooks] 触发云端同步...')
      try {
        const normalizeTitle = (t?: string) => {
          if (!t) return ''
          return t.replace(/\.(epub|pdf|txt)$/i, '').trim().toLowerCase()
        }

        const res: any = await getBooksFromCloud()
        const cloudBooks = res.data || []

        if (cloudBooks.length > 0) {
          // ✅ 统一使用快照 uid
          const localBooksSnapshot = await db.books.where('userId').equals(uid).toArray()
          const localCloudIds = new Set(localBooksSnapshot.map(b => b.cloudId).filter(Boolean))

          const unlinkedLocalBooks = localBooksSnapshot.filter(b => !b.cloudId)
          const unlinkedTitleMap = new Map()
          unlinkedLocalBooks.forEach(b => {
             const norm = normalizeTitle(b.title)
             if (norm) unlinkedTitleMap.set(norm, b)
          })

          const newBooksToSave = []
          // 👇 替换原有的 resolveUrl
          const resolveUrl = (path: any) => {
             if (!path) return ''
             const strPath = String(path).trim()
             // 🌟 核心：拦截后端传来的 "null" 字符串或拼接错误的 "/null"
             if (strPath === 'null' || strPath === 'undefined' || strPath.endsWith('/null')) return ''
             
             if (strPath.startsWith('http') || strPath.startsWith('blob:')) return strPath
             return strPath 
          }

          for (const cb of cloudBooks) {
            if (!localCloudIds.has(cb.id)) {
               const normCloudTitle = normalizeTitle(cb.title)
               const existingUnlinked = unlinkedTitleMap.get(normCloudTitle)
               
               if (existingUnlinked && existingUnlinked.id) {
                  await db.books.update(existingUnlinked.id, { cloudId: cb.id })
                  unlinkedTitleMap.delete(normCloudTitle) 
               } else {
                  // 🌟 新增：根据云端的文件路径后缀，推断它的真实格式
                  const fileExt = cb.filePath ? cb.filePath.split('.').pop()?.toLowerCase() : 'epub';
                  const format = ['epub', 'pdf', 'txt'].includes(fileExt) ? fileExt : 'epub';

                  newBooksToSave.push({
                    userId: uid, 
                    title: cb.title,
                    author: cb.author,
                    // 👇 修改：同时兼容下划线和驼峰命名
                    cover: resolveUrl(cb.cover || cb.coverPath || cb.cover_path), 
                    filePath: resolveUrl(cb.filePath), 
                    addTime: Date.now(),
                    progress: 0,
                    cloudId: cb.id, 
                    data: undefined, 
                    format: cb.format || format 
                  })
               }
            }
          }

          if (newBooksToSave.length > 0) {
            await db.books.bulkAdd(newBooksToSave)
            console.log(`☁️ [loadBooks] 成功写入 ${newBooksToSave.length} 本空壳书到本地`)
          }
        }
      } catch (e) {
        console.warn('云端同步失败', e)
      } finally {
        isSyncing.value = false 
        console.log('☁️ [loadBooks] 云端同步结束，锁已释放')
      }
    } else {
        console.log('⏭️ [loadBooks] 跳过云端同步 (未登录 或 正在同步中)')
    }

    // =================================================
    // 第二步：【渲染阶段】绝对忠实渲染
    // =================================================
    try {
      console.log(`🗄️ [loadBooks] 准备从本地数据库查询书籍...`)
      // ✅ 查询渲染时也必须使用快照 uid！
      const finalLocalBooks = await db.books.where('userId').equals(uid).toArray()
      
      books.value = finalLocalBooks.map(lb => {
        let coverUrl = ''
        if (lb.cover instanceof Blob) {
           coverUrl = URL.createObjectURL(lb.cover)
        } else if (typeof lb.cover === 'string') {
           coverUrl = lb.cover
        }

        // 👇 🌟 新增：清洗本地 IndexedDB 中以前遗留的 "/null" 脏数据
        if (coverUrl === 'null' || coverUrl === 'undefined' || coverUrl.endsWith('/null')) {
           coverUrl = ''
        }

        return {
           localId: lb.id,       
           cloudId: lb.cloudId,
           title: lb.title || '未知书籍', 
           author: lb.author || '佚名',
           coverSrc: coverUrl || getRandomColor(),
           filePath: lb.filePath,
           isDownloaded: !!lb.data, 
           progress: lb.progress || 0
        }
      })
      console.log('✅ [loadBooks] 渲染完成，最终显示在UI的书籍数量:', books.value.length)
    } catch (e) {
      console.error('加载书架渲染失败', e)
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
      // 🌟 修改点 1：不要直接用 .blob()，先拿二进制数据，这样我们可以自己精准指定类型
      const buffer = await fileRes.arrayBuffer() 
      
      const coverRes = await fetch(book.coverSrc)
      const coverBlob = await coverRes.blob()

      // 🌟 修改点 2：智能推断文件格式和对应的 MIME Type
      // ================= 这里是替换的部分 =================
      const ext = book.filePath.split('.').pop()?.toLowerCase() || ''; // 兜底为空字符串，防止 undefined
      
      // ✅ 强制声明类型 as 'epub' | 'pdf' | 'txt'，消除类型不匹配的报错
      const format = (['epub', 'pdf', 'txt'].includes(ext) ? ext : 'epub') as 'epub' | 'pdf' | 'txt';
      
      // ✅ 给 map 也加上严格的键值类型限制
      const mimeMap: Record<'epub' | 'pdf' | 'txt', string> = { 
        epub: 'application/epub+zip', 
        pdf: 'application/pdf', 
        txt: 'text/plain' 
      };
      
      // 用正确的 MIME 类型重新打包文件
      const fileBlob = new Blob([buffer], { type: mimeMap[format] })

      // ✅ 修改点 3：更新数据库时，必须把 format 存进去
      await db.books.update(book.localId, {
        userId: userStore.userInfo?.id || 0,
        title: book.title,
        author: book.author,
        data: fileBlob,
        cover: coverBlob,
        addTime: Date.now(),
        cloudId: book.cloudId, 
        progress: 0,
        format: format // ✅ 【最核心的修复】：告诉底层阅读器这是什么格式！
      })
      await loadBooks()
    } catch (e) {
      console.error(e)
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