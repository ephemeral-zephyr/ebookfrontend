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

// 2. 键盘事件监听（全局控制）
const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'ArrowRight') reader.next()
  if (e.key === 'ArrowLeft') reader.prev()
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
    
    <SidebarIcons />

    <SidebarToc 
      :toc="reader.toc.value"
      :activeHref="reader.activeHref.value"
      @select="reader.goTo"
    />

    <EpubViewer 
      :title="'弱传播.epub'" 
      :activeHref="reader.activeHref.value"
      :progress="reader.progress.value"
      @prev="reader.prev"
      @next="reader.next"
      @resize="reader.resize"
    />
    
  </div>
</template>

<style scoped>
.reader-layout {
  display: flex;
  width: 100%;
  height: 100vh;
  overflow: hidden;
  background-color: #f7f7f7;
}
</style>