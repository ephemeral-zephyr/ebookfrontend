<script setup lang="ts">
import { ref, watch, computed,nextTick } from 'vue'
import type { TocItem } from '@/composables/types'

const props = defineProps<{
  item: TocItem
  activeHref: string
  level?: number
}>()

const emit = defineEmits<{
  (e: 'select', href: string): void
}>()

// 递归检查函数：检查某个项目或其子项是否匹配当前 href
function isNodeActive(item: TocItem, activeHref: string): boolean {
  if (!activeHref) return false
  // 基础匹配：去掉锚点后相等
  if (item.href.split('#')[0] === activeHref.split('#')[0]) return true
  
  // 递归检查子项
  if (item.subitems && item.subitems.length > 0) {
    return item.subitems.some(child => isNodeActive(child, activeHref))
  }
  return false
}

const currentLevel = computed(() => props.level ?? 0)
const hasChildren = computed(() => props.item.subitems && props.item.subitems.length > 0)
// TocItem.vue 内部
// TocItem.vue
// 1. 当前项是否直接高亮
const isActive = computed(() => {
  return props.item.href.split('#')[0] === props.activeHref.split('#')[0]
})

// 内部状态：记录用户是否手动切换过展开/收起
const isManualExpanded = ref<boolean | null>(null)

// 最终显示的展开状态
// 2. 当前项是否应该展开（自己是激活项，或者子孙是激活项）
const isExpanded = computed(() => {
  if (isManualExpanded.value !== null) return isManualExpanded.value
  return isNodeActive(props.item, props.activeHref)
})

// 点击箭头切换状态
const toggleExpand = (e: Event) => {
  e.stopPropagation() // 阻止冒泡，避免触发跳转
  isManualExpanded.value = !isExpanded.value
}

// --- 自动滚动逻辑 ---
const elRef = ref<HTMLElement | null>(null)
watch(
  () => props.activeHref,
  async (newHref) => {
    // 使用我们之前优化的匹配逻辑
    if (isActive.value) { 
      await nextTick()
      elRef.value?.scrollIntoView({
        block: 'nearest',
        behavior: 'smooth'
      })
    }
  },
  { immediate: true } // 必须确保这一行存在
)

const handleSelect = (href: string) => {
  emit('select', href)
}


</script>

<template>

  <div ref="elRef" class="toc-item-container">
    <div
      class="toc-label"
      :class="{ active: isActive }"
      :style="{ paddingLeft: `${currentLevel * 16 + 12}px` }"
      @click="handleSelect(item.href)"
    >
      <span 
        v-if="hasChildren" 
        class="arrow-container" 
        @click.stop="toggleExpand"
      >
        <span class="arrow" :class="{ open: isExpanded }">▶</span>
      </span>
      
      <span v-else-if="currentLevel > 0" class="arrow-placeholder"></span>

      <span class="text">{{ item.label }}</span>
    </div>

    <transition name="toc-expand">
      <div v-if="hasChildren && isExpanded" class="toc-children">
        <TocItem
          v-for="child in item.subitems"
          :key="child.href"
          :item="child"
          :activeHref="activeHref"
          :level="currentLevel + 1"
          @select="handleSelect" 
        />
      </div>
    </transition>
  </div>
</template>

<style scoped>
.toc-item-container {
  width: 100%;
}

.toc-label {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  cursor: pointer;
  font-size: 14px;
  /* color: #444; <-- 删除 */
  color: var(--text-primary); /* ✅ 跟随主题文字色 */
  transition: background-color 0.2s, color 0.2s; /* 添加过渡 */
}

.toc-label:hover {
  /* background: #f5f5f5; <-- 删除 */
  background: var(--hover-bg); /* ✅ 跟随主题悬停色 */
}

.toc-label.active {
  /* color: #1677ff; */
  color: var(--active-text); /* ✅ 激活态文字色 */
  /* background: #e6f0ff; */
  background: var(--active-bg); /* ✅ 激活态背景色 */
  font-weight: 600;
}

/* 增加点击区域的容器 */
.arrow-container {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin-right: 4px;
  border-radius: 4px;
  transition: background 0.2s;
}

.arrow-container:hover {
  /* background: rgba(0, 0, 0, 0.05); */
  background: var(--hover-bg); /* ✅ 使用统一的悬停背景 */
}

.arrow {
  font-size: 10px;
  transition: transform 0.2s ease;
  /* color: #999; */
  color: var(--text-secondary); /* ✅ 次要文字颜色 */
}

.arrow.open {
  transform: rotate(90deg);
}

.arrow-placeholder {
  width: 28px; /* 对应 arrow-container 的宽度和 margin */
}

.text {
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 动画效果保持 */
.toc-expand-enter-active, .toc-expand-leave-active {
  transition: max-height 0.3s ease, opacity 0.2s;
  overflow: hidden;
}
.toc-expand-enter-from, .toc-expand-leave-to {
  max-height: 0;
  opacity: 0;
}
.toc-expand-enter-to, .toc-expand-leave-from {
  max-height: 2000px; /* 足够大的高度 */
  opacity: 1;
}
</style>