import { ref,computed } from 'vue'
import { useEpubCore } from './useEpubCore'
import { useReaderProgress } from './useReaderProgress'
import { useReaderColor } from './useReaderColor'
import { useReaderFont } from './useReaderFont'
import { useReaderSearch } from './useReaderSearch'
import { useReaderAnnotations } from './useReaderAnnotations'
import { useTTS } from './useTTS'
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

  // ✅ 2. 初始化 TTS
  const tts = useTTS()
  
  // 定义一个变量，标记是否处于“自动朗读模式”
  // 为什么要这个？因为有时用户手动翻页，如果没在听书，不需要自动读。
  const isTTSActive = ref(false)

  // ✅ 3. 核心：开启听书逻辑
  const startSpeaking = async () => {

      // 🛡️✅ 新增：安全检查
    // 如果没有 rendition (说明 EpubViewer 没加载)，或者书还没准备好
    if (!core.rendition.value) {
      console.warn('当前没有打开书籍，无法启动听书')
      alert('请先在书架中打开一本书，才能开始听书。')
    }

    isTTSActive.value = true
    const text = await core.getCurrentPageText()
      // 传入 onEnd 回调：读完这一页，自动翻到下一页
      tts.speak(text, () => {
            if (isTTSActive.value) {
                core.rendition.value?.next() // 读完自动翻页
            }
      })
  }

  // 停止听书
  const stopSpeaking = () => {
      isTTSActive.value = false
      tts.stop()
  }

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

    // ✅ 4. 修改 relocated 回调
        core.bindRelocated(async (loc) => {
             if (!core.book.value) return
             progressHelper.handleRelocated(core.book.value as any, loc)
             if (loc.start.href) {
                core.activeHref.value = loc.start.href.split('#')[0]
             }

             // 🔥🔥🔥【新增听书联动】🔥🔥🔥
             // 如果当前处于听书模式（无论是刚读完翻页，还是用户手滑翻页）
             // 只要翻页了，就提取新内容并朗读
             if (isTTSActive.value) {
                 // 稍微延迟一下，确保渲染完成文本可获取
                 setTimeout(async () => {
                     const text = await core.getCurrentPageText()
                     // 继续朗读，读完再次触发 next
                     tts.speak(text, () => {
                         if (isTTSActive.value) {
                             core.rendition.value?.next()
                         }
                     })
                 }, 200)
             }
        })

  }

  return {
    init,
    tts,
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
    updateManualProgress: progressHelper.updateManualProgress,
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
    clearAnnotations: notes.clearAnnotations, // 导出此方法
    removeAnnotation: notes.removeAnnotation,
    updateAnnotation: notes.updateAnnotation,
    
    // 【新增】导出菜单相关
    menuState: notes.menuState,
    confirmSelection: notes.confirmSelection,
    copySelection: notes.copyText,
    deleteSelection: notes.deleteCurrentSelection,
    editNote: notes.editCurrentNote,

    reset: core.resetState,
    startSpeaking, 
    stopSpeaking,
    images: core.images,
    
  }
}