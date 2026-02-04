import { ref, watch, onMounted } from 'vue'
import type { Rendition } from 'epubjs'
import type { FontFamilyVal } from '@/composables/types'
import { db } from '@/db'
import { useUserStore } from '@/stores/user'
import { saveSettingsToCloud, getSettingsFromCloud } from '@/api/reader'

// 🛑 1. 定义一个全局标志位，防止重复注册钩子
let isFontHookRegistered = false

export function useReaderFont(getRendition: () => Rendition | null) {
  const fontFamily = ref<FontFamilyVal>('default')
  const fontSize = ref(16)
  const lineHeight = ref(1.6)
  const fontWeight = ref(400)
  const viewMode = ref<'single' | 'double'>('double')
  
  const userStore = useUserStore()
  let syncTimer: any = null

  const fontMap: Record<string, string> = {
    default: '',
    hei: '-apple-system, "Microsoft YaHei", "PingFang SC", sans-serif',
    song: '"SimSun", "Songti SC", serif',
    kai: '"KaiTi", "STKaiti", serif'
  }

  // ... (loadSettings 和 saveSettings 代码保持不变，请直接保留你原来的) ...
  const getCurrentUserId = () => userStore.userInfo?.id || 0
  
  const loadSettings = async () => { /* ... 保留你原来的逻辑 ... */ }
  const saveSettings = async () => { /* ... 保留你原来的逻辑 ... */ }

  // 🔥🔥🔥【核心修复 1】：使用“核弹级”选择器 🔥🔥🔥
  const injectCustomStyle = (doc: Document) => {
      if (!doc || !doc.head) return

      const styleId = 'reader-custom-css'
      let styleEl = doc.getElementById(styleId) as HTMLStyleElement
      if (!styleEl) {
        styleEl = doc.createElement('style')
        styleEl.id = styleId
        doc.head.appendChild(styleEl)
      }

      const familyStack = fontMap[fontFamily.value]
      // 如果是默认字体，就不强制覆盖，让它显示原书字体
      const fontCss = familyStack ? `font-family: ${familyStack} !important;` : ''
      
      // ✅ 修改点：使用 'body *' 选择器，强制覆盖 body 下的所有元素
      // 这样无论书里用了 <section> 还是 <article> 都能生效
      styleEl.innerHTML = `
        html, body, body * {
          line-height: ${lineHeight.value} !important;
          ${fontCss}
          font-weight: ${fontWeight.value} !important;
        }
      `
  }

  // 🔥🔥🔥【核心修复】：注册动态钩子 🔥🔥🔥
  const registerFontHook = () => {
      const r = getRendition()
      if (!r || isFontHookRegistered) return

      r.hooks.content.register((contents: any) => {
          // 每次页面渲染（包括翻页、重绘）都会触发这里
          if (contents.document) {
              injectCustomStyle(contents.document)
          }
      })
      isFontHookRegistered = true
  }

  // 🔥🔥🔥【核心修复 2】：补充原生 API 调用 🔥🔥🔥
  const apply = () => {
    const r = getRendition()
    if (!r) return

    // 1. 获取字体栈
    const familyStack = fontMap[fontFamily.value]

    // 2. 使用 Epub.js 原生 API 设置 Body 字体 (双重保险)
    // 这会在 iframe 的 body 标签上直接添加 style="font-family: ..."
    if (familyStack) {
        r.themes.font(familyStack)
    } else {
        // 如果是默认，尝试移除字体设置
        r.themes.font('') 
    }

    r.themes.fontSize(fontSize.value + 'px')
    r.themes.override('font-weight', String(fontWeight.value))

    // 3. 手动注入 CSS (处理 body 内部的子元素)
    const contents = r.getContents()
    if (Array.isArray(contents)) {
      contents.forEach(c => {
        if (c.document) injectCustomStyle(c.document)
      })
    } else if (contents) {
        // @ts-ignore
        if (contents.document) injectCustomStyle(contents.document)
    }

    // 4. 视图与位置处理 (保持你原来的代码)
    let cfi = null
    try {
        // @ts-ignore
        if (r.manager && r.location) {
            const loc = r.currentLocation() as any
            if (loc && loc.start) cfi = loc.start.cfi
        }
    } catch (e) { console.warn('跳过位置获取') }

    r.flow('paginated')
    if (viewMode.value === 'single') {
      r.spread('none')
    } else {
      r.spread('auto')
    }
    
    if (cfi) {
        try { r.display(cfi) } catch(e) {}
    }
  }

  onMounted(async () => {
    await loadSettings()
    const r = getRendition()
    if (r) {
        // ✅ 必须在初始化时就注册钩子
        registerFontHook()
        apply()
    }
  })

  // 监听变化
  watch([fontFamily, fontSize, lineHeight, fontWeight, viewMode], () => {
    apply()
    saveSettings()
  })

  // 切换用户
  watch(() => userStore.userInfo?.id, async () => {
     await loadSettings()
     apply()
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