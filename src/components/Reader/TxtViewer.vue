<script setup lang="ts">
import { ref, watch, nextTick, computed, toRef } from 'vue'
import { debounce } from 'lodash-es' 
import { db } from '@/db'             
import { useTxtCore } from '@/composables/useTxtCore'
import { useTxtAnnotations } from '@/composables/useTxtAnnotations'
import SelectMenu from '@/components/Reader/SelectionMenu.vue'
import type { useReaderProgress } from '@/composables/useReaderProgress'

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
  reader: ReturnType<typeof useReaderProgress> // 🌟 新增
  cloudId?: string | number
}>()

const emit = defineEmits(['close', 'update-toc', 'ai-action', 'update-annotations'])

// 1. 核心解析逻辑
const { paragraphs, toc, isLoading, loadText, getDynamicStyles, doSearch } = useTxtCore()
const contentStyle = computed(() => getDynamicStyles(props))

const progressPercent = ref('0.00%')
const wrapperRef = ref<HTMLElement | null>(null)

// 2. 划线逻辑模块
const bookIdRef = toRef(props, 'bookId')
const cloudIdRef = toRef(props, 'cloudId') // ✅ 2. 新增：把 cloudId 变成响应式
const { 
  annotationsList, 
  menuState, handleSelection, applyHighlight, handleCopy, handleAiAction,
  restoreAnnotations, handleMarkClick, deleteAnnotation, editNote,
  removeAnnotation, updateAnnotation 
} = useTxtAnnotations(bookIdRef, cloudIdRef,emit)

// 3. 事件派发
watch(toc, (newToc) => { emit('update-toc', newToc) })
watch(annotationsList, (newList) => {
  emit('update-annotations', newList)
}, { deep: true })

// 新增获取 scroller 的 ref
const scrollerRef = ref<any>(null)

// 🌟 修改原本的 jumpTo 逻辑
const jumpTo = (id: string) => {
  if (!paragraphs.value) return
  // 1. 找到该段落在数组中的索引
  const index = paragraphs.value.findIndex(p => p.id === id)
  
  // 2. 使用虚拟列表的方法直接跳转到该索引
  if (index !== -1 && scrollerRef.value) {
    scrollerRef.value.scrollToItem(index)
  }
}

const jumpToCfi = (cfi: string) => {
  if (!cfi.startsWith('txt-loc:')) return
  const parts = cfi.split(':')
  if (parts.length >= 2) {
    const paragraphId = parts[1]
    jumpTo(paragraphId) 
    
    // 延迟添加高亮，等待虚拟列表把 DOM 渲染出来
    setTimeout(() => {
      const el = document.getElementById(paragraphId)
      if (el) {
        el.style.transition = 'background-color 0.5s'
        el.style.backgroundColor = 'rgba(22, 119, 255, 0.15)' 
        setTimeout(() => { el.style.backgroundColor = 'transparent' }, 2000)
      }
    }, 100) // 给 100ms 缓冲渲染时间
  }
}

// ✅ 修正：暴露方法给父组件 (去掉了错误的 defineExpose 自引用)
defineExpose({ 
  jumpTo, 
  jumpToCfi, 
  removeAnnotation, 
  updateAnnotation, 
  doSearch 
})

// 5. 进度处理
const reportProgress = debounce((percentRaw: number, scrollTop: number) => {
  if (!props.reader) return

  const cfi = `txt-scroll-${scrollTop}` // 🌟 记录滚动位置
  props.reader.updateManualProgress(percentRaw, cfi)
}, 500)

const handleScroll = (e: Event) => {
  const target = e.target as HTMLElement
  if (!target) return
  
  const scrollTop = target.scrollTop        
  const scrollHeight = target.scrollHeight  
  const clientHeight = target.clientHeight  

  // 如果内容还没有撑满屏幕，进度直接算 0
  if (scrollHeight <= clientHeight) return
  
  let percentRaw = scrollTop / (scrollHeight - clientHeight)
  
  // 🌟 核心修复：因为虚拟列表的 scrollHeight 是动态估算的
  // 必须把百分比死死限制在 0 到 1 之间，防止出现 105% 这种异常值导致数据库报错
  percentRaw = Math.min(Math.max(percentRaw, 0), 1)
  
  progressPercent.value = (percentRaw * 100).toFixed(2) + '%'

  reportProgress(percentRaw, scrollTop) 
}

// 6. 🌟 核心修复：数据加载与状态恢复
// 使用 immediate: true 确保组件挂载时如果数据已存在，能立刻解析
watch(() => props.bookData, async (newVal) => {
  if (newVal) {
    await loadText(newVal)
    // 等待 DOM 渲染完成后再恢复进度
    await nextTick()
    restoreReadingState()
  }
}, { immediate: true })

const restoreReadingState = async () => {
  if (!props.bookId) return

  try {
    const cfi = await props.reader.loadProgress()

    if (cfi && cfi.startsWith('txt-scroll-')) {
      const scrollTop = Number(cfi.replace('txt-scroll-', ''))
      
      // 🌟 核心修复：通过 .$el 获取虚拟列表真实的底层 DOM 元素，直接赋值滚动条高度
      if (scrollerRef.value && scrollerRef.value.$el) {
        scrollerRef.value.$el.scrollTop = scrollTop
      }
    }

    // 恢复划线
    setTimeout(() => {
      restoreAnnotations()
    }, 150)

  } catch (e) {
    console.error('❌ [TXT状态恢复] 失败', e)
  }
}
</script>

<template>
  <div 
    class="main-content txt-viewer-root" 
    :style="{ 
      backgroundColor: contentStyle.backgroundColor,
      display: 'flex', 
      flexDirection: 'column', 
      height: '100%' 
    }"
  >
    
    <div class="main-header" :style="{ backgroundColor: contentStyle.backgroundColor, borderBottom: `1px solid var(--border-color)` }">
      <div class="book-tab">
        <span class="book-title" :style="{ color: contentStyle.color }">{{ title || '纯文本阅读' }}</span>
        <span class="close-btn" @click="emit('close')">×</span>
      </div>
      <div class="breadcrumbs" :style="{ color: contentStyle.color, opacity: 0.6 }">
        TXT 全文解析模式
      </div>
    </div>

    <div 
      class="reader-wrapper" 
      ref="wrapperRef"
      style="flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden;"
    >
      <transition name="fade">
        <div v-if="isLoading" class="loading-status" :style="{ color: contentStyle.color }">
          <div class="spinner"></div>
          正在智能提取目录与文本排版...
        </div>
      </transition>
      
      <DynamicScroller
        v-if="!isLoading"
        class="txt-content"
        ref="scrollerRef"
        :items="paragraphs"
        :min-item-size="30"
        key-field="id"
        :style="{ 
          height: '100%', 
          overflowY: 'auto',
          color: contentStyle.color,
          fontFamily: contentStyle.fontFamily,
          fontSize: contentStyle.fontSize,
          lineHeight: contentStyle.lineHeight,
          transition: 'all 0.3s ease'
        }" 
        @scroll="handleScroll"
        @mouseup="handleSelection"
        @touchend="handleSelection"
        @click="handleMarkClick"
      >
        <template v-slot="{ item, index, active }">
          <DynamicScrollerItem
            :item="item"
            :active="active"
            :size-dependencies="[item.text]" 
            :data-index="index"
          >
            <div :style="{ maxWidth: contentStyle.maxWidth, margin: '0 auto', padding: '0 40px' }">
              <p 
                :id="item.id" 
                :class="{ 
                  'chapter-title': item.isChapter,
                  'volume-title': item.isVolume  
                }"
                style="margin: 0; padding: 10px 0; word-break: break-word;"
              >
                {{ item.text }}
              </p>
            </div>
          </DynamicScrollerItem>
        </template>
      </DynamicScroller>
    </div>

    <div 
      class="main-footer pdf-footer-style" 
      :style="{ 
        backgroundColor: contentStyle.backgroundColor, 
        color: contentStyle.color, 
        borderTopColor: 'var(--border-color)',
        '--progress-width': progressPercent 
      }"
    >
      <div class="footer-left">
        <span class="current-label">全文共</span>
        <span class="total-pages">{{ paragraphs.length }} 段</span>
      </div>
      
      <div class="footer-right">
        <span class="percentage-label">阅读进度</span>
        <span class="percentage-value">{{ progressPercent }}</span>
      </div>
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
      @delete="deleteAnnotation"
      @edit-note="editNote"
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

/* --- ✅ TXT 页脚重构（复刻 PDF 样式） --- */
.pdf-footer-style {
  flex: 0 0 32px;
  height: 32px;
  display: flex;
  justify-content: space-between; /* 🌟 核心：左右撑开 */
  align-items: center;
  padding: 0 24px;
  font-size: 11px;
  position: relative; /* 为进度线定位 */
  z-index: 10;
  transition: all 0.3s ease;
}

/* 🌟 核心：复刻 PDF 的顶部蓝色进度线 */
.pdf-footer-style::before {
  content: '';
  position: absolute;
  top: -1px; /* 恰好盖在边框线上 */
  left: 0;
  height: 2px;
  background: var(--active-text, #1677ff);
  /* 这里的变量由 HTML 里的 :style 动态传入 */
  width: var(--progress-width, 0%);
  transition: width 0.2s ease-out;
  box-shadow: 0 0 4px rgba(22, 119, 255, 0.3);
}

.footer-left, .footer-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.total-pages, .percentage-value {
  font-weight: 600;
  /* 适当降低透明度，让视觉更扁平精致 */
  color: var(--active-text);
}

.percentage-label {
  opacity: 0.6;
  letter-spacing: 0.5px;
}

/* 让数字在变化时不要跳动 */
.percentage-value {
  font-variant-numeric: tabular-nums;
  min-width: 45px;
  text-align: right;
}
</style>