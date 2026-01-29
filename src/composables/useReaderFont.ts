import { ref, watch } from 'vue'
import type { Rendition } from 'epubjs'

export function useReaderFont(getRendition: () => Rendition | null) {
  const fontFamily = ref<'default' | 'serif' | 'sans'>('default')
  const fontSize = ref(100)
  const lineHeight = ref(1.6)

  const apply = () => {
    const r = getRendition()
    if (!r) return

    // 1. 设置字号
    r.themes.fontSize(fontSize.value + '%')

    // 2. 设置字体
    const fontVal = fontFamily.value === 'serif' ? 'serif' : 
                    fontFamily.value === 'sans' ? 'sans-serif' : 'inherit'
    r.themes.override('font-family', fontVal)

    // 3. 设置行高
    r.themes.override('line-height', String(lineHeight.value))
  }

  // 监听任意排版属性变化自动应用
  watch([fontFamily, fontSize, lineHeight], apply)

  return {
    fontFamily,
    fontSize,
    lineHeight,
    apply
  }
}