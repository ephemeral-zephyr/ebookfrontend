<script setup lang="ts">
import { ref } from 'vue'

// 定义事件
const emit = defineEmits<{
  (e: 'open-book', book: { id: number, url: string }): void
}>()

// 模拟数据 (涵盖了你的需求: 封面、进度等)
const books = ref([
  { id: 1, title: '弱传播', author: '邹振东', cover: '#e3f2fd', url: '/books/demo.epub', progress: 35 },
  { id: 2, title: '三体全集', author: '刘慈欣', cover: '#263238', url: '/books/demo.epub', progress: 80 },
  { id: 3, title: 'Vue.js 设计与实现', author: '霍春阳', cover: '#42b883', url: '/books/demo.epub', progress: 12 },
])

const handleBookClick = (book: any) => {
  emit('open-book', { id: book.id, url: book.url })
}
</script>

<template>
  <div class="bookshelf-wrapper">
    <div class="shelf-header">
      <h2>我的书架</h2>
      <button class="btn-add">导入书籍</button>
    </div>

    <div class="books-grid">
      <div 
        v-for="book in books" 
        :key="book.id" 
        class="book-card"
        @click="handleBookClick(book)"
      >
        <div class="cover" :style="{ background: book.cover }">
          <span class="cover-text">{{ book.title[0] }}</span>
        </div>
        <div class="info">
          <div class="title" :title="book.title">{{ book.title }}</div>
          <div class="author">{{ book.author }}</div>
          <div class="progress-bar">
            <div class="fill" :style="{ width: book.progress + '%' }"></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.bookshelf-wrapper {
  padding: 40px;
  height: 100%;
  overflow-y: auto;
  background: #f9f9f9;
}

.shelf-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 30px;
}
.shelf-header h2 { margin: 0; color: #333; }

.btn-add {
  padding: 8px 16px;
  background: #1677ff;
  color: white;
  border: none;
  border-radius: 20px;
  cursor: pointer;
  font-size: 13px;
}
.btn-add:hover { background: #4096ff; }

.books-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 24px;
}

.book-card {
  background: #fff;
  border-radius: 8px;
  padding: 10px;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
}
.book-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 6px 16px rgba(0,0,0,0.1);
}

.cover {
  aspect-ratio: 2/3;
  border-radius: 4px;
  margin-bottom: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255,255,255,0.7);
  font-size: 32px;
  font-weight: bold;
}

.title { font-size: 14px; color: #333; font-weight: 500; margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.author { font-size: 12px; color: #999; margin-bottom: 8px; }

.progress-bar { height: 3px; background: #f0f0f0; border-radius: 1.5px; overflow: hidden; }
.fill { height: 100%; background: #52c41a; }
</style>