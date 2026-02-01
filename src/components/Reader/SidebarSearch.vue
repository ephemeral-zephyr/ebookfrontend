<script setup lang="ts">
import { ref, computed, h,watch } from 'vue'
import type { SearchResult } from '@/composables/useReaderSearch'

const props = defineProps<{
  results: SearchResult[]
  isSearching: boolean
}>()

const emit = defineEmits<{
  (e: 'select', cfi: string): void
  (e: 'search', query: string): void
}>()

const query = ref('')

const onSearch = () => {
  if (!query.value.trim()) return
  // 搜索时自动清空之前的折叠状态，体验更好
  collapsedTitles.value.clear()
  emit('search', query.value)
}

// --- 1. 分组逻辑 ---
const groupedResults = computed(() => {
  const groups: Record<string, SearchResult[]> = {}
  
  props.results.forEach(item => {
    const title = item.label || '未知章节'
    if (!groups[title]) {
      groups[title] = []
    }
    groups[title].push(item)
  })

  return Object.keys(groups).map(title => ({
    title,
    list: groups[title]
  }))
})

// --- 2. 折叠状态 ---
const collapsedTitles = ref<Set<string>>(new Set())

const toggleGroup = (title: string) => {
  if (collapsedTitles.value.has(title)) {
    collapsedTitles.value.delete(title)
  } else {
    collapsedTitles.value.add(title)
  }
}

const isCollapsed = (title: string) => collapsedTitles.value.has(title)

// 2. 新增：监听输入框变化
watch(query, (newVal) => {
  // 当用户删光文字时 (变成空字符串)
  if (newVal === '') {
    // 1. 清除折叠状态 (可选，为了体验更好)
    collapsedTitles.value.clear()
    
    // 2. 立即触发搜索事件 (传空字符串给逻辑层)
    // 逻辑层的 doSearch 收到空字符串后，会执行 clearSearch()
    emit('search', '')
  }
})

// --- 3. 高亮辅助 ---
const highlightText = (text: string) => {
  if (!query.value) return text
  const reg = new RegExp(`(${query.value})`, 'gi')
  // 使用更醒目的颜色和背景色
  return text.replace(reg, '<span style="color: #d32f2f; background: #ffebee; font-weight: bold; border-radius: 2px; padding: 0 2px;">$1</span>')
}

// 箭头图标
const ArrowIcon = () => h('svg', {
  width: 12, height: 12, viewBox: '0 0 24 24',
  fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
}, [h('polyline', { points: '6 9 12 15 18 9' })])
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
        <span v-if="isSearching" class="loading-indicator">
          <span class="spinner"></span>
        </span>
      </div>
    </div>

    <div class="search-content">
      <div v-if="!results.length && !isSearching" class="empty-state">
        <div class="icon">🔍</div>
        <div class="text">输入关键词并回车<br>搜索书籍内容</div>
      </div>

      <div v-else-if="isSearching && !results.length" class="empty-state">
        <div class="text">正在全书搜索...</div>
      </div>

      <div v-else class="groups-wrapper">
        
        <div 
          v-for="group in groupedResults" 
          :key="group.title" 
          class="group-section"
        >
          <div class="group-header" @click="toggleGroup(group.title)">
            <div class="header-left">
              <component 
                :is="ArrowIcon" 
                class="arrow-icon" 
                :class="{ rotated: isCollapsed(group.title) }" 
              />
              <span class="chapter-title">{{ group.title }}</span>
            </div>
            <span class="count-badge">{{ group.list.length }}</span>
          </div>

          <div v-show="!isCollapsed(group.title)" class="group-content">
            <div 
              v-for="(item, idx) in group.list" 
              :key="idx"
              class="result-item"
              @click="emit('select', item.cfi)"
            >
              <div class="excerpt" v-html="highlightText(item.excerpt)"></div>
              </div>
          </div>
        </div>

        <div v-if="!isSearching" class="end-tip">
          共找到 {{ results.length }} 条结果
        </div>
        <div v-else class="end-tip searching">
          正在继续搜索后续章节...
        </div>

      </div>
    </div>
  </div>
</template>

<style scoped>
.sidebar-search { 
  height: 100%; 
  display: flex; 
  flex-direction: column; 
  /* background: #fff; <-- 删除 */
  background: var(--surface-bg); /* ✅ 跟随主题 */
}

.search-header { 
  padding: 12px 16px; 
  /* border-bottom: 1px solid #eee; <-- 删除 */
  border-bottom: 1px solid var(--border-color); /* ✅ */
  flex: 0 0 auto; 
  /* background: #fff; <-- 删除 */
  background: var(--surface-bg); /* ✅ */
  z-index: 10; 
}

