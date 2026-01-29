import { Book } from 'epubjs'
import { useEpubCore } from './useEpubCore'
import { useReaderProgress } from './useReaderProgress'
// 1. 引入拆分后的 hooks
import { useReaderColor } from './useReaderColor'
import { useReaderFont } from './useReaderFont'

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
  
  // 2. 分别初始化颜色和字体模块
  const color = useReaderColor(() => core.rendition.value)
  const font = useReaderFont(() => core.rendition.value)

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

    // 3. 分别应用初始设置
    color.apply()
    font.apply()
  }

  return {
    init,
    next: () => core.rendition.value?.next(),
    prev: () => core.rendition.value?.prev(),
    resize: core.resize,
    
    goTo: (href: string) => {
      core.activeHref.value = href; 
      return core.rendition.value?.display(href);
    },

    toc: core.toc,
    activeHref: core.activeHref,
    locationsReady: core.locationsReady, 
    progress: progressHelper.progress, 

    // 4. 导出重组后的状态 (保持扁平化，方便视图层使用)
    fontFamily: font.fontFamily,
    fontSize: font.fontSize,
    lineHeight: font.lineHeight,
    theme: color.theme
  }
}