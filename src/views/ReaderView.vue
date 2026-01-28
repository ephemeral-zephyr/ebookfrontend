<script setup lang="ts">
import { onMounted, onBeforeUnmount, computed } from 'vue'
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
  <div class="reader-layout">
    
    <SidebarIcons class="layout-icons" />

    <SidebarToc 
      class="layout-toc"
      :toc="reader.toc.value"
      :activeHref="reader.activeHref.value"
      @select="reader.goTo"
    />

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
  flex: 0 0 280px; 
  /* 如果你想用百分比，比如占 20%，可以写: flex: 0 0 20%; */
}

/* 3. 阅读器：自动填满剩余空间 */
.layout-viewer {
  flex: 1; 
  min-width: 0; /* 关键：防止 Flex 子项内容溢出导致布局崩坏 */
}
</style>