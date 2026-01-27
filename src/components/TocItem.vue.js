import { ref, watch, nextTick, computed } from 'vue';
const props = defineProps();
const emit = defineEmits();
const level = props.level ?? 0;
function isInActivePath(item, activeHref) {
    if (item.href === activeHref)
        return true;
    if (!item.subitems)
        return false;
    return item.subitems.some(child => isInActivePath(child, activeHref));
}
const shouldExpand = computed(() => isInActivePath(props.item, props.activeHref));
const isActive = computed(() => props.item.href === props.activeHref);
const hasChildren = computed(() => props.item.subitems && props.item.subitems.length > 0);
const expanded = computed(() => props.activeHref.startsWith(props.item.href));
const elRef = ref(null);
watch(() => props.activeHref, async () => {
    if (props.item.href === props.activeHref) {
        await nextTick();
        elRef.value?.scrollIntoView({
            block: 'nearest',
            behavior: 'smooth'
        });
    }
}, { immediate: true });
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
/** @type {__VLS_StyleScopedClasses['toc-label']} */ ;
/** @type {__VLS_StyleScopedClasses['toc-label']} */ ;
/** @type {__VLS_StyleScopedClasses['arrow']} */ ;
__VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.onSelect?.(__VLS_ctx.item.href);
            // @ts-ignore
            [onSelect, item,];
        } },
    ref: "elRef",
    ...{ class: "toc-item" },
    ...{ class: ({ active: __VLS_ctx.item.href === __VLS_ctx.activeHref }) },
    ...{ style: ({ paddingLeft: `${(__VLS_ctx.level ?? 0) * 16 + 12}px` }) },
});
/** @type {__VLS_StyleScopedClasses['toc-item']} */ ;
/** @type {__VLS_StyleScopedClasses['active']} */ ;
if (__VLS_ctx.hasChildren) {
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "arrow" },
        ...{ class: ({ open: __VLS_ctx.expanded }) },
    });
    /** @type {__VLS_StyleScopedClasses['arrow']} */ ;
    /** @type {__VLS_StyleScopedClasses['open']} */ ;
}
__VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.emit('select', __VLS_ctx.item.href);
            // @ts-ignore
            [item, item, activeHref, level, hasChildren, expanded, emit,];
        } },
    ...{ class: "toc-label" },
    ...{ class: ({ active: __VLS_ctx.isActive }) },
    ...{ style: ({ paddingLeft: `${__VLS_ctx.level * 16 + 12}px` }) },
});
/** @type {__VLS_StyleScopedClasses['toc-label']} */ ;
/** @type {__VLS_StyleScopedClasses['active']} */ ;
(__VLS_ctx.item.label);
let __VLS_0;
/** @ts-ignore @type {typeof __VLS_components.transition | typeof __VLS_components.Transition | typeof __VLS_components.transition | typeof __VLS_components.Transition} */
transition;
// @ts-ignore
const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new __VLS_0({
    name: "toc-expand",
}));
const __VLS_2 = __VLS_1({
    name: "toc-expand",
}, ...__VLS_functionalComponentArgsRest(__VLS_1));
const { default: __VLS_5 } = __VLS_3.slots;
if (__VLS_ctx.hasChildren && __VLS_ctx.expanded) {
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "toc-children" },
    });
    /** @type {__VLS_StyleScopedClasses['toc-children']} */ ;
    for (const [child] of __VLS_vFor((__VLS_ctx.item.subitems))) {
        let __VLS_6;
        /** @ts-ignore @type {typeof __VLS_components.TocItem} */
        TocItem;
        // @ts-ignore
        const __VLS_7 = __VLS_asFunctionalComponent1(__VLS_6, new __VLS_6({
            key: (child.href),
            item: (child),
            activeHref: (__VLS_ctx.activeHref),
            level: ((__VLS_ctx.level ?? 0) + 1),
            onSelect: (__VLS_ctx.onSelect),
        }));
        const __VLS_8 = __VLS_7({
            key: (child.href),
            item: (child),
            activeHref: (__VLS_ctx.activeHref),
            level: ((__VLS_ctx.level ?? 0) + 1),
            onSelect: (__VLS_ctx.onSelect),
        }, ...__VLS_functionalComponentArgsRest(__VLS_7));
        // @ts-ignore
        [onSelect, item, item, activeHref, level, level, hasChildren, expanded, isActive,];
    }
}
// @ts-ignore
[];
var __VLS_3;
// @ts-ignore
[];
const __VLS_export = (await import('vue')).defineComponent({
    __typeEmits: {},
    __typeProps: {},
});
export default {};
//# sourceMappingURL=TocItem.vue.js.map