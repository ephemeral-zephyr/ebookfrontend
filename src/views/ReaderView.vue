<script setup lang="ts">
import { onMounted, onBeforeUnmount, computed } from 'vue'
import { useReader } from '@/composables/useReader'
import TocItem from '@/components/TocItem.vue'
import ReadingSettings from '@/components/ReadingSettings.vue'

const reader = useReader({
  bookId: 1,
  bookUrl: '/books/demo.epub'
})

const {
  fontFamily,
  lineHeight,
  theme,
  applyReadingStyle
} = reader


const tocList = computed(() => reader.toc.value)

const progressPercent = computed(() => {
  return (reader.progress.value * 100).toFixed(2)
})

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'ArrowRight') reader.next()
  if (e.key === 'ArrowLeft') reader.prev()
}

const onClick = (e: MouseEvent) => {
  const x = e.clientX
  const w = window.innerWidth
  if (x < w * 0.3) reader.prev()
  else if (x > w * 0.7) reader.next()
}


onMounted(() => {
  reader.init('viewer')
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})

const onFontFamilyChange = (f: 'default' | 'serif' | 'sans') => {
  console.log('PARENT receive font:', f)
  reader.fontFamily.value = f
  reader.applyReadingStyle()
}

</script>

<template>
  <div class="toc" v-if="tocList.length">
    <TocItem
      v-for="item in tocList"
      :key="item.href"
      :item="item"
      :activeHref="reader.activeHref.value"
      @select="reader.goTo"
    />
  </div>

  <div class="reader" @click="onClick">
    <div id="viewer"></div>

    <div class="toolbar">
      <button @click.stop="reader.prev">上一页</button>
      <button @click.stop="reader.next">下一页</button>
      <span>{{ progressPercent }}%</span>
    </div>
  </div>
<!-- 
  <ReadingSettings
    :font-family="fontFamily"
    :line-height="lineHeight"
    :theme="theme"
    @update:fontFamily="fontFamily = $event"
    @update:lineHeight="lineHeight = $event"
    @update:theme="theme = $event"
  />
-->
  <ReadingSettings
    :fontFamily="reader.fontFamily.value"
    :line-height="lineHeight"
    :theme="theme"
    @update:fontFamily="onFontFamilyChange"
    @update:lineHeight="lineHeight = $event"
    @update:theme="theme = $event"
  />
</template>

<style scoped>

.reader {
  height: 100vh;
  display: flex;
  flex-direction: column;
}

#viewer {
  flex: 1;
  overflow: hidden;
}

.toc {
  max-height: 240px;
  overflow-y: auto;
  border-bottom: 1px solid #eee;
}

.toc-item {
  padding: 6px 12px;
  cursor: pointer;
  font-size: 14px;
  color: #444;
}

.toc-item:hover {
  background: #f5f5f5;
}

.toc-item.active {
  background: #e6f0ff;
  color: #1677ff;
  font-weight: 600;
}

</style>