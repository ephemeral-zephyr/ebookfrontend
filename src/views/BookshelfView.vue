<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

// 1. 模拟书籍数据 (未来从 API 获取)
// cover 暂用 emoji 或纯色块代替，未来可以用真实的图片 URL
const books = ref([
  { id: 1, title: '弱传播', author: '邹振东', cover: '#e3f2fd', progress: 35, lastRead: '2小时前' },
  { id: 2, title: '三体全集', author: '刘慈欣', cover: '#263238', progress: 80, lastRead: '昨天' },
  { id: 3, title: 'Vue.js 设计与实现', author: '霍春阳', cover: '#42b883', progress: 12, lastRead: '3天前' },
  { id: 4, title: 'JavaScript 高级程序设计', author: '马特·弗里斯比', cover: '#f7df1e', progress: 0, lastRead: '从未读过' },
])

// 2. 跳转到阅读页
const openBook = (id: number) => {
  router.push(`/read/${id}`)
}
</script>

<template>
  <div class="bookshelf-container">
    
    <header class="shelf-header">
      <div class="brand">
        <span class="logo">📚</span>
        <h1>我的书架</h1>
      </div>
      <div class="actions">
        <button class="btn-icon" title="搜索书籍">🔍</button>
        <button class="btn-primary">导入书籍</button>
      </div>
    </header>

    <main class="shelf-content">
      <div class="books-grid">
        
        <div 
          v-for="book in books" 
          :key="book.id" 
          class="book-card"
          @click="openBook(book.id)"
        >
          <div class="cover-wrapper" :style="{ background: book.cover }">
            <span class="cover-placeholder">{{ book.title[0] }}</span>
            <div class="overlay">
              <span class="read-btn">继续阅读</span>
            </div>
          </div>

          <div class="info-wrapper">
            <h3 class="book-title" :title="book.title">{{ book.title }}</h3>
            <p class="book-author">{{ book.author }}</p>
            
            <div class="progress-area" v-if="book.progress > 0">
              <div class="progress-bar">
                <div class="fill" :style="{ width: book.progress + '%' }"></div>
              </div>
              <span class="progress-text">{{ book.progress }}%</span>
            </div>
            <div class="unread-tag" v-else>未读</div>
          </div>
        </div>

        <div class="book-card add-card">
          <div class="add-icon">+</div>
          <div class="add-text">添加新书</div>
        </div>

      </div>
    </main>

  </div>
</template>

<style scoped>
.bookshelf-container {
  min-height: 100vh;
  background: #f5f7fa;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}

/* 顶部栏 */
.shelf-header {
  height: 64px;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 40px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
  position: sticky;
  top: 0;
  z-index: 10;
}
.brand { display: flex; align-items: center; gap: 12px; }
.logo { font-size: 24px; }
.brand h1 { font-size: 20px; font-weight: 600; color: #333; margin: 0; }
.actions { display: flex; gap: 16px; align-items: center; }

/* 按钮样式 */
.btn-icon { background: none; border: none; font-size: 20px; cursor: pointer; padding: 8px; border-radius: 50%; transition: background 0.2s; }
.btn-icon:hover { background: #f0f0f0; }
.btn-primary {
  background: #1677ff; color: #fff; border: none; padding: 8px 20px;
  border-radius: 20px; font-weight: 500; cursor: pointer; transition: background 0.2s;
}
.btn-primary:hover { background: #4096ff; }

/* 网格布局 */
.shelf-content { padding: 40px; max-width: 1200px; margin: 0 auto; }
.books-grid {
  display: grid;
  /* 响应式网格：最小宽度 160px，自动填充 */
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 32px;
}

/* 书籍卡片 */
.book-card {
  background: #fff;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 4px 12px rgba(0,0,0,0.05);
  transition: transform 0.2s, box-shadow 0.2s;
  cursor: pointer;
  display: flex;
  flex-direction: column;
}
.book-card:hover {
  transform: translateY(-5px);
  box-shadow: 0 8px 20px rgba(0,0,0,0.12);
}

/* 封面设计 */
.cover-wrapper {
  aspect-ratio: 2 / 3; /* 标准书籍比例 */
  background: #eee;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  color: rgba(255,255,255,0.8);
}
.cover-placeholder { font-size: 48px; font-weight: bold; }

/* 悬停遮罩 */
.overlay {
  position: absolute; inset: 0; background: rgba(0,0,0,0.3);
  display: flex; align-items: center; justify-content: center;
  opacity: 0; transition: opacity 0.2s;
}
.book-card:hover .overlay { opacity: 1; }
.read-btn {
  background: #fff; color: #333; padding: 6px 16px; border-radius: 20px;
  font-size: 13px; font-weight: 600; transform: translateY(10px); transition: transform 0.2s;
}
.book-card:hover .read-btn { transform: translateY(0); }

/* 信息区 */
.info-wrapper { padding: 12px; flex: 1; display: flex; flex-direction: column; }
.book-title {
  margin: 0 0 4px; font-size: 14px; color: #333; line-height: 1.4;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.book-author { font-size: 12px; color: #999; margin: 0 0 12px; }

/* 进度条 */
.progress-area { margin-top: auto; display: flex; align-items: center; gap: 8px; }
.progress-bar { flex: 1; height: 4px; background: #f0f0f0; border-radius: 2px; overflow: hidden; }
.fill { height: 100%; background: #52c41a; }
.progress-text { font-size: 11px; color: #999; }
.unread-tag { margin-top: auto; font-size: 11px; color: #bbb; background: #f5f5f5; padding: 2px 6px; border-radius: 4px; align-self: flex-start; }

/* 添加卡片特殊样式 */
.add-card {
  border: 2px dashed #e0e0e0;
  box-shadow: none;
  background: transparent;
  align-items: center;
  justify-content: center;
  color: #bbb;
  min-height: 240px; /* 保持和其他卡片差不多高 */
}
.add-card:hover { border-color: #1677ff; color: #1677ff; transform: translateY(-2px); }
.add-icon { font-size: 40px; margin-bottom: 8px; }
.add-text { font-size: 14px; }
</style>