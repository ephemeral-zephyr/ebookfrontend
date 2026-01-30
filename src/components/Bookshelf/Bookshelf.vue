<script setup lang="ts">
import { ref, onMounted } from 'vue'
import ePub from 'epubjs'
import { db, type BookDB } from '@/db'

const emit = defineEmits<{
  (e: 'open-book', book: { id: number, url: string | ArrayBuffer }): void
}>()

const books = ref<BookDB[]>([])
const fileInput = ref<HTMLInputElement | null>(null)

// 1. 【修复】：把 getRandomColor 移到最前面，防止 "used before declaration" 报错
const getRandomColor = () => {
  const colors = ['#e3f2fd', '#e8f5e9', '#fff3e0', '#f3e5f5', '#e0f7fa']
  return colors[Math.floor(Math.random() * colors.length)]
}

// 2. 加载书架
const loadBooks = async () => {
  books.value = await db.books.orderBy('addTime').reverse().toArray()
}

// 3. 触发文件选择
const triggerFileInput = () => {
  fileInput.value?.click()
}

// 4. 处理文件导入
const handleFileChange = async (event: Event) => {
  const input = event.target as HTMLInputElement
  if (!input.files || input.files.length === 0) return

  const file = input.files[0]
  if (!file.name.endsWith('.epub')) {
    alert('请选择 .epub 格式的文件')
    return
  }

  try {
    const arrayBuffer = await file.arrayBuffer()
    const book = ePub(arrayBuffer)
    
    await book.ready 
    const metadata = await book.loaded.metadata
    
    // 解析封面
    let coverBlob: Blob | null = null
    try {
      const coverUrl = await book.coverUrl()
      if (coverUrl) {
        const res = await fetch(coverUrl)
        coverBlob = await res.blob()
      }
    } catch (e) {
      console.warn('封面获取失败，将使用默认封面', e)
    }

    // 存入 DB
    await db.books.add({
      title: metadata.title || file.name.replace('.epub', ''),
      author: metadata.creator || '未知作者',
      // 现在 db.ts 允许 Blob 了，这里不会报错
      cover: coverBlob || getRandomColor(), 
      data: file,
      addTime: Date.now(),
      progress: 0
    })

    await loadBooks()
    input.value = ''
    
  } catch (e) {
    console.error('导入失败', e)
    alert('书籍解析失败，请检查文件是否损坏')
  }
}

// 5. 点击书籍
const handleBookClick = async (book: BookDB) => {
  if (!book.id || !book.data) return
  try {
    const arrayBuffer = await book.data.arrayBuffer()
    emit('open-book', { id: book.id, url: arrayBuffer })
  } catch (e) {
    console.error('读取书籍数据失败:', e)
  }
}

// 6. 删除书籍
const deleteBook = async (id: number | undefined, event: Event) => {
  event.stopPropagation()
  if (!id) return
  if (!confirm('确定要删除这本书吗？')) return

  try {
    await db.books.delete(id)
    await loadBooks()
  } catch (e) {
    console.error('删除失败', e)
  }
}

// 7. 样式辅助函数
const getCoverStyle = (book: BookDB) => {
  if (book.cover instanceof Blob) {
    const url = URL.createObjectURL(book.cover)
    return {
      backgroundImage: `url(${url})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center'
    }
  } else {
    // 此时它一定是 string
    return {
      backgroundColor: book.cover as string
    }
  }
}

// 8. 【修复】：模板辅助函数，判断是不是默认封面
// 解决模板里 instanceof Blob 报错的问题
const isDefaultCover = (cover: string | Blob) => {
  return !(cover instanceof Blob)
}

onMounted(() => {
  loadBooks()
})
</script>

<template>
  <div class="bookshelf-wrapper">
    <div class="shelf-header">
      <h2>我的书架</h2>
      <input 
        type="file" 
        ref="fileInput" 
        accept=".epub" 
        style="display: none" 
        @change="handleFileChange"
      >
      <button class="btn-add" @click="triggerFileInput">导入书籍</button>
    </div>

    <div class="books-grid">
      <div 
        v-for="book in books" 
        :key="book.id" 
        class="book-card"
        @click="handleBookClick(book)"
      >
        <div class="cover" :style="getCoverStyle(book)">
          <span v-if="isDefaultCover(book.cover)" class="cover-text">
            {{ book.title[0] }}
          </span>
          
          <div class="delete-btn" @click="(e) => deleteBook(book.id, e)">
            🗑️
          </div>
        </div>
        
        <div class="info">
          <div class="title" :title="book.title">{{ book.title }}</div>
          <div class="author">{{ book.author }}</div>
          <div class="progress-bar" v-if="book.progress !== undefined">
            <div class="fill" :style="{ width: (book.progress * 100) + '%' }"></div>
          </div>
        </div>
      </div>
       <div v-if="books.length === 0" class="empty-tip">
        暂无书籍，快点击右上角导入吧！
      </div>
    </div>
  </div>
</template>

<style scoped>
.bookshelf-wrapper { padding: 40px; height: 100%; overflow-y: auto; background: #f9f9f9; }
.shelf-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; }
.shelf-header h2 { margin: 0; color: #333; }
.btn-add { padding: 8px 16px; background: #1677ff; color: white; border: none; border-radius: 20px; cursor: pointer; font-size: 13px; }
.btn-add:hover { background: #4096ff; }
.books-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 24px; }
.book-card { background: #fff; border-radius: 8px; padding: 10px; cursor: pointer; transition: transform 0.2s, box-shadow 0.2s; box-shadow: 0 2px 8px rgba(0,0,0,0.05); }
.book-card:hover { transform: translateY(-4px); box-shadow: 0 6px 16px rgba(0,0,0,0.1); }

.cover { 
  aspect-ratio: 2/3; 
  border-radius: 4px; 
  margin-bottom: 10px; 
  display: flex; 
  align-items: center; 
  justify-content: center; 
  color: rgba(0,0,0,0.3); /* 文字颜色稍微深一点 */
  font-size: 32px; 
  font-weight: bold;
  position: relative; /* 关键：给删除按钮定位 */
}

/* 删除按钮 */
.delete-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 28px;
  height: 28px;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0; /* 默认隐藏 */
  transition: opacity 0.2s;
  font-size: 14px;
}

.book-card:hover .delete-btn { opacity: 1; }
.delete-btn:hover { background: #ff4d4f; color: white; }

.title { font-size: 14px; color: #333; font-weight: 500; margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.author { font-size: 12px; color: #999; margin-bottom: 8px; }
.progress-bar { height: 3px; background: #f0f0f0; border-radius: 1.5px; overflow: hidden; }
.fill { height: 100%; background: #52c41a; }
.empty-tip { grid-column: 1 / -1; text-align: center; color: #999; margin-top: 50px; }
</style>