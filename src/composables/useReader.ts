import { ref,computed } from 'vue'
import { useEpubCore } from './useEpubCore'
import { useReaderProgress } from './useReaderProgress'
import { useReaderColor } from './useReaderColor'
import { useReaderFont } from './useReaderFont'
import { useReaderSearch } from './useReaderSearch'
import { useReaderAnnotations } from './useReaderAnnotations'
import type { CurrentBookContext } from './types'
export function useReader() {
  const core = useEpubCore()
  
  // 【修改点 1】：定义响应式 bookId
  //const currentBookId = ref<number>(0)
  // 不再只是 currentBookId = ref(0)，而是存储完整的上下文对象
  const currentBook = ref<CurrentBookContext | null>(null)

  // 🔄 【核心修改点 2】：向下兼容
  // 为了让 useReaderProgress 继续工作（它只需要数字 ID），我们造一个 computed
  const currentBookId = computed(() => currentBook.value?.id || 0)

  // 【修改点 2】：传入 Ref 类型的 bookId
  const progressHelper = useReaderProgress(
    currentBookId, 
    core.book as any,
    core.locationsReady
  )
 
  const color = useReaderColor(() => core.rendition.value)
  const font = useReaderFont(() => core.rendition.value)
  const search = useReaderSearch(() => core.book.value as any)
  const notes = useReaderAnnotations(
    () => core.book.value as any, 
    () => core.rendition.value,
    currentBook
  )

  const init = async (el: string, id: number, cloudId: number | undefined, urlOrData: string | ArrayBuffer) => {
    // 1. 先更新 ID，这样 progressHelper 知道该去拉哪本书的数据
    currentBook.value = { id, cloudId }
    
    // 2. 尝试获取上次进度 (此时还没加载书，很快)
    const lastCfi = await progressHelper.loadProgress()
    console.log('读取到进度:', lastCfi)

    // 3. 初始化书籍，并直接传入 lastCfi
    // 这样 useEpubCore 里的 display() 就会直接渲染正确位置
    await core.initBook(el, urlOrData, lastCfi || undefined)
    
    // 🔥🔥🔥【核心修改：先变身，再拍照】🔥🔥🔥
    // 必须先应用字体和样式，让文字排版稳定下来
    // 如果 font.apply 是异步的，建议加 await
    await font.apply() 
    color.apply()

    // 4. 样式定型后，再注册钩子 & 加载标注
    // 这样计算出来的坐标才是最终正确的
    notes.registerHooks()

    // 手动触发一次标注加载 (为了保险，确保样式应用后刷新数据)
    // 如果你的 useReaderAnnotations 里有 watch 监听，这一步可能自动触发，但手动调用更稳
    if (notes.loadAnnotations) {
       // 注意：这里可能需要稍微延迟一点点，确保渲染引擎处理完样式
       setTimeout(() => {
           notes.loadAnnotations()
       }, 50) 
    }

    core.bindRelocated((loc) => {
      if (!core.book.value) return
      progressHelper.handleRelocated(core.book.value as any, loc)
      if (loc.start.href) {
        core.activeHref.value = loc.start.href.split('#')[0]
      }
    })

  }

  return {
    init,
    next: () => core.rendition.value?.next(),
    prev: () => core.rendition.value?.prev(),
    resize: core.resize,
    goTo: (href: string) => {
      if (!href.startsWith('epubcfi')) {
        core.activeHref.value = href
      }
      return core.rendition.value?.display(href)
    },
    toc: core.toc,
    activeHref: core.activeHref,
    locationsReady: core.locationsReady, 
    progress: progressHelper.progress,
    // 【新增】：导出元数据，用于显示标题
    metadata: core.metadata,

    fontFamily: font.fontFamily,
    fontSize: font.fontSize,
    lineHeight: font.lineHeight,
    fontWeight: font.fontWeight,
    viewMode: font.viewMode,
    
    // --- 颜色与主题相关 (修改部分) ---
    theme: color.theme,
    brightness: color.brightness,       // 👈 新增：导出亮度状态
    themeList: color.THEME_LIST,        // 👈 新增：导出主题列表常量
    customBackgroundColor: color.customBackgroundColor,
    customTextColor: color.customTextColor,
    // -----------------------------

    searchResults: search.searchResults,
    isSearching: search.isSearching,
    doSearch: search.doSearch,
    clearSearch: search.clearSearch,

    annotations: notes.annotations,
    removeAnnotation: notes.removeAnnotation,
    updateAnnotation: notes.updateAnnotation,
    
    // 【新增】导出菜单相关
    menuState: notes.menuState,
    confirmSelection: notes.confirmSelection,
    copySelection: notes.copyText,
    deleteSelection: notes.deleteCurrentSelection,
    editNote: notes.editCurrentNote,

    reset: core.resetState,
  }
}