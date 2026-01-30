<script setup lang="ts">
import { computed } from 'vue'
import TocItem from '@/components/Reader/TocItem.vue'
import SidebarColor from '@/components/Reader/SidebarColor.vue'
import SidebarFont from '@/components/Reader/SidebarFont.vue'
import SidebarSearch from '@/components/Reader/SidebarSearch.vue'
import SidebarNotes from '@/components/Reader/SidebarNotes.vue'
import type { Annotation } from '@/composables/types'
import type { TocItem as TocItemType } from '@/composables/types'
import type { SearchResult } from '@/composables/useReaderSearch'
// 注意：删除了 import type { Ref } from 'vue'

const props = defineProps<{
  toc: TocItemType[]
  activeHref: string
  currentTab: string
  // 修改：接收普通值，而不是 Ref
  theme: 'light' | 'sepia' | 'dark'
  fontSize: number
  fontFamily: string
  lineHeight: number
  fontWeight: number
  viewMode: 'single' | 'double'
  //searchResults: Ref<SearchResult[]>
  searchResults: SearchResult[]
  isSearching: boolean

  annotations: Annotation[]
}>()

// 定义所有向上转发的事件
const emit = defineEmits<{
  (e: 'select', href: string): void
  (e: 'update:fontSize', val: number): void
  (e: 'update:lineHeight', val: number): void
  (e: 'update:theme', val: 'light' | 'sepia' | 'dark'): void
  (e: 'update:fontWeight', val: number): void
  (e: 'update:viewMode', val: 'single' | 'double'): void
  (e: 'update:fontFamily', val: string): void
  (e: 'search', q: string): void
  (e: 'removeAnnotation', id: string): void
  (e: 'updateAnnotation', id: string, payload: Partial<Annotation>): void
}>()

const panelTitle = computed(() => {
  if (props.currentTab === 'color') return '颜色主题'
  if (props.currentTab === 'font') return '字体排版'
  if (props.currentTab === 'search') return '全文搜索'
  if (props.currentTab === 'notes') return '我的标注' 
  return '目录'
})
</script>

<template>
  <div class="sidebar-container">
    <div class="panel-header">{{ panelTitle }}</div>

    <div v-if="currentTab === 'toc'" class="toc-scroll-area">
      <template v-if="toc.length">
        <TocItem
          v-for="item in toc"
          :key="item.href"
          :item="item"
          :activeHref="activeHref"
          @select="emit('select', $event)"
        />
      </template>
      <div v-else class="empty-toc">加载中...</div>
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
      @update:fontFamily="emit('update:fontFamily', $event)"
    />

    <SidebarSearch
      v-else-if="currentTab === 'search'"
      :results="searchResults"
      :isSearching="isSearching"
      @search="emit('search', $event)"
      @select="emit('select', $event)"
    />
    
    <SidebarNotes 
      v-else-if="currentTab === 'notes'"
      :annotations="annotations"
      @select="emit('select', $event)"
      @remove="emit('removeAnnotation', $event)"
      @update="(id, payload) => emit('updateAnnotation', id, payload)"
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
.toc-scroll-area {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}
.empty-toc { padding: 20px; color: #999; text-align: center; }
</style>