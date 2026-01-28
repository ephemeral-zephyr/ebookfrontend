<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  title: string
  activeHref: string
  progress: number
}>()

const emit = defineEmits(['prev', 'next'])

const progressPercent = computed(() => (props.progress * 100).toFixed(2) + '%')
</script>

<template>
  <div class="main-content">
    
    <div class="main-header">
      <div class="book-tab">
        <span>{{ title }}</span>
        <span class="close-btn">×</span>
      </div>
      <div class="breadcrumbs">{{ activeHref }}</div>
    </div>

    <div class="reader-wrapper">
      <div class="nav-trigger left" @click="emit('prev')"></div>
      
      <div id="viewer"></div>
      
      <div class="nav-trigger right" @click="emit('next')"></div>
    </div>

    <div class="main-footer">
      <div class="footer-info">{{ activeHref }}</div>
      <div class="footer-progress">{{ progressPercent }}</div>
    </div>
  </div>
</template>

<style scoped>
.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: #fff;
  position: relative;
}
.reader-wrapper {
  flex: 1;
  position: relative;
  overflow: hidden;
  padding: 20px 40px; 
}
#viewer {
  width: 100%;
  height: 100%;
}
.nav-trigger {
  position: absolute;
  top: 0; bottom: 0;
  width: 80px;
  z-index: 5;
  cursor: pointer;
}
.nav-trigger.left { left: 0; }
.nav-trigger.right { right: 0; }

/* Header & Footer 样式保持之前的即可 */
.main-header { height: 64px; border-bottom: 1px solid #eee; display: flex; flex-direction: column; }
.book-tab { height: 32px; padding: 0 16px; display: inline-flex; align-items: center; border-right: 1px solid #eee; font-size: 12px; }
.breadcrumbs { flex: 1; display: flex; align-items: center; padding-left: 16px; color: #999; font-size: 12px; }
.main-footer { height: 28px; border-top: 1px solid #eee; display: flex; justify-content: space-between; align-items: center; padding: 0 16px; font-size: 11px; color: #999; }
</style>