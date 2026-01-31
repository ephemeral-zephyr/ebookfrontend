<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { db } from '@/db'
import { useUserStore } from '@/stores/user'
import { uploadBookToCloud, getBooksFromCloud } from '@/api/reader'
import ePub from 'epubjs'

const router = useRouter()
const userStore = useUserStore()
const fileInput = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
const downloadingId = ref<number | null>(null) // 正在下载的书籍ID

// 定义显示用的书籍对象
interface DisplayBook {
  localId?: number     // 本地 IndexedDB ID
  cloudId?: number     // 云端 MySQL ID
  title: string
  author: string
  coverSrc: string     // 封面图片地址 (本地BlobURL 或 云端URL)
  isDownloaded: boolean // 是否已下载
  filePath?: string    // 云端下载路径
}

const books = ref<DisplayBook[]>([])

// ----------------------------------------------------------------
// 1. 核心逻辑：加载并合并书架
// ----------------------------------------------------------------
const loadBooks = async () => {
  try {
    // A. 查本地
    const localBooks = await db.books.toArray()
    
    // 临时 Map 用于去重合并 (Key: 书名-作者)
    const bookMap = new Map<string, DisplayBook>()

    // B. 先放入本地书 (本地优先)
    for (const lb of localBooks) {
      const key = `${lb.title}-${lb.author}`
      // 将 Blob 转为预览 URL
      const coverUrl = lb.cover instanceof Blob 
        ? URL.createObjectURL(lb.cover) 
        : (lb.cover as string)

      bookMap.set(key, {
        localId: lb.id,
        title: lb.title,
        author: lb.author,
        coverSrc: coverUrl,
        isDownloaded: true
      })
    }

    // C. 如果已登录，查云端
    if (userStore.token) {
      try {
        const res: any = await getBooksFromCloud()
        const cloudBooks = res.data || []
        
        const baseURL = 'http://localhost:8080' // 后端地址

        for (const cb of cloudBooks) {
          const key = `${cb.title}-${cb.author}`
          const existing = bookMap.get(key)

          if (existing) {
            // 如果本地已有，关联云端 ID，保持 "已下载" 状态
            existing.cloudId = cb.id
          } else {
            // 如果本地没有，添加为 "未下载" 状态
            bookMap.set(key, {
              cloudId: cb.id,
              title: cb.title,
              author: cb.author,
              coverSrc: cb.coverPath.startsWith('http') ? cb.coverPath : baseURL + cb.coverPath,
              filePath: cb.filePath.startsWith('http') ? cb.filePath : baseURL + cb.filePath,
              isDownloaded: false
            })
          }
        }
      } catch (e) {
        console.warn('云端书架同步失败', e)
      }
    }

    // 转为数组并按时间倒序(这里简单处理，实际可加 addTime 排序)
    books.value = Array.from(bookMap.values())

  } catch (e) {
    console.error('加载书架失败', e)
  }
}

// ----------------------------------------------------------------
// 2. 上传逻辑：本地 + 云端
// ----------------------------------------------------------------
const triggerUpload = () => {
  fileInput.value?.click()
}

// src/components/Bookshelf/Bookshelf.vue

const handleFileUpload = async (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return

  uploading.value = true
  try {
    const buffer = await file.arrayBuffer()
    const book = ePub(buffer)
    
    // 1. 等待书籍元数据加载完毕
    await book.ready

    const metadata = await book.loaded.metadata
    
    // 2. 【核心修复】使用 book.coverUrl() 获取 Blob URL
    let coverBlob: Blob | null = null
    try {
      const coverUrl = await book.coverUrl() // 这会返回 blob:http://...
      if (coverUrl) {
        const response = await fetch(coverUrl)
        coverBlob = await response.blob()
      }
    } catch (e) {
      console.warn('该书没有封面或解析失败', e)
    }

    // 如果没封面，生成一个纯色背景的图片Blob，或者就留null（让前端显示默认图）
    // 这里为了兼容性，如果没封面，我们给一个 null，前端 loadBooks 会处理成默认封面
    if (!coverBlob) {
       // 你也可以生成一个 1x1 的透明像素，或者在 loadBooks 里给默认值
       // 这里为了简单，我们就不传 coverBlob 了，依靠前端显示默认样式的逻辑
    }

    // 3. 存入本地 Dexie
    await db.books.add({
      title: metadata.title || '未知标题',
      author: metadata.creator || '未知作者',
      data: file,
      cover: coverBlob || getRandomColor(), // 如果没封面，给个随机色
      addTime: Date.now(),
      progress: 0
    })

    // 4. 如果已登录，上传到云端
    if (userStore.token) {
      const formData = new FormData()
      formData.append('file', file)
      // 如果没有封面图片，我们也要传一个空的 blob 或者是默认图，防止后端报错
      // 这里创建一个简单的 Blob 占位
      const safeCover = coverBlob || new Blob([''], { type: 'image/jpeg' })
      
      formData.append('cover', safeCover, 'cover.jpg')
      formData.append('title', metadata.title || '未知标题')
      formData.append('author', metadata.creator || 'Unknown')
      
      await uploadBookToCloud(formData)
    }

    await loadBooks()
    alert('导入成功！')

  } catch (e) {
    console.error('导入出错:', e)
    alert('导入失败，请检查文件格式')
  } finally {
    uploading.value = false
    if (fileInput.value) fileInput.value.value = ''
  }
}

// 补充：为了配合上面的 getRandomColor，如果你之前的代码里删了它，记得加回来：
const getRandomColor = () => {
  const colors = ['#e3f2fd', '#e8f5e9', '#fff3e0', '#f3e5f5', '#e0f7fa']
  return colors[Math.floor(Math.random() * colors.length)]
}

