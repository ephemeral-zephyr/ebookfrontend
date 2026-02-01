<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { debounce } from 'lodash-es'
import SelectionMenu from '@/components/Reader/SelectionMenu.vue'


// 1. 定义 Props 接口，增加 locationReady
const props = defineProps<{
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

const emit = defineEmits(['prev', 'next', 'resize', 'close','select-color', 'menu-close','copy','delete','edit-note'])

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
})

onBeforeUnmount(() => {
  if (resizeObserver) resizeObserver.disconnect()
  
  // 4. 【新增】移除监听，防止内存泄漏
  window.removeEventListener('keydown', onKeyDown)
})

onBeforeUnmount(() => {
  if (resizeObserver) resizeObserver.disconnect()
})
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
      />
    </div>

    <div class="main-footer">
      <div class="footer-info">{{ activeHref }}</div>
      
      <div class="footer-progress">
        <span v-if="!locationsReady" style="color: #999; font-size: 10px;">
          加载中...
        </span>
        <span v-else>
          {{ progressPercent }}
        </span>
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
  background: #fff;
  position: relative;
  min-width: 0;
  overflow: hidden;
}

.main-header {
  flex: 0 0 64px;     /* 固定顶部高度 */
  height: 64px; 
  border-bottom: 1px solid #eee; 
  display: flex; 
  flex-direction: column;
}

.main-footer { 
  flex: 0 0 28px; /* 固定高度 */
  height: 28px; 
  border-top: 1px solid #eee; 
  display: flex; 
  justify-content: space-between; /* 左右分布 */
  align-items: center; 
  padding: 0 16px; 
  font-size: 11px; 
  color: #999; 
  background: #fafafa;
}

.footer-pagination {
  font-family: Consolas, Monaco, monospace; /* 数字用等宽字体更好看 */
  font-weight: 500;
  color: #666;
}

/* 简单的 loading 动画 */
.loading-icon {
  display: inline-block;
  width: 8px;
  height: 8px;
  border: 1px solid #999;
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
  /* 这能防止右侧文字被滚动条挤压或遮挡 */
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
  padding: 0 8px 0 16px; /* 右侧 padding 减小，给按钮腾位置 */
  display: inline-flex; 
  align-items: center; 
  border-right: 1px solid #eee; 
  font-size: 12px; 
  background: #fff; /* 模拟标签页背景 */
  position: relative;
}

.book-title {
  max-width: 200px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-right: 8px;
  font-weight: 500;
  color: #333;
}

/* 3. 关闭按钮样式 */
.close-btn {
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%; /* 圆形按钮 */
  cursor: pointer;
  color: #999;
  font-size: 14px;
  line-height: 1;
  transition: all 0.2s;
}

.close-btn:hover {
  background-color: #ff4d4f; /* 悬停变红 */
  color: #fff;
}
.breadcrumbs { flex: 1; display: flex; align-items: center; padding-left: 16px; color: #999; font-size: 12px; }

</style>