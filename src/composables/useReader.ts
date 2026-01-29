import { Book } from 'epubjs'
import { useEpubCore } from './useEpubCore'
import { useReaderProgress } from './useReaderProgress'
import { useReaderTheme } from './useReaderTheme'

export function useReader(options: {
  bookId: number
  bookUrl: string
}) {
  const core = useEpubCore(options.bookUrl)
  
  // 1. 初始化进度模块
  const progressHelper = useReaderProgress(
    options.bookId, 
    core.book as any,     // 【修复点1】加 as any 解决类型报错
    core.locationsReady   // 传入 信号 ref
  )
  
  const theme = useReaderTheme(() => core.rendition.value)

  const init = async (el: string) => {
    // 1. 初始化书籍核心
    await core.initBook(el)

    // 2. 加载上次进度（如果存在）
    const lastCfi = await progressHelper.loadProgress()
    
    // 3. 渲染并跳转
    // 如果有存档跳存档，没存档跳首页
    // display() 不需要调用两次，一次就够了
    await core.rendition.value?.display(lastCfi || undefined)

    // 4. 强制同步一次 UI 状态 (解决初始高亮问题)
    core.syncCurrentHref()

    // 5. 绑定翻页监听
    // (这里只需要绑定一次，不要重复绑定)
    core.bindRelocated((loc) => {
      if (!core.book.value) return
      
      // 【修复点2】使用 progressHelper 而不是 progress
      progressHelper.handleRelocated(core.book.value as any, loc)
      
      // 更新高亮路径
      if (loc.start.href) {
        core.activeHref.value = loc.start.href.split('#')[0]
      }
    })

    // 6. 应用主题
    theme.apply()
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
    
    // 【修复点3】导出 progressRef
    // 注意：这里要导出的是 Ref<number>，而不是整个 helper 对象
    progress: progressHelper.progress, 

    // 导出主题相关的所有响应式变量
    fontFamily: theme.fontFamily,
    fontSize: theme.fontSize, // 新增
    lineHeight: theme.lineHeight,
    theme: theme.theme
  }
}