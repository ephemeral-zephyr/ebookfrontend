<script setup lang="ts">
import { watch, onMounted, computed, ref, toRef } from 'vue'
import { debounce } from 'lodash-es' 
import { db } from '@/db'            
import { useTxtCore } from '@/composables/useTxtCore'
import { useTxtAnnotations } from '@/composables/useTxtAnnotations' // ✅ 引入新模块
import SelectMenu from '@/components/Reader/SelectionMenu.vue'



const props = defineProps<{
  bookId?: number 
  bookData: ArrayBuffer | null | undefined
  title?: string
  fontSize?: number
  lineHeight?: number
  fontFamily?: string
  fontWeight?: number
  theme?: string
  viewMode?: string
}>()

const emit = defineEmits(['close', 'update-toc', 'ai-action', 'update-annotations'])

const { paragraphs, toc, isLoading, loadText, getDynamicStyles } = useTxtCore()
const contentStyle = computed(() => getDynamicStyles(props))
const progressPercent = ref('0.00%')
const wrapperRef = ref<HTMLElement | null>(null)

// ✅ 初始化抽离出去的划线逻辑模块
const bookIdRef = toRef(props, 'bookId')
// 找到 useTxtAnnotations 这一行，改成：
const { 
  annotationsList, 
  menuState, handleSelection, applyHighlight, handleCopy, handleAiAction,
  restoreAnnotations, handleMarkClick, deleteAnnotation, editNote,
  removeAnnotation, updateAnnotation // 👈 新增
} = useTxtAnnotations(bookIdRef, emit)

watch(toc, (newToc) => { emit('update-toc', newToc) })
// 3. 监听 annotationsList 变化，随时报告给大管家
watch(annotationsList, (newList) => {
  emit('update-annotations', newList)
}, { deep: true })
// 4. 新增一个解析 cfi 并跳转的方法
// 1. 先定义基础的跳转方法
const jumpTo = (id: string) => {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

// 2. 再定义基于 CFI 的解析跳转方法 (因为它内部用到了 jumpTo)
const jumpToCfi = (cfi: string) => {
  if (!cfi.startsWith('txt-loc:')) return
  const parts = cfi.split(':')
  if (parts.length >= 2) {
    const paragraphId = parts[1]
    jumpTo(paragraphId) 
    
    // 闪烁特效
    const el = document.getElementById(paragraphId)
    if (el) {
      el.style.transition = 'background-color 0.5s'
      el.style.backgroundColor = 'rgba(22, 119, 255, 0.1)' 
      setTimeout(() => { el.style.backgroundColor = 'transparent' }, 1500)
    }
  }
}

// 3. 一起暴露给父组件
defineExpose({ jumpTo, jumpToCfi, removeAnnotation, updateAnnotation }) // 👈 加上后两个

// --- 进度保存逻辑 ---
const saveProgress = debounce(async (percentRaw: number) => {
  if (!props.bookId) return
  try {
    await db.progress.put({
      bookId: props.bookId,
      cfi: 'txt-scroll-position', 
      percentage: percentRaw,
      updatedAt: Date.now()
    })
  } catch (e) {
    console.error('❌ [TXT进度] 保存失败', e)
  }
}, 500)

const handleScroll = (e: Event) => {
  const target = e.target as HTMLElement
  const scrollTop = target.scrollTop        
  const scrollHeight = target.scrollHeight  
  const clientHeight = target.clientHeight  

  if (scrollHeight <= clientHeight) {
    progressPercent.value = '100.00%'
    saveProgress(1)
    return
  }
  const percentRaw = scrollTop / (scrollHeight - clientHeight)
  progressPercent.value = (percentRaw * 100).toFixed(2) + '%'
  saveProgress(percentRaw)
}

// --- 页面加载完成后的恢复逻辑 ---
watch(isLoading, async (newVal) => {
  if (!newVal && props.bookId) {
    try {
      const record = await db.progress.get(props.bookId)
      if (record && record.percentage) {
        setTimeout(() => {
          if (wrapperRef.value) {
            const scrollH = wrapperRef.value.scrollHeight
            const clientH = wrapperRef.value.clientHeight
            const targetScrollTop = record.percentage * (scrollH - clientH)
            wrapperRef.value.scrollTo({ top: targetScrollTop, behavior: 'auto' }) 
          }
          // ✅ 滚动归位后，立刻恢复页面上的颜色划线
          restoreAnnotations()
        }, 300) 
      } else {
        // 没有进度也要恢复划线
        setTimeout(() => restoreAnnotations(), 300)
      }
    } catch (e) {
      console.error('❌ [TXT进度] 恢复失败', e)
    }
  }
})

onMounted(() => { loadText(props.bookData) })
watch(() => props.bookData, (newVal) => { loadText(newVal) })
</script>

<template>
  <div class="main-content" :style="{ backgroundColor: contentStyle.backgroundColor }">
    
    <div class="main-header" :style="{ backgroundColor: contentStyle.backgroundColor, borderBottomColor: contentStyle.color }">
      <div class="book-tab" :style="{ backgroundColor: contentStyle.backgroundColor }">
        <span class="book-title" :style="{ color: contentStyle.color }" :title="title">{{ title || '未知书籍' }}</span>
        <span class="close-btn" @click="emit('close')" title="关闭书籍">×</span>
      </div>
      <div class="breadcrumbs" :style="{ color: contentStyle.color }">TXT 阅读模式</div>
    </div>

    <div 
      class="reader-wrapper" 
      ref="wrapperRef" 
      @scroll="handleScroll"
      @mouseup="handleSelection"
      @touchend="handleSelection"
      @click="handleMarkClick"     
      >
      <div v-if="isLoading" class="loading-status" :style="{ color: contentStyle.color }">
        正在智能提取目录与文本排版...
      </div>
      
      <div v-else class="txt-content" :style="contentStyle">
        <p 
          v-for="p in paragraphs" 
          :key="p.id" 
          :id="p.id" 
          :class="{ 
            'chapter-title': p.isChapter,
            'volume-title': p.isVolume  
          }"
        >
          {{ p.text }}
        </p>
      </div>
    </div>

    <div class="main-footer" :style="{ backgroundColor: contentStyle.backgroundColor, color: contentStyle.color, borderTopColor: contentStyle.color }">
      <div class="footer-info">纯文本模式</div>
      <div class="footer-progress">{{ progressPercent }}</div>
    </div>

    <SelectMenu
      :visible="menuState.visible"
      :x="menuState.x"
      :y="menuState.y"
      :mode="menuState.mode"
      @close="menuState.visible = false"
      @select-color="applyHighlight"
      @copy="handleCopy"
      @ai-action="handleAiAction"
      @delete="deleteAnnotation"   @edit-note="editNote"        
      />

  </div>
</template>

<style scoped>
/* 原有的样式完全不变，追加一个划线标记的样式即可 */
.main-content { height: 100%; flex: 1; display: flex; flex-direction: column; position: relative; min-width: 0; overflow: hidden; }
.main-header { flex: 0 0 64px; height: 64px; border-bottom: 1px solid rgba(128, 128, 128, 0.2); display: flex; flex-direction: column; }
.book-tab { height: 32px; padding: 0 8px 0 16px; display: inline-flex; align-items: center; border-right: 1px solid rgba(128, 128, 128, 0.2); font-size: 12px; position: relative; }
.book-title { max-width: 200px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-right: 8px; font-weight: 500; opacity: 0.9; }
.close-btn { width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; border-radius: 50%; cursor: pointer; font-size: 18px; font-weight: bold; line-height: 1; color: #ff4d4f !important; margin-left: auto; z-index: 10; }
.close-btn:hover { background-color: #ff4d4f; color: #fff !important; }
.breadcrumbs { flex: 1; display: flex; align-items: center; padding-left: 16px; font-size: 12px; opacity: 0.6; }
.main-footer { flex: 0 0 28px; height: 28px; border-top: 1px solid rgba(128, 128, 128, 0.2); display: flex; justify-content: space-between; align-items: center; padding: 0 16px; font-size: 11px; opacity: 0.7; }

.reader-wrapper { flex: 1; position: relative; overflow-y: auto !important; overflow-x: hidden; scroll-behavior: smooth; }
.txt-content p { margin: 0 0 1.2em 0; text-indent: 2em; line-height: inherit; }
.loading-status { text-align: center; margin-top: 100px; opacity: 0.6; }

.txt-content p.chapter-title { font-size: 1.4em; font-weight: bold; margin-top: 2.5em; margin-bottom: 1.5em; text-indent: 0; text-align: center; color: var(--active-text, #1677ff); }
.txt-content p.volume-title { font-size: 2em; font-weight: 900; margin-top: 3em; margin-bottom: 2em; text-indent: 0; text-align: center; color: var(--text-primary); border-bottom: 1px solid rgba(128, 128, 128, 0.3); padding-bottom: 20px; }

/* 🌟 新增：TXT 划线的样式，柔和且不破坏排版 */
.txt-highlight-mark {
  border-radius: 2px;
  padding: 2px 0;
  cursor: pointer;
  transition: opacity 0.2s;
}
.txt-highlight-mark:hover {
  opacity: 0.8;
}
</style>