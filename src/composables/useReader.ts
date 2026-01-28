import { Book } from 'epubjs'
import { useEpubCore } from './useEpubCore'
import { useReaderProgress } from './useReaderProgress'
import { useReaderTheme } from './useReaderTheme'

export function useReader(options: {
  bookId: number
  bookUrl: string
}) {
  const core = useEpubCore(options.bookUrl)
  const progress = useReaderProgress(options.bookId)
  const theme = useReaderTheme(() => core.rendition.value)

  const init = async (el: string) => {
    await core.initBook(el)

    const lastCfi = await progress.loadProgress()
    if (lastCfi) {
      await core.rendition.value?.display(lastCfi)
    }else {
      // 如果没有存档，默认显示第一页
      await core.rendition.value?.display()
    }

    // 先执行 display
    await core.rendition.value?.display(lastCfi || undefined)
    // --- 新增：强制同步一次当前的 Href ---
    core.syncCurrentHref()

    core.bindRelocated(loc => {
      if (!core.book.value) return
      progress.handleRelocated(core.book.value as unknown as Book , loc)
      core.activeHref.value = loc.start.href.split('#')[0]
    })

    // 3. 加载上次进度并跳转
    const savedCfi = await progress.loadProgress()
    if (savedCfi) {
      core.rendition.value?.display(savedCfi)
    }

    // 强制触发一次响应式更新
    if (core.activeHref.value === '') {
      core.syncCurrentHref()
    }

      theme.apply()
  }

  return {
    init,
    next: () => core.rendition.value?.next(),
    prev: () => core.rendition.value?.prev(),
    resize: core.resize,
    goTo: (href: string) => {
      core.activeHref.value = href; // 1. 先同步 UI 状态
      return core.rendition.value?.display(href); // 2. 执行跳转
    },

    toc: core.toc,
    activeHref: core.activeHref,
    progress: progress.progress,

    fontFamily: theme.fontFamily,
    lineHeight: theme.lineHeight,
    theme: theme.theme
    
  }
}
