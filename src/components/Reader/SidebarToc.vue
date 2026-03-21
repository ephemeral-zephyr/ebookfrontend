<script setup lang="ts">
import { computed } from 'vue'
import TocItem from '@/components/Reader/TocItem.vue'
import SidebarColor from '@/components/Reader/SidebarColor.vue'
import BookItem from '@/components/Reader/BookItem.vue' 
import SidebarFont from '@/components/Reader/SidebarFont.vue'
import SidebarNotes from '@/components/Reader/SidebarNotes.vue'
import SidebarSearch from '@/components/Reader/SidebarSearch.vue'
import SidebarImages from '@/components/Reader/SidebarImages.vue'
import SidebarTTS from './SidebarTTS.vue'
import type { TocItem as TocItemType, Annotation, FontFamilyVal,SidebarBook,Theme } from '@/composables/types'
import type { SearchResult } from '@/composables/useReaderSearch'

const props = defineProps<{
  toc: TocItemType[]
  activeHref: string
  currentTab: string
  theme: Theme
  fontSize: number
  fontFamily: FontFamilyVal
  lineHeight: number
  fontWeight: number
  viewMode: 'single' | 'double'
  
  annotations: Annotation[]
  searchResults: SearchResult[]
  isSearching: boolean

  // 3. 这里直接使用引入的类型
  books: SidebarBook[] 
  currentBookId: number

  tts: any

  images: any[]
}>()

const emit = defineEmits<{
  (e: 'select', href: string): void
  (e: 'update:fontSize', val: number): void
  (e: 'update:lineHeight', val: number): void
  (e: 'update:theme', val: 'light' | 'sepia' | 'dark'): void
  (e: 'update:fontWeight', val: number): void
  (e: 'update:viewMode', val: 'single' | 'double'): void
  (e: 'removeAnnotation', id: string): void
  (e: 'updateAnnotation', id: string, payload: Partial<Annotation>): void
  (e: 'search', q: string): void
  (e: 'update:fontFamily', val: FontFamilyVal): void
  // 2. 【新增】切换书籍事件

  // ✅ 1. 新增听书相关事件
  (e: 'start-speaking'): void
  (e: 'stop-speaking'): void
}>()

const panelTitle = computed(() => {
  if (props.currentTab === 'color') return '颜色主题'
  if (props.currentTab === 'font') return '字体排版'
  if (props.currentTab === 'notes') return '我的标注'
  if (props.currentTab === 'search') return '全文搜索'
  // ✅ 2. 新增标题
  if (props.currentTab === 'tts') return '听书模式'
  if (props.currentTab === 'images') return '插图画廊'
  return '书架与目录' 
})

const onUpdateFontFamily = (val: string) => {
  emit('update:fontFamily', val as FontFamilyVal)
}

</script>

