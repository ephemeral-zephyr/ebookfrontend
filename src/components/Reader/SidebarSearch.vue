<script setup lang="ts">
import { ref, watch } from 'vue'
import type { SearchResult } from '@/composables/useReaderSearch'

// 1. 接收来自父组件的数据和方法
const props = defineProps<{
  results: SearchResult[]
  isSearching: boolean
}>()

const emit = defineEmits<{
  (e: 'select', cfi: string): void
  (e: 'search', query: string): void
}>()

const query = ref('')

// 触发搜索
const onSearch = () => {
  if (!query.value.trim()) return
  emit('search', query.value)
}

// 高亮关键词辅助函数 (简单的字符串替换)
const highlightText = (text: string) => {
  if (!query.value) return text
  // 简单的正则替换，给关键词加个粗体或颜色
  const reg = new RegExp(`(${query.value})`, 'gi')
  return text.replace(reg, '<span style="color: #1677ff; font-weight: bold;">$1</span>')
}
</script>

<template>
  <div class="sidebar-search">
    <div class="search-header">
      <div class="input-wrapper">
        <input 
          v-model="query"
          type="text" 
          class="styled-input"
          placeholder="输入关键词回车搜索..."
          @keydown.enter="onSearch"
        >
        <span v-if="isSearching" class="loading-indicator">...</span>
      </div>
    </div>

    <div class="search-results">
      <div v-if="!results.length && !isSearching" class="empty-state">
        <div class="icon">🔍</div>
        <div class="text">输入关键词并回车<br>搜索书籍内容</div>
      </div>

      <div v-else-if="isSearching && !results.length" class="empty-state">
        <div class="text">正在搜索整本书...</div>
      </div>

      <div v-else class="result-list">
        <div 
          v-for="(item, index) in results" 
          :key="index"
          class="result-item"
          @click="emit('select', item.cfi)"
        >
          <div class="excerpt" v-html="highlightText(item.excerpt)"></div>
          <div class="cfi-label">位置: {{ index + 1 }}</div>
        </div>
        
        <div v-if="!isSearching" class="end-tip">搜索完成，共 {{ results.length }} 条结果</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sidebar-search { height: 100%; display: flex; flex-direction: column; background: #fff; }
.search-header { padding: 16px; border-bottom: 1px solid #eee; flex: 0 0 auto; }
.input-wrapper { position: relative; }
.styled-input { width: 100%; height: 32px; padding: 0 10px; border: 1px solid #ddd; border-radius: 4px; font-size: 13px; outline: none; background: #fafafa; color: #333; }
.styled-input:focus { background: #fff; border-color: #1677ff; }
.loading-indicator { position: absolute; right: 10px; top: 6px; color: #999; font-size: 12px; }

.search-results { flex: 1; overflow-y: auto; position: relative; }
.empty-state { position: absolute; top: 40%; left: 50%; transform: translate(-50%, -50%); text-align: center; color: #ccc; }
.empty-state .icon { font-size: 32px; opacity: 0.5; margin-bottom: 8px; }
.empty-state .text { font-size: 12px; line-height: 1.6; }

.result-list { padding: 8px 0; }
.result-item { padding: 12px 16px; border-bottom: 1px solid #f5f5f5; cursor: pointer; transition: background 0.2s; }
.result-item:hover { background: #fafafa; }
.excerpt { font-size: 13px; color: #333; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; margin-bottom: 4px; }
.cfi-label { font-size: 11px; color: #999; }
.end-tip { text-align: center; padding: 10px; color: #999; font-size: 12px; }
</style>