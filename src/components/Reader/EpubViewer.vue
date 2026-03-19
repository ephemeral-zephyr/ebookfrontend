<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref,onUnmounted } from 'vue'
import { debounce } from 'lodash-es'
import SelectionMenu from '@/components/Reader/SelectionMenu.vue'
import { useRoute } from 'vue-router'; // 假设你可能有用到
import request from '../../utils/http'; // 你的axios封装
import { recordReadingTick } from '@/api/statistics'
// 1. 定义 Props 接口，增加 locationReady
const props = defineProps<{
  bookId: number
  title: string
  activeHref: string
  progress: number
  locationsReady: boolean

  // 2. 接收菜单状态
  menuVisible: boolean
  menuX: number
  menuY: number
  menuMode: 'create' | 'edit'
}>()

// ✅ 修改后：
const emit = defineEmits(['prev', 'next', 'resize', 'close','select-color', 'menu-close','copy','delete','edit-note', 'ai-action'])

const progressPercent = computed(() => (props.progress * 100).toFixed(2) + '%')
const viewerContainer = ref<HTMLElement | null>(null)
let resizeObserver: ResizeObserver | null = null

const onWheel = (e: WheelEvent) => {

  // 2. 判断滚动方向
  // deltaY > 0 是向下滚动 (下一页)，< 0 是向上滚动 (上一页)
  if (e.deltaY > 0) {
    emit('next')
  } else if (e.deltaY < 0) {
    emit('prev')
  }

}
// 记录上一次的尺寸，用于对比
let lastWidth = 0
let lastHeight = 0

const onKeyDown = (e: KeyboardEvent) => {
  // 防止在输入框或其他组件里打字时触发翻页（虽然这里是阅读器，保险起见）
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return

  switch (e.key) {
    case 'ArrowLeft':  // 左箭头
    case 'ArrowUp':    // 上箭头 (可选)
      e.preventDefault() // 防止默认滚动
      emit('prev')
      break
    case 'ArrowRight': // 右箭头
    case 'ArrowDown':  // 下箭头 (可选)
    case ' ':          // 空格键
      e.preventDefault()
      emit('next')
      break
  }
}

// 定义定时器变量
let timer: any = null;

// 发送心跳的函数
const sendHeartbeat = async () => {
    try {
        await recordReadingTick(props.bookId,1)
        console.log('阅读时长已记录 +1分钟');
    } catch (e) {
        console.error('记录时长失败', e);
    }
};

onMounted(() => {
  if (viewerContainer.value) {
    // 初始化记录一次尺寸
    lastWidth = viewerContainer.value.clientWidth
    lastHeight = viewerContainer.value.clientHeight

    resizeObserver = new ResizeObserver(debounce((entries: ResizeObserverEntry[]) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect
        
        // 【核心修复】：增加阈值判断
        // 只有当宽度或高度变化超过 5px 时，才认为需要重绘
        // 这能完美过滤掉因为滚动条出现/消失导致的微小尺寸变化
        if (Math.abs(width - lastWidth) > 5 || Math.abs(height - lastHeight) > 5) {
          // 更新记录
          lastWidth = width
          lastHeight = height
          
          // 触发 resize
          emit('resize')
        }
      }
    }, 200)) // 200ms 防抖
    
    resizeObserver.observe(viewerContainer.value)

  }

 // 3. 【新增】添加全局键盘监听
  // 因为 useEpubCore 已经把 iframe 里的事件转发到 window 了，所以这里监听 window 即可
  window.addEventListener('keydown', onKeyDown)

  // 启动定时器，每 60秒 执行一次
    // 只有在用户真正进入阅读页面时才开始计时
  timer = setInterval(sendHeartbeat, 60 * 1000);
})

onBeforeUnmount(() => {
  if (resizeObserver) resizeObserver.disconnect()
  
  // 4. 【新增】移除监听，防止内存泄漏
  window.removeEventListener('keydown', onKeyDown)
})

onBeforeUnmount(() => {
  if (resizeObserver) resizeObserver.disconnect()
})

onUnmounted(() => {
    // 页面销毁/退出阅读时，清除定时器，防止内存泄漏和错误记录
    if (timer) clearInterval(timer);
});
</script>

<template>
  <div class="main-content">
    <div class="main-header">
      <div class="book-tab">
        <span class="book-title" :title="title">{{ title }}</span>
        
        <span class="close-btn" @click="emit('close')" title="关闭书籍">×</span>
      </div>
      <div class="breadcrumbs">{{ activeHref }}</div>
    </div>

    <div class="reader-wrapper" ref="viewerContainer">
      <div id="viewer"></div>

      <SelectionMenu 
        :visible="menuVisible"
        :x="menuX"
        :y="menuY"
        :mode="menuMode"
        @select-color="(c) => emit('select-color', c)"
        @close="emit('menu-close')"
        @copy="emit('copy')"
        @delete="emit('delete')"     
        @edit-note="emit('edit-note')"
        @ai-action="(action) => emit('ai-action', action)"
      />
    </div>

    <div 
      class="main-footer epub-footer-standard"
      :style="{ 
        '--progress-width': locationsReady ? progressPercent : '0%' 
      }"
    >
      <div class="footer-left">
        <span class="chapter-label">当前位置</span>
        <span class="active-cfi" :title="activeHref">{{ activeHref }}</span>
      </div>
      
      <div class="footer-right">
        <span v-if="!locationsReady" class="loading-text">进度计算中...</span>
        <template v-else>
          <span class="percentage-label">阅读进度</span>
          <span class="percentage-value">{{ progressPercent }}</span>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 此处样式非常关键，解决文字被切断问题 */