.input-wrapper { position: relative; }

.styled-input { 
  width: 100%; 
  height: 34px; 
  padding: 0 30px 0 10px; 
  /* border: 1px solid #ddd; <-- 删除 */
  border: 1px solid var(--border-color); /* ✅ */
  border-radius: 6px; 
  font-size: 13px; 
  outline: none; 
  /* background: #fafafa; <-- 删除 */
  background: var(--hover-bg); /* ✅ 输入框背景稍微比纯色深一点 */
  /* color: #333; <-- 删除 */
  color: var(--text-primary); /* ✅ */
  transition: all 0.2s;
}
.styled-input:focus { 
  background: var(--surface-bg); /* ✅ 聚焦时变亮 */
  border-color: #1677ff; 
  box-shadow: 0 0 0 2px rgba(22, 119, 255, 0.1); 
}

/* Loading Spinner 优化 */
.loading-indicator { position: absolute; right: 8px; top: 9px; display: flex; }
.spinner {
  width: 14px; 
  height: 14px; 
  /* border: 2px solid #eee; <-- 删除 */
  border: 2px solid var(--border-color); /* ✅ */
  border-top-color: #1677ff;
  border-radius: 50%; 
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.search-content { flex: 1; overflow-y: auto; position: relative; }

/* 分组样式 */
.group-section { 
  /* border-bottom: 1px solid #f5f5f5; <-- 删除 */
  border-bottom: 1px solid var(--border-color); /* ✅ */
}

.group-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 16px; 
  /* background: #fafafa; <-- 删除 */
  background: var(--hover-bg); /* ✅ 章节头部背景 */
  cursor: pointer; 
  user-select: none;
  transition: background 0.2s;
}
.group-header:hover { 
  /* background: #f0f0f0; */
  filter: brightness(0.95); /* ✅ 通用变暗效果 */
}

.header-left { display: flex; align-items: center; gap: 8px; overflow: hidden; }

.chapter-title { 
  font-weight: 600; 
  font-size: 12px; 
  /* color: #555; <-- 删除 */
  color: var(--text-primary); /* ✅ */
  white-space: nowrap; 
  overflow: hidden; 
  text-overflow: ellipsis; 
  max-width: 170px; 
}

.count-badge { 
  /* background: #fff; */
  background: var(--surface-bg); /* ✅ */
  /* border: 1px solid #eee; */
  border: 1px solid var(--border-color); /* ✅ */
  /* color: #999; */
  color: var(--text-secondary); /* ✅ */
  font-size: 10px; 
  padding: 1px 5px; 
  border-radius: 8px; 
  min-width: 20px; 
  text-align: center; 
}

.arrow-icon { 
  /* color: #aaa; */
  color: var(--text-secondary); /* ✅ */
  transition: transform 0.2s; 
}
.arrow-icon.rotated { transform: rotate(-90deg); }

/* 搜索结果项 */
.group-content { 
  /* background: #fff; */
  background: var(--surface-bg); /* ✅ */
}

.result-item { 
  padding: 12px 16px; 
  /* border-bottom: 1px dashed #f0f0f0; <-- 删除 */
  border-bottom: 1px dashed var(--border-color); /* ✅ */
  cursor: pointer; 
  transition: background 0.2s; 
}
.result-item:last-child { border-bottom: none; }
.result-item:hover { 
  /* background: #fcfcfc; */
  background: var(--hover-bg); /* ✅ */
}
.result-item:active { 
  /* background: #f0f7ff; */
  background: var(--active-bg); /* ✅ */
}

.excerpt { 
  font-size: 13px; 
  /* color: #444; */
  color: var(--text-secondary); /* ✅ 摘要文字稍微淡一点 */
  line-height: 1.6; 
  display: -webkit-box; 
  -webkit-line-clamp: 3; 
  -webkit-box-orient: vertical; 
  overflow: hidden; 
}

/* 底部状态 */
.end-tip { 
  text-align: center; 
  padding: 16px; 
  /* color: #bbb; */
  color: var(--text-secondary); /* ✅ */
  font-size: 12px; 
}
.end-tip.searching { color: #1677ff; }

.empty-state { 
  position: absolute; 
  top: 30%; 
  left: 50%; 
  transform: translate(-50%, -50%); 
  text-align: center; 
  /* color: #ccc; */
  color: var(--text-secondary); /* ✅ */
  width: 100%; 
  padding: 0 20px; 
}
.empty-state .icon { font-size: 32px; opacity: 0.5; margin-bottom: 12px; }
.empty-state .text { 
  font-size: 13px; 
  line-height: 1.6; 
  /* color: #999; */
  color: var(--text-secondary); /* ✅ */
}
</style>