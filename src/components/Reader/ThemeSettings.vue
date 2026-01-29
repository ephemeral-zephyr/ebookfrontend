<script setup lang="ts">
import type { Ref } from 'vue'

// 接收父组件传来的 Ref
const props = defineProps<{
  theme: Ref<'light' | 'sepia' | 'dark'>
  fontSize: Ref<number>
  fontFamily: Ref<string>
}>()

// 调整字号逻辑
const changeSize = (delta: number) => {
  const newVal = props.fontSize.value + delta
  // 限制范围 50% - 200%
  if (newVal >= 50 && newVal <= 200) {
    props.fontSize.value = newVal
  }
}

// 切换字体
const setFont = (font: string) => {
  // @ts-ignore: 简化类型检查，实际项目中可以定义更严格的类型
  props.fontFamily.value = font
}
</script>

<template>
  <div class="theme-settings">
    
    <div class="settings-group">
      <h3>背景颜色</h3>
      <div class="color-options">
        <div 
          class="color-circle light" 
          :class="{ active: theme.value === 'light' }"
          @click="theme.value = 'light'"
        ></div>
        <div 
          class="color-circle sepia" 
          :class="{ active: theme.value === 'sepia' }"
          @click="theme.value = 'sepia'"
        ></div>
        <div 
          class="color-circle dark" 
          :class="{ active: theme.value === 'dark' }"
          @click="theme.value = 'dark'"
        ></div>
      </div>
    </div>
    
    <div class="settings-group">
      <h3>字号大小</h3>
      <div class="control-row">
        <button class="btn" @click="changeSize(-10)">A-</button>
        <span class="val">{{ fontSize.value }}%</span>
        <button class="btn" @click="changeSize(10)">A+</button>
      </div>
    </div>

    <div class="settings-group">
      <h3>字体</h3>
      <div class="control-row">
        <button 
          class="btn text-btn" 
          :class="{ active: fontFamily.value === 'default' }"
          @click="setFont('default')"
        >默认</button>
        <button 
          class="btn text-btn" 
          :class="{ active: fontFamily.value === 'serif' }"
          style="font-family: serif;"
          @click="setFont('serif')"
        >宋体</button>
        <button 
          class="btn text-btn" 
          :class="{ active: fontFamily.value === 'sans' }"
          style="font-family: sans-serif;"
          @click="setFont('sans')"
        >黑体</button>
      </div>
    </div>

  </div>
</template>

<style scoped>
.theme-settings {
  padding: 20px;
  height: 100%;
  overflow-y: auto;
}

.settings-group {
  margin-bottom: 24px;
}

.settings-group h3 {
  font-size: 14px;
  color: #666;
  margin-bottom: 12px;
  font-weight: normal;
}

/* 颜色选择器 */
.color-options {
  display: flex;
  gap: 16px;
}
.color-circle {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  cursor: pointer;
  border: 2px solid transparent;
  transition: all 0.2s;
  box-shadow: 0 2px 6px rgba(0,0,0,0.1);
}
.color-circle:hover { transform: scale(1.05); }
.color-circle.active { border-color: #1677ff; transform: scale(1.1); }

.light { background: #fff; border: 1px solid #eee; }
.sepia { background: #f4ecd8; }
.dark  { background: #333; }

/* 按钮行 */
.control-row {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #f5f5f5;
  padding: 4px;
  border-radius: 8px;
}

.btn {
  flex: 1;
  border: none;
  background: #fff;
  height: 32px;
  border-radius: 6px;
  cursor: pointer;
  color: #333;
  font-size: 14px;
  box-shadow: 0 1px 2px rgba(0,0,0,0.05);
  transition: all 0.2s;
}
.btn:hover { background: #fff; color: #1677ff; }
.btn:active { background: #f0f0f0; }

.val {
  min-width: 48px;
  text-align: center;
  font-weight: bold;
  font-size: 14px;
  color: #333;
}

/* 字体文字按钮特定样式 */
.text-btn.active {
  background: #1677ff;
  color: #fff;
}
</style>