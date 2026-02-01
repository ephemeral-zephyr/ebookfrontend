import { ref } from 'vue'
import { useEpubCore } from './useEpubCore'
import { useReaderProgress } from './useReaderProgress'
import { useReaderColor } from './useReaderColor'
import { useReaderFont } from './useReaderFont'
import { useReaderSearch } from './useReaderSearch'
import { useReaderAnnotations } from './useReaderAnnotations'

export function useReader() {
  const core = useEpubCore()
  
  // 【修改点 1】：定义响应式 bookId
  const currentBookId = ref<number>(0)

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
    currentBookId
  )

  const init = async (el: string, id: number, urlOrData: string | ArrayBuffer) => {
    // 1. 先更新 ID，这样 progressHelper 知道该去拉哪本书的数据
    currentBookId.value = id
    
    // 2. 尝试获取上次进度 (此时还没加载书，很快)
    const lastCfi = await progressHelper.loadProgress()
    console.log('读取到进度:', lastCfi)

    // 3. 初始化书籍，并直接传入 lastCfi
    // 这样 useEpubCore 里的 display() 就会直接渲染正确位置
    await core.initBook(el, urlOrData, lastCfi || undefined)
    
    core.syncCurrentHref()

    // 4. 注册钩子
    notes.registerHooks()

    core.bindRelocated((loc) => {
      if (!core.book.value) return
      progressHelper.handleRelocated(core.book.value as any, loc)
      if (loc.start.href) {
        core.activeHref.value = loc.start.href.split('#')[0]
      }
    })

    color.apply()
    font.apply()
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