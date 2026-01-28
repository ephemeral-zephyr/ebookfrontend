<script setup lang="ts">
import { onMounted, onBeforeUnmount, computed,ref } from 'vue'
import { useReader } from '@/composables/useReader'

// 引入拆分后的子组件
import SidebarIcons from '@/components/Reader/SidebarIcons.vue'
import SidebarToc from '@/components/Reader/SidebarToc.vue'
import EpubViewer from '@/components/Reader/EpubViewer.vue'

// 1. 在父组件初始化核心逻辑
const reader = useReader({
  bookId: 1,
  bookUrl: '/books/demo.epub'
})

// --- 键盘事件逻辑 ---
const onKeydown = (e: KeyboardEvent) => {
  // 1. 右箭头：下一页
  if (e.key === 'ArrowRight') {
    reader.next()
  }
  
  // 2. 左箭头：上一页
  if (e.key === 'ArrowLeft') {
    reader.prev()
  }

  // 3. 空格键：下一页
  if (e.code === 'Space') {
    e.preventDefault() // 【关键】防止网页向下滚动
    reader.next()
  }
}

// --- 拖动调整宽度逻辑 ---
const sidebarWidth = ref(280) // 默认目录宽度
const isResizing = ref(false) // 是否正在拖动中

const startResize = (e: MouseEvent) => {
  isResizing.value = true
  
  const startX = e.clientX
  const startWidth = sidebarWidth.value

  const doResize = (moveEvent: MouseEvent) => {
    // 计算新的宽度 = 初始宽度 + (当前鼠标X - 初始鼠标X)
    const newWidth = startWidth + (moveEvent.clientX - startX)
    
    // 设置最大最小限制 (例如最小 150px, 最大 500px)
    if (newWidth > 70 && newWidth < window.innerWidth / 2) {
      sidebarWidth.value = newWidth
    }
  }

  const stopResize = () => {
    isResizing.value = false
    document.removeEventListener('mousemove', doResize)
    document.removeEventListener('mouseup', stopResize)
    // 恢复 iframe 的鼠标事件 (防止拖动卡顿)
    document.body.style.userSelect = ''
    document.body.style.cursor = ''
  }

  // 绑定到 document 上，防止鼠标移出 Resizer 导致失效
  document.addEventListener('mousemove', doResize)
  document.addEventListener('mouseup', stopResize)
  
  // 优化体验：拖动时禁止选中文字，并强制光标样式
  document.body.style.userSelect = 'none'
  document.body.style.cursor = 'col-resize'
}

onMounted(() => {
  // 注意：初始化 ID 'viewer' 必须在 EpubViewer 组件渲染后存在
  // 因为子组件先挂载，父组件后挂载，所以这里是安全的
  reader.init('viewer') 
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="reader-layout"  :class="{ 'resizing': isResizing }">
    
    <SidebarIcons class="layout-icons" />

    <SidebarToc 
      class="layout-toc"
      :style="{ flexBasis: sidebarWidth + 'px' }"
      :toc="reader.toc.value"
      :activeHref="reader.activeHref.value"
      @select="reader.goTo"
    />

    <div class="resizer" @mousedown="startResize"></div>

    <EpubViewer 
      class="layout-viewer"
      :title="'弱传播.epub'" 
      :activeHref="reader.activeHref.value"
      :progress="reader.progress.value"
      :locationsReady="reader.locationsReady.value"
      @prev="reader.prev"
      @next="reader.next"
      @resize="reader.resize"
    />
    
    <div v-if="isResizing" class="iframe-shield"></div>
  </div>
</template>

<style scoped>
.reader-layout {
  position: fixed; 
  top: 0;
  left: 0;
  z-index: 999;
  display: flex;       /* 开启 Flex 布局 */
  width: 100vw;        /* 占满屏幕宽 */
  height: 100vh;       /* 占满屏幕高 */
  overflow: hidden;    /* 再次确保没有滚动条 */
  background-color: #f7f7f7;
}

/* --- 比例控制 --- */

/* 1. 图标栏：固定 60px，不许缩放 */
.layout-icons {
  flex: 0 0 60px; 
}

/* 2. 目录栏：固定 280px (也可以设为 20% 等) */
/* flex: 0 0 280px 表示：不放大、不缩小、基准宽度 280px */
.layout-toc {
  flex-grow: 0;
  flex-shrink: 0;
  /* flex-basis 由内联样式控制 */
  position: relative;

  /* --- 核心修复 --- */
  min-width: 0;       /* 允许容器缩小到比内部文字还窄 */
  overflow: hidden;   /* 宽度变窄时，遮住多出来的文字，不让它撑开容器 */
  white-space: nowrap;/* (可选) 如果你不希望文字换行，而是直接被切断 */
}

/* --- 新增：拖动手柄样式 --- */
.resizer {
  /* 1. 核心修改：将宽度从 5px 改为 1px */
  width: 0px; 
  background: #e0e0e0; /* 分割线颜色 */
  
  cursor: col-resize;
  z-index: 100;
  position: relative; /* 关键：为了让伪元素相对于它定位 */
  transition: background 0.2s;
}

/* 2. 新增：使用伪元素创建一个“隐形”的宽热区 */
/* 这样你的鼠标不用精确对准那 1px 也能拖动 */
.resizer::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  /* 让热区向左右各延伸 4px，总宽度就是 1 + 4 + 4 = 9px */
  left: -4px;
  right: -4px;
  z-index: 10;
  cursor: col-resize;
  /*background: rgba(255, 0, 0, 0.2); *//* 热区位置 */
}

/* 悬停或拖动时高亮 */
.resizer:hover, .reader-layout.resizing .resizer {
  background: #1677ff; /* 变蓝 */
  /* 注意：不要在这里改 width，否则布局会抖动 */
}

/* 3. 阅读器：自动填满剩余空间 */
.layout-viewer {
  flex: 1; 
  min-width: 0; /* 关键：防止 Flex 子项内容溢出导致布局崩坏 */

}

/* --- 关键优化 --- */
/* 当拖动时，在全屏覆盖一个透明层，防止鼠标滑过 iframe 时事件丢失 */
.iframe-shield {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  z-index: 9999;
  cursor: col-resize;
  background: transparent;
}
</style>