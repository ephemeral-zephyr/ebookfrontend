import { ref, watch, onMounted } from 'vue'
import type { Rendition } from 'epubjs'
import { db } from '@/db'
import { useUserStore } from '@/stores/user'
import { saveSettingsToCloud, getSettingsFromCloud } from '@/api/reader'
import type { Theme } from '@/composables/types'

const theme = ref<Theme>('light')
const brightness = ref(1.0) // 1.0 = 最亮, 0.4 = 最暗
let isThemesRegistered = false
// 2. 新增：自定义颜色的全局状态 (默认给一组舒适的颜色)
const customBackgroundColor = ref('#FAF9DE') // 杏仁黄
const customTextColor = ref('#555555')       // 深灰
// 扩展主题列表：增加 Green (护眼) 和 Blue (极夜)
  const THEME_LIST = {
    light: { 
      label: '默认', 
      body: { color: '#222222 !important', background: '#FFFFFF !important' } 
    },
    sepia: { 
      label: '羊皮纸', 
      body: { color: '#5b4636 !important', background: '#F4ECD8 !important' } 
    },
    green: { 
      label: '护眼', 
      body: { color: '#003300 !important', background: '#C7EDCC !important' } 
    },
    blue: { 
      label: '极夜', 
      body: { color: '#B0B6C7 !important', background: '#1A233C !important' } 
    },
    dark: { 
      label: '夜间', 
      body: { color: '#999999 !important', background: '#1a1a1a !important' } 
    }
  }
export function useReaderColor(getRendition: () => Rendition | null) {
  // 1. 获取当前用户 ID
  const getCurrentUserId = () => userStore.userInfo?.id || 0
  const userStore = useUserStore()
  let syncTimer: any = null

  // 1. 加载设置
  const loadSettings = async () => {
    try {
      const uid = getCurrentUserId()
      let setting = await db.settings.where('userId').equals(uid).first()
      if (!setting) {
        // 1. 创建对象时，不需要传 id (因为是自增的)
        // 2. 必须传 userId
        const newSetting = { userId: uid } 
        
        // 3. add 方法会返回新生成的 id
        const id = await db.settings.add(newSetting) as number
        
        // 4. 补全内存中的对象
        setting = { ...newSetting, id }
      }

      // 云端同步尝试
      if (userStore.token) {
         try {
           const res: any = await getSettingsFromCloud()
           if (res.data) {
             const cloudData = { 
               theme: res.data.theme, 
               // 假设云端还没存 brightness，以后可以在这里扩展
               brightness: res.data.brightness, 
               // 3. 同步云端自定义颜色
               customBackgroundColor: res.data.customBackgroundColor,
               customTextColor: res.data.customTextColor
             }
             // 合并云端数据到本地
             if (cloudData.theme) setting.theme = cloudData.theme
             if (cloudData.brightness) setting.brightness = cloudData.brightness
             
             await db.settings.update(1, cloudData)
           }
         } catch(e) { console.warn(e) }
      }

      if (setting) {
        if (setting.theme) theme.value = setting.theme as Theme
        // 加载亮度，默认 1
        if (setting.brightness !== undefined) brightness.value = setting.brightness
        // 4. 加载本地自定义颜色
        if (setting.customBackgroundColor) customBackgroundColor.value = setting.customBackgroundColor
        if (setting.customTextColor) customTextColor.value = setting.customTextColor
      }
    } catch (e) {
      console.error('加载样式设置失败', e)
    }
  }

  // 2. 保存设置
  const saveSettings = async () => {
    const uid = getCurrentUserId()
    // 查询出当前用户的设置记录主键 ID
    const currentSetting = await db.settings.where('userId').equals(uid).first()

    const payload = { 
      theme: theme.value,
      brightness: brightness.value,
      customBackgroundColor: customBackgroundColor.value,
      customTextColor: customTextColor.value,
      userId: uid
    }
    
    // ✅ 2. 本地更新
    if (currentSetting && currentSetting.id) {
       // 这里可以直接使用 payload
       await db.settings.update(currentSetting.id, payload)
    }
    
    
    if (userStore.token) {
      if (syncTimer) clearTimeout(syncTimer)
      syncTimer = setTimeout(async () => {
        saveSettingsToCloud(payload).catch(e => console.error(e))
      }, 2000)
    }
  }

  // 应用主题到 Epub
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
    
    // 强制更新 CSS 变量以确保背景色切换顺滑
    // 注意：这里我们提取当前主题定义的颜色
    // @ts-ignore
    //const targetTheme = THEME_LIST[theme.value]
    let bg, color
    
    // 6. 核心逻辑：判断是预设还是自定义
    if (theme.value === 'custom') {
        // 自定义模式：直接使用 ref 的值
        bg = customBackgroundColor.value
        color = customTextColor.value
        // 注册一个名为 custom 的主题
        r.themes.register('custom', { 
            body: { 
                'background-color': `${bg} !important`,
                'color': `${color} !important` 
            } 
        })
    } else {
        // 预设模式
        // @ts-ignore
        const targetTheme = THEME_LIST[theme.value] || THEME_LIST['light']
        bg = targetTheme.body.background.replace('!important', '').trim()
        color = targetTheme.body.color.replace('!important', '').trim()
    }
    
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

  // 监听变化
  watch([theme, brightness, customBackgroundColor, customTextColor], () => {
    apply()
    saveSettings()
  })

  // 当用户变化时，必须重新加载属于新用户的设置
  watch(() => userStore.userInfo?.id, async (newId) => {
      if (newId !== undefined) {
          await loadSettings()
          apply() // 立即应用新用户的颜色设置
      }
  })

  return {
    theme,
    brightness, // 暴露亮度
    THEME_LIST, // 暴露给 UI 用于生成列表
    customBackgroundColor, // 导出
    customTextColor,       // 导出
    apply
  }
}