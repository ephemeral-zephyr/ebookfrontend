<script setup lang="ts">
import { ref, h, watch } from 'vue'
import type { FontFamilyVal } from '@/composables/types'

// 1. 修改 Props 定义为普通类型 (接收数值)
const props = defineProps<{
  fontSize: number
  fontFamily: FontFamilyVal
  lineHeight: number
  fontWeight: number
  viewMode: 'single' | 'double'
}>()

// 2. 定义更新事件
const emit = defineEmits<{
  (e: 'update:fontSize', val: number): void
  (e: 'update:lineHeight', val: number): void
  (e: 'update:fontWeight', val: number): void
  (e: 'update:viewMode', val: 'single' | 'double'): void
  (e: 'update:fontFamily', val: FontFamilyVal): void
}>()

const activeScope = ref<'book' | 'global'>('book')
const isPanelOpen = ref(true)

// --- 字号输入框逻辑 ---

// 本地字号变量 (用于绑定输入框)
const localFontSize = ref(props.fontSize)

// 监听父组件传入的 fontSize 变化 (比如点击按钮改变时)，同步到输入框
watch(() => props.fontSize, (newVal) => {
  localFontSize.value = newVal
})

// 处理输入确认 (回车或失去焦点)
const handleInputConfirm = () => {
  let val = Number(localFontSize.value)
  
  // 校验：非数字或为空时，恢复原值
  if (Number.isNaN(val)) {
    localFontSize.value = props.fontSize
    return
  }

  // 校验：范围限制 14 - 28
  if (val < 14) val = 14
  if (val > 28) val = 28
  
  // 更新本地显示并通知父组件
  localFontSize.value = val
  if (val !== props.fontSize) {
    emit('update:fontSize', val)
  }
}

// --- 按钮逻辑 (改为触发事件) ---

// 按钮调整字号
const changeSize = (delta: number) => {
  const v = props.fontSize + delta
  if (v >= 14 && v <= 28) {
    emit('update:fontSize', v)
  }
}
// 重置字号
const resetSize = () => emit('update:fontSize', 16)



// 调整行高
const changeLineHeight = (delta: number) => {
  const v = parseFloat((props.lineHeight + delta).toFixed(1))
  if (v >= 1.0 && v <= 8.0) {
    emit('update:lineHeight', v)
  }
}
const resetLineHeight = () => emit('update:lineHeight', 1.6)

// --- 3. 修改核心：字重逻辑 ---
const changeWeight = (delta: number) => {
  const v = props.fontWeight + delta
  // 范围限制 100 - 900
  if (v >= 100 && v <= 900) {
    emit('update:fontWeight', v)
  }
}

// 重置为 400
const resetWeight = () => emit('update:fontWeight', 400)

// 3. 视图切换逻辑：直接转发事件
// 为了配合 v-model，我们需要处理一下 select 的 change 事件，或者使用 computed
// 这里使用最简单的方式：监听 DOM 事件并 emit

const onSelectView = (e: Event) => {
  const target = e.target as HTMLSelectElement
  emit('update:viewMode', target.value as 'single' | 'double')
}

// 4. 字体选择逻辑：直接转发事件
const onSelectFont = (e: Event) => {
  const target = e.target as HTMLSelectElement
  emit('update:fontFamily', target.value as FontFamilyVal)
}