<template>
  <div class="sidebar-container">
    <div class="panel-header">{{ panelTitle }}</div>

    <div v-if="currentTab === 'toc'" class="split-layout">
      
      <div class="section-bookshelf">
        <div class="section-header">
          <span class="label">我的书架 ({{ books.length || 0  }})</span>
        </div>
        <div class="books-list">
          <BookItem 
            v-for="book in books"
            :key="book.id"
            :id="book.id"
            :title="book.title"
            :author="book.author" 
            :cover="book.cover" 
            :isActive="currentBookId === book.id"
            :isDownloaded="book.isDownloaded"
          />
          <div v-if="books.length === 0" class="empty-tip">暂无书籍</div>
        </div>
      </div>

      <div class="section-toc">
        <div class="section-header sticky">
          <span class="label">章节目录</span>
        </div>
        <div class="toc-list-container">
          <template v-if="toc.length">
            <TocItem
              v-for="item in toc"
              :key="item.href"
              :item="item"
              :activeHref="activeHref"
              @select="emit('select', $event)"
            />
          </template>

          <div v-else-if="currentBookId" class="empty-toc">
            目录加载中...
          </div>

          <div v-else class="empty-toc">

          </div>
        </div>
      </div>
    
    </div>

    <SidebarColor 
      v-else-if="currentTab === 'color'" 
      :theme="theme"
      @update:theme="emit('update:theme', $event)"
    />

    <SidebarFont 
      v-else-if="currentTab === 'font'" 
      :fontSize="fontSize"
      :fontFamily="fontFamily"
      :lineHeight="lineHeight"
      :fontWeight="fontWeight"
      :viewMode="viewMode"
      @update:fontSize="emit('update:fontSize', $event)"
      @update:lineHeight="emit('update:lineHeight', $event)"
      @update:fontWeight="emit('update:fontWeight', $event)"
      @update:viewMode="emit('update:viewMode', $event)"
      @update:fontFamily="onUpdateFontFamily"
    />

    <SidebarNotes 
      v-else-if="currentTab === 'notes'"
      :annotations="annotations"
      @select="emit('select', $event)"
      @remove="emit('removeAnnotation', $event)"
      @update="(id, payload) => emit('updateAnnotation', id, payload)"
    />

    <SidebarSearch
      v-else-if="currentTab === 'search'"
      :results="searchResults"
      :isSearching="isSearching"
      @search="emit('search', $event)"
      @select="emit('select', $event)"
    />

    <SidebarImages
      v-else-if="currentTab === 'images'"
      :images="images"
      @select="emit('select', $event)"
    />

    <SidebarTTS
      v-else-if="currentTab === 'tts'"
      :tts="tts"
      @start-speaking="emit('start-speaking')"
      @stop-speaking="emit('stop-speaking')"
    />
    
  </div>
</template>

<style scoped>
.sidebar-container {
  height: 100%;
  display: flex;
  flex-direction: column;
  /* background: #fff; <-- 删除 */
  background: var(--surface-bg); /* ✅ 跟随主题背景 */
  /* border-right: 1px solid #eee; <-- 删除 */
  border-right: 1px solid var(--border-color); /* ✅ 边框变色 */
  overflow: hidden; 
}

.panel-header {
  flex: 0 0 48px;
  display: flex;
  align-items: center;
  padding-left: 16px;
  /* border-bottom: 1px solid #eee; <-- 删除 */
  border-bottom: 1px solid var(--border-color); /* ✅ 边框变色 */
  font-weight: 600;
  /* color: #333; <-- 删除 */
  color: var(--text-primary); /* ✅ 文字变色 */
}

/* --- 分栏布局容器 --- */
.split-layout {
  flex: 1;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

/* --- 上部：书架区 --- */
.section-bookshelf {
  flex: 0 0 35%; 
  display: flex;
  flex-direction: column;
  /* border-bottom: 4px solid #f5f5f5; <-- 删除 */
  border-bottom: 4px solid var(--hover-bg); /* ✅ 使用悬停色作为加粗分割线 (灰/深灰) */
  min-height: 100px;
}

.books-list {
  flex: 1;
  overflow-y: auto;
  padding: 0; 
}

/* --- 下部：目录区 --- */
.section-toc {
  flex: 1; 
  display: flex;
  flex-direction: column;
  min-height: 0; 
}

.toc-list-container {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}

/* 通用小标题 */
.section-header {
  padding: 8px 16px;
  /* background: #fcfcfc; <-- 删除 */
  background: var(--hover-bg); /* ✅ 小标题背景稍微深一点，区分内容 */
  /* border-bottom: 1px solid #f0f0f0; <-- 删除 */
  border-bottom: 1px solid var(--border-color); /* ✅ */
  /* color: #888; <-- 删除 */
  color: var(--text-secondary); /* ✅ */
  font-size: 11px;
  font-weight: 600;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.empty-toc, .empty-tip { 
  padding: 20px; 
  /* color: #999; <-- 删除 */
  color: var(--text-secondary); /* ✅ */
  text-align: center; 
  font-size: 12px; 
}
</style>