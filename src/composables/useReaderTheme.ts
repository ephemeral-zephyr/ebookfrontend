import { ref, watch } from 'vue'
import type { Rendition } from 'epubjs'

export function useReaderTheme(getRendition: () => Rendition | null) {
    const fontFamily = ref<'default' | 'serif' | 'sans'>('default')
    const lineHeight = ref(1.6)
    const theme = ref<'light' | 'sepia' | 'dark'>('light')

    const THEME_LIST = {
        light: { body: { color: '#000', background: '#fff' } },
        sepia: { body: { color: '#5b4636', background: '#f4ecd8' } },
        dark: { body: { color: '#ccc', background: '#1a1a1a' } }
    }

    const apply = () => {
    const r = getRendition()

    if (!r) return

    console.log('[apply] 执行样式变更', { theme: theme.value, lineHeight: lineHeight.value })

    // 1. 必须先注册，才能 select
    // 注意：这里的 register 可以在初始化时做一次，也可以每次 apply 时重写
    Object.entries(THEME_LIST).forEach(([name, style]) => {
      r.themes.register(name, style)
    })

    // 2. 切换主题
    r.themes.select(theme.value)

    // 3. 强制覆盖字体
    const fontVal = fontFamily.value === 'serif' ? 'serif' : fontFamily.value === 'sans' ? 'sans-serif' : 'inherit'
    r.themes.override('font-family', fontVal)

    // 4. 强制覆盖行高 (这里建议直接用 override 针对 body，而不是 '*')
    r.themes.override('line-height', String(lineHeight.value))
    }



    watch([fontFamily, lineHeight, theme], apply)

    return {
        fontFamily,
        lineHeight,
        theme,
        apply
    }
}