// --- 图标定义 (保持不变) ---
const ResetIcon = () => h('svg', {
  xmlns: 'http://www.w3.org/2000/svg',
  width: 14, height: 14, viewBox: '0 0 24 24',
  fill: 'none', stroke: 'currentColor',
  'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
}, [
  h('path', { d: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74-2.74L3 12' }),
  h('path', { d: 'M3 5v7h7' })
])

const ArrowIcon = () => h('svg', {
  xmlns: 'http://www.w3.org/2000/svg',
  width: 12, height: 12, viewBox: '0 0 24 24',
  fill: 'none', stroke: 'currentColor',
  'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
}, [
  h('polyline', { points: '6 9 12 15 18 9' })
])
</script>

<template>
  <div class="sidebar-font">
    
    <div class="header-area">
      <div class="main-title">排版</div>
      <div class="scope-tabs">
        <div class="tab-item" :class="{ active: activeScope === 'book' }" @click="activeScope = 'book'">书籍</div>
        <div class="tab-item" :class="{ active: activeScope === 'global' }" @click="activeScope = 'global'">全局</div>
      </div>
    </div>

    <div class="panel-toggle" @click="isPanelOpen = !isPanelOpen">
      <span class="panel-label">排版设置</span>
      <component :is="ArrowIcon" class="arrow-icon" :class="{ rotated: !isPanelOpen }" />
    </div>

    <div class="settings-content" v-show="isPanelOpen">
      
      <div class="setting-row">
        <label>视图</label>
        <div class="control-box">
          <select 
            :value="viewMode" 
            @change="onSelectView"
            class="styled-select"
          >
            <option value="single">单页模式</option>
            <option value="double">双页模式</option>
          </select>
        </div>
      </div>

      <div class="setting-row">
        <label>字体</label>
        <div class="control-box">
          <select 
            :value="fontFamily" 
            @change="onSelectFont"
            class="styled-select"
            style="width: 100px;" 
          >
            <option value="default">默认字体</option>
            <option value="hei">黑体 (无衬线)</option>
            <option value="song">宋体 (衬线)</option>
            <option value="kai">楷体</option>
          </select>
        </div>
      </div>

      <div class="setting-row">
        <label>字号</label>
        <div class="control-group font-size-group">
          <button class="btn-step" @click="changeSize(-1)">-</button>
          
          <input 
            type="number" 
            class="styled-input font-size-input"
            v-model="localFontSize" 
            @blur="handleInputConfirm"
            @keydown.enter="handleInputConfirm"
          >
          
          <button class="btn-step" @click="changeSize(1)">+</button>
          <button class="btn-reset" @click="resetSize" title="重置">
            <component :is="ResetIcon" />
          </button>
        </div>
      </div>

      
      <div class="setting-row">
        <label>字重</label>
        <div class="control-group">
          <button class="btn-step" @click="changeWeight(-100)">-</button>
          <span class="value-display">{{ fontWeight }}</span>
          <button class="btn-step" @click="changeWeight(100)">+</button>
          <button class="btn-reset" @click="resetWeight" title="重置">
            <component :is="ResetIcon" />
          </button>
        </div>
      </div>

      <div class="setting-row">
        <label>行高</label>
        <div class="control-group">
          <button class="btn-step" @click="changeLineHeight(-0.1)">-</button>
          <span class="value-display">{{ lineHeight }}</span>
          <button class="btn-step" @click="changeLineHeight(0.1)">+</button>
          <button class="btn-reset" @click="resetLineHeight" title="重置">
            <component :is="ResetIcon" />
          </button>
        </div>
      </div>

    </div>
  </div>
</template>

<style scoped>
/* 保持原有基础样式 */
.sidebar-font { 
  height: 100%; 
  /* background: #fff; <-- 删除 */
  background: var(--surface-bg); /* ✅ 跟随主题 */
  display: flex; 
  flex-direction: column; 
  font-size: 13px; 
  /* color: #333; <-- 删除 */
  color: var(--text-primary); /* ✅ */
}

.header-area { 
  padding: 16px 16px 0 16px; 
  /* border-bottom: 1px solid #f0f0f0; <-- 删除 */
  border-bottom: 1px solid var(--border-color); /* ✅ */
}

.main-title { 
  font-size: 16px; 
  font-weight: 600; 
  margin-bottom: 12px; 
  color: var(--text-primary); /* ✅ */
}

.scope-tabs { display: flex; gap: 20px; }

.tab-item { 
  padding-bottom: 8px; 
  cursor: pointer; 
  /* color: #999; <-- 删除 */
  color: var(--text-secondary); /* ✅ */
  font-weight: 500; 
  border-bottom: 2px solid transparent; 
  transition: all 0.2s; 
}

.tab-item.active { 
  /* color: #333; */
  color: var(--text-primary); /* ✅ */
  /* border-bottom-color: #333; */
  border-bottom-color: var(--text-primary); /* ✅ */
}

.panel-toggle { 
  display: flex; 
  align-items: center; 
  justify-content: space-between; 
  padding: 12px 16px; 
  /* background: #fafafa; <-- 删除 */
  background: var(--hover-bg); /* ✅ 折叠面板背景 */
  cursor: pointer; 
  /* border-bottom: 1px solid #eee; <-- 删除 */
  border-bottom: 1px solid var(--border-color); /* ✅ */
  user-select: none; 
}

.panel-label { 
  font-weight: 600; 
  font-size: 13px; 
  /* color: #555; <-- 删除 */
  color: var(--text-primary); /* ✅ */
}

.arrow-icon { 
  transition: transform 0.2s; 
  /* color: #999; */
  color: var(--text-secondary); /* ✅ */
  transform-origin: center; 
}
.arrow-icon.rotated { transform: rotate(180deg); }

.settings-content { 
  padding: 16px; 
  display: flex; 
  flex-direction: column; 
  gap: 20px; 
}

.setting-row { 
  display: flex; 
  align-items: center; 
  justify-content: space-between; 
  height: 32px; 
}
.setting-row label { 
  /* color: #666; */
  color: var(--text-secondary); /* ✅ */
  font-size: 13px; 
  min-width: 60px; 
}

.control-box, .control-group { 
  display: flex; 
  align-items: center; 
  justify-content: flex-end; 
  flex: 1; 
}

/* 下拉框样式 */
.styled-select { 
  width: 100px; 
  height: 28px; 
  /* border: 1px solid #ddd; */
  border: 1px solid var(--border-color); /* ✅ */
  border-radius: 4px; 
  /* color: #333; */
  color: var(--text-primary); /* ✅ */
  padding: 0 4px; 
  outline: none; 
  /* background: #fff; */
  background: var(--surface-bg); /* ✅ */
  font-size: 12px; 
  cursor: pointer; 
}
.styled-select:focus { border-color: #1677ff; }

/* 输入框样式 */
.styled-input { 
  width: 98px; 
  height: 26px; 
  /* border: 1px solid #ddd; */
  border: 1px solid var(--border-color); /* ✅ */
  border-radius: 4px; 
  padding: 0 8px; 
  /* color: #333; */
  color: var(--text-primary); /* ✅ */
  font-size: 12px; 
  outline: none; 
  /* background: #fff; */
  background: var(--surface-bg); /* ✅ */
}
.styled-input:read-only { 
  /* background: #f9f9f9; */
  background: var(--hover-bg); /* ✅ 只读背景 */
  /* color: #666; */
  color: var(--text-secondary); /* ✅ */
}

.control-group { gap: 4px; }

/* 步进按钮样式 */
.btn-step { 
  width: 24px; 
  height: 24px; 
  display: flex; 
  align-items: center; 
  justify-content: center; 
  /* border: 1px solid #ddd; */
  border: 1px solid var(--border-color); /* ✅ */
  /* background: #fff; */
  background: var(--surface-bg); /* ✅ */
  border-radius: 4px; 
  cursor: pointer; 
  /* color: #555; */
  color: var(--text-secondary); /* ✅ */
  transition: all 0.1s; 
}
.btn-step:hover { 
  /* background: #f0f0f0; */
  background: var(--hover-bg); /* ✅ */
  /* border-color: #ccc; */
  border-color: var(--text-secondary); /* ✅ */
  color: var(--text-primary);
}
.btn-step:active { 
  /* background: #e5e5e5; */
  background: var(--active-bg); /* ✅ */
}

.value-display { 
  width: 40px; 
  text-align: center; 
  font-variant-numeric: tabular-nums; 
  font-size: 12px; 
  font-weight: 500; 
  /* color: #333; */
  color: var(--text-primary); /* ✅ */
}

/* 重置按钮 */
.btn-reset { 
  width: 24px; 
  height: 24px; 
  border: none; 
  background: transparent; 
  /* color: #999; */
  color: var(--text-secondary); /* ✅ */
  cursor: pointer; 
  display: flex; 
  align-items: center; 
  justify-content: center; 
  margin-left: 4px; 
  border-radius: 4px; 
  padding: 0; 
}
.btn-reset:hover { 
  /* background: #f0f0f0; */
  background: var(--hover-bg); /* ✅ */
  /* color: #666; */
  color: var(--text-primary); /* ✅ */
}

/* --- 字号输入框样式 --- */
.font-size-group .styled-input.font-size-input {
  width: 40px; 
  text-align: center; 
  padding: 0 4px;
}
.font-size-input::-webkit-outer-spin-button,
.font-size-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}
.font-size-input:focus {
  border-color: #1677ff;
}
</style>