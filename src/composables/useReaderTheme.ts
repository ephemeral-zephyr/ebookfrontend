import { ref, watch } from 'vue'
import type { Rendition } from 'epubjs'

export function useReaderTheme(getRendition: () => Rendition | null) {
  const fontFamily = ref<'default' | 'serif' | 'sans'>('default')
  // 1. 新增 fontSize 状态，默认 100%
  const fontSize = ref(100) 
  const lineHeight = ref(1.6)
  const theme = ref<'light' | 'sepia' | 'dark'>('light')

  const THEME_LIST = {
    light: { body: { color: '#000 !important', background: '#fff !important' } },
    sepia: { body: { color: '#000000 !important', background: '#039f00 !important' } },
    dark:  { body: { color: '#ccc !important', background: '#1a1a1a !important' } }
  }

  let isThemesRegistered = false

  const apply = () => {
    const r = getRendition()
    if (!r) return

    if (!isThemesRegistered) {
      Object.entries(THEME_LIST).forEach(([name, style]) => {
        r.themes.register(name, style)
      })
      isThemesRegistered = true
    }

    r.themes.select(theme.value)
    
    // 2. 应用字号
    r.themes.fontSize(fontSize.value + '%')

    const fontVal = fontFamily.value === 'serif' ? 'serif' : 
                    fontFamily.value === 'sans' ? 'sans-serif' : 'inherit'
    r.themes.override('font-family', fontVal)
    r.themes.override('line-height', String(lineHeight.value))

    // 强制刷新颜色 (保持你原有的 DOM 操作逻辑)
    const bg = THEME_LIST[theme.value].body.background.replace('!important', '').trim()
    const color = THEME_LIST[theme.value].body.color.replace('!important', '').trim()
    const contents = r.getContents() as any
    const updateDom = (c: any) => {
      if (c.document && c.document.body) {
        c.document.body.style.setProperty('background-color', bg, 'important')
        c.document.body.style.setProperty('color', color, 'important')
        c.document.body.style.transition = 'background-color 0.3s, color 0.3s'
      }
    }
    if (Array.isArray(contents)) contents.forEach(updateDom)
    else if (contents) updateDom(contents)
  }

  // 3. 监听 fontSize 变化
  watch([fontFamily, fontSize, lineHeight, theme], apply)

  return {
    fontFamily,
    fontSize, // 导出
    lineHeight,
    theme,
    apply
  }
}