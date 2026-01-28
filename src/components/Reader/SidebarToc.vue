<script setup lang="ts">
import TocItem from '@/components/Reader/TocItem.vue'
import type { TocItem as TocItemType } from '@/composables/types'

defineProps<{
  toc: TocItemType[]
  activeHref: string
}>()

const emit = defineEmits<{
  (e: 'select', href: string): void
}>()
</script>

<template>
  <div class="sidebar-toc">
    <div class="panel-header">目录</div>
    <div class="toc-scroll-area" v-if="toc.length">
      <TocItem
        v-for="item in toc"
        :key="item.href"
        :item="item"
        :activeHref="activeHref"
        @select="emit('select', $event)"
      />
    </div>
    <div v-else class="empty-toc">加载中...</div>
  </div>
</template>

<style scoped>
.sidebar-toc {
  height: 100%;       /* 跟随父组件高度 */
  display: flex;      /* 内部也用 Flex 纵向排列 */
  flex-direction: column;
  background: #fff;
  border-right: 1px solid #eee;
}

.panel-header {
  flex: 0 0 48px;     /* 固定高度 48px */
  display: flex;
  align-items: center;
  padding-left: 16px;
  border-bottom: 1px solid #eee;
}

.toc-scroll-area {
  flex: 1;            /* 占满剩余高度 */
  overflow-y: auto;   /* 核心：只有这里会出现垂直滚动条 */
  padding: 8px 0;
}
.empty-toc {
  padding: 20px;
  color: #999;
  text-align: center;
}
</style>