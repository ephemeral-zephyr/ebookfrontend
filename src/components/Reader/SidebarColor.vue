<script setup lang="ts">
import { computed } from 'vue'
import { useReader } from '@/composables/useReader'

// 1. 不再需要 defineProps 接收 theme，也不需要 defineEmits
// 直接使用 useReader 的单例状态，保证状态同步
const reader = useReader()

// 这里的类型断言是为了让 TS 知道 THEME_LIST 的结构
// 如果 useReaderColor 有导出类型会更好，但这里直接推断即可
const themeList = computed(() => {
  const list = reader.themeList || {} // 兼容之前代码
  // 将对象转换为数组方便 v-for
  return Object.keys(list).map(key => ({
    key,
    // @ts-ignore
    ...list[key]
  }))
})

const currentTheme = reader.theme
const brightness = reader.brightness

// 解析颜色用于预览文字 (辅助函数)
// 将 "!important" 去掉
const cleanColor = (colorStr: string) => colorStr.replace('!important', '').trim()
const switchToCustom = () => {reader.theme.value = 'custom'}
</script>

<template>
  <div class="sidebar-color">
    
    <Teleport to="body">
      <div 
        class="brightness-overlay"
        :style="{ opacity: 1 - (brightness || 1) }"
      ></div>
    </Teleport>

    <div class="control-group">
      <div class="section-header">
        <span class="title">亮度调节</span>
        <span class="value">{{ Math.round((brightness || 1) * 100) }}%</span>
      </div>
      <div class="slider-container">
        <span class="icon-sun-small">🔅</span>
        <input 
          type="range" 
          v-model.number="brightness" 
          min="0.3" 
          max="1" 
          step="0.05"
          class="range-slider"
        >
        <span class="icon-sun-big">🔆</span>
      </div>
    </div>

    <div class="control-group">
      <div class="section-header">
        <span class="title">阅读主题</span>
      </div>
      
      <div class="color-grid">
        <div 
          v-for="t in themeList" 
          :key="t.key"
          class="color-item"
          :class="{ active: currentTheme === t.key }"
          :style="{ 
            backgroundColor: cleanColor(t.body.background),
            color: cleanColor(t.body.color),
            borderColor: currentTheme === t.key ? '#1677ff' : 'transparent' 
          }"
          @click="currentTheme = t.key"
          :title="t.label"
        >
          <span class="preview-text">A</span>
          
          <div v-if="currentTheme === t.key" class="check-badge">
            ✓
          </div>
        </div>
        <div 
          class="color-item custom-btn"
          :class="{ active: reader.theme.value === 'custom' }"
          @click="switchToCustom"
          title="自定义颜色"
        >
          <span class="preview-text">🎨</span>
          <div v-if="reader.theme.value === 'custom'" class="check-badge">✓</div>
        </div>
      </div>
    </div>

    <div v-if="reader.theme.value === 'custom'" class="control-group custom-pickers">
       
       <div class="picker-row">
         <label class="row-label">背景颜色</label>
         <div class="color-input-group">
            <div class="color-swatch-wrapper" :style="{ backgroundColor: reader.customBackgroundColor.value }">
              <input 
                type="color" 
                v-model="reader.customBackgroundColor.value" 
                @input="switchToCustom"
                class="native-color-input"
              >
            </div>
            <span class="hex-code">{{ reader.customBackgroundColor.value.toUpperCase() }}</span>
         </div>
       </div>

       <div class="picker-row">
         <label class="row-label">文字颜色</label>
         <div class="color-input-group">
            <div class="color-swatch-wrapper" :style="{ backgroundColor: reader.customTextColor.value }">
              <input 
                type="color" 
                v-model="reader.customTextColor.value" 
                @input="switchToCustom"
                class="native-color-input"
              >
            </div>
            <span class="hex-code">{{ reader.customTextColor.value.toUpperCase() }}</span>
         </div>
       </div>

    </div>
  </div>
</template>

<style scoped>
.sidebar-color {
  padding: 24px 20px;
}

.control-group {
  margin-bottom: 32px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.value {
  font-size: 12px;
  color: #999;
  font-variant-numeric: tabular-nums;
}

/* 亮度滑块样式 */
.slider-container {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #999;
}

.range-slider {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: #eee;
  outline: none;
  -webkit-appearance: none; /* 清除默认样式 */
  cursor: pointer;
}

/* 滑块轨道上的圆点 */
.range-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fff;
  border: 2px solid #1677ff;
  box-shadow: 0 1px 3px rgba(0,0,0,0.2);
  transition: transform 0.1s;
}
.range-slider::-webkit-slider-thumb:hover {
  transform: scale(1.2);
}

/* 颜色网格 */
.color-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr); /* 3列 */
  gap: 16px;
}

.color-item {
  position: relative;
  width: 100%;
  aspect-ratio: 1.2; /* 稍微扁一点的长方形，比正圆好看 */
  border-radius: 8px;
  border: 2px solid transparent;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 6px rgba(0,0,0,0.06);
  transition: all 0.2s;
  
  /* 预览文字字体 */
  font-family: serif; 
  font-size: 20px;
  font-weight: bold;
}

.color-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0,0,0,0.1);
}

.color-item.active {
  /* 选中态已经在 style 绑定里处理了 border */
  box-shadow: 0 2px 8px rgba(22, 119, 255, 0.25);
}

/* 选中角标 */
.check-badge {
  position: absolute;
  bottom: -6px;
  right: -6px;
  width: 18px;
  height: 18px;
  background: #1677ff;
  color: #fff;
  border-radius: 50%;
  font-size: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #fff;
}
</style>

<style>
/* 全局覆盖层：必须放在非 scoped 样式中或者直接写在 Teleport 内容里 */
.brightness-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background-color: #000;
  pointer-events: none; /* 关键：允许点击穿透 */
  z-index: 9999;
  transition: opacity 0.1s ease; /* 调整亮度的过渡 */
}
/* 自定义取色器区域 - 现代风格优化 */
.custom-pickers {
  background: #f8f9fa;
  border: 1px solid #eee;
  padding: 16px;
  border-radius: 12px;
  margin-top: 20px;
  animation: slideDown 0.3s ease;
}

.picker-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.picker-row:last-child {
  margin-bottom: 0;
}

.row-label {
  font-size: 14px;
  color: #555;
  font-weight: 500;
}

/* 右侧组合：色块 + 文字 */
.color-input-group {
  display: flex;
  align-items: center;
  gap: 12px;
  background: #fff;
  padding: 6px 10px;
  border-radius: 20px;     /* 胶囊形状 */
  border: 1px solid #e0e0e0;
  box-shadow: 0 1px 2px rgba(0,0,0,0.03);
  transition: border-color 0.2s;
}

.color-input-group:hover {
  border-color: #1677ff;
}

/* 圆形色块容器 */
.color-swatch-wrapper {
  position: relative;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid rgba(0,0,0,0.1); /* 淡淡的边框防止白色背景看不见 */
  overflow: hidden;
  cursor: pointer;
  flex-shrink: 0;
}

/* 核心技巧：让原生 input 变透明并充满父容器 */
.native-color-input {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  opacity: 0;      /* 完全透明 */
  padding: 0;
  border: none;
  cursor: pointer;
}

/* 十六进制文字 */
.hex-code {
  font-family: 'Monaco', 'Consolas', monospace;
  font-size: 13px;
  color: #666;
  width: 60px;     /* 固定宽度防止跳动 */
  text-align: center;
}

@keyframes slideDown {
  from { opacity: 0; transform: translateY(-10px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>