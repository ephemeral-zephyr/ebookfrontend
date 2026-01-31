import { ref, watch, onMounted } from 'vue'
import type { Rendition } from 'epubjs'
import { db } from '@/db'
import { useUserStore } from '@/stores/user'
import { saveSettingsToCloud, getSettingsFromCloud } from '@/api/reader'

export function useReaderColor(getRendition: () => Rendition | null) {
  const theme = ref<'light' | 'sepia' | 'dark'>('light')
  const userStore = useUserStore()
  let syncTimer: any = null

  const THEME_LIST = {
    light: { body: { color: '#000 !important', background: '#fff !important' } },
    sepia: { body: { color: '#5b4636 !important', background: '#f4ecd8 !important' } },
    dark:  { body: { color: '#ccc !important', background: '#1a1a1a !important' } }
  }

  let isThemesRegistered = false

  // 1. 加载
  const loadSettings = async () => {
    try {
      // A. 本地
      let setting = await db.settings.get(1)
      if (!setting) {
        await db.settings.add({ id: 1 })
        setting = { id: 1 }
      }

      // B. 云端 (利用 Font 那边可能已经拉取过一次，这里其实可以复用，但再拉一次也无妨，或者依靠本地已经被更新)
      if (userStore.token) {
         try {
           const res: any = await getSettingsFromCloud()
           if (res.data && res.data.theme) {
             setting.theme = res.data.theme
             await db.settings.update(1, { theme: res.data.theme })
           }
         } catch(e) { console.warn(e) }
      }

      if (setting && setting.theme) {
        theme.value = setting.theme
      }
    } catch (e) {
      console.error('加载主题失败', e)
    }
  }

  // 2. 保存
  const saveSettings = async () => {
    // A. 存本地
    await db.settings.update(1, { theme: theme.value })
    
    // B. 存云端
    if (userStore.token) {
      if (syncTimer) clearTimeout(syncTimer)
      syncTimer = setTimeout(async () => {
        const fullSettings = await db.settings.get(1)
        if (fullSettings) {
           const { id, ...payload } = fullSettings
           saveSettingsToCloud(payload).catch(e => console.error(e))
        }
      }, 1000)
    }
  }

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

  onMounted(async () => {
    await loadSettings()
    if (getRendition()) apply()
  })

  watch(theme, () => {
    apply()
    saveSettings()
  })

  return {
    theme,
    apply
  }
}