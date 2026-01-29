import { ref, watch } from 'vue'
import type { Rendition } from 'epubjs'

// 定义字体选项的类型
export type FontFamilyVal = 'default' | 'hei' | 'kai' | 'song'

export function useReaderFont(getRendition: () => Rendition | null) {
  // 1. 修改默认值类型
  const fontFamily = ref<FontFamilyVal>('default')
  const fontSize = ref(16)
  const lineHeight = ref(1.6)
  const fontWeight = ref(400)
  const viewMode = ref<'single' | 'double'>('double')

  let isHookRegistered = false

  // 定义字体映射表 (针对中文阅读优化)
  const fontMap: Record<string, string> = {
    default: '', // 不强制，使用原书设置
    hei: '-apple-system, "Microsoft YaHei", "PingFang SC", sans-serif', // 黑体/无衬线
    song: '"SimSun", "Songti SC", serif', // 宋体/衬线
    kai: '"KaiTi", "STKaiti", serif' // 楷体
  }

  const apply = () => {
    const r = getRendition()
    if (!r) return

    r.themes.fontSize(fontSize.value + 'px')
    r.themes.override('font-weight', String(fontWeight.value))

    // --- 核心修改：合并行高与字体的 CSS 注入 ---
    const setGlobalStyle = (doc: Document) => {
      if (!doc) return
      const styleId = 'reader-custom-css'
      let styleEl = doc.getElementById(styleId) as HTMLStyleElement
      if (!styleEl) {
        styleEl = doc.createElement('style')
        styleEl.id = styleId
        doc.head.appendChild(styleEl)
      }

      // 获取当前选中的字体栈
      const familyStack = fontMap[fontFamily.value]
      
      // 构建 CSS：如果有字体就加 font-family 规则，否则只加行高
      // 注意：使用 !important 确保覆盖原书样式
      const fontCss = familyStack ? `font-family: ${familyStack} !important;` : ''
      
      styleEl.innerHTML = `
        p, div, span, li, a, blockquote, body {
          line-height: ${lineHeight.value} !important;
          ${fontCss}
        }
      `
    }

    const contents = r.getContents()
    if (Array.isArray(contents)) {
      contents.forEach(c => {
        if (c.document) setGlobalStyle(c.document)
      })
    }

    if (!isHookRegistered) {
      r.hooks.content.register((contents: any) => {
        if (contents.document) setGlobalStyle(contents.document)
      })
      isHookRegistered = true
    }

    // 视图模式逻辑...
    const location = r.currentLocation() as any
    const cfi = location && location.start ? location.start.cfi : null
    r.flow('paginated')
    if (viewMode.value === 'single') {
      r.spread('none')
    } else {
      r.spread('auto')
    }
    if (cfi) r.display(cfi)
  }

  watch([fontFamily, fontSize, lineHeight, fontWeight, viewMode], apply)

  return {
    fontFamily,
    fontSize,
    lineHeight,
    fontWeight,
    viewMode,
    apply
  }
}