<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useBookshelf, type DisplayBook } from '@/composables/useBookshelf'

const router = useRouter()
// 引入逻辑 Hook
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

// --- 交互逻辑 ---
const triggerUpload = () => fileInput.value?.click()

const onFileSelected = async (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  try {
    await handleFileUpload(file)
    emit('update-list')
    // 建议使用 Toast 组件替代 alert，这里暂时保持 alert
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
        <input type="file" ref="fileInput" accept=".epub" style="display: none" @change="onFileSelected">
      </div>
    </div>

    <div class="book-grid">
      <div v-for="(book, index) in books" :key="index" class="book-card">
        <div class="card-inner">
          <div class="cover-area">
            <img v-if="!isColorString(book.coverSrc)" :src="book.coverSrc" class="book-cover" alt="封面" />
            <div v-else class="book-cover color-cover" :style="{ backgroundColor: book.coverSrc }">
              <span class="cover-char">{{ book.title[0] }}</span>
            </div>
            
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
            
            <div class="progress-track" v-if="book.isDownloaded && book.progress > 0">
               <div class="progress-fill" :style="{ width: (book.progress * 100) + '%' }"></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="books.length === 0" class="empty-state">
      <div class="empty-icon">
        <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#e1e4e8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
      </div>
      <p>暂无书籍，点击右上角导入</p>
    </div>

    <div v-if="showUrlModal" class="modal-overlay" @click.self="showUrlModal = false">
      <div class="modal-content flat-modal">
        <h3>网络导入</h3>
        <p class="modal-desc">输入 EPUB 文件的在线地址，系统将自动下载并解析。</p>
        <div class="input-wrapper">
           <svg class="input-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
           <input 
            v-model="inputUrl" 
            class="flat-input" 
            placeholder="https://example.com/book.epub" 
            @keyup.enter="onUrlImport"
          />
        </div>
       
        <div class="modal-footer">
          <button class="btn-text" @click="showUrlModal = false">取消</button>
          <button class="btn-modern primary" @click="onUrlImport" :disabled="!inputUrl">
            确认导入
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>

.bookshelf-container {
  padding: 40px;
  max-width: 1280px;
  margin: 0 auto;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  min-height: 100vh;
  
  /* ✅ 1. 背景不再自己定义，而是直接用全局变量，或者设为透明(透出父级背景) */
  /* 如果你的主内容区有背景色，这里可以是 transparent */
  color: var(--text-primary); 
}

/* --- 头部 --- */
.header-section {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 32px;
  padding-bottom: 20px;
  /* ✅ 2. 使用全局边框变量 */
  border-bottom: 1px solid var(--border-color); 
}

.title-group h1 {
  font-size: 28px;
  font-weight: 700;
  /* ✅ 3. 使用全局主文字色 */
  color: var(--text-primary); 
  margin: 0;
}

.book-count {
  font-size: 13px;
  /* ✅ 4. 使用全局次要文字色 */
  color: var(--text-secondary);
  /* ✅ 5. 使用全局悬停/浅底色变量 */
  background: var(--hover-bg); 
  padding: 2px 8px;
  border-radius: 99px;
  margin-left: 10px;
}

.action-group {
  display: flex;
  gap: 12px;
}

.btn-main {
  width: 72%;
  height: 40px;
  border-radius: 20px; /* 胶囊按钮，更像阅读 App */
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;

  font-size: 14px;
  font-weight: 500;

  border: none;
  cursor: pointer;

  transition: background-color 0.15s, color 0.15s;
}

.btn-main.read {
  background-color: #2563eb;
  color: #fff;
}

.btn-main.read:hover {
  background-color: #1e40af;
}

.btn-main.download {
  background-color: rgba(255, 255, 255, 0.15);
  color: #fff;
}

.btn-main.download:hover {
  background-color: rgba(255, 255, 255, 0.25);
}

.btn-main.download:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-icon-delete {
  position: absolute;
  top: 8px;
  right: 8px;

  width: 28px;
  height: 28px;
  border-radius: 50%;

  background: rgba(0, 0, 0, 0.45);
  border: none;
  color: #fff;

  display: flex;
  align-items: center;
  justify-content: center;

  opacity: 0;
  transition: opacity 0.15s, background-color 0.15s;
}

.book-card:hover .btn-icon-delete {
  opacity: 1;
}

.btn-icon-delete:hover {
  background: rgba(239, 68, 68, 0.85);
}

.hover-actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* --- 顶部按钮 --- */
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

/* 主按钮保持你的品牌色（通常主色不随日夜模式大变，或者你有 --primary-color） */
.btn-modern.primary {
  background-color: #1f2937; /* 如果你有 var(--primary-color) 建议替换这个 */
  color: white; 
}
/* 深色模式下主按钮可能需要变亮一点，如果有全局 dark 类可以微调，否则保持深色也没问题 */

.btn-modern.secondary {
  /* ✅ 6. 背景跟随卡片/表面色 */
  background-color: var(--surface-bg); 
  border-color: var(--border-color);
  color: var(--text-primary);
}
.btn-modern.secondary:hover {
  background-color: var(--hover-bg);
}

/* --- 书籍网格 --- */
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
  box-shadow: none;
  transform: none;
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

.color-cover {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 48px;
  color: var(--text-secondary);
  font-weight: 800;
}

.hover-actions {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.55); /* 扁平：单一纯色半透明 */
  opacity: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  transition: opacity 0.15s;
}

.book-card:hover .hover-actions {
  opacity: 1;
}


/* --- 悬浮遮罩调整 --- */
.action-buttons {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  padding: 0 24px; /* 增加内边距，防止按钮太宽贴边 */
  box-sizing: border-box;
  align-items: center;
}

/* --- 按钮通用样式 --- */
.btn-hero {
  height: 36px;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  border: 1px solid transparent;
  box-shadow: none;
  transition: background-color 0.15s, color 0.15s, border-color 0.15s;
}


/* 1. 阅读按钮 (主色) */
.btn-hero.read {
  background-color: #2563eb;
  color: #fff;
}

.btn-hero.read:hover {
  background-color: #1e40af;
}


/* 2. 下载按钮 (白色) */
.btn-hero.download {
  background: transparent;
  border: 1px solid rgba(255,255,255,0.5);
  color: #fff;
}

.btn-hero.download:hover {
  background: rgba(255,255,255,0.1);
}


/* 3. ✅ 删除按钮 (新增样式：淡红色背景 + 红色文字) */
.btn-hero.delete {
  background: transparent;
  border: 1px solid rgba(255,255,255,0.35);
  color: #fca5a5;
}

.btn-hero.delete:hover {
  background: rgba(239, 68, 68, 0.15);
}


/* (深色模式适配) */
:global(.dark) .btn-hero.delete {
  background-color: rgba(220, 38, 38, 0.15); /* 深色模式下的半透明红 */
  color: #fca5a5; /* 亮粉色文字 */
}
:global(.dark) .btn-hero.delete:hover {
  background-color: rgba(220, 38, 38, 0.25);
}

/* --- 信息区域 --- */
.info-area {
  padding: 10px 12px 12px;
  border-top: 1px solid var(--border-color);
  background: transparent;
}


.book-title {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.4;
}

.author {
  font-size: 12px;
  color: var(--text-secondary);
}


.book-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
}

