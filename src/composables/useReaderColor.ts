import { ref, watch } from 'vue'
import type { Rendition } from 'epubjs'

export function useReaderColor(getRendition: () => Rendition | null) {
  const theme = ref<'light' | 'sepia' | 'dark'>('light')

  // 颜色配置表
  const THEME_LIST = {
    light: { body: { color: '#000 !important', background: '#fff !important' } },
    sepia: { body: { color: '#5b4636 !important', background: '#f4ecd8 !important' } },
    dark:  { body: { color: '#ccc !important', background: '#1a1a1a !important' } }
  }

  let isThemesRegistered = false

  const apply = () => {
    const r = getRendition()
    if (!r) return

    // 1. 注册主题 (仅需一次)
    if (!isThemesRegistered) {
      Object.entries(THEME_LIST).forEach(([name, style]) => {
        r.themes.register(name, style)
      })
      isThemesRegistered = true
    }

    // 2. 切换 Epubjs 内部主题状态
    r.themes.select(theme.value)
    
    // 3. 【核心】DOM 强力变色逻辑 (解决 iframe 样式顽固问题)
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

    if (Array.isArray(contents)) {
      contents.forEach(updateDom)
    } else if (contents) {
      updateDom(contents)
    }
  }

  // 监听 theme 变化自动应用
  watch(theme, apply)

  return {
    theme,
    apply
  }
}