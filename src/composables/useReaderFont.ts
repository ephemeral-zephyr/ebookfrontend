import { ref, watch, onMounted } from 'vue'
import type { Rendition } from 'epubjs'
import type { FontFamilyVal } from '@/composables/types'
import { db } from '@/db'
import { useUserStore } from '@/stores/user'
import { saveSettingsToCloud, getSettingsFromCloud } from '@/api/reader'

export function useReaderFont(getRendition: () => Rendition | null) {
  const fontFamily = ref<FontFamilyVal>('default')
  const fontSize = ref(16)
  const lineHeight = ref(1.6)
  const fontWeight = ref(400)
  const viewMode = ref<'single' | 'double'>('double')
  // 3. 获取用户 ID
  const getCurrentUserId = () => userStore.userInfo?.id || 0

  const userStore = useUserStore()
  let isHookRegistered = false
  let syncTimer: any = null

  const fontMap: Record<string, string> = {
    default: '',
    hei: '-apple-system, "Microsoft YaHei", "PingFang SC", sans-serif',
    song: '"SimSun", "Songti SC", serif',
    kai: '"KaiTi", "STKaiti", serif'
  }

  // 1. 加载设置 (本地 -> 云端)
  const loadSettings = async () => {
    try {
      const uid = getCurrentUserId()
      
      // 4. 根据 userId 查询
      let setting = await db.settings.where('userId').equals(uid).first()
      if (!setting) {
        // 5. 如果不存在，创建带 userId 的记录
        const newSetting = { userId: uid, fontSize: 100 } // 可以给点初始值
        const id = await db.settings.add(newSetting) as number
        setting = { ...newSetting, id }
      }

      // B. 云端 (如果已登录)
      if (userStore.token) {
        try {
          const res: any = await getSettingsFromCloud()
          const cloudData = res.data
          // 如果云端有数据（比如 fontSize 不为空），就覆盖本地
          if (cloudData && Object.keys(cloudData).length > 1) {
             // 合并数据
             setting = { ...setting, ...cloudData }
             // 存回本地
             await db.settings.update(1, cloudData)
          }
        } catch (e) {
          console.warn('云端设置同步失败', e)
        }
      }

      // 应用到内存变量
      if (setting) {
        if (setting.fontFamily) fontFamily.value = setting.fontFamily as FontFamilyVal
        if (setting.fontSize) fontSize.value = setting.fontSize
        if (setting.lineHeight) lineHeight.value = setting.lineHeight
        if (setting.fontWeight) fontWeight.value = setting.fontWeight
        if (setting.viewMode) viewMode.value = setting.viewMode
      }
    } catch (e) {
      console.error('加载排版失败', e)
    }
  }

  // 2. 保存设置 (本地 + 云端)
  const saveSettings = async () => {
    const uid = getCurrentUserId()
    // 6. 查找 ID 用于更新
    const currentSetting = await db.settings.where('userId').equals(uid).first()
    
    if (currentSetting && currentSetting.id) {
       await db.settings.update(currentSetting.id, {
         fontSize: fontSize.value,
         fontFamily: fontFamily.value,
         lineHeight: lineHeight.value,
         fontWeight: fontWeight.value,
         viewMode: viewMode.value,
         userId: uid // 确保带上 userId
       })
      }
    // B. 存云端 (防抖)
    if (userStore.token) {
      if (syncTimer) clearTimeout(syncTimer)
      syncTimer = setTimeout(async () => {
        // 技巧：从 DB 读出完整对象发给后端，防止丢掉 theme 字段
        const fullSettings = await db.settings.get(1)
        if (fullSettings) {
           // 剔除 id 字段，后端不需要
           const { id, ...payload } = fullSettings
           saveSettingsToCloud(payload).catch(e => console.error(e))
        }
      }, 1000)
    }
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

  onMounted(async () => {
    await loadSettings()
    if (getRendition()) apply()
  })

  watch([fontFamily, fontSize, lineHeight, fontWeight, viewMode], () => {
    apply()
    saveSettings()
  })

  // 7. 监听用户切换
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