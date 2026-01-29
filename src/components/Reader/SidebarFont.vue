<script setup lang="ts">
import type { Ref } from 'vue'

const props = defineProps<{
  fontSize: Ref<number>
  fontFamily: Ref<string>
  lineHeight: Ref<number>
}>()

// 调整字号
const changeSize = (delta: number) => {
  const v = props.fontSize.value + delta
  if (v >= 50 && v <= 200) props.fontSize.value = v
}

// 调整行高
const setLineHeight = (val: number) => {
  props.lineHeight.value = val
}
</script>

<template>
  <div class="sidebar-font">
    
    <div class="control-group">
      <div class="label">字号</div>
      <div class="control-bar">
        <button class="btn minus" @click="changeSize(-10)">A-</button>
        <span class="value">{{ fontSize.value }}%</span>
        <button class="btn plus" @click="changeSize(10)">A+</button>
      </div>
    </div>

    <div class="control-group">
      <div class="label">字体</div>
      <div class="font-list">
        <div 
          class="font-item" 
          :class="{ active: fontFamily.value === 'default' }"
          @click="fontFamily.value = 'default'"
        >默认</div>
        <div 
          class="font-item serif" 
          :class="{ active: fontFamily.value === 'serif' }"
          @click="fontFamily.value = 'serif'"
        >宋体</div>
        <div 
          class="font-item sans" 
          :class="{ active: fontFamily.value === 'sans' }"
          @click="fontFamily.value = 'sans'"
        >黑体</div>
      </div>
    </div>

    <div class="control-group">
      <div class="label">间距</div>
      <div class="control-bar line-height-bar">
        <button 
          class="btn icon-btn" 
          :class="{ active: lineHeight.value === 1.4 }" 
          @click="setLineHeight(1.4)" 
          title="紧凑"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
        </button>
        <button 
          class="btn icon-btn" 
          :class="{ active: lineHeight.value === 1.6 }" 
          @click="setLineHeight(1.6)"
          title="适中"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h16M4 12h16M4 19h16"/></svg>
        </button>
        <button 
          class="btn icon-btn" 
          :class="{ active: lineHeight.value === 2.0 }" 
          @click="setLineHeight(2.0)"
          title="宽松"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16M4 12h16M4 20h16"/></svg>
        </button>
      </div>
    </div>

  </div>
</template>

<style scoped>
.sidebar-font { padding: 20px; }
.control-group { margin-bottom: 24px; }
.label { font-size: 14px; color: #999; margin-bottom: 8px; }

/* 通用控制条 */
.control-bar {
  display: flex;
  align-items: center;
  background: #f5f5f5;
  border-radius: 8px;
  padding: 4px;
}

.btn {
  flex: 1;
  border: none;
  background: #fff;
  height: 36px;
  cursor: pointer;
  border-radius: 6px;
  font-size: 14px;
  color: #333;
  box-shadow: 0 1px 2px rgba(0,0,0,0.05);
  transition: all 0.2s;
}
.btn:hover { color: #1677ff; }
.btn:active { background: #e6f4ff; }
.btn.active { background: #1677ff; color: #fff; }

.value { width: 60px; text-align: center; font-weight: bold; color: #333; }

/* 字体列表 */
.font-list { display: flex; flex-direction: column; gap: 8px; }
.font-item {
  padding: 10px;
  background: #f9f9f9;
  border-radius: 8px;
  text-align: center;
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.2s;
}
.font-item:hover { background: #f0f0f0; }
.font-item.active { border-color: #1677ff; color: #1677ff; background: #e6f4ff; }
.serif { font-family: serif; }
.sans { font-family: sans-serif; }

/* 行高图标微调 */
.icon-btn { display: flex; align-items: center; justify-content: center; }
.line-height-bar { gap: 8px; background: transparent; padding: 0; }
.line-height-bar .btn { flex: 0 0 48px; }
</style>