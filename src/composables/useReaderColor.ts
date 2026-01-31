// src/composables/useReaderColor.ts
import { ref, watch, onMounted } from 'vue'
import type { Rendition } from 'epubjs'
import { db } from '@/db'

export function useReaderColor(getRendition: () => Rendition | null) {
  const theme = ref<'light' | 'sepia' | 'dark'>('light')

  const THEME_LIST = {
    light: { body: { color: '#000 !important', background: '#fff !important' } },
    sepia: { body: { color: '#5b4636 !important', background: '#f4ecd8 !important' } },
    dark:  { body: { color: '#ccc !important', background: '#1a1a1a !important' } }
  }

  let isThemesRegistered = false

  // 【新增】加载逻辑
  const loadSettings = async () => {
    try {
      let setting = await db.settings.get(1)
      if (!setting) {
        await db.settings.add({ id: 1 })
        setting = { id: 1 }
      }
      if (setting.theme) theme.value = setting.theme
    } catch (e) {
      console.error('加载主题失败', e)
    }
  }

  // 【新增】保存逻辑
  const saveSettings = () => {
    db.settings.update(1, { theme: theme.value })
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