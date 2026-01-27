<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  fontFamily: 'default' | 'serif' | 'sans'
  lineHeight: number
  theme: 'light' | 'sepia' | 'dark'
  fontSize: number
}>()

const emit = defineEmits<{
  (e: 'update:fontFamily', v: 'default' | 'serif' | 'sans'): void
  (e: 'update:lineHeight', v: number): void
  (e: 'update:theme', v: 'light' | 'sepia' | 'dark'): void
  (e: 'update:fontSize', v: number): void
}>()
</script>

<template>
  <div class="reading-settings">
    <!-- 字体 -->
    <div class="group">
      <div class="label">字体</div>
      <button
        v-for="f in ['default', 'serif', 'sans']"
        :key="f"
        :class="{ active: fontFamily === f }"
        @click="emit('update:fontFamily', f as any)"
      >
        {{ f }}
      </button>
    </div>

    <!-- 行距 -->
    <div class="group">
      <div class="label">行距</div>
      <button
        v-for="h in [1.4, 1.6, 1.8, 2.0]"
        :key="h"
        :class="{ active: lineHeight === h }"
        @click="emit('update:lineHeight', h)"
      >
        {{ h }}
      </button>
    </div>

    <!-- 字号 -->
    <div class="group">
      <div class="label">字号</div>
      <button
        v-for="s in [14, 16, 18, 20, 22]"
        :key="s"
        :class="{ active: fontSize === s }"
        @click="emit('update:fontSize', s)"
      >
        {{ s }}
      </button>
    </div>

    <!-- 主题 -->
    <div class="group">
      <div class="label">主题</div>
      <button
        v-for="t in ['light', 'sepia', 'dark']"
        :key="t"
        :class="{ active: theme === t }"
        @click="emit('update:theme', t as any)"
      >
        {{ t }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.reading-settings {
  padding: 12px;
  border-top: 1px solid #eee;
  background: #fff;
}

.group {
  margin-bottom: 12px;
}

.label {
  font-size: 12px;
  color: #666;
  margin-bottom: 6px;
}

button {
  margin-right: 6px;
  padding: 4px 8px;
  border: 1px solid #ccc;
  background: #fff;
  cursor: pointer;
}

button.active {
  border-color: #1677ff;
  color: #1677ff;
}
</style>
