<script setup lang="ts">
import { ref, watch, nextTick,computed } from 'vue'
import type { TocItem } from '@/composables/useReader'

const props = defineProps<{
  item: TocItem
  activeHref: string
  level?: number
  onSelect?: (href: string) => void
}>()

const emit = defineEmits<{
  (e: 'select', href: string): void
}>()

const level = props.level ?? 0

function isInActivePath(
  item: TocItem,
  activeHref: string
): boolean {
  if (item.href === activeHref) return true
  if (!item.subitems) return false
  return item.subitems.some(child =>
    isInActivePath(child, activeHref)
  )
}

const shouldExpand = computed(() =>
  isInActivePath(props.item, props.activeHref)
)

const isActive = computed(() =>
  props.item.href === props.activeHref
)

const hasChildren = computed(
  () => props.item.subitems && props.item.subitems.length > 0
)

const expanded = computed(() =>
  props.activeHref.startsWith(props.item.href)
)

const elRef = ref<HTMLElement | null>(null)

watch(
  () => props.activeHref,
  async () => {
    if (props.item.href === props.activeHref) {
      await nextTick()
      elRef.value?.scrollIntoView({
        block: 'nearest',
        behavior: 'smooth'
      })
    }
  },
  { immediate: true }
)

</script>

<template>
  <div  ref="elRef"
        class="toc-item"
        :class="{ active: item.href === activeHref }"
        :style="{ paddingLeft: `${(level ?? 0) * 16 + 12}px` }"
        @click="onSelect?.(item.href)"
        >

    <span
        v-if="hasChildren"
        class="arrow"
        :class="{ open: expanded }"
    >
        ▶
    </span>
    
    <div
      class="toc-label"
      :class="{ active: isActive }"
      :style="{ paddingLeft: `${level * 16 + 12}px` }"
      @click="emit('select', item.href)"
    >
      {{ item.label }}
    </div>

    <!-- 只在“路径上”才展开子目录 -->
    <transition name="toc-expand">
        <div
            v-if="hasChildren && expanded"
            class="toc-children"
        >
            <TocItem
            v-for="child in item.subitems"
            :key="child.href"
            :item="child"
            :activeHref="activeHref"
            :level="(level ?? 0) + 1"
            :onSelect="onSelect"
            />
        </div>
    </transition>


  </div>
</template>

<style scoped>
.toc-label {
  line-height: 1.6;
  cursor: pointer;
  font-size: 14px;
  color: #444;
}

.toc-label:hover {
  background: #f5f5f5;
}

.toc-label.active {
  color: #1677ff;
  font-weight: 600;
  background: #e6f0ff;
}

/* 子目录容器 */
.toc-children {
  overflow: hidden;
}

/* 展开进入 */
.toc-expand-enter-from,
.toc-expand-leave-to {
  max-height: 0;
  opacity: 0;
}

/* 展开完成 */
.toc-expand-enter-to,
.toc-expand-leave-from {
  max-height: 1000px; /* 足够大的值 */
  opacity: 1;
}

/* 过渡时长 */
.toc-expand-enter-active,
.toc-expand-leave-active {
  transition:
  max-height 0.3s cubic-bezier(0.4, 0, 0.2, 1),
  opacity 0.2s ease;
}

.arrow {
  display: inline-block;
  margin-right: 6px;
  font-size: 12px;
  transition: transform 0.2s ease;
}

.arrow.open {
  transform: rotate(90deg);
}


</style>
