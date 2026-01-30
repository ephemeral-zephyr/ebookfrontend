<script setup lang="ts">
import { computed } from 'vue'
import TocItem from '@/components/Reader/TocItem.vue'
import SidebarColor from '@/components/Reader/SidebarColor.vue'
import SidebarFont from '@/components/Reader/SidebarFont.vue'
import SidebarNotes from '@/components/Reader/SidebarNotes.vue'
import SidebarSearch from '@/components/Reader/SidebarSearch.vue'
import type { TocItem as TocItemType, Annotation,FontFamilyVal } from '@/composables/types'
import type { SearchResult } from '@/composables/useReaderSearch'

const props = defineProps<{
  toc: TocItemType[]
  activeHref: string
  currentTab: string
  theme: 'light' | 'sepia' | 'dark'
  fontSize: number
  fontFamily: FontFamilyVal // 使用精确类型
  lineHeight: number
  fontWeight: number
  viewMode: 'single' | 'double'
  // 之前增加的 props
  annotations: Annotation[]
  searchResults: SearchResult[]
  isSearching: boolean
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
}>()

const panelTitle = computed(() => {
  if (props.currentTab === 'color') return '颜色主题'
  if (props.currentTab === 'font') return '字体排版'
  if (props.currentTab === 'notes') return '我的标注'
  if (props.currentTab === 'search') return '全文搜索'
  return '书架与目录' // 修改标题
})

// 【新增】专门处理字体更新的中转函数
const onUpdateFontFamily = (val: string) => {
  // 这里使用 'as' 进行类型断言，解决类型不匹配报错
  emit('update:fontFamily', val as FontFamilyVal)
}
</script>

<template>
  <div class="sidebar-container">
    <div class="panel-header">{{ panelTitle }}</div>

    <div v-if="currentTab === 'toc'" class="split-layout">
      
      <div class="section-bookshelf">
        <div class="section-header">
          <span class="label">我的书架</span>
          </div>
        <div class="books-list">
          <div class="book-item active">
            <div class="book-cover">📖</div>
            <div class="book-info">
              <div class="book-name">弱传播</div>
              <div class="book-author">邹振东</div>
            </div>
          </div>
          <div class="book-item">
            <div class="book-cover">📘</div>
            <div class="book-info">
              <div class="book-name">三体全集</div>
              <div class="book-author">刘慈欣</div>
            </div>
          </div>
          <div class="book-item">
            <div class="book-cover">📕</div>
            <div class="book-info">
              <div class="book-name">Vue.js 设计与实现</div>
              <div class="book-author">霍春阳</div>
            </div>
          </div>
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
          <div v-else class="empty-toc">目录加载中...</div>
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
    
  </div>
</template>

<style scoped>
.sidebar-container {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #fff;
  border-right: 1px solid #eee;
  overflow: hidden; 
}
.panel-header {
  flex: 0 0 48px;
  display: flex;
  align-items: center;
  padding-left: 16px;
  border-bottom: 1px solid #eee;
  font-weight: 600;
  color: #333;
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
  flex: 0 0 35%; /* 占用 35% 高度 */
  display: flex;
  flex-direction: column;
  border-bottom: 4px solid #f5f5f5; /* 粗分割线 */
  min-height: 100px;
}

.books-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}

/* 书籍列表项样式 */
.book-item {
  display: flex;
  align-items: center;
  padding: 10px 16px;
  cursor: pointer;
  transition: background 0.2s;
  gap: 12px;
}
.book-item:hover { background: #fafafa; }
.book-item.active { background: #e6f7ff; border-right: 3px solid #1677ff; }

.book-cover { font-size: 20px; }
.book-info { display: flex; flex-direction: column; gap: 2px; }
.book-name { font-size: 13px; font-weight: 500; color: #333; }
.book-author { font-size: 11px; color: #999; }

/* --- 下部：目录区 --- */
.section-toc {
  flex: 1; /* 占据剩余高度 */
  display: flex;
  flex-direction: column;
  min-height: 0; /* 关键：防止 flex 子项溢出 */
}

.toc-list-container {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}

/* 通用小标题 */
.section-header {
  padding: 8px 16px;
  background: #fcfcfc;
  border-bottom: 1px solid #f0f0f0;
  color: #888;
  font-size: 11px;
  font-weight: 600;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.empty-toc { padding: 20px; color: #999; text-align: center; font-size: 12px; }
</style>