import { ref, watch } from 'vue';
export function useReaderTheme(getRendition) {
    const fontFamily = ref('default');
    const lineHeight = ref(1.6);
    const theme = ref('light');
    const fontSize = ref(16);
    const THEME_LIST = {
        light: { body: { color: '#000', background: '#fff' } },
        sepia: { body: { color: '#5b4636', background: '#f4ecd8' } },
        dark: { body: { color: '#ccc', background: '#1a1a1a' } }
    };
    const STORAGE_KEY = 'reader-settings';
    const loadSettings = () => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed.theme)
                    theme.value = parsed.theme;
                if (parsed.fontFamily)
                    fontFamily.value = parsed.fontFamily;
                if (parsed.lineHeight)
                    lineHeight.value = parsed.lineHeight;
                if (parsed.fontSize)
                    fontSize.value = parsed.fontSize;
            }
        }
        catch (e) {
            console.error('加载设置失败:', e);
        }
    };
    const saveSettings = () => {
        try {
            const toSave = {
                theme: theme.value,
                fontFamily: fontFamily.value,
                lineHeight: lineHeight.value,
                fontSize: fontSize.value
            };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
        }
        catch (e) {
            console.error('保存设置失败:', e);
        }
    };
    const apply = () => {
        const r = getRendition();
        if (!r)
            return;
        console.log('[apply] 执行样式变更', { theme: theme.value, lineHeight: lineHeight.value, fontSize: fontSize.value });
        // 1. 必须先注册，才能 select
        // 注意：这里的 register 可以在初始化时做一次，也可以每次 apply 时重写
        Object.entries(THEME_LIST).forEach(([name, style]) => {
            r.themes.register(name, style);
        });
        // 2. 切换主题
        r.themes.select(theme.value);
        // 3. 强制覆盖字体
        const fontVal = fontFamily.value === 'serif' ? 'serif' : fontFamily.value === 'sans' ? 'sans-serif' : 'inherit';
        r.themes.override('font-family', fontVal);
        // 4. 强制覆盖行高 (这里建议直接用 override 针对 body，而不是 '*')
        r.themes.override('line-height', String(lineHeight.value));
        // 5. 强制覆盖字号
        r.themes.override('font-size', `${fontSize.value}px`);
    };
    watch([fontFamily, lineHeight, theme, fontSize], () => {
        apply();
        saveSettings();
    });
    return {
        fontFamily,
        lineHeight,
        theme,
        fontSize,
        apply,
        loadSettings
    };
}
//# sourceMappingURL=useReaderTheme.js.map