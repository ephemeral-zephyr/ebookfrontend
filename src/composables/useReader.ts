import { Book } from 'epubjs'
import { useEpubCore } from './useEpubCore'
import { useReaderProgress } from './useReaderProgress'
import { useReaderColor } from './useReaderColor'
import { useReaderFont } from './useReaderFont'
import { useReaderSearch } from './useReaderSearch'

export function useReader(options: {
  bookId: number
  bookUrl: string
}) {
  const core = useEpubCore(options.bookUrl)
  
  const progressHelper = useReaderProgress(
    options.bookId, 
    core.book as any,
    core.locationsReady
  )
  
  const color = useReaderColor(() => core.rendition.value)
  // font 现在包含了 排版 + 视图
  const font = useReaderFont(() => core.rendition.value)

  const search = useReaderSearch(() => core.book.value as any)

  const init = async (el: string) => {

    await core.initBook(el)
    const lastCfi = await progressHelper.loadProgress()
    await core.rendition.value?.display(lastCfi || undefined)
    
    core.syncCurrentHref()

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
    clearSearch: search.clearSearch
  }
}