.author {
  color: var(--text-secondary); /* ✅ */
  max-width: 100px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.badge-cloud {
  background: var(--hover-bg); /* ✅ */
  color: #2563eb;
  padding: 2px 6px;
  border-radius: 4px;
}

/* 进度条 */
.progress-track {
  height: 3px;
  background: var(--border-color);
}

.progress-fill {
  background: #2563eb;
}

/* --- 弹窗 --- */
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
  background: var(--surface-bg); /* ✅ */
  width: 400px;
  padding: 24px;
  border-radius: 12px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2);
  border: 1px solid var(--border-color); /* ✅ */
}

.flat-modal h3 {
  margin-top: 0;
  color: var(--text-primary); /* ✅ */
}

.modal-desc {
  font-size: 14px;
  color: var(--text-secondary); /* ✅ */
  margin-bottom: 20px;
}

.input-wrapper {
  position: relative;
  margin-bottom: 20px;
}
.input-icon {
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-secondary); /* ✅ */
}

.flat-input {
  width: 100%;
  padding: 10px 10px 10px 36px;
  border: 1px solid var(--border-color); /* ✅ */
  border-radius: 6px;
  box-sizing: border-box;
  background: transparent; /* ✅ 让它透出卡片背景 */
  color: var(--text-primary); /* ✅ */
}
.flat-input:focus {
  outline: none;
  border-color: #2563eb;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.btn-text {
  background: none;
  border: none;
  color: var(--text-secondary); /* ✅ */
  cursor: pointer;
  padding: 8px 16px;
}
.btn-text:hover {
  color: var(--text-primary); /* ✅ */
}

/* --- 空状态 --- */
.empty-state {
  text-align: center;
  padding: 80px 0;
  color: var(--text-secondary); /* ✅ */
}
.empty-icon svg {
    stroke: var(--border-color); /* ✅ 空状态图标颜色也跟随主题 */
}
</style>