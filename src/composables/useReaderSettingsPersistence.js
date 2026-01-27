import { watch } from 'vue';
export function useReaderSettingsPersistence(settings) {
    const STORAGE_KEY = 'reader-settings';
    const loadSettings = () => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed.theme)
                    settings.theme.value = parsed.theme;
                if (parsed.fontFamily)
                    settings.fontFamily.value = parsed.fontFamily;
                if (parsed.lineHeight)
                    settings.lineHeight.value = parsed.lineHeight;
                if (parsed.fontSize)
                    settings.fontSize.value = parsed.fontSize;
            }
        }
        catch (e) {
            console.error('加载设置失败:', e);
        }
    };
    const saveSettings = () => {
        try {
            const toSave = {
                theme: settings.theme.value,
                fontFamily: settings.fontFamily.value,
                lineHeight: settings.lineHeight.value,
                fontSize: settings.fontSize.value
            };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
        }
        catch (e) {
            console.error('保存设置失败:', e);
        }
    };
    watch([settings.theme, settings.fontFamily, settings.lineHeight, settings.fontSize], saveSettings, { deep: true });
    return {
        loadSettings
    };
}
//# sourceMappingURL=useReaderSettingsPersistence.js.map