import { ref, watch } from 'vue'
import type { Rendition } from 'epubjs'

export function useReaderFont(getRendition: () => Rendition | null) {
  const fontFamily = ref<'default' | 'serif' | 'sans'>('default')
  
  // 1. 修改：默认值改为 16 (对应 16px)，而不是 100
  const fontSize = ref(16)
  
  const lineHeight = ref(1.6)

  const apply = () => {
    const r = getRendition()
    if (!r) return

    // 2. 修改：单位显式设置为 'px'
    // 如果之前是 fontSize.value + '%'，请务必改掉
    r.themes.fontSize(fontSize.value + 'px')

    const fontVal = fontFamily.value === 'serif' ? 'serif' : 
                    fontFamily.value === 'sans' ? 'sans-serif' : 'inherit'
    r.themes.override('font-family', fontVal)

    r.themes.override('line-height', String(lineHeight.value))
  }

  // 监听变化
  watch([fontFamily, fontSize, lineHeight], apply)

  return {
    fontFamily,
    fontSize,
    lineHeight,
    apply
  }
}