import { ref, reactive, onUnmounted, watch } from 'vue'

export function useTTS() {
  const synth = window.speechSynthesis
  const isPlaying = ref(false)
  const isPaused = ref(false)
  
  const config = reactive({
    rate: 1,      
    pitch: 1,     
    volume: 1,
    voiceURI: ''  
  })

  // ✅ 核心状态管理
  let currentRemainingText = '' // 当前还剩下的文本（每次打断后都会变短）
  let userOnEnd: (() => void) | undefined = undefined // 翻页回调
  let isSwitchingSettings = false // 🔒 锁：标记“正在切换语速”，防止误判为停止
  let charOffsetInCurrentSegment = 0 // 当前片段读到了第几个字

  let utterance: SpeechSynthesisUtterance | null = null
  const voices = ref<SpeechSynthesisVoice[]>([])

  // src/composables/useTTS.ts

  const loadVoices = () => {
    // 1. 获取浏览器提供的所有声音
    const all = synth.getVoices()
    
    // 2. 筛选策略：只要是中文相关的，都拿出来
    // 注意：有些浏览器（如Edge）会有 'Microsoft Yunyang Online (Natural)' 这种高质量男声
    voices.value = all.filter(v => 
      v.lang.includes('zh') ||      // 匹配 zh-CN, zh-TW
      v.lang.includes('Chinese') || // 匹配名字里带 Chinese 的
      v.name.includes('Chinese')
    ).sort((a, b) => {
      // 简单的排序：把 Google 的声音或者 Microsoft 的声音排前面（通常质量更好）
      const isGoodA = a.name.includes('Google') || a.name.includes('Microsoft')
      const isGoodB = b.name.includes('Google') || b.name.includes('Microsoft')
      return (isGoodB ? 1 : 0) - (isGoodA ? 1 : 0)
    })

    // 3. 打印到控制台看看（调试用，这一步很重要！）
    console.log('当前可用的中文声音列表:', voices.value.map(v => v.name))

    // 4. 默认选中策略
    if (!config.voiceURI && voices.value.length > 0) {
      // 尝试找一个名字里带 "Male" (男) 的声音作为备选，或者默认第一个
      const maleVoice = voices.value.find(v => v.name.includes('Male'))
      config.voiceURI = maleVoice ? maleVoice.voiceURI : voices.value[0].voiceURI
    }
  }
  if (synth.onvoiceschanged !== undefined) synth.onvoiceschanged = loadVoices
  loadVoices()

  /**
   * 内部播放方法
   */
  const _speakInternal = (text: string) => {
    // 如果文本为空，说明读完了
    if (!text || text.trim().length === 0) {
      handleNaturalFinish()
      return
    }

    // 确保之前的停止
    synth.cancel()

    utterance = new SpeechSynthesisUtterance(text)
    utterance.rate = config.rate
    utterance.pitch = config.pitch
    utterance.volume = config.volume
    
    const voice = voices.value.find(v => v.voiceURI === config.voiceURI)
    if (voice) utterance.voice = voice

    // 1. 记录进度：实时更新当前片段读到了哪里
    utterance.onboundary = (e) => {
      if (e.name === 'word' || e.name === 'sentence') {
        charOffsetInCurrentSegment = e.charIndex
      }
    }

    utterance.onstart = () => {
      // 只有不是在切换配置时，才更新 UI 状态
      if (!isSwitchingSettings) {
        isPlaying.value = true
        isPaused.value = false
      }
    }

    utterance.onend = () => {
      // ✅ 关键：如果是切换语速导致的结束，忽略它！
      if (isSwitchingSettings) return
      
      handleNaturalFinish()
    }

    utterance.onerror = (e) => {
      // ✅ 关键：如果是 interrupted 且正在切换配置，这是正常的，忽略！
      if (e.error === 'interrupted' && isSwitchingSettings) {
        return 
      }
      
      console.error('TTS Error:', e)
      // 只有非 interrupted 的错误才重置状态
      if (e.error !== 'interrupted') {
        isPlaying.value = false
        isPaused.value = false
      }
    }

    synth.speak(utterance)
  }

  // 处理自然结束
  const handleNaturalFinish = () => {
    isPlaying.value = false
    isPaused.value = false
    // 触发翻页
    if (userOnEnd) userOnEnd()
  }

  // 外部调用：开始新的一页
  const speak = (text: string, onEnd?: () => void) => {
    // 重置所有状态
    isSwitchingSettings = false
    currentRemainingText = text || ''
    userOnEnd = onEnd
    charOffsetInCurrentSegment = 0
    
    _speakInternal(currentRemainingText)
  }

  const pause = () => { 
    if (synth.speaking) { 
      synth.pause()
      isPaused.value = true
      isPlaying.value = false 
    } 
  }

  const resume = () => { 
    if (synth.paused) { 
      synth.resume()
      isPaused.value = false 
      isPlaying.value = true 
    } 
  }

  const stop = () => {
    isSwitchingSettings = false // 强制解锁
    synth.cancel()
    isPlaying.value = false
    isPaused.value = false
  }

  // ✅ 监听配置变化（语速/音调）
  let restartTimer: any = null
  watch(config, () => {
    // 只有正在播放或暂停时才触发
    if (isPlaying.value || isPaused.value) {
      if (restartTimer) clearTimeout(restartTimer)
      
      restartTimer = setTimeout(() => {
        // 1. 上锁！告诉 onend 和 onerror 别乱动
        isSwitchingSettings = true
        
        console.log(`[TTS] 切换配置... 当前片段读到: ${charOffsetInCurrentSegment}`)

        // 2. 截取剩余文本
        // 此时 currentRemainingText 是“上一轮的剩余文本”
        // charOffsetInCurrentSegment 是“上一轮读了多少”
        // 新的剩余文本 = 上一轮剩余 - 刚读过的
        if (charOffsetInCurrentSegment > 0) {
           currentRemainingText = currentRemainingText.substring(charOffsetInCurrentSegment)
        }
        
        // 重置片段计数器
        charOffsetInCurrentSegment = 0

        // 3. 重新播放 (此时 isSwitchingSettings 还是 true)
        _speakInternal(currentRemainingText)

        // 4. 解锁 (稍微延迟一点，确保 speak 已经开始，新的 onstart 已经准备好)
        setTimeout(() => {
          isSwitchingSettings = false
        }, 100)

      }, 300) // 防抖
    }
  }, { deep: true })

  onUnmounted(() => stop())

  return { isPlaying, isPaused, voices, config, speak, pause, resume, stop }
}