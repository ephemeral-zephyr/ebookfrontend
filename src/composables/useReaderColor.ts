import { ref, watch, onMounted } from 'vue'
import type { Rendition } from 'epubjs'
import { db } from '@/db'
import { useUserStore } from '@/stores/user'
import { saveSettingsToCloud, getSettingsFromCloud } from '@/api/reader'
import type { Theme } from '@/composables/types'

// 🛑 1. 在函数外部或顶部定义一个标志位
let isColorHookRegistered = false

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
  
  // ♻️ 修改后的全局变量更新逻辑
  const updateGlobalCssVars = (bgColor: string, textColor: string, themeName: string) => {
    const root = document.documentElement
    
    // 清理颜色字符串
    const cleanBg = bgColor.replace('!important', '').trim()
    const cleanText = textColor.replace('!important', '').trim()
    
    // 🔍 核心判断：只有 'dark' 或 'blue' 才触发全局夜间模式
    const isNightMode = ['dark'].includes(themeName)

    if (isNightMode) {
      // === 🌙 夜间模式：全局跟随主题变黑 ===
      root.classList.add('dark')
      
      // 让侧边栏和背景跟随书籍的深色背景 (比如深灰或深蓝)
      root.style.setProperty('--app-bg', cleanBg)
      root.style.setProperty('--surface-bg', cleanBg) 
      root.style.setProperty('--text-primary', cleanText)
      root.style.setProperty('--text-secondary', '#a0a0a0')
      root.style.setProperty('--border-color', 'rgba(255, 255, 255, 0.1)') // 淡淡的白边
      root.style.setProperty('--hover-bg', 'rgba(255, 255, 255, 0.1)')
      root.style.setProperty('--active-bg', 'rgba(22, 119, 255, 0.2)') 
      root.style.setProperty('--active-text', '#4096ff')
      root.style.setProperty('--card-shadow', '0 2px 8px rgba(0,0,0,0.5)')

    } else {
      // === ☀️ 日间/其他模式：全局强制回滚到标准白色 ===
      // 哪怕你是羊皮纸(黄色)或护眼(绿色)，侧边栏依然保持干净的白色
      root.classList.remove('dark')
      
      root.style.setProperty('--app-bg', '#f5f7f9')      // 标准浅灰底
      root.style.setProperty('--surface-bg', '#ffffff')  // 标准纯白侧边栏
      root.style.setProperty('--text-primary', '#333333') // 标准黑字
      root.style.setProperty('--text-secondary', '#888888')
      root.style.setProperty('--border-color', '#eeeeee')
      root.style.setProperty('--hover-bg', '#f5f5f5')
      root.style.setProperty('--active-bg', '#e6f7ff')
      root.style.setProperty('--active-text', '#1677ff')
      root.style.setProperty('--card-shadow', '0 2px 8px rgba(0,0,0,0.05)')
    }
  }

  // 应用主题到 Epub 和 全局
  const apply = () => {
    // 1. 准备颜色数据
    let bg, color
    
    if (theme.value === 'custom') {
        bg = customBackgroundColor.value
        color = customTextColor.value
    } else {
        // @ts-ignore
        const targetTheme = THEME_LIST[theme.value] || THEME_LIST['light']
        bg = targetTheme.body.background
        color = targetTheme.body.color
    }

    // ✅ 2. 【新增】同步更新全局 CSS 变量 (优雅的关键)
    updateGlobalCssVars(bg, color, theme.value)

    // 3. 原有的 Epub 渲染逻辑 (保持不变，但做一点健壮性检查)
    const r = getRendition()
    if (!r) return // 如果还没初始化阅读器，只需要更新全局样式即可退出

    if (!isThemesRegistered) {
      Object.entries(THEME_LIST).forEach(([name, style]) => {
        r.themes.register(name, style)
      })
      isThemesRegistered = true
    }

    // 注册自定义主题 (如果需要)
    if (theme.value === 'custom') {
       r.themes.register('custom', { 
           body: { 
               'background-color': `${bg} !important`,
               'color': `${color} !important` 
           } 
       })
    }
    
    r.themes.select(theme.value)
    
    // 强制刷新 iframe 内部样式
    const cleanBg = bg.replace('!important', '').trim()
    const cleanColor = color.replace('!important', '').trim()

    const paintColor = (contents: any) => {
        if (contents.document && contents.document.body) {
            // 强行注入样式，防止被字体重置冲掉
            contents.document.body.style.setProperty('background-color', cleanBg, 'important')
            contents.document.body.style.setProperty('color', cleanColor, 'important')
            // 顺便把过渡加上
            contents.document.body.style.transition = 'background-color 0.3s, color 0.3s'
        }
    }
    
    // A. 立即执行一次 (针对当前已经存在的页面)
    const contents = r.getContents()
    if (Array.isArray(contents)) {
        contents.forEach(paintColor)
    } else if (contents) {
        paintColor(contents)
    }

    // B. 注册为钩子 (针对未来所有的页面重绘，包括字体切换、翻页)
    // 只有第一次调用 apply 时注册，防止重复注册导致性能问题
    if (!isColorHookRegistered) {
        r.hooks.content.register(paintColor)
        // 注意：这里我们不能简单地设为 true，因为 theme 变了 paintColor 里的闭包变量(颜色)也要变
        // 但 Epub.js 的 hooks 比较简单，最好的办法是每次 apply 先清除旧钩子（如果支持）或者利用 themes.select 兜底
        
        // 💡 修正策略：
        // Epub.js 的 hooks 注册后很难单独移除某个匿名函数。
        // 所以我们用一个“全局”的 ref 或者在 paintColor 内部读取最新的 ref 值。
        // 但为了简单有效，我们利用 r.views() 遍历刷新更稳妥。
        
        // 实际上，为了让上面的 B 步骤生效且支持换颜色，我们换一种写法：
        // 不在这里注册带闭包的 hook，而是单独注册一个“读取当前最新颜色”的 hook。
    }
  }

  // 🔥🔥🔥【补充修复】：在 onMounted 或 init 时注册一个“动态钩子” 🔥🔥🔥
  // 把它放在 apply 函数外面，作为 useReaderColor 的初始化逻辑
  const registerDynamicHook = () => {
      const r = getRendition()
      if (!r || isColorHookRegistered) return
      
      r.hooks.content.register((contents: any) => {
          // 这个钩子在每次渲染时触发，它去读取“当前最新”的 theme 对应的颜色
          // 这样就不怕 apply 里闭包变量过期了
          
          let bg, color
          if (theme.value === 'custom') {
              bg = customBackgroundColor.value
              color = customTextColor.value
          } else {
              // @ts-ignore
              const targetTheme = THEME_LIST[theme.value] || THEME_LIST['light']
              bg = targetTheme.body.background
              color = targetTheme.body.color
          }
          
          const cleanBg = bg.replace('!important', '').trim()
          const cleanColor = color.replace('!important', '').trim()
          
          if (contents.document && contents.document.body) {
              contents.document.body.style.setProperty('background-color', cleanBg, 'important')
              contents.document.body.style.setProperty('color', cleanColor, 'important')
          }
      })
      isColorHookRegistered = true
  }

  onMounted(async () => {
    await loadSettings()
    const r = getRendition()
    if (r) {
        registerDynamicHook() // ✅ 注册动态钩子
        apply()
    }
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