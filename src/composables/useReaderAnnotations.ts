import { ref } from 'vue'
import type { Rendition, Book } from 'epubjs'
import type { Annotation } from './types'

export function useReaderAnnotations(
  getBook: () => Book | null,
  getRendition: () => Rendition | null
) {
  const annotations = ref<Annotation[]>([])

  // 生成唯一ID的简单辅助函数
  const generateId = () => Date.now().toString(36) + Math.random().toString(36).substr(2)

  // 辅助函数：根据 CFI 获取章节标题
  const getChapterTitle = (book: Book, cfi: string): string => {
    try {
      // 1. 先尝试通过 navigation.get(cfi) 直接获取目录项
      // epub.js 的 navigation 对象通常支持通过 href 或 cfi 查找
      const navItem = (book.navigation as any).get(cfi)
      if (navItem && navItem.label) {
        return navItem.label.trim()
      }

      // 2. 如果没找到，尝试通过 spine (骨架) 获取
      const spineItem = book.spine.get(cfi)
      if (spineItem) {
        // 再次尝试用 href 去目录找
        const navItemByHref = (book.navigation as any).get(spineItem.href)
        if (navItemByHref && navItemByHref.label) {
          return navItemByHref.label.trim()
        }
        // 实在找不到，就用 "第 N 章" 兜底
        return `第 ${spineItem.index + 1} 节`
      }
    } catch (e) {
      console.warn('获取章节标题失败', e)
    }
    return '未知章节'
  }

  // 核心 1: 添加标注 (数据 + 渲染)
  const addAnnotation = (cfi: string, text: string) => {
    const book = getBook() // 获取 book 实例
    const rendition = getRendition()
    if (!rendition || !book) return

    // 1. 获取章节标题
    const title = getChapterTitle(book, cfi)

    const newNote: Annotation = {
      id: generateId(),
      cfi,
      text: text.trim(),
      color: '#ffeb3b',
      comment: '',
      createdAt: Date.now(),
      chapterTitle: title // 存入
    }

    annotations.value.push(newNote)
    
    rendition.annotations.add('highlight', cfi, {}, () => {})
  }

  // 核心 2: 删除标注
  const removeAnnotation = (id: string) => {
    const index = annotations.value.findIndex(n => n.id === id)
    if (index > -1) {
      const note = annotations.value[index]
      const rendition = getRendition()
      
      // 1. 从书页移除高亮
      if (rendition) {
        rendition.annotations.remove(note.cfi, 'highlight')
      }
      
      // 2. 从列表移除 (通常这里也调用 API 同步删除)
      annotations.value.splice(index, 1)
    }
  }

  //-- 新增：更新标注 (用于保存笔记) ---
  const updateAnnotation = (id: string, payload: Partial<Annotation>) => {
    const note = annotations.value.find(n => n.id === id)
    if (note) {
      // 合并更新字段 (例如 { comment: '写的真好' })
      Object.assign(note, payload)
      // 如果未来涉及颜色更改，这里可能需要重新渲染高亮
    }
  }

  // 核心 3: 绑定选中事件
  // 这个函数需要在 rendition 初始化完成后调用
  const registerHooks = () => {
    const rendition = getRendition()
    const book = getBook()
    if (!rendition || !book) return

    // 监听 'selected' 事件：用户选中一段文字松开鼠标时触发
    rendition.on('selected', (cfiRange: string, contents: any) => {
      // 1. 获取选中的真实文字内容
      // 需要通过 book.getRange(cfi) 拿到 Range 对象，再 toString
      book.getRange(cfiRange).then((range) => {
        const text = range ? range.toString() : ''
        
        if (text) {
          // 2. 添加标注
          addAnnotation(cfiRange, text)
          
          // 3. 清除浏览器的原生选中状态 (不然看起来很乱)
          const selection = contents.window.getSelection()
          selection?.removeAllRanges()
        }
      })
    })

    console.log('标注功能已就绪，试着选中一段文字吧！')
  }

  // 核心 4: 恢复已有标注 (比如从数据库加载后)
  // 每次翻页或者重新打开书时，如果 annotations 列表里有数据，需要重新渲染到当前页
  // epub.js 的 annotations 其实是存储在内存里的，翻页后它会自动处理，
  // 但如果是初次加载，需要遍历 add 一遍。
  const restoreHighlights = () => {
    const rendition = getRendition()
    if (!rendition) return
    
    annotations.value.forEach(note => {
      rendition.annotations.add('highlight', note.cfi, {}, () => {})
    })
  }

  return {
    annotations,
    addAnnotation,
    removeAnnotation,
    registerHooks,
    updateAnnotation,
    restoreHighlights
  }
}