<script setup lang="ts">
import { computed } from 'vue'

// 接收父组件传来的 tts 对象
const props = defineProps<{
  tts: any // 这里对应 useReader 里的 tts 对象
}>()

// 简单的计算属性，方便模板里写
const isPlaying = computed(() => props.tts.isPlaying.value)
const isPaused = computed(() => props.tts.isPaused.value)
const voices = computed(() => props.tts.voices.value)
const config = props.tts.config // config 是 reactive 的，直接用

const togglePlay = () => {
  // 调用 useReader 里的 startSpeaking 或 stopSpeaking
  // 注意：这里我们需要触发一个事件或者直接调用方法
  // 建议在 tts 对象里直接包含 toggle 方法，或者通过 emit 通知父组件
  if (isPlaying.value) {
    props.tts.pause()
  } else if (isPaused.value) {
    props.tts.resume()
  } else {
    // 如果还没开始，需要触发父组件的“开始朗读并自动翻页”逻辑
    // 这里我们 emit 一个事件让 SidebarToc 转发给 ReaderView
    emit('start-speaking')
  }
}

const emit = defineEmits(['start-speaking', 'stop-speaking'])
</script>

<template>
  <div class="sidebar-tts">
    <div class="panel-title">🎧 听书设置</div>

    <div class="control-group main-controls">
      <button 
        class="play-btn" 
        :class="{ active: isPlaying }"
        @click="togglePlay"
      >
        {{ isPlaying ? '暂停' : (isPaused ? '继续' : '开始朗读') }}
      </button>
      
      <button 
        class="stop-btn" 
        @click="emit('stop-speaking')" 
        v-if="isPlaying || isPaused"
      >
        停止
      </button>
    </div>

    <!-- <div class="control-group">
      <label>选择声音</label>
      <select v-model="config.voiceURI" class="voice-select">
        <option v-for="v in voices" :key="v.voiceURI" :value="v.voiceURI">
          {{ v.name }}
        </option>
      </select>
    </div> -->

    <div class="control-group">
      <label>语速: {{ config.rate }}x</label>
      <div class="range-wrapper">
        <span>0.5</span>
        <input 
          type="range" 
          v-model.number="config.rate" 
          min="0.5" 
          max="2" 
          step="0.1"
        >
        <span>2.0</span>
      </div>
    </div>
    
    <div class="control-group">
      <label>音调: {{ config.pitch }}</label>
      <input 
        type="range" 
        v-model.number="config.pitch" 
        min="0.5" 
        max="1.5" 
        step="0.1"
      >
    </div>
  </div>
</template>

<style scoped>
.sidebar-tts {
  padding: 20px;
  color: var(--text-primary);
}

.panel-title {
  font-size: 18px;
  font-weight: bold;
  margin-bottom: 20px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border-color);
}

.control-group {
  margin-bottom: 25px;
}

.control-group label {
  display: block;
  margin-bottom: 8px;
  font-size: 14px;
  color: var(--text-secondary);
}

.main-controls {
  display: flex;
  gap: 10px;
}

.play-btn, .stop-btn {
  flex: 1;
  padding: 10px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: var(--surface-bg);
  cursor: pointer;
  font-weight: 500;
  transition: all 0.2s;
}

.play-btn.active {
  background: var(--active-bg);
  color: var(--active-text);
  border-color: var(--active-bg);
}

.voice-select {
  width: 100%;
  padding: 8px;
  border-radius: 6px;
  border: 1px solid var(--border-color);
  background: var(--app-bg);
  color: var(--text-primary);
}

.range-wrapper {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--text-secondary);
}

input[type="range"] {
  flex: 1;
  cursor: pointer;
}
</style>