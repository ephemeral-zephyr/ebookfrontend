<script setup lang="ts">
import { computed } from 'vue'
import type { Ref } from 'vue' // 引入 Ref 类型
import TocItem from '@/components/Reader/TocItem.vue'
import ThemeSettings from '@/components/Reader/ThemeSettings.vue'
import type { TocItem as TocItemType } from '@/composables/types'

const props = defineProps<{
  toc: TocItemType[]
  activeHref: string
  currentTab: string
  // 新增接收的 Props (注意类型是 Ref)
  theme: Ref<'light' | 'sepia' | 'dark'>
  fontSize: Ref<number>
  fontFamily: Ref<string>
}>()

const emit = defineEmits<{
  (e: 'select', href: string): void
}>()

const panelTitle = computed(() => {
  if (props.currentTab === 'theme') return '阅读设置'
  return '目录'
})
</script>

<template>
  <div class="sidebar-container">
    <div class="panel-header">{{ panelTitle }}</div>

    <div v-if="currentTab === 'toc'" class="toc-scroll-area">
      <template v-if="toc.length">
        <TocItem
          v-for="item in toc"
          :key="item.href"
          :item="item"
          :activeHref="activeHref"
          @select="emit('select', $event)"
        />
      </template>
      <div v-else class="empty-toc">加载中...</div>
    </div>

    <ThemeSettings 
      v-else-if="currentTab === 'theme'" 
      :theme="theme"
      :fontSize="fontSize"
      :fontFamily="fontFamily"
    />
    
  </div>
</template>

<style scoped>
/* 样式保持不变 */
.sidebar-container {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #fff;
  border-right: 1px solid #eee;
  overflow: hidden; 
}
.panel-header {
  flex: 0 0 48px;
  display: flex;
  align-items: center;
  padding-left: 16px;
  border-bottom: 1px solid #eee;
  font-weight: 600;
  color: #333;
}
.toc-scroll-area {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}
.empty-toc {
  padding: 20px;
  color: #999;
  text-align: center;
}
</style>