import { ref, watch } from 'vue'
import type { Rendition } from 'epubjs'

export function useReaderTheme(getRendition: () => Rendition | null) {
  const fontFamily = ref<'default' | 'serif' | 'sans'>('default')
  const lineHeight = ref(1.6)
  const theme = ref<'light' | 'sepia' | 'dark'>('light')

  // 配置表：保留 !important 用于 themes.select (针对未来页面)
  const THEME_LIST = {
    light: { 
      body: { color: '#000 !important', background: '#fff !important' } 
    },
    sepia: { 
      body: { color: '#5b4636 !important', background: '#f4ecd8 !important' } 
    },
    dark: { 
      body: { color: '#ccc !important', background: '#1a1a1a !important' } 
    }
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

    // 2. 设置“未来”页面的样式 (通过 epubjs 标准接口)
    r.themes.select(theme.value)
    
    const fontVal = fontFamily.value === 'serif' ? 'serif' : 
                    fontFamily.value === 'sans' ? 'sans-serif' : 'inherit'
    r.themes.override('font-family', fontVal)
    r.themes.override('line-height', String(lineHeight.value))

    // 3. 【核心修复】强制刷新“当前”页面的样式 (直接 DOM 操作)
    // 获取颜色值，并去掉 !important (因为 setProperty 第三个参数传 'important')
    const bg = THEME_LIST[theme.value].body.background.replace('!important', '').trim()
    const color = THEME_LIST[theme.value].body.color.replace('!important', '').trim()

    // 获取当前内容对象 (使用 as any 绕过 TS 检查)
    const contents = r.getContents() as any

    // 定义更新函数：直接操作 DOM 节点，这是最强力的变色手段
    const updateDom = (c: any) => {
      if (c.document && c.document.body) {
        c.document.body.style.setProperty('background-color', bg, 'important')
        c.document.body.style.setProperty('color', color, 'important')
        // 顺便加个过渡，让切换丝般顺滑
        c.document.body.style.transition = 'background-color 0.3s, color 0.3s'
      }
    }

    // 兼容处理数组或单对象
    if (Array.isArray(contents)) {
      contents.forEach(updateDom)
    } else if (contents) {
      updateDom(contents)
    }
  }

  // 监听变化
  watch([fontFamily, lineHeight, theme], apply)

  return {
    fontFamily,
    lineHeight,
    theme,
    apply
  }
}