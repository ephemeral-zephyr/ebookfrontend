<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useBookshelf, type DisplayBook } from '@/composables/useBookshelf'

const router = useRouter()
const { 
  books, 
  uploading, 
  downloadingId, 
  handleFileUpload, 
  handleUrlImport, 
  handleDelete, 
  handleDownload,
  isColorString 
} = useBookshelf()

// --- UI 状态 ---
const fileInput = ref<HTMLInputElement | null>(null)
const showUrlModal = ref(false)
const inputUrl = ref('')

const emit = defineEmits<{
  (e: 'update-list'): void 
}>()

const handleImageError = (e: Event) => {
  const target = e.target as HTMLImageElement | null
  if (target) {
    target.src = '/default-cover.svg'
    target.classList.add('default-svg')
  }
}

const triggerUpload = () => fileInput.value?.click()

const onFileSelected = async (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  try {
    await handleFileUpload(file)
    emit('update-list')
    alert('导入成功！')
  } catch (e: any) {
    alert(e.message)
  } finally {
    if (fileInput.value) fileInput.value.value = ''
  }
}

const onUrlImport = async () => {
  if (!inputUrl.value) return
  showUrlModal.value = false
  try {
    await handleUrlImport(inputUrl.value)
    emit('update-list')
    alert('网络书籍导入成功！')
    inputUrl.value = ''
  } catch (e: any) {
    alert(e.message)
  }
}

const onDeleteClick = async (book: DisplayBook, event: Event) => {
  event.stopPropagation()
  if (!confirm(`确定要删除《${book.title}》吗？`)) return
  try {
    await handleDelete(book)
    emit('update-list')
  } catch (e: any) {
    alert(e.message)
  }
}

const onDownloadClick = async (book: DisplayBook) => {
  try {
    await handleDownload(book)
    emit('update-list')
  } catch (e: any) {
    alert(e.message)
  }
}

const openBook = (localId?: number) => { 
  if (localId) router.push(`/reader/${localId}`) 
}
</script>

<template>
  <div class="bookshelf-container">
    <div class="header-section">
      <div class="title-group">
        <h1>我的书架</h1>
        <span class="book-count" v-if="books.length">{{ books.length }} 本书</span>
      </div>
      
      <div class="action-group">
        <button class="btn-modern primary" @click="triggerUpload" :disabled="uploading">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          本地导入
        </button>
        <button class="btn-modern secondary" @click="showUrlModal = true" :disabled="uploading">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
          网络导入
        </button>
        <input type="file" ref="fileInput" accept=".epub,.txt,.pdf" style="display: none" @change="onFileSelected">
      </div>
    </div>

    <div class="content-layout">
      <div v-if="books.length > 0" class="book-grid">
        <div v-for="(book, index) in books" :key="index" class="book-card">
          <div class="card-inner">
            <div class="cover-area">
              <img 
                v-if="!isColorString(book.coverSrc)" 
                :src="book.coverSrc" 
                class="book-cover" 
                alt="封面" 
                @error="handleImageError" />
              
              <img 
                v-else 
                src="/default-cover.svg" 
                class="book-cover default-svg" 
                alt="默认封面" 
              />
              
              <div class="hover-actions">
                <button v-if="book.isDownloaded" class="btn-main read" @click="openBook(book.localId)">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>
                  开始阅读
                </button>
                
                <button v-else class="btn-main download" @click="onDownloadClick(book)" :disabled="downloadingId === book.cloudId">
                  <span v-if="downloadingId === book.cloudId" class="spinner"></span>
                  <svg v-else xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                  {{ downloadingId === book.cloudId ? '下载中...' : '下载到本地' }}
                </button>
              </div>

              <button class="btn-icon-delete" title="删除书籍" @click="(e) => onDeleteClick(book, e)">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
              </button>
            </div>
            
            <div class="info-area">
              <div class="book-title" :title="book.title">{{ book.title }}</div>
              <div class="book-meta">
                <span class="author">{{ book.author }}</span>
                <span v-if="!book.isDownloaded" class="badge-cloud">云端</span>
              </div>
              
              <div class="progress-track">
                  <div class="progress-fill" v-if="book.progress > 0" :style="{ width: (book.progress * 100) + '%' }"></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="empty-state">
        <div class="empty-icon">
          <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#e1e4e8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
        </div>
        <p>暂无书籍，点击右上角导入</p>
      </div>
    </div>

    <div v-if="showUrlModal" class="modal-overlay" @click.self="showUrlModal = false">
      <div class="modal-content flat-modal">
        <h3>网络导入</h3>
        <p class="modal-desc">输入 EPUB 文件的在线地址，系统将自动下载并解析。</p>
        <div class="input-wrapper">
           <svg class="input-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
           <input v-model="inputUrl" class="flat-input" placeholder="https://example.com/book.epub" @keyup.enter="onUrlImport" />
        </div>
        <div class="modal-footer">
          <button class="btn-text" @click="showUrlModal = false">取消</button>
          <button class="btn-modern primary" @click="onUrlImport" :disabled="!inputUrl">确认导入</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* --- 布局核心修改 --- */
