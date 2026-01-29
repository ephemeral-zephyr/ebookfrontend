import { ref, watch } from 'vue'
import type { Rendition } from 'epubjs'

export function useReaderFont(getRendition: () => Rendition | null) {
  // ---原有状态---
  const fontFamily = ref<'default' | 'serif' | 'sans'>('default')
  const fontSize = ref(16)
  const lineHeight = ref(1.6)
  const fontWeight = ref(400)
  
  // ---新增状态：视图模式---
  const viewMode = ref<'single' | 'double'>('double')

  // 标记钩子是否已注册
  let isHookRegistered = false

  const apply = () => {
    const r = getRendition()
    if (!r) return

    // 1. 设置字号
    r.themes.fontSize(fontSize.value + 'px')

    // 2. 设置字体
    const fontVal = fontFamily.value === 'serif' ? 'serif' : 
                    fontFamily.value === 'sans' ? 'sans-serif' : 'inherit'
    r.themes.override('font-family', fontVal)

    // 3. 设置字重
    r.themes.override('font-weight', String(fontWeight.value))

    // 4. 设置行高 (DOM 注入方式，强制覆盖)
    const lh = lineHeight.value
    const setGlobalStyle = (doc: Document) => {
      if (!doc) return
      const styleId = 'reader-custom-css'
      let styleEl = doc.getElementById(styleId) as HTMLStyleElement
      if (!styleEl) {
        styleEl = doc.createElement('style')
        styleEl.id = styleId
        doc.head.appendChild(styleEl)
      }
      styleEl.innerHTML = `
        p, div, span, li, a, blockquote, body {
          line-height: ${lh} !important;
        }
      `
    }
    
    // 应用行高到当前页面
    const contents = r.getContents()
    if (Array.isArray(contents)) {
      contents.forEach(c => {
        if (c.document) setGlobalStyle(c.document)
      })
    }
    // 注册行高钩子 (翻页后生效)
    if (!isHookRegistered) {
      r.hooks.content.register((contents: any) => {
        if (contents.document) setGlobalStyle(contents.document)
      })
      isHookRegistered = true
    }

    // 5. ---新增逻辑：视图模式切换---
    // 只有当传入了 viewMode 时才执行相关逻辑
    // 记录当前位置，防止切换模式后跳页
    const location = r.currentLocation() as any
    const cfi = location && location.start ? location.start.cfi : null

    r.flow('paginated')

    if (viewMode.value === 'single') {
      // 单页
      r.spread('none')
    } else {
      // 双页
      r.spread('auto')
    }

    // 切换模式后，如果当前有阅读进度，需要重新定位
    if (cfi) {
      r.display(cfi)
    }
  }

  // 监听所有变量变化 (包括 viewMode)
  watch([fontFamily, fontSize, lineHeight, fontWeight, viewMode], apply)

  return {
    fontFamily,
    fontSize,
    lineHeight,
    fontWeight,
    viewMode, // 导出视图模式
    apply
  }
}