// ----------------------------------------------------------------
// 3. 下载逻辑：云端 -> 本地
// ----------------------------------------------------------------
const handleDownload = async (book: DisplayBook) => {
  if (!book.filePath || !book.cloudId) return
  
  downloadingId.value = book.cloudId
  try {
    // A. 下载文件 (EPUB)
    const fileRes = await fetch(book.filePath)
    const fileBlob = await fileRes.blob()

    // B. 下载封面 (为了存入 Dexie)
    const coverRes = await fetch(book.coverSrc)
    const coverBlob = await coverRes.blob()

    // C. 存入本地 Dexie
    await db.books.add({
      title: book.title,
      author: book.author,
      data: fileBlob,
      cover: coverBlob,
      addTime: Date.now()
    })

    // D. 刷新状态
    await loadBooks()

  } catch (e) {
    console.error('下载失败', e)
    alert('下载失败，请检查网络')
  } finally {
    downloadingId.value = null
  }
}

// 打开阅读
const openBook = (localId?: number) => {
  if (localId) {
    router.push(`/reader/${localId}`)
  }
}

const isColorString = (src: string) => {
  return src.startsWith('#') || src.startsWith('rgb')
}

onMounted(() => {
  loadBooks()
})
</script>

<template>
  <div class="bookshelf">
    <div class="header">
      <h1>我的书架</h1>
      <div class="actions">
        <button class="btn-upload" @click="triggerUpload" :disabled="uploading">
          {{ uploading ? '导入中...' : '导入新书' }}
        </button>
        <input 
          type="file" 
          ref="fileInput" 
          accept=".epub" 
          style="display: none" 
          @change="handleFileUpload"
        >
        <div class="user-info" v-if="userStore.token">
          <span>{{ userStore.userInfo.username }}</span>
          <button class="btn-logout" @click="userStore.logout">退出</button>
        </div>
        <button v-else class="btn-login" @click="router.push('/login')">登录同步</button>
      </div>
    </div>

    <div class="book-grid">
      <div v-for="(book, index) in books" :key="index" class="book-card">
        <div class="cover-wrapper">
          <img 
            v-if="!isColorString(book.coverSrc)" 
            :src="book.coverSrc" 
            class="book-cover" 
            alt="封面" 
          />
          
          <div 
            v-else 
            class="book-cover color-cover" 
            :style="{ backgroundColor: book.coverSrc }"
          >
            <span class="cover-text">{{ book.title[0] }}</span>
          </div>
          
          <div class="hover-mask">
            <button 
              v-if="book.isDownloaded" 
              class="btn-read" 
              @click="openBook(book.localId)"
            >
              开始阅读
            </button>
            <button 
              v-else 
              class="btn-download" 
              @click="handleDownload(book)"
              :disabled="downloadingId === book.cloudId"
            >
              {{ downloadingId === book.cloudId ? '下载中...' : '点击下载' }}
            </button>
          </div>
        </div>
        
        <div class="book-info">
          <div class="book-title" :title="book.title">{{ book.title }}</div>
          <div class="book-author">{{ book.author }}</div>
          <div class="status-tag" :class="{ 'cloud': !book.isDownloaded }">
            {{ book.isDownloaded ? '已下载' : '未下载' }}
          </div>
        </div>
      </div>
    </div>

    <div v-if="books.length === 0" class="empty-state">
      书架空空如也，快去导入一本吧！
    </div>
  </div>
</template>

<style scoped>
.bookshelf { padding: 40px; max-width: 1200px; margin: 0 auto; }
.header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 40px; }
.header h1 { font-size: 28px; color: #333; margin: 0; }
.actions { display: flex; gap: 15px; align-items: center; }

.btn-upload { background: #1677ff; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; font-size: 14px; transition: 0.2s; }
.btn-upload:hover { background: #4096ff; }
.btn-upload:disabled { background: #ccc; }

.btn-login { background: transparent; border: 1px solid #1677ff; color: #1677ff; padding: 8px 16px; border-radius: 6px; cursor: pointer; }
.btn-logout { margin-left: 10px; font-size: 12px; color: #666; background: none; border: none; cursor: pointer; text-decoration: underline; }

.book-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 30px; }
.book-card { background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.05); transition: transform 0.2s; position: relative; }
.book-card:hover { transform: translateY(-5px); box-shadow: 0 8px 16px rgba(0,0,0,0.1); }

/* 封面区域 */
.cover-wrapper { position: relative; height: 220px; background: #f7f7f7; overflow: hidden; }
.book-cover { width: 100%; height: 100%; object-fit: cover; }

/* 悬停遮罩 */
.hover-mask { position: absolute; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; opacity: 0; transition: opacity 0.3s; }
.book-card:hover .hover-mask { opacity: 1; }

.btn-read { background: #52c41a; color: white; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer; font-weight: bold; }
.btn-download { background: #faad14; color: white; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer; font-weight: bold; }
.btn-download:disabled { background: #ccc; cursor: not-allowed; }

.book-info { padding: 12px; }
.book-title { font-weight: 600; color: #333; margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.book-author { font-size: 12px; color: #999; }

.status-tag { display: inline-block; font-size: 10px; padding: 2px 6px; border-radius: 4px; background: #f6ffed; color: #52c41a; margin-top: 8px; }
.status-tag.cloud { background: #fffbe6; color: #faad14; }

.empty-state { text-align: center; color: #999; margin-top: 100px; font-size: 16px; }

.color-cover {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32px;
  font-weight: bold;
  color: rgba(0,0,0,0.3);
}
</style>