.bookshelf-container {
  max-width: 1280px;
  margin: 0 auto;
  padding: 0 40px;
  height: 100vh;           /* 满屏高度 */
  display: flex;           /* Flex 布局 */
  flex-direction: column;  /* 纵向 */
  overflow: hidden;        /* 禁止容器自身滚动 */
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  color: var(--text-primary);
}

.header-section {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 32px 0 20px 0;
  border-bottom: 1px solid var(--border-color);
  flex-shrink: 0;          /* 防止头部被压缩 */
}

.content-layout {
  flex: 1;                 /* 填充剩余空间 */
  overflow-y: auto;        /* 启用纵向滚动 */
  padding: 32px 0;         /* 滚动内容内边距 */
  scrollbar-gutter: stable;/* 避免滚动条出现时抖动 */
}

/* 自定义滚动条美化 */
.content-layout::-webkit-scrollbar {
  width: 6px;
}
.content-layout::-webkit-scrollbar-thumb {
  background: var(--border-color);
  border-radius: 10px;
}

/* --- 原有样式保持/微调 --- */
.title-group h1 {
  font-size: 28px;
  font-weight: 700;
  margin: 0;
}

.book-count {
  font-size: 13px;
  color: var(--text-secondary);
  background: var(--hover-bg);
  padding: 2px 8px;
  border-radius: 99px;
  margin-left: 10px;
}

.action-group {
  display: flex;
  gap: 12px;
}

.btn-modern {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  font-size: 14px;
  font-weight: 500;
  border-radius: 6px;
  cursor: pointer;
  border: 1px solid transparent;
  height: 36px;
  transition: all 0.2s;
}

.btn-modern.primary {
  background-color: #1f2937;
  color: white;
}

.btn-modern.secondary {
  background-color: var(--surface-bg);
  border-color: var(--border-color);
  color: var(--text-primary);
}

.btn-modern.secondary:hover {
  background-color: var(--hover-bg);
}

.book-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 32px;
}

.book-card {
  background: var(--surface-bg);
  border-radius: 10px;
  border: 1px solid var(--border-color);
  overflow: hidden;
  transition: border-color 0.15s, background-color 0.15s;
}

.book-card:hover {
  border-color: #2563eb;
  background-color: var(--hover-bg);
}

.cover-area {
  position: relative;
  height: 220px;
  background-color: var(--hover-bg);
  display: flex;
  align-items: center;
  justify-content: center;
}

.book-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.hover-actions {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  opacity: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 12px;
  transition: opacity 0.15s;
}

.book-card:hover .hover-actions {
  opacity: 1;
}

.btn-main {
  width: 72%;
  height: 40px;
  border-radius: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
  border: none;
  cursor: pointer;
}

.btn-main.read { background-color: #2563eb; color: #fff; }
.btn-main.read:hover { background-color: #1e40af; }
.btn-main.download {
  background-color: rgba(255, 255, 255, 0.15);
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.3);
}

/* --- 极简透明版：右上角删除按钮 --- */
.btn-icon-delete {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 30;

  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  
  /* 完全透明背景 */
  background: transparent; 
  /* 如果担心在浅色封面上看不见，可以给图标加个微弱的投影 */
  filter: drop-shadow(0 1px 2px rgba(0,0,0,0.3));
  
  /* 图标颜色：稍微带点透明度，不那么扎眼 */
  color: rgba(255, 255, 255, 0.7);
  
  display: flex;
  align-items: center;
  justify-content: center;
  
  cursor: pointer;
  opacity: 0; 
  transform: scale(0.8);
  transition: all 0.2s ease;
}

/* 卡片悬浮时显现图标 */
.book-card:hover .btn-icon-delete {
  opacity: 1;
  transform: scale(1);
}

/* 鼠标直接悬浮在按钮上：此时再显露颜色反馈 */
.btn-icon-delete:hover {
  background-color: #ef4444; /* 悬浮时变红，明确告知危险操作 */
  color: white;
  border-radius: 50%;
  transform: scale(1.1);
  filter: none; /* 变红后就不需要投影了 */
}

.btn-icon-delete:active {
  transform: scale(0.9);
}

.btn-icon-delete svg {
  width: 16px; /* 稍微调大一点点，因为没有背景衬托了 */
  height: 16px;
  stroke-width: 2px;
}

.info-area {
  padding: 12px;
  border-top: 1px solid var(--border-color);
}

.book-title {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.book-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 4px;
}

.author {
  font-size: 12px;
  color: var(--text-secondary);
  max-width: 100px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.badge-cloud {
  font-size: 11px;
  background: var(--hover-bg);
  color: #2563eb;
  padding: 1px 6px;
  border-radius: 4px;
}

.progress-track {
  height: 4px;
  background-color: var(--border-color);
  border-radius: 2px;
  margin-top: 10px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background-color: #3b82f6;
  transition: width 0.3s ease-out;
}

.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.flat-modal {
  background: var(--surface-bg);
  width: 400px;
  padding: 24px;
  border-radius: 12px;
  border: 1px solid var(--border-color);
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 60%; /* 在滚动区域内居中 */
  color: var(--text-secondary);
}

.spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin { to { transform: rotate(360deg); } }
</style>