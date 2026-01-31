// src/composables/useReaderFont.ts
import { ref, watch, onMounted } from 'vue'
import type { Rendition } from 'epubjs'
import type { FontFamilyVal } from '@/composables/types'
import { db } from '@/db' 

export function useReaderFont(getRendition: () => Rendition | null) {
  const fontFamily = ref<FontFamilyVal>('default')
  const fontSize = ref(16)
  const lineHeight = ref(1.6)
  const fontWeight = ref(400)
  const viewMode = ref<'single' | 'double'>('double')

  let isHookRegistered = false

  const fontMap: Record<string, string> = {
    default: '',
    hei: '-apple-system, "Microsoft YaHei", "PingFang SC", sans-serif',
    song: '"SimSun", "Songti SC", serif',
    kai: '"KaiTi", "STKaiti", serif'
  }

  // 【新增】加载逻辑
  const loadSettings = async () => {
    try {
      let setting = await db.settings.get(1)
      // 如果没有设置（可能是老用户），创建默认值
      if (!setting) {
        await db.settings.add({ id: 1 })
        setting = { id: 1 }
      }
      
      if (setting.fontFamily) fontFamily.value = setting.fontFamily as FontFamilyVal
      if (setting.fontSize) fontSize.value = setting.fontSize
      if (setting.lineHeight) lineHeight.value = setting.lineHeight
      if (setting.fontWeight) fontWeight.value = setting.fontWeight
      if (setting.viewMode) viewMode.value = setting.viewMode
    } catch (e) {
      console.error('加载排版失败', e)
    }
  }

  // 【新增】保存逻辑
  const saveSettings = () => {
    db.settings.update(1, {
      fontFamily: fontFamily.value,
      fontSize: fontSize.value,
      lineHeight: lineHeight.value,
      fontWeight: fontWeight.value,
      viewMode: viewMode.value
    }).catch(e => console.warn('保存排版失败', e))
  }

  const apply = () => {
    const r = getRendition()
    if (!r) return

    r.themes.fontSize(fontSize.value + 'px')
    r.themes.override('font-weight', String(fontWeight.value))

    const setGlobalStyle = (doc: Document) => {
      if (!doc) return
      const styleId = 'reader-custom-css'
      let styleEl = doc.getElementById(styleId) as HTMLStyleElement
      if (!styleEl) {
        styleEl = doc.createElement('style')
        styleEl.id = styleId
        doc.head.appendChild(styleEl)
      }

      const familyStack = fontMap[fontFamily.value]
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

  // 初始化：先加载设置，再应用
  onMounted(async () => {
    await loadSettings()
    if (getRendition()) apply()
  })

  // 监听并保存
  watch([fontFamily, fontSize, lineHeight, fontWeight, viewMode], () => {
    apply()
    saveSettings()
  })

  return {
    fontFamily,
    fontSize,
    lineHeight,
    fontWeight,
    viewMode,
    apply
  }
}