import { ref, watch } from 'vue';
export function useReaderFontSize(getRendition) {
    const fontSize = ref(16);
    const apply = () => {
        const r = getRendition();
        if (!r)
            return;
        r.themes.override('font-size', `${fontSize.value}px`);
    };
    watch(fontSize, apply);
    return {
        fontSize,
        apply
    };
}
//# sourceMappingURL=useReaderFontSize.js.map