* {
  box-sizing: border-box;
}

.main-content {
  height: 100%;
  flex: 1;
  display: flex;
  flex-direction: column;
  /* background: #fff; <-- 删除 */
  background: var(--surface-bg); /* ✅ 跟随主题背景 */
  position: relative;
  min-width: 0;
  overflow: hidden;
}

.main-header {
  flex: 0 0 64px;
  height: 64px; 
  /* border-bottom: 1px solid #eee; <-- 删除 */
  border-bottom: 1px solid var(--border-color); /* ✅ */
  display: flex; 
  flex-direction: column;
  /* background: #fff; */
  background: var(--surface-bg); /* ✅ 确保头部也是深色 */
}

.main-footer { 
  flex: 0 0 28px; 
  height: 28px; 
  /* border-top: 1px solid #eee; <-- 删除 */
  border-top: 1px solid var(--border-color); /* ✅ */
  display: flex; 
  justify-content: space-between; 
  align-items: center; 
  padding: 0 16px; 
  font-size: 11px; 
  /* color: #999; <-- 删除 */
  color: var(--text-secondary); /* ✅ */
  /* background: #fafafa; <-- 删除 */
  background: var(--hover-bg); /* ✅ 底部栏稍微深一点/亮一点 */
}

.footer-pagination {
  font-family: Consolas, Monaco, monospace;
  font-weight: 500;
  /* color: #666; <-- 删除 */
  color: var(--text-secondary); /* ✅ */
}

/* 简单的 loading 动画 */
.loading-icon {
  display: inline-block;
  width: 8px;
  height: 8px;
  /* border: 1px solid #999; <-- 删除 */
  border: 1px solid var(--text-secondary); /* ✅ */
  border-top-color: transparent;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-right: 4px;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.reader-wrapper {
  flex: 1;
  position: relative;
  /* 【核心修复】：强制隐藏溢出，绝对禁止滚动条出现 */
  overflow: hidden !important; 
  /* 左右内边距保持，给文字留白 */
  padding: 10px 20px; 
}

#viewer {
  width: 100%;
  height: 100%;
}

/* Header 样式微调 */
.book-tab { 
  height: 32px; 
  padding: 0 8px 0 16px; 
  display: inline-flex; 
  align-items: center; 
  /* border-right: 1px solid #eee; <-- 删除 */
  border-right: 1px solid var(--border-color); /* ✅ */
  font-size: 12px; 
  /* background: #fff; <-- 删除 */
  background: var(--surface-bg); /* ✅ */
  position: relative;
}

.book-title {
  max-width: 200px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-right: 8px;
  font-weight: 500;
  /* color: #333; <-- 删除 */
  color: var(--text-primary); /* ✅ */
}

/* 3. 关闭按钮样式 */
.close-btn {
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%; 
  cursor: pointer;
  /* color: #999; <-- 删除 */
  color: var(--text-secondary); /* ✅ */
  font-size: 14px;
  line-height: 1;
  transition: all 0.2s;
}

.close-btn:hover {
  background-color: #ff4d4f; /* 红色是警示色，夜间模式下保持红色也没问题 */
  color: #fff;
}

.breadcrumbs { 
  flex: 1; 
  display: flex; 
  align-items: center; 
  padding-left: 16px; 
  /* color: #999; <-- 删除 */
  color: var(--text-secondary); /* ✅ */
  font-size: 12px; 
}

::selection {
  background: rgba(255, 235, 59, 0.3)!important; /* 淡黄色，不再是刺眼的深蓝 */
  color: inherit!important;
}

/* --- ✅ EPUB 页脚标准重构 --- */
.epub-footer-standard {
  flex: 0 0 32px;
  height: 32px;
  background: var(--surface-bg);
  border-top: 1px solid var(--border-color);
  
  /* 🌟 核心排版：左右对齐 */
  display: flex;
  justify-content: space-between;
  align-items: center;
  
  padding: 0 24px;
  font-size: 11px;
  color: var(--text-secondary);
  position: relative; /* 必须加，给进度线定位 */
  z-index: 10;
}

/* 🌟 核心：复刻全平台统一的蓝色进度线 */
.epub-footer-standard::before {
  content: '';
  position: absolute;
  top: -1px; 
  left: 0;
  height: 2px;
  background: var(--active-text, #1677ff);
  /* 这里的宽度由父级 :style 的变量控制 */
  width: var(--progress-width, 0%);
  transition: width 0.4s cubic-bezier(0.23, 1, 0.32, 1); /* 丝滑过渡 */
  box-shadow: 0 0 4px rgba(22, 119, 255, 0.2);
}

.footer-left {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 60%; /* 防止文字过长挤占右侧 */
}

.active-cfi {
  font-family: monospace; /* CFI 字符串用等宽字体更有科技感 */
  opacity: 0.8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.footer-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.percentage-value {
  font-weight: 600;
  color: var(--active-text);
  font-variant-numeric: tabular-nums;
  min-width: 45px;
  text-align: right;
}

.loading-text {
  font-size: 10px;
  opacity: 0.5;
  font-style: italic;
}
</style>