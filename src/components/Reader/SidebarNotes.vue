<script setup lang="ts">
import { ref, computed, h } from 'vue'
import type { Annotation } from '@/composables/types'

const props = defineProps<{
  annotations: Annotation[]
}>()

const emit = defineEmits<{
  (e: 'select', cfi: string): void
  (e: 'remove', id: string): void
  (e: 'update', id: string, payload: Partial<Annotation>): void
}>()

// --- 1. 分组逻辑 ---
// 结构: Array<{ title: string, list: Annotation[] }>
const groupedNotes = computed(() => {
  const groups: Record<string, Annotation[]> = {}
  
  // 遍历所有标注进行归类
  props.annotations.forEach(note => {
    const title = note.chapterTitle || '未知章节'
    if (!groups[title]) {
      groups[title] = []
    }
    groups[title].push(note)
  })

  // 转为数组，方便 v-for
  return Object.keys(groups).map(title => ({
    title,
    list: groups[title]
  }))
})

// --- 2. 折叠状态管理 ---
// 存储“被收起”的章节标题
const collapsedTitles = ref<Set<string>>(new Set())

const toggleGroup = (title: string) => {
  if (collapsedTitles.value.has(title)) {
    collapsedTitles.value.delete(title)
  } else {
    collapsedTitles.value.add(title)
  }
}

// 判断是否折叠
const isCollapsed = (title: string) => collapsedTitles.value.has(title)

// --- 编辑与辅助逻辑 (保持原有逻辑) ---
const editingId = ref<string | null>(null)
const editContent = ref('')

const startEdit = (note: Annotation) => {
  editingId.value = note.id
  editContent.value = note.comment || ''
}
const cancelEdit = () => { editingId.value = null; editContent.value = '' }
const saveEdit = (id: string) => { emit('update', id, { comment: editContent.value }); editingId.value = null }
const formatDate = (ts: number) => new Date(ts).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })

// 箭头图标组件
const ArrowIcon = () => h('svg', {
  width: 12, height: 12, viewBox: '0 0 24 24',
  fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
}, [h('polyline', { points: '6 9 12 15 18 9' })])
</script>

<template>
  <div class="sidebar-notes">
    <div class="notes-container">
      
      <div v-if="annotations.length === 0" class="empty-state">
        <div class="icon">📝</div>
        <div class="text">暂无标注<br>在正文中选中文字即可高亮</div>
      </div>

      <div v-else class="groups-wrapper">
        <div 
          v-for="group in groupedNotes" 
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
              v-for="note in group.list" 
              :key="note.id" 
              class="note-item"
              @click="emit('select', note.cfi)"
            >
              <div class="note-content">
                <div class="quote-line"></div>
                <div class="text">{{ note.text }}</div>
              </div>

              <div v-if="editingId === note.id" class="edit-area" @click.stop>
                <textarea 
                  v-model="editContent" 
                  class="note-input" 
                  rows="3"
                ></textarea>
                <div class="edit-actions">
                  <button class="btn-small cancel" @click="cancelEdit">取消</button>
                  <button class="btn-small save" @click="saveEdit(note.id)">保存</button>
                </div>
              </div>

              <div v-else-if="note.comment" class="comment-display" @click.stop="startEdit(note)">
                <span class="comment-icon">💭</span>
                <span class="comment-text">{{ note.comment }}</span>
              </div>

              <div class="note-footer">
                <span class="date">{{ formatDate(note.createdAt) }}</span>
                <div class="footer-actions">
                  <button 
                    v-if="!note.comment && editingId !== note.id" 
                    class="btn-action"
                    @click.stop="startEdit(note)"
                  >
                    笔记
                  </button>
                  <button class="btn-action delete" @click.stop="emit('remove', note.id)">
                    删除
                  </button>
                </div>
              </div>
            </div>
          </div> </div>
      </div>

    </div>
  </div>
</template>

<style scoped>
.sidebar-notes { 
  height: 100%; 
  display: flex; 
  flex-direction: column; 
  /* background: #fff; <-- 删除 */
  background: var(--surface-bg); /* ✅ 跟随主题 */
}

.notes-container { flex: 1; overflow-y: auto; }

/* 分组样式 */
.group-section { 
  /* border-bottom: 1px solid #f0f0f0; <-- 删除 */
  border-bottom: 1px solid var(--border-color); /* ✅ */
}

.group-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 16px; 
  /* background: #fafafa; <-- 删除 */
  background: var(--hover-bg); /* ✅ 章节头部背景 */
  cursor: pointer; 
  user-select: none;
  transition: background 0.2s;
}
.group-header:hover { 
  /* background: #f0f0f0; */
  filter: brightness(0.95); /* ✅ 通用变暗 */
}

.header-left { display: flex; align-items: center; gap: 8px; overflow: hidden; }

.chapter-title { 
  font-weight: 600; 
  font-size: 13px; 
  /* color: #333; <-- 删除 */
  color: var(--text-primary); /* ✅ */
  white-space: nowrap; 
  overflow: hidden; 
  text-overflow: ellipsis; 
  max-width: 180px; 
}

.count-badge { 
  /* background: #e6f7ff; */
  background: var(--active-bg); /* ✅ 跟随主题激活色 */
  /* color: #1677ff; */
  color: var(--active-text); /* ✅ 跟随主题激活文字 */
  font-size: 11px; 
  padding: 2px 6px; 
  border-radius: 10px; 
  font-weight: 500; 
}

.arrow-icon { 
  /* color: #999; <-- 删除 */
  color: var(--text-secondary); /* ✅ */
  transition: transform 0.2s; 
}
.arrow-icon.rotated { transform: rotate(-90deg); }

.group-content { 
  padding: 12px 16px; 
  /* background: #fff; <-- 删除 */
  background: var(--surface-bg); /* ✅ */
}

/* 笔记列表样式 */
.note-item { 
  margin-bottom: 16px; 
  padding: 0; 
  border: none;
  /* border-bottom: 1px dashed #eee; <-- 删除 */
  border-bottom: 1px dashed var(--border-color); /* ✅ */
  padding-bottom: 16px;
}
.note-item:last-child { border-bottom: none; margin-bottom: 0; padding-bottom: 0; }
.note-item:hover .text { 
  /* color: #000; */
  color: var(--text-primary); /* ✅ 悬停时文字加深 */
}

/* 引用线样式微调 */
.note-content { display: flex; gap: 8px; margin-bottom: 8px; }

.quote-line { 
  width: 3px; 
  /* background: #ffeb3b; */
  /* ✅ 使用透明度较高的黄色，或你可以定义一个 --highlight-color */
  background: rgba(255, 235, 59, 0.8); 
  border-radius: 2px; 
  flex-shrink: 0; 
}

.text { 
  font-size: 13px; 
  /* color: #555; <-- 删除 */
  color: var(--text-secondary); /* ✅ 默认正文色 */
  line-height: 1.5; 
}

/* 编辑器样式 */
.note-input { 
  width: 100%; 
  /* border: 1px solid #d9d9d9; <-- 删除 */
  border: 1px solid var(--border-color); /* ✅ */
  border-radius: 4px; 
  padding: 6px; 
  font-size: 12px; 
  outline: none; 
  margin-bottom: 6px; 
  
  /* ✅ 确保输入框背景正确 */
  background: var(--app-bg);
  color: var(--text-primary);
}
.note-input:focus { border-color: #1677ff; }

.edit-actions { display: flex; justify-content: flex-end; gap: 8px; }

.btn-small { padding: 2px 8px; font-size: 11px; border-radius: 4px; border:none; cursor: pointer; }
.btn-small.cancel { 
  /* background: #f5f5f5; */
  background: var(--hover-bg); /* ✅ */
  /* color: #666; */
  color: var(--text-secondary); /* ✅ */
}
.btn-small.save { background: #1677ff; color: #fff; }

.comment-display { 
  /* background: #f9f9f9; <-- 删除 */
  background: var(--hover-bg); /* ✅ 笔记评论背景 */
  padding: 6px 8px; 
  border-radius: 4px; 
  margin-bottom: 8px; 
  font-size: 12px; 
  /* color: #666; <-- 删除 */
  color: var(--text-primary); /* ✅ 评论文字颜色 */
  display: flex; 
  gap: 6px; 
  cursor: pointer; 
}
.comment-display:hover { 
  /* background: #f0f0f0; */
  filter: brightness(0.95); 
}

.note-footer { 
  display: flex; 
  justify-content: space-between; 
  align-items: center; 
  font-size: 11px; 
  /* color: #999; <-- 删除 */
  color: var(--text-secondary); /* ✅ */
}
.footer-actions { display: flex; gap: 8px; }

.btn-action { 
  background: none; 
  border: none; 
  cursor: pointer; 
  /* color: #999; */
  color: var(--text-secondary); /* ✅ */
  font-size: 11px; 
  padding: 0; 
}
.btn-action:hover { color: #1677ff; }
.btn-action.delete:hover { color: #ff4d4f; }

.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  
  /* color: #999; */
  color: var(--text-secondary); /* ✅ */
  text-align: center;
  padding: 20px;
}
.icon { font-size: 32px; margin-bottom: 8px; }
</style>