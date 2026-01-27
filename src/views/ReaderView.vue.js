import { onMounted, onBeforeUnmount, computed } from 'vue';
import { useReader } from '@/composables/useReader';
import TocItem from '@/components/TocItem.vue';
import ReadingSettings from '@/components/ReadingSettings.vue';
const reader = useReader({
    bookId: 1,
    bookUrl: '/books/demo.epub'
});
const tocList = computed(() => reader.toc.value);
const progressPercent = computed(() => {
    return (reader.progress.value * 100).toFixed(2);
});
const onKeydown = (e) => {
    if (e.key === 'ArrowRight')
        reader.next();
    if (e.key === 'ArrowLeft')
        reader.prev();
};
const onClick = (e) => {
    const x = e.clientX;
    const w = window.innerWidth;
    if (x < w * 0.3)
        reader.prev();
    else if (x > w * 0.7)
        reader.next();
};
onMounted(() => {
    reader.init('viewer');
    window.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeydown);
});
const __VLS_ctx = {
    ...{},
    ...{},
};
let __VLS_components;
let __VLS_intrinsics;
let __VLS_directives;
/** @type {__VLS_StyleScopedClasses['toc-item']} */ ;
/** @type {__VLS_StyleScopedClasses['toc-item']} */ ;
if (__VLS_ctx.tocList.length) {
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "toc" },
    });
    /** @type {__VLS_StyleScopedClasses['toc']} */ ;
    for (const [item] of __VLS_vFor((__VLS_ctx.tocList))) {
        const __VLS_0 = TocItem;
        // @ts-ignore
        const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new __VLS_0({
            ...{ 'onSelect': {} },
            key: (item.href),
            item: (item),
            activeHref: (__VLS_ctx.reader.activeHref.value),
        }));
        const __VLS_2 = __VLS_1({
            ...{ 'onSelect': {} },
            key: (item.href),
            item: (item),
            activeHref: (__VLS_ctx.reader.activeHref.value),
        }, ...__VLS_functionalComponentArgsRest(__VLS_1));
        let __VLS_5;
        const __VLS_6 = ({ select: {} },
            { onSelect: (__VLS_ctx.reader.goTo) });
        var __VLS_3;
        var __VLS_4;
        // @ts-ignore
        [tocList, tocList, reader, reader,];
    }
}
__VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
    ...{ onClick: (__VLS_ctx.onClick) },
    ...{ class: "reader" },
});
/** @type {__VLS_StyleScopedClasses['reader']} */ ;
__VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
    id: "viewer",
});
__VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
    ...{ class: "toolbar" },
});
/** @type {__VLS_StyleScopedClasses['toolbar']} */ ;
__VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
    ...{ onClick: (__VLS_ctx.reader.prev) },
});
__VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
    ...{ onClick: (__VLS_ctx.reader.next) },
});
__VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
(__VLS_ctx.progressPercent);
const __VLS_7 = ReadingSettings;
// @ts-ignore
const __VLS_8 = __VLS_asFunctionalComponent1(__VLS_7, new __VLS_7({
    ...{ 'onUpdate:fontFamily': {} },
    ...{ 'onUpdate:lineHeight': {} },
    ...{ 'onUpdate:theme': {} },
    ...{ 'onUpdate:fontSize': {} },
    fontFamily: (__VLS_ctx.reader.fontFamily.value),
    lineHeight: (__VLS_ctx.reader.lineHeight.value),
    theme: (__VLS_ctx.reader.theme.value),
    fontSize: (__VLS_ctx.reader.fontSize.value),
}));
const __VLS_9 = __VLS_8({
    ...{ 'onUpdate:fontFamily': {} },
    ...{ 'onUpdate:lineHeight': {} },
    ...{ 'onUpdate:theme': {} },
    ...{ 'onUpdate:fontSize': {} },
    fontFamily: (__VLS_ctx.reader.fontFamily.value),
    lineHeight: (__VLS_ctx.reader.lineHeight.value),
    theme: (__VLS_ctx.reader.theme.value),
    fontSize: (__VLS_ctx.reader.fontSize.value),
}, ...__VLS_functionalComponentArgsRest(__VLS_8));
let __VLS_12;
const __VLS_13 = ({ 'update:fontFamily': {} },
    { 'onUpdate:fontFamily': (...[$event]) => {
            __VLS_ctx.reader.fontFamily.value = $event;
            // @ts-ignore
            [reader, reader, reader, reader, reader, reader, reader, onClick, progressPercent,];
        } });
const __VLS_14 = ({ 'update:lineHeight': {} },
    { 'onUpdate:lineHeight': (...[$event]) => {
            __VLS_ctx.reader.lineHeight.value = $event;
            // @ts-ignore
            [reader,];
        } });
const __VLS_15 = ({ 'update:theme': {} },
    { 'onUpdate:theme': (...[$event]) => {
            __VLS_ctx.reader.theme.value = $event;
            // @ts-ignore
            [reader,];
        } });
const __VLS_16 = ({ 'update:fontSize': {} },
    { 'onUpdate:fontSize': (...[$event]) => {
            __VLS_ctx.reader.fontSize.value = $event;
            // @ts-ignore
            [reader,];
        } });
var __VLS_10;
var __VLS_11;
// @ts-ignore
[];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
//# sourceMappingURL=ReaderView.vue.js.map