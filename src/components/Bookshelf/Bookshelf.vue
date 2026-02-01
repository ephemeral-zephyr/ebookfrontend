<script setup lang="ts">
import { ref, onMounted,computed,watch } from 'vue'
import { useRouter } from 'vue-router'
import { db } from '@/db'
import { useUserStore } from '@/stores/user'
import { uploadBookToCloud, getBooksFromCloud, deleteBookFromCloud } from '@/api/reader'
import ePub from 'epubjs'

const router = useRouter()
const userStore = useUserStore()
const fileInput = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
const downloadingId = ref<number | null>(null)

const emit = defineEmits<{
(e: 'open-book', book: { id: number, url: string | ArrayBuffer }): void
// 【新增】这一行：定义一个更新列表的信号
(e: 'update-list'): void 
}>()
// 1. 【修改】增加 progress 字段
interface DisplayBook {
  localId?: number
  cloudId?: number
  title: string
  author: string
  coverSrc: string
  isDownloaded: boolean
  filePath?: string
  progress: number // 新增：0-1 之间的小数
}

const books = ref<DisplayBook[]>([])
// 2. 获取当前用户 ID
const currentUserId = computed(() => userStore.userInfo?.id || 0)
const loadBooks = async () => {
  try {
    const localBooks = await db.books
    .where('userId')
    .equals(currentUserId.value)
    .toArray()
    //const localBooks = await db.books.toArray()
    const bookMap = new Map<string, DisplayBook>()
    for (const lb of localBooks) {
      const coverUrl = lb.cover instanceof Blob 
        ? URL.createObjectURL(lb.cover) 
        : (lb.cover as string)

      const key = `${lb.title}-${lb.author}`

      bookMap.set(key, {
        localId: lb.id,
        cloudId: lb.cloudId,
        title: lb.title,
        author: lb.author,
        coverSrc: coverUrl,
        isDownloaded: true,
        // 2. 【修改】读取本地进度，如果没有则为 0
        progress: lb.progress || 0 
      })
    }

    if (userStore.token) {
      try {
        const res: any = await getBooksFromCloud()
        const cloudBooks = res.data || []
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
              progress: 0 // 云端未下载的书籍进度默认为 0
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

const handleDelete = async (book: DisplayBook, event: Event) => {
  event.stopPropagation()
  if (!confirm(`确定要删除《${book.title}》吗？`)) return

  try {
    if (book.cloudId && userStore.token) await deleteBookFromCloud(book.cloudId)
    if (book.localId) await db.books.delete(book.localId)
    await loadBooks()
    emit('update-list')
  } catch (e) {
    alert('删除失败')
  }
}

const triggerUpload = () => fileInput.value?.click()

const handleFileUpload = async (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return

  uploading.value = true
  try {
    const buffer = await file.arrayBuffer()
    const book = ePub(buffer)
    await book.ready
    const metadata = await book.loaded.metadata
    
    let coverBlob: Blob | null = null
    try {
      const coverUrl = await book.coverUrl()
      if (coverUrl) {
        const response = await fetch(coverUrl)
        coverBlob = await response.blob()
      }
    } catch (e) {}

    const safeCover = coverBlob || getRandomColor()
    
    await db.books.add({
      userId: userStore.userInfo?.id || 0,
      title: metadata.title || '未知标题',
      author: metadata.creator || '未知作者',
      data: file,
      cover: safeCover,
      addTime: Date.now(),
      progress: 0
    })

    if (userStore.token) {
      const formData = new FormData()
      formData.append('file', file)
      const cloudCover = coverBlob || new Blob([''], { type: 'image/jpeg' })
      formData.append('cover', cloudCover, 'cover.jpg')
      formData.append('title', metadata.title || '未知标题')
      formData.append('author', metadata.creator || 'Unknown')
      await uploadBookToCloud(formData)
    }

    await loadBooks()
    emit('update-list')
    alert('导入成功！')
  } catch (e) {
    console.error(e)
    alert('导入失败')
  } finally {
    uploading.value = false
    if (fileInput.value) fileInput.value.value = ''
  }
}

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
    emit('update-list')
  } catch (e) {
    alert('下载失败')
  } finally {
    downloadingId.value = null
  }
}

const openBook = (localId?: number) => {
  if (localId) router.push(`/reader/${localId}`)
}

const getRandomColor = () => {
  const colors = ['#e3f2fd', '#e8f5e9', '#fff3e0', '#f3e5f5', '#e0f7fa']
  return colors[Math.floor(Math.random() * colors.length)]
}

const isColorString = (src: string) => src.startsWith('#') || src.startsWith('rgb')

watch(currentUserId, () => {
  loadBooks()
})
onMounted(() => loadBooks())
</script>

<template>
  <div class="bookshelf">
    <div class="header">
      <h1>我的书架</h1>
      <div class="actions">
        <button class="btn-upload" @click="triggerUpload" :disabled="uploading">
          {{ uploading ? '导入中...' : '导入新书' }}
        </button>
        <input type="file" ref="fileInput" accept=".epub" style="display: none" @change="handleFileUpload">
        <!-- <div class="user-info" v-if="userStore.token">
          <span>{{ userStore.userInfo.username }}</span>
          <button class="btn-logout" @click="userStore.logout">退出</button>
        </div>
        <button v-else class="btn-login" @click="router.push('/login')">登录同步</button> -->
      </div>
    </div>

    <div class="book-grid">
      <div v-for="(book, index) in books" :key="index" class="book-card">
        <div class="cover-wrapper">
          <img v-if="!isColorString(book.coverSrc)" :src="book.coverSrc" class="book-cover" alt="封面" />
          <div v-else class="book-cover color-cover" :style="{ backgroundColor: book.coverSrc }">
            <span class="cover-text">{{ book.title[0] }}</span>
          </div>
          
          <div class="hover-mask">
            <button v-if="book.isDownloaded" class="btn-read" @click="openBook(book.localId)">
              开始阅读
            </button>
            <button v-else class="btn-download" @click="handleDownload(book)" :disabled="downloadingId === book.cloudId">
              {{ downloadingId === book.cloudId ? '下载中...' : '点击下载' }}
            </button>
            <div class="delete-btn" @click="(e) => handleDelete(book, e)">🗑️</div>
          </div>
        </div>
        
        <div class="book-info">
          <div class="book-title" :title="book.title">{{ book.title }}</div>
          <div class="book-author">{{ book.author }}</div>
          
          <div class="progress-bar" v-if="book.isDownloaded && book.progress > 0">
             <div class="fill" :style="{ width: (book.progress * 100) + '%' }"></div>
          </div>
          <div class="progress-text" v-if="book.isDownloaded && book.progress > 0">
             已读 {{ (book.progress * 100).toFixed(0) }}%
          </div>

          <div class="status-tag" :class="{ 'cloud': !book.isDownloaded }" v-else>
            {{ book.isDownloaded ? '未读' : '未下载' }}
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
.header h1 { 
  font-size: 28px; 
  color: var(--text-primary); /* ✅ 已修改：使用主文字色 */
  margin: 0; 
}
.actions { display: flex; gap: 15px; align-items: center; }

.btn-upload { background: #1677ff; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; font-size: 14px; }
.btn-upload:disabled { background: #ccc; }
.btn-login { border: 1px solid #1677ff; color: #1677ff; padding: 8px 16px; border-radius: 6px; cursor: pointer; background: transparent; }

.book-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 30px; }

.book-card { 
  background: var(--surface-bg); /* ✅ 已修改：背景色跟随主题 (白/黑) */
  border-radius: 8px; 
  overflow: hidden; 
  box-shadow: var(--card-shadow); /* ✅ 已修改：阴影跟随主题 */
  transition: transform 0.2s; 
  position: relative; 
}
.book-card:hover { transform: translateY(-5px); box-shadow: 0 8px 16px rgba(0,0,0,0.1); }

.cover-wrapper { 
  position: relative; 
  height: 220px; 
  background: var(--hover-bg); /* ✅ 已修改：封面底图改成动态灰色 */
  overflow: hidden; 
}
.book-cover { width: 100%; height: 100%; object-fit: contain; }

.color-cover { 
  display: flex; 
  align-items: center; 
  justify-content: center; 
  font-size: 32px; 
  color: var(--text-secondary); /* ✅ 已修改：占位图文字颜色 */
  font-weight: bold; 
}

.hover-mask { position: absolute; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; flex-direction: column; align-items: center; justify-content: center; opacity: 0; transition: opacity 0.3s; gap: 10px; }
.book-card:hover .hover-mask { opacity: 1; }

.btn-read { background: #52c41a; color: white; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer; font-weight: bold; }
.btn-download { background: #faad14; color: white; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer; font-weight: bold; }

.delete-btn { 
  position: absolute; 
  top: 10px; 
  right: 10px; 
  width: 30px; 
  height: 30px; 
  background: var(--surface-bg); /* ✅ 已修改：删除按钮背景跟随卡片色 */
  border-radius: 50%; 
  display: flex; 
  align-items: center; 
  justify-content: center; 
  cursor: pointer; 
  font-size: 14px; 
  color: var(--text-primary); /* ✅ 已修改：图标颜色 */
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}
.delete-btn:hover { background: #ff4d4f; color: white; }

.book-info { padding: 12px; }

.book-title { 
  font-weight: 600; 
  color: var(--text-primary); /* ✅ 已修改：标题颜色 */
  margin-bottom: 4px; 
  white-space: nowrap; 
  overflow: hidden; 
  text-overflow: ellipsis; 
}

.book-author { 
  font-size: 12px; 
  color: var(--text-secondary); /* ✅ 已修改：作者颜色 */
  margin-bottom: 8px; 
}

.status-tag { display: inline-block; font-size: 10px; padding: 2px 6px; border-radius: 4px; background: #f6ffed; color: #52c41a; }
.status-tag.cloud { background: #fffbe6; color: #faad14; }

/* 进度条样式 */
.progress-bar { 
  height: 4px; 
  background: var(--border-color); /* ✅ 已修改：进度条底色 */
  border-radius: 2px; 
  overflow: hidden; 
  margin-top: 8px; 
}
.fill { height: 100%; background: #52c41a; transition: width 0.3s; }

.progress-text { 
  font-size: 10px; 
  color: var(--text-secondary); /* ✅ 已修改：进度文字颜色 */
  margin-top: 4px; 
  text-align: right; 
}

.empty-state { 
  text-align: center; 
  color: var(--text-secondary); /* ✅ 已修改：空状态文字颜色 */
  margin-top: 100px; 
  font-size: 16px; 
}
</style>