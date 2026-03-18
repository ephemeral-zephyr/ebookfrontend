<script setup lang="ts">
import { watch, onMounted, computed, ref } from 'vue'
import { debounce } from 'lodash-es' // ✅ 引入防抖函数
import { db } from '@/db'            // ✅ 引入数据库
import { useTxtCore } from '@/composables/useTxtCore'

const props = defineProps<{
  bookId?: number // ✅ 新增：接收书籍 ID
  bookData: ArrayBuffer | null | undefined
  title?: string
  fontSize?: number
  lineHeight?: number
  fontFamily?: string
  fontWeight?: number
  theme?: string
  viewMode?: string
}>()

const emit = defineEmits(['close', 'update-toc'])

const { paragraphs, toc, isLoading, loadText, getDynamicStyles } = useTxtCore()
const contentStyle = computed(() => getDynamicStyles(props))
const progressPercent = ref('0.00%')

// ✅ 新增：获取滚动容器的 DOM 引用
const wrapperRef = ref<HTMLElement | null>(null)

watch(toc, (newToc) => { emit('update-toc', newToc) })

const jumpTo = (id: string) => {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
defineExpose({ jumpTo })

// ✅ 新增：防抖保存进度到 IndexedDB (停止滚动 500ms 后执行)
// 1. 替换防抖保存逻辑
const saveProgress = debounce(async (percentRaw: number) => {
  console.log('--- [TXT进度] 准备保存 ---', { bookId: props.bookId, percentRaw })
  
  if (!props.bookId) {
    console.warn('⚠️ 保存失败：没有获取到 bookId，请检查 ReaderView 是否传了 :book-id')
    return
  }
  try {
    await db.progress.put({
      bookId: props.bookId,
      cfi: 'txt-scroll-position', 
      percentage: percentRaw,
      updatedAt: Date.now()
    })
    console.log('✅ [TXT进度] 保存成功！')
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
    saveProgress(1) // 满进度
    return
  }

  // ✅ 计算原始小数进度并保存
  const percentRaw = scrollTop / (scrollHeight - clientHeight)
  progressPercent.value = (percentRaw * 100).toFixed(2) + '%'
  saveProgress(percentRaw) // 触发防抖保存
}

// ✅ 新增：监听 isLoading 状态，当解析完成且 DOM 渲染完毕时，恢复阅读进度
// 2. 替换加载完毕恢复进度的逻辑
watch(isLoading, async (newVal) => {
  console.log('--- [TXT状态] isLoading 变为 ---', newVal)
  
  // 当 loading 结束时触发
  if (!newVal) {
    console.log('🔍 [TXT进度] 开始尝试恢复进度, bookId:', props.bookId)
    if (!props.bookId) return

    try {
      const record = await db.progress.get(props.bookId)
      console.log('📦 [TXT进度] 数据库读取结果:', record)
      
      if (record && record.percentage) {
        // ⚠️ 稍微把延迟加大到 300 毫秒，防止由于页面文字太多还没排版完
        setTimeout(() => {
          if (wrapperRef.value) {
            const scrollH = wrapperRef.value.scrollHeight
            const clientH = wrapperRef.value.clientHeight
            console.log('📏 [TXT进度] 容器高度计算:', { scrollH, clientH })
            
            const targetScrollTop = record.percentage * (scrollH - clientH)
            console.log(`🚀 [TXT进度] 准备滚动到像素位置: ${targetScrollTop} (百分比: ${record.percentage})`)
            
            wrapperRef.value.scrollTo({ top: targetScrollTop, behavior: 'auto' }) 
          } else {
             console.warn('⚠️ [TXT进度] wrapperRef 为空，无法滚动')
          }
        }, 300) 
      }
    } catch (e) {
      console.error('❌ [TXT进度] 读取/恢复失败', e)
    }
  }
})

onMounted(() => { 
    console.log('🚀 [TxtViewer 挂载检查] 接收到的 bookId 为:', props.bookId)
    loadText(props.bookData) 
})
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

    <div class="reader-wrapper" ref="wrapperRef"@scroll="handleScroll">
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
            'volume-title': p.isVolume  }"
        >
          {{ p.text }}
        </p>
      </div>
    </div>

    <div class="main-footer" :style="{ backgroundColor: contentStyle.backgroundColor, color: contentStyle.color, borderTopColor: contentStyle.color }">
      <div class="footer-info">纯文本模式</div>
      <div class="footer-progress">{{ progressPercent }}</div>
    </div>

  </div>
</template>

<style scoped>
.main-content { height: 100%; flex: 1; display: flex; flex-direction: column; position: relative; min-width: 0; overflow: hidden; }
.main-header { flex: 0 0 64px; height: 64px; border-bottom: 1px solid rgba(128, 128, 128, 0.2); display: flex; flex-direction: column; }
.book-tab { height: 32px; padding: 0 8px 0 16px; display: inline-flex; align-items: center; border-right: 1px solid rgba(128, 128, 128, 0.2); font-size: 12px; position: relative; }
.book-title { max-width: 200px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-right: 8px; font-weight: 500; opacity: 0.9; }
.close-btn {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%; 
  cursor: pointer;
  font-size: 18px; 
  font-weight: bold;
  line-height: 1;
  color: #ff4d4f !important; /* 红色警告色，非常明显 */
  margin-left: auto;
  z-index: 10;
}
.close-btn:hover {
  background-color: #ff4d4f; 
  color: #fff !important; 
}
.breadcrumbs { flex: 1; display: flex; align-items: center; padding-left: 16px; font-size: 12px; opacity: 0.6; }
.main-footer { flex: 0 0 28px; height: 28px; border-top: 1px solid rgba(128, 128, 128, 0.2); display: flex; justify-content: space-between; align-items: center; padding: 0 16px; font-size: 11px; opacity: 0.7; }

/* 🌟 还原为纯滚动阅读模式样式 🌟 */
.reader-wrapper {
  flex: 1;
  position: relative;
  overflow-y: auto !important; /* 允许出现垂直滚动条 */
  overflow-x: hidden;
  /* 平滑滚动体验 */
  scroll-behavior: smooth;
}

.txt-content p {
  margin: 0 0 1.2em 0; /* 段落间距 */
  text-indent: 2em;    /* 首行缩进两字符 */
  line-height: inherit;
}

/* 让提取出的章节标题放大、居中、高亮 */
.txt-content p.chapter-title {
  font-size: 1.4em;
  font-weight: bold;
  margin-top: 2.5em;
  margin-bottom: 1.5em;
  text-indent: 0;      
  text-align: center;  
  color: var(--active-text, #1677ff); 
}
.loading-status { text-align: center; margin-top: 100px; opacity: 0.6; }

/* 章节名（二级） */
.txt-content p.chapter-title {
  font-size: 1.4em;
  font-weight: bold;
  margin-top: 2.5em;
  margin-bottom: 1.5em;
  text-indent: 0;      
  text-align: center;  
  color: var(--active-text, #1677ff); 
}

/* ✅ 卷名（一级），字体更大，间距更宽，更具仪式感 */
.txt-content p.volume-title {
  font-size: 2em;
  font-weight: 900;
  margin-top: 3em;
  margin-bottom: 2em;
  text-indent: 0;
  text-align: center;
  color: var(--text-primary); /* 卷名一般不用亮色，用深色显得厚重 */
  border-bottom: 1px solid rgba(128, 128, 128, 0.3); /* 加个下划线分割 */
  padding-bottom: 20px;
}
</style>