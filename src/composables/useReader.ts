import { Book } from 'epubjs'
import { ref } from 'vue' // 引入 ref
import { useEpubCore } from './useEpubCore'
import { useReaderProgress } from './useReaderProgress'
import { useReaderColor } from './useReaderColor'
import { useReaderFont } from './useReaderFont'
import { useReaderSearch } from './useReaderSearch'
import { useReaderAnnotations } from './useReaderAnnotations'


export function useReader() {
  const core = useEpubCore()
  const currentBookId = ref<number>(0)
  const progressHelper = useReaderProgress(
    1, // 初始传 0，init 时会更新
    core.book as any,
    core.locationsReady
  )
  
  const color = useReaderColor(() => core.rendition.value)
  // font 现在包含了 排版 + 视图
  const font = useReaderFont(() => core.rendition.value)

  const search = useReaderSearch(() => core.book.value as any)

  // 2. 初始化标注逻辑
  const notes = useReaderAnnotations(
    () => core.book.value as any, 
    () => core.rendition.value
  )

  const init = async (el: string, id: number, url: string) => {

    await core.initBook(el,url)
    const lastCfi = await progressHelper.loadProgress()
    await core.rendition.value?.display(lastCfi || undefined)
    
    core.syncCurrentHref()

    // 3. 【关键】注册标注监听
    // 必须在 rendition 创建后调用，否则无法监听
    notes.registerHooks()

    core.bindRelocated((loc) => {
      if (!core.book.value) return
      progressHelper.handleRelocated(core.book.value as any, loc)
      if (loc.start.href) {
        core.activeHref.value = loc.start.href.split('#')[0]
      }
    })

    color.apply()
    font.apply() // 这里会自动应用 font 里的 viewMode
  }

  return {
    init,
    next: () => core.rendition.value?.next(),
    prev: () => core.rendition.value?.prev(),
    resize: core.resize,
    
    goTo: (href: string) => {
      // 如果不是 cfi (不包含 epubcfi)，则认为是 href，需要更新 activeHref
      if (!href.startsWith('epubcfi')) {
        core.activeHref.value = href
      }
      return core.rendition.value?.display(href)
    },

    toc: core.toc,
    activeHref: core.activeHref,
    locationsReady: core.locationsReady, 
    progress: progressHelper.progress, 

    // 导出状态 (viewMode 现在来源于 font)
    fontFamily: font.fontFamily,
    fontSize: font.fontSize,
    lineHeight: font.lineHeight,
    fontWeight: font.fontWeight,
    viewMode: font.viewMode, // 从 font 导出
    
    theme: color.theme,

    // search
    searchResults: search.searchResults,
    isSearching: search.isSearching,
    doSearch: search.doSearch,
    clearSearch: search.clearSearch,

    // 4. 导出标注数据
    annotations: notes.annotations,
    removeAnnotation: notes.removeAnnotation,
    updateAnnotation: notes.updateAnnotation
  }
}