import { ref, watch, onMounted } from 'vue'
import type { Rendition } from 'epubjs'
import type { FontFamilyVal } from '@/composables/types'
import { db } from '@/db'
import { useUserStore } from '@/stores/user'
// ✅ 1. 确保引入了 API
import { saveSettingsToCloud, getSettingsFromCloud } from '@/api/reader'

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

  const getCurrentUserId = () => userStore.userInfo?.id || 0
  
  // ✅ 2. 补全加载逻辑：从云端拉取字体和排版设置
  const loadSettings = async () => {
    try {
      const uid = getCurrentUserId()
      let setting = await db.settings.where('userId').equals(uid).first()
      
      if (!setting) {
        const newSetting = { userId: uid }
        const id = await db.settings.add(newSetting) as number
        setting = { ...newSetting, id }
      }

      // 🔥 云端同步逻辑 (此处是你缺失的部分)
      if (userStore.token) {
         try {
           const res: any = await getSettingsFromCloud()
           if (res.data) {
             const cloudData = { 
               // 只提取本文件负责管理的字段，避免覆盖颜色设置
               fontFamily: res.data.fontFamily,
               fontSize: res.data.fontSize,
               lineHeight: res.data.lineHeight,
               fontWeight: res.data.fontWeight,
               viewMode: res.data.viewMode
             }
             
             // 合并云端数据到本地 setting 对象
             if (cloudData.fontFamily) setting.fontFamily = cloudData.fontFamily
             if (cloudData.fontSize) setting.fontSize = cloudData.fontSize
             if (cloudData.lineHeight) setting.lineHeight = cloudData.lineHeight
             if (cloudData.fontWeight) setting.fontWeight = cloudData.fontWeight
             if (cloudData.viewMode) setting.viewMode = cloudData.viewMode
             
             // 更新 IndexedDB
             await db.settings.update(setting.id!, cloudData)
           }
         } catch(e) { console.warn('同步字体设置失败', e) }
      }

      // 应用到响应式变量
      if (setting) {
        if (setting.fontFamily) fontFamily.value = setting.fontFamily as FontFamilyVal
        if (setting.fontSize) fontSize.value = setting.fontSize
        if (setting.lineHeight) lineHeight.value = setting.lineHeight
        if (setting.fontWeight) fontWeight.value = setting.fontWeight
        if (setting.viewMode) viewMode.value = setting.viewMode as 'single' | 'double'
      }
    } catch (e) {
      console.error('加载排版设置失败', e)
    }
  }

  // ✅ 3. 补全保存逻辑：上传字体和排版设置到云端
  const saveSettings = async () => {
    const uid = getCurrentUserId()
    const currentSetting = await db.settings.where('userId').equals(uid).first()

    const payload = { 
      fontFamily: fontFamily.value,
      fontSize: fontSize.value,
      lineHeight: lineHeight.value,
      fontWeight: fontWeight.value,
      viewMode: viewMode.value,
      userId: uid
    }
    
    // 本地更新
    if (currentSetting && currentSetting.id) {
       await db.settings.update(currentSetting.id, payload)
    }
    
    // 🔥 云端同步逻辑 (此处是你缺失的部分)
    // 你的后端支持局部更新 (PATCH 效果)，所以只传字体字段不会把颜色字段冲掉
    if (userStore.token) {
      if (syncTimer) clearTimeout(syncTimer)
      syncTimer = setTimeout(async () => {
        saveSettingsToCloud(payload).catch(e => console.error('排版设置上传失败', e))
      }, 2000) // 防抖 2秒
    }
  }

  // ... (injectCustomStyle, registerFontHook, apply 等原有代码保持不变) ...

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
      const fontCss = familyStack ? `font-family: ${familyStack} !important;` : ''
      
      // 🌟 修复 1：摒弃 body *，使用精准的文本标签选择器
      styleEl.innerHTML = `
        p, span, div, h1, h2, h3, h4, h5, h6, li, a {
          line-height: ${lineHeight.value} !important;
          ${fontCss}
          font-weight: ${fontWeight.value} !important;
        }
      `
  }

  const registerFontHook = () => {
      const r = getRendition()
      if (!r || isFontHookRegistered) return

      r.hooks.content.register((contents: any) => {
          if (contents.document) {
              injectCustomStyle(contents.document)
          }
      })
      isFontHookRegistered = true
  }

  // 🌟 新增：专门处理视图结构的函数
  const applyViewMode = () => {
    const r = getRendition()
    if (!r) return
    
    r.flow('paginated')
    if (viewMode.value === 'single') {
      r.spread('none')
    } else {
      r.spread('auto')
    }
  }

  const apply = () => {
    const r = getRendition()
    if (!r) return

    const familyStack = fontMap[fontFamily.value]

    if (familyStack) {
        r.themes.font(familyStack)
    } else {
        r.themes.font('') 
    }

    r.themes.fontSize(fontSize.value + 'px')
    r.themes.override('font-weight', String(fontWeight.value))

    // 🌟 修复 2：利用 epub.js 原生 API 提供行高的默认主题兜底
    r.themes.default({
      'p': { 'line-height': `${lineHeight.value} !important` },
      'div': { 'line-height': `${lineHeight.value} !important` },
      'span': { 'line-height': `${lineHeight.value} !important` }
    })

    const contents = r.getContents()
    if (Array.isArray(contents)) {
      contents.forEach(c => {
        if (c.document) injectCustomStyle(c.document)
      })
    } else if (contents) {
        // @ts-ignore
        if (contents.document) injectCustomStyle(contents.document)
    }
    
    // 🌟 修复 3：通知 epub.js 平滑刷新当前面板即可，不再执行 r.spread() 摧毁视图
    // 使用 as any 绕过 ts 检查，因为 epub.js 的类型定义不完整
    const renditionAny = r as any;
    if (renditionAny.manager && typeof renditionAny.views === 'function') {
        renditionAny.views().forEach((view: any) => {
            if (view && view.pane) view.pane.render()
        })
    }
  }

  onMounted(async () => {
    await loadSettings()
    const r = getRendition()
    if (r) {
        registerFontHook()
        apply()
        applyViewMode() // 初始挂载时调用一次视图设置
    }
  })

  // 🌟 修复 4：拆分 watch，排版改变只调 apply()，视图改变只调 applyViewMode()
  watch([fontFamily, fontSize, lineHeight, fontWeight], () => {
    apply()
    saveSettings() 
  })

  watch(viewMode, () => {
    applyViewMode()
    saveSettings() 
  })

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