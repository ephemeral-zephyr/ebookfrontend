const props = defineProps();
const emit = defineEmits();
const __VLS_ctx = {
    ...{},
    ...{},
    ...{},
    ...{},
    ...{},
};
let __VLS_components;
let __VLS_intrinsics;
let __VLS_directives;
__VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
    ...{ class: "reading-settings" },
});
/** @type {__VLS_StyleScopedClasses['reading-settings']} */ ;
__VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
    ...{ class: "group" },
});
/** @type {__VLS_StyleScopedClasses['group']} */ ;
__VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
    ...{ class: "label" },
});
/** @type {__VLS_StyleScopedClasses['label']} */ ;
for (const [f] of __VLS_vFor((['default', 'serif', 'sans']))) {
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                __VLS_ctx.emit('update:fontFamily', f);
                // @ts-ignore
                [emit,];
            } },
        key: (f),
        ...{ class: ({ active: __VLS_ctx.fontFamily === f }) },
    });
    /** @type {__VLS_StyleScopedClasses['active']} */ ;
    (f);
    // @ts-ignore
    [fontFamily,];
}
__VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
    ...{ class: "group" },
});
/** @type {__VLS_StyleScopedClasses['group']} */ ;
__VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
    ...{ class: "label" },
});
/** @type {__VLS_StyleScopedClasses['label']} */ ;
for (const [h] of __VLS_vFor(([1.4, 1.6, 1.8, 2.0]))) {
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                __VLS_ctx.emit('update:lineHeight', h);
                // @ts-ignore
                [emit,];
            } },
        key: (h),
        ...{ class: ({ active: __VLS_ctx.lineHeight === h }) },
    });
    /** @type {__VLS_StyleScopedClasses['active']} */ ;
    (h);
    // @ts-ignore
    [lineHeight,];
}
__VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
    ...{ class: "group" },
});
/** @type {__VLS_StyleScopedClasses['group']} */ ;
__VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
    ...{ class: "label" },
});
/** @type {__VLS_StyleScopedClasses['label']} */ ;
for (const [s] of __VLS_vFor(([14, 16, 18, 20, 22]))) {
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                __VLS_ctx.emit('update:fontSize', s);
                // @ts-ignore
                [emit,];
            } },
        key: (s),
        ...{ class: ({ active: __VLS_ctx.fontSize === s }) },
    });
    /** @type {__VLS_StyleScopedClasses['active']} */ ;
    (s);
    // @ts-ignore
    [fontSize,];
}
__VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
    ...{ class: "group" },
});
/** @type {__VLS_StyleScopedClasses['group']} */ ;
__VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
    ...{ class: "label" },
});
/** @type {__VLS_StyleScopedClasses['label']} */ ;
for (const [t] of __VLS_vFor((['light', 'sepia', 'dark']))) {
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                __VLS_ctx.emit('update:theme', t);
                // @ts-ignore
                [emit,];
            } },
        key: (t),
        ...{ class: ({ active: __VLS_ctx.theme === t }) },
    });
    /** @type {__VLS_StyleScopedClasses['active']} */ ;
    (t);
    // @ts-ignore
    [theme,];
}
// @ts-ignore
[];
const __VLS_export = (await import('vue')).defineComponent({
    __typeEmits: {},
    __typeProps: {},
});
export default {};
//# sourceMappingURL=ReadingSettings.vue